use clap::{Parser, Subcommand};
use serde::Deserialize;
use serde_json::{Value, json};
use std::collections::HashSet;
use std::fs;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

// ─── CLI ───

/// 量潮众包管理云 CLI —— 管理方工具（任务 / 执行方 / 结算）
///
/// 所有命令都经 qtcloud-crowd provider HTTP API 执行，不读写本地数据文件。
/// 默认连接生产 API（https://api.quanttide.com/qtcloud-crowd），可用 --api-base
/// 或环境变量 QTCLOUD_CROWD_API_BASE 覆盖（本地开发指向 http://localhost:8080）。
#[derive(Parser)]
#[command(
    name = "qtcloud-crowd",
    version,
    about = "量潮众包管理云 CLI：管理方工具（任务/执行方/结算），经 provider API 操作云端"
)]
struct Cli {
    /// provider API 基址（默认生产；也可用 QTCLOUD_CROWD_API_BASE）
    #[arg(long, global = true)]
    api_base: Option<String>,

    #[command(subcommand)]
    command: Command,
}

#[derive(Subcommand)]
enum Command {
    /// 任务管理（事）
    Tasks {
        #[command(subcommand)]
        command: TasksCommand,
    },
    /// 执行方管理（人：名单 + 认证）
    Partners {
        #[command(subcommand)]
        command: PartnersCommand,
    },
    /// 结算管理（财：记录一笔）
    Settlements {
        #[command(subcommand)]
        command: SettlementsCommand,
    },
}

#[derive(Subcommand)]
enum TasksCommand {
    /// 列出任务（slug/title/status；可 --status 过滤）
    List {
        /// 按状态过滤（pending/reviewing/published/accepted/done）
        #[arg(long)]
        status: Option<String>,
    },
    /// 上架任务书（published）；文件可为单个任务对象、任务数组或 {tasks:[...]}
    Publish {
        /// 任务书 JSON 文件路径
        file: String,
    },
    /// 下线已上架任务（published → pending，保留数据）
    #[command(alias = "unpublish")]
    Offline {
        /// 任务 slug
        slug: String,
    },
    /// 验收审核（approve=通过→done；reject=打回→pending）
    Review {
        /// 任务 slug
        slug: String,
        /// 审核动作（approve/reject）
        #[arg(long)]
        action: String,
    },
    /// 局部更新任务（只改文件里出现的字段；detail 按字段合并、数组整体替换）
    Update {
        /// 任务 slug
        slug: String,
        /// 局部更新 JSON 文件（对象；字段可少）
        file: String,
    },
    /// 删除任务（不可恢复；--yes 确认，--force 跳过状态/结算守卫）
    Delete {
        /// 任务 slug
        slug: String,
        /// 跳过 provider 守卫（已认领/已完成/已结算）
        #[arg(long)]
        force: bool,
        /// 确认删除
        #[arg(long)]
        yes: bool,
    },
}

#[derive(Subcommand)]
enum PartnersCommand {
    /// 列出执行方（id/name/type/certified）
    List,
    /// 认证执行方（待认证 → 已认证）
    Certify {
        /// 执行方 ID
        id: String,
    },
    /// 局部更新执行方（name / type / certified 至少传一个）
    Update {
        /// 执行方 ID
        id: String,
        /// 执行方名称
        #[arg(long)]
        name: Option<String>,
        /// 执行方类型（channel/agent/training）
        #[arg(long = "type")]
        partner_type: Option<String>,
        /// 认证状态（true/false）
        #[arg(long)]
        certified: Option<bool>,
    },
    /// 删除执行方（不可恢复；--yes 确认，--force 跳过引用守卫）
    Delete {
        /// 执行方 ID
        id: String,
        /// 跳过 provider 守卫（仍被任务或结算引用）
        #[arg(long)]
        force: bool,
        /// 确认删除
        #[arg(long)]
        yes: bool,
    },
}

#[derive(Subcommand)]
enum SettlementsCommand {
    /// 列出结算记录（任务+执行方+金额+时间）
    List,
    /// 记一笔结算（任务必须已通过验收；同一任务只能结算一次）
    Add {
        /// 任务 slug（必须已通过验收，即 status=done）
        task_id: String,
        /// 执行方 ID
        partner_id: String,
        /// 结算金额（元，必须为正数）
        #[arg(allow_negative_numbers = true)]
        amount: f64,
    },
    /// 删除单笔结算（账本更正：记错删了重记；--yes 确认）
    Delete {
        /// 结算记录 ID
        id: String,
        /// 确认删除
        #[arg(long)]
        yes: bool,
    },
}

// ─── 模型 ───

/// 执行方（只用于展示；认证走 JSON Value，保留服务端字段）。
#[derive(Debug, Deserialize)]
struct Partner {
    id: String,
    name: String,
    #[serde(rename = "type", default)]
    r#type: Option<String>,
    #[serde(default)]
    certified: bool,
}

/// 结算记录（服务端返回形状）。
#[derive(Debug, Deserialize)]
struct Settlement {
    id: String,
    task_id: String,
    partner_id: String,
    amount: f64,
    settled_at: String,
}

// ─── 常量与校验 ───

const DEFAULT_API_BASE: &str = "https://api.quanttide.com/qtcloud-crowd";

const TASK_STATUSES: [&str; 5] = ["pending", "reviewing", "published", "accepted", "done"];
const REVIEW_ACTIONS: [&str; 2] = ["approve", "reject"];
const PARTNER_TYPES: [&str; 3] = ["channel", "agent", "training"];

/// qtclass 任务书 detail 必需字段（课堂侧按白名单校验，缺一个整份任务列表会被拒）。
const DETAIL_KEYS: [&str; 8] = [
    "business",
    "status",
    "background",
    "content",
    "inputs",
    "deliverable",
    "acceptance",
    "notes",
];

fn exit_err(e: &str) -> ! {
    eprintln!("错误: {e}");
    std::process::exit(1);
}

fn check_status(status: &str) -> Result<(), String> {
    if TASK_STATUSES.contains(&status) {
        Ok(())
    } else {
        Err(format!(
            "非法状态 `{status}`，可选：{}",
            TASK_STATUSES.join("/")
        ))
    }
}

fn check_review_action(action: &str) -> Result<(), String> {
    if REVIEW_ACTIONS.contains(&action) {
        Ok(())
    } else {
        Err(format!(
            "非法审核动作 `{action}`，可选：{}",
            REVIEW_ACTIONS.join("/")
        ))
    }
}

/// 解析 API 基址：--api-base > QTCLOUD_CROWD_API_BASE > 生产默认值。
fn resolve_api_base(cli_api_base: &Option<String>) -> String {
    let raw = cli_api_base
        .clone()
        .filter(|s| !s.trim().is_empty())
        .or_else(|| {
            std::env::var("QTCLOUD_CROWD_API_BASE")
                .ok()
                .filter(|s| !s.trim().is_empty())
        })
        .unwrap_or_else(|| DEFAULT_API_BASE.to_string());
    raw.trim_end_matches('/').to_string()
}

fn task_str<'a>(task: &'a Value, key: &str) -> &'a str {
    task.get(key).and_then(Value::as_str).unwrap_or("")
}

fn has_acceptance(task: &Value) -> bool {
    task.get("detail")
        .and_then(|d| d.get("acceptance"))
        .and_then(Value::as_array)
        .map(|lines| {
            lines
                .iter()
                .filter_map(Value::as_str)
                .any(|line| !line.trim().is_empty())
        })
        .unwrap_or(false)
}

fn acceptance_lines(task: &Value) -> Vec<String> {
    task.get("detail")
        .and_then(|d| d.get("acceptance"))
        .and_then(Value::as_array)
        .map(|lines| {
            lines
                .iter()
                .filter_map(Value::as_str)
                .map(str::to_string)
                .collect()
        })
        .unwrap_or_default()
}

/// 校验任务书是否满足 qtclass 任务书契形。
/// 一条不合格任务会让 qtclass-provider 拒绝整份列表，所以上架前必须拦住。
fn validate_task(task: &Value) -> Result<(), String> {
    let obj = task
        .as_object()
        .ok_or_else(|| "任务必须是 JSON 对象".to_string())?;

    let slug = obj.get("slug").and_then(Value::as_str).unwrap_or("");
    if slug.trim().is_empty() {
        return Err("任务缺 slug".to_string());
    }
    if obj
        .get("title")
        .and_then(Value::as_str)
        .unwrap_or("")
        .trim()
        .is_empty()
    {
        return Err(format!("任务 {slug} 缺 title"));
    }

    let detail = obj
        .get("detail")
        .and_then(Value::as_object)
        .ok_or_else(|| format!("任务 {slug} 缺 detail"))?;

    for key in DETAIL_KEYS {
        if !detail.contains_key(key) {
            return Err(format!("任务 {slug} detail 缺 {key}"));
        }
    }
    for key in ["business", "status", "background", "deliverable"] {
        if detail
            .get(key)
            .and_then(Value::as_str)
            .unwrap_or("")
            .trim()
            .is_empty()
        {
            return Err(format!("任务 {slug} detail.{key} 不能为空"));
        }
    }
    for key in ["content", "inputs", "acceptance", "notes"] {
        let lines = detail
            .get(key)
            .and_then(Value::as_array)
            .ok_or_else(|| format!("任务 {slug} detail.{key} 必须是字符串数组"))?;
        if lines.iter().any(|line| !line.is_string()) {
            return Err(format!("任务 {slug} detail.{key} 必须是字符串数组"));
        }
    }
    if !has_acceptance(task) {
        return Err(format!(
            "任务 {slug} 验收标准为空，不能上架——说不清验收 = 不发单"
        ));
    }
    Ok(())
}

/// 解析任务书文件：单个对象、对象数组，或 {tasks:[...]} 包装。
fn task_entries(parsed: Value) -> Vec<Value> {
    match parsed {
        Value::Array(items) => items,
        Value::Object(mut obj) => match obj.remove("tasks") {
            Some(Value::Array(items)) => items,
            _ => vec![Value::Object(obj)],
        },
        _ => exit_err("任务书必须是 JSON 对象或数组"),
    }
}

fn expect_array(value: Value, context: &str) -> Vec<Value> {
    match value {
        Value::Array(items) => items,
        Value::Null => Vec::new(),
        _ => exit_err(&format!("{context}: 期望 JSON 数组")),
    }
}

// ─── HTTP 访问 ───

struct Api {
    base: String,
    agent: ureq::Agent,
}

impl Api {
    fn new(base: String) -> Self {
        let agent = ureq::AgentBuilder::new()
            .timeout(Duration::from_secs(15))
            .build();
        Self { base, agent }
    }

    fn url(&self, path: &str) -> String {
        format!("{}{}", self.base, path)
    }

    fn get(&self, path: &str) -> Value {
        let result = self.agent.get(&self.url(path)).call();
        handle_response(result, &format!("GET {path}"))
    }

    fn put(&self, path: &str, body: &Value) -> Value {
        let result = self
            .agent
            .put(&self.url(path))
            .set("Content-Type", "application/json")
            .send_string(&body.to_string());
        handle_response(result, &format!("PUT {path}"))
    }

    fn post(&self, path: &str, body: &Value) -> Value {
        let result = self
            .agent
            .post(&self.url(path))
            .set("Content-Type", "application/json")
            .send_string(&body.to_string());
        handle_response(result, &format!("POST {path}"))
    }

    fn delete(&self, path: &str) -> Value {
        let result = self.agent.delete(&self.url(path)).call();
        handle_response(result, &format!("DELETE {path}"))
    }
}

fn handle_response(result: Result<ureq::Response, ureq::Error>, context: &str) -> Value {
    match result {
        Ok(resp) => {
            let text = resp.into_string().unwrap_or_default();
            if text.trim().is_empty() {
                Value::Null
            } else {
                serde_json::from_str(&text).unwrap_or_else(|e| {
                    exit_err(&format!("{context}: 响应不是合法 JSON: {e}；原文: {text}"))
                })
            }
        }
        Err(ureq::Error::Status(code, resp)) => {
            let body = resp.into_string().unwrap_or_default();
            exit_err(&format!("{context}: HTTP {code} {body}"))
        }
        Err(e) => exit_err(&format!("{context}: {e}")),
    }
}

// ─── 子命令实现 ───

fn tasks_list(api: &Api, status: Option<&str>) {
    if let Some(s) = status {
        check_status(s).unwrap_or_else(|e| exit_err(&e));
    }
    let path = match status {
        Some(s) => format!("/tasks?status={s}"),
        None => "/tasks".to_string(),
    };
    println!("── 任务清单 ──  {}", api.url(&path));
    let tasks = expect_array(api.get(&path), "任务列表");
    if tasks.is_empty() {
        println!("  （暂无任务）");
        return;
    }
    for t in &tasks {
        println!(
            "  {:<18} {:<10} {}",
            task_str(t, "slug"),
            task_str(t, "status"),
            task_str(t, "title")
        );
        let lines = acceptance_lines(t);
        if !lines.is_empty() {
            println!("      验收标准: {}", lines.join("；"));
        }
    }
}

/// 上架任务书：先整批校验，再逐条 PUT，避免校验失败留下半批。
fn tasks_publish(api: &Api, file: &str) {
    let raw = fs::read_to_string(file)
        .unwrap_or_else(|e| exit_err(&format!("读取任务书 {file} 失败: {e}")));
    let parsed: Value = serde_json::from_str(&raw)
        .unwrap_or_else(|e| exit_err(&format!("解析任务书 {file} 失败: {e}")));
    let tasks = task_entries(parsed);
    if tasks.is_empty() {
        exit_err("任务书为空，没有可上架任务");
    }

    let mut seen = HashSet::new();
    for task in &tasks {
        validate_task(task).unwrap_or_else(|e| exit_err(&format!("任务书校验失败: {e}")));
        let slug = task_str(task, "slug");
        if !seen.insert(slug.to_string()) {
            exit_err(&format!("任务书内 slug 重复: {slug}"));
        }
    }

    for mut task in tasks {
        let slug = task_str(&task, "slug").to_string();
        let title = task_str(&task, "title").to_string();
        task["status"] = json!("published");
        api.put("/tasks", &task);
        println!("✓ 已上架：{slug} → published（{title}）");
    }
}

fn tasks_offline(api: &Api, slug: &str) {
    let tasks = expect_array(api.get("/tasks"), "任务列表");
    let mut task = tasks
        .into_iter()
        .find(|t| task_str(t, "slug") == slug)
        .unwrap_or_else(|| exit_err(&format!("任务不存在: {slug}")));

    let status = task_str(&task, "status").to_string();
    if status != "published" {
        exit_err(&format!(
            "任务 {slug} 当前状态为 {status}，只有 published 可以下线"
        ));
    }
    let title = task_str(&task, "title").to_string();
    task["status"] = json!("pending");
    api.put("/tasks", &task);
    println!("✓ 已下线：{slug} → pending（{title}）");
}

fn tasks_review(api: &Api, slug: &str, action: &str) {
    check_review_action(action).unwrap_or_else(|e| exit_err(&e));

    let tasks = expect_array(api.get("/tasks"), "任务列表");
    let mut task = tasks
        .into_iter()
        .find(|t| task_str(t, "slug") == slug)
        .unwrap_or_else(|| exit_err(&format!("任务不存在: {slug}")));

    let status = task_str(&task, "status").to_string();
    let title = task_str(&task, "title").to_string();
    match action {
        "approve" => {
            if status == "done" {
                exit_err(&format!("任务 {slug} 已完成，无需重复审核"));
            }
            if !has_acceptance(&task) {
                exit_err(&format!(
                    "任务 {slug} 验收标准为空，不能通过——说不清验收 = 不发单"
                ));
            }
            task["status"] = json!("done");
            println!("✓ 已通过验收：{slug} → done（{title}）");
        }
        "reject" => {
            if status == "done" {
                exit_err(&format!("任务 {slug} 已完成，不能打回"));
            }
            task["status"] = json!("pending");
            println!("✓ 已打回：{slug} → pending（待补充/修改）");
        }
        _ => unreachable!(),
    }
    api.put("/tasks", &task);
}

/// 局部更新任务：文件里的字段才会被改；slug 必须与参数一致。
fn tasks_update(api: &Api, slug: &str, file: &str) {
    let raw = fs::read_to_string(file)
        .unwrap_or_else(|e| exit_err(&format!("读取更新文件 {file} 失败: {e}")));
    let patch: Value = serde_json::from_str(&raw)
        .unwrap_or_else(|e| exit_err(&format!("解析更新文件 {file} 失败: {e}")));
    let Some(obj) = patch.as_object() else {
        exit_err("更新文件必须是 JSON 对象（只放要改的字段）");
    };
    if obj.is_empty() {
        exit_err("更新文件为空：至少放一个要改的字段");
    }
    if let Some(next) = obj.get("slug").and_then(Value::as_str)
        && next != slug
    {
        exit_err(&format!(
            "更新文件里的 slug（{next}）与参数（{slug}）不一致"
        ));
    }
    if let Some(status) = obj.get("status").and_then(Value::as_str) {
        check_status(status).unwrap_or_else(|e| exit_err(&e));
    }

    let updated = api.put(&format!("/tasks/{slug}"), &patch);
    println!(
        "✓ 已更新：{slug} → {}（{}）",
        task_str(&updated, "title"),
        task_str(&updated, "status")
    );
}

/// 删除任务：不可恢复，必须先 --yes；--force 才跳过 provider 守卫。
fn tasks_delete(api: &Api, slug: &str, force: bool, yes: bool) {
    if !yes {
        exit_err("删除任务不可恢复，确认请加 --yes");
    }
    let path = if force {
        format!("/tasks/{slug}?force=1")
    } else {
        format!("/tasks/{slug}")
    };
    let deleted = api.delete(&path);
    println!("✓ 已删除任务：{slug}（{}）", task_str(&deleted, "title"));
}

fn partners_list(api: &Api) {
    println!("── 执行方清单 ──  {}", api.url("/partners"));
    let partners: Vec<Partner> = serde_json::from_value(api.get("/partners"))
        .unwrap_or_else(|e| exit_err(&format!("解析执行方列表失败: {e}")));
    if partners.is_empty() {
        println!("  （暂无执行方）");
        return;
    }
    for p in &partners {
        let t = p.r#type.as_deref().unwrap_or("-");
        let cert = if p.certified {
            "已认证"
        } else {
            "未认证"
        };
        println!("  {:<18} {:<9} {}  {}", p.id, t, cert, p.name);
    }
}

fn partners_certify(api: &Api, id: &str) {
    let partners = expect_array(api.get("/partners"), "执行方列表");
    let mut partner = partners
        .into_iter()
        .find(|p| p.get("id").and_then(Value::as_str) == Some(id))
        .unwrap_or_else(|| exit_err(&format!("执行方不存在: {id}")));

    let name = partner
        .get("name")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    if partner
        .get("certified")
        .and_then(Value::as_bool)
        .unwrap_or(false)
    {
        println!("（执行方 {id} 已是已认证状态）");
        return;
    }

    partner["certified"] = json!(true);
    api.put("/partners", &partner);
    println!("✓ 已认证：{id} → {name}（已认证）");
}

/// 局部更新执行方：只传要改的字段。
fn partners_update(
    api: &Api,
    id: &str,
    name: Option<&str>,
    partner_type: Option<&str>,
    certified: Option<bool>,
) {
    let mut patch = serde_json::Map::new();
    if let Some(name) = name {
        patch.insert("name".to_string(), json!(name));
    }
    if let Some(t) = partner_type {
        if !PARTNER_TYPES.contains(&t) {
            exit_err(&format!(
                "非法类型 `{t}`，可选：{}",
                PARTNER_TYPES.join("/")
            ));
        }
        patch.insert("type".to_string(), json!(t));
    }
    if let Some(certified) = certified {
        patch.insert("certified".to_string(), json!(certified));
    }
    if patch.is_empty() {
        exit_err("至少传 --name / --type / --certified 之一");
    }

    let updated = api.put(&format!("/partners/{id}"), &Value::Object(patch));
    println!(
        "✓ 已更新执行方：{id} → {}（{}，{}）",
        updated.get("name").and_then(Value::as_str).unwrap_or(""),
        updated.get("type").and_then(Value::as_str).unwrap_or("-"),
        if updated
            .get("certified")
            .and_then(Value::as_bool)
            .unwrap_or(false)
        {
            "已认证"
        } else {
            "未认证"
        }
    );
}

/// 删除执行方：不可恢复，必须先 --yes；--force 才跳过引用守卫。
fn partners_delete(api: &Api, id: &str, force: bool, yes: bool) {
    if !yes {
        exit_err("删除执行方不可恢复，确认请加 --yes");
    }
    let path = if force {
        format!("/partners/{id}?force=1")
    } else {
        format!("/partners/{id}")
    };
    let deleted = api.delete(&path);
    println!(
        "✓ 已删除执行方：{id}（{}）",
        deleted.get("name").and_then(Value::as_str).unwrap_or("")
    );
}

fn settlements_list(api: &Api) {
    println!("── 结算清单 ──  {}", api.url("/settlements"));
    let settlements: Vec<Settlement> = serde_json::from_value(api.get("/settlements"))
        .unwrap_or_else(|e| exit_err(&format!("解析结算列表失败: {e}")));
    if settlements.is_empty() {
        println!("  （暂无结算记录）");
        return;
    }
    for s in &settlements {
        println!(
            "  {:<16} {:<18} {:<18} {:>10.2}  {}",
            s.id, s.task_id, s.partner_id, s.amount, s.settled_at
        );
    }
}

fn settlements_add(api: &Api, task_id: &str, partner_id: &str, amount: f64) {
    if amount <= 0.0 {
        exit_err(&format!("金额必须为正数（收到 {amount}）"));
    }

    let tasks = expect_array(api.get("/tasks"), "任务列表");
    let task = tasks
        .iter()
        .find(|t| task_str(t, "slug") == task_id)
        .unwrap_or_else(|| exit_err(&format!("任务不存在: {task_id}")));
    let status = task_str(task, "status");
    if status != "done" {
        exit_err(&format!(
            "任务 {task_id} 未通过验收（status={status}），不能结算——验收通过后才能记一笔"
        ));
    }

    let partners = expect_array(api.get("/partners"), "执行方列表");
    if !partners
        .iter()
        .any(|p| p.get("id").and_then(Value::as_str) == Some(partner_id))
    {
        exit_err(&format!("执行方不存在: {partner_id}"));
    }

    let settlements: Vec<Settlement> = serde_json::from_value(api.get("/settlements"))
        .unwrap_or_else(|e| exit_err(&format!("解析结算列表失败: {e}")));
    if settlements.iter().any(|s| s.task_id == task_id) {
        exit_err(&format!("任务 {task_id} 已结算过，不能重复结算"));
    }

    let existing_ids: Vec<String> = settlements.iter().map(|s| s.id.clone()).collect();
    let id = gen_id("stl", &existing_ids);
    let settled_at = iso8601_now();
    let body = json!({
        "id": id,
        "task_id": task_id,
        "partner_id": partner_id,
        "amount": amount,
        "settled_at": settled_at,
    });
    api.post("/settlements", &body);
    println!(
        "✓ 已记录结算：{id} → 任务 {task_id} / 执行方 {partner_id} / {amount:.2} 元 @ {settled_at}"
    );
}

/// 删除单笔结算（账本更正）：不可恢复，必须先 --yes。
fn settlements_delete(api: &Api, id: &str, yes: bool) {
    if !yes {
        exit_err("删除结算不可恢复，确认请加 --yes");
    }
    let deleted = api.delete(&format!("/settlements/{id}"));
    let amount = deleted.get("amount").and_then(Value::as_f64).unwrap_or(0.0);
    let task_id = deleted
        .get("task_id")
        .and_then(Value::as_str)
        .unwrap_or("-");
    println!("✓ 已删除结算：{id} → 任务 {task_id} / {amount:.2} 元");
}

// ─── 工具函数 ───

/// 生成 ID：`{prefix}-{unix秒}`，冲突则自增。
fn gen_id(prefix: &str, existing: &[String]) -> String {
    let base = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    for i in 0..10000u64 {
        let id = format!("{prefix}-{}", base + i);
        if !existing.contains(&id) {
            return id;
        }
    }
    format!("{prefix}-{base}")
}

/// 当前时间 ISO 8601 UTC（无 chrono 依赖，Howard Hinnant 算法）。
fn iso8601_now() -> String {
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    let days = secs / 86400;
    let rem = secs % 86400;
    let (h, mi, s) = (rem / 3600, (rem % 3600) / 60, rem % 60);
    let z = days as i64 + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = if m <= 2 { y + 1 } else { y };
    format!("{year:04}-{m:02}-{d:02}T{h:02}:{mi:02}:{s:02}Z")
}

fn main() {
    let cli = Cli::parse();
    let api = Api::new(resolve_api_base(&cli.api_base));

    match &cli.command {
        Command::Tasks { command } => match command {
            TasksCommand::List { status } => tasks_list(&api, status.as_deref()),
            TasksCommand::Publish { file } => tasks_publish(&api, file),
            TasksCommand::Offline { slug } => tasks_offline(&api, slug),
            TasksCommand::Review { slug, action } => tasks_review(&api, slug, action),
            TasksCommand::Update { slug, file } => tasks_update(&api, slug, file),
            TasksCommand::Delete { slug, force, yes } => tasks_delete(&api, slug, *force, *yes),
        },
        Command::Partners { command } => match command {
            PartnersCommand::List => partners_list(&api),
            PartnersCommand::Certify { id } => partners_certify(&api, id),
            PartnersCommand::Update {
                id,
                name,
                partner_type,
                certified,
            } => partners_update(
                &api,
                id,
                name.as_deref(),
                partner_type.as_deref(),
                *certified,
            ),
            PartnersCommand::Delete { id, force, yes } => partners_delete(&api, id, *force, *yes),
        },
        Command::Settlements { command } => match command {
            SettlementsCommand::List => settlements_list(&api),
            SettlementsCommand::Add {
                task_id,
                partner_id,
                amount,
            } => settlements_add(&api, task_id, partner_id, *amount),
            SettlementsCommand::Delete { id, yes } => settlements_delete(&api, id, *yes),
        },
    }
}
