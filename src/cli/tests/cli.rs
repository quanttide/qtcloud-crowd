use serde_json::{Value, json};
use std::fs;
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::PathBuf;
use std::process::{Command, Output};
use std::sync::mpsc::{Receiver, channel};
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

struct MockServer {
    base: String,
    rx: Receiver<Recorded>,
}

struct Recorded {
    method: String,
    path: String,
    body: String,
}

impl MockServer {
    /// 依次返回给定响应；每个响应处理一个连接。
    fn start(responses: Vec<(u16, String)>) -> Self {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = listener.local_addr().unwrap();
        let (tx, rx) = channel();
        thread::spawn(move || {
            for (status, body) in responses {
                let Ok((mut stream, _)) = listener.accept() else {
                    return;
                };
                let req = read_request(&mut stream);
                let _ = tx.send(req);
                let response = format!(
                    "HTTP/1.1 {status} OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                    body.len(),
                    body
                );
                let _ = stream.write_all(response.as_bytes());
                let _ = stream.flush();
            }
        });
        Self {
            base: format!("http://{addr}"),
            rx,
        }
    }

    fn take(&self) -> Recorded {
        self.rx
            .recv_timeout(Duration::from_secs(5))
            .expect("mock provider 没有收到请求")
    }
}

fn read_request(stream: &mut TcpStream) -> Recorded {
    stream
        .set_read_timeout(Some(Duration::from_secs(5)))
        .unwrap();
    let mut buf = Vec::new();
    let mut tmp = [0u8; 1024];
    let head_end = loop {
        let n = stream.read(&mut tmp).unwrap();
        assert!(n > 0, "连接在请求头结束前关闭");
        buf.extend_from_slice(&tmp[..n]);
        if let Some(pos) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
            break pos + 4;
        }
    };

    let head = String::from_utf8_lossy(&buf[..head_end]).to_string();
    let mut lines = head.lines();
    let request_line = lines.next().unwrap();
    let mut parts = request_line.split_whitespace();
    let method = parts.next().unwrap().to_string();
    let path = parts.next().unwrap().to_string();

    let mut content_length = 0usize;
    for line in lines {
        let lower = line.to_ascii_lowercase();
        if let Some(value) = lower.strip_prefix("content-length:") {
            content_length = value.trim().parse().unwrap_or(0);
        }
    }

    let mut body = buf[head_end..].to_vec();
    while body.len() < content_length {
        let n = stream.read(&mut tmp).unwrap();
        if n == 0 {
            break;
        }
        body.extend_from_slice(&tmp[..n]);
    }

    Recorded {
        method,
        path,
        body: String::from_utf8_lossy(&body).to_string(),
    }
}

fn run(base: &str, args: &[&str]) -> Output {
    Command::new(env!("CARGO_BIN_EXE_qtcloud-crowd"))
        .arg("--api-base")
        .arg(base)
        .args(args)
        .env_remove("QTCLOUD_CROWD_API_BASE")
        .output()
        .unwrap()
}

fn assert_ok(out: &Output) {
    assert!(
        out.status.success(),
        "exit={:?}\nstdout:\n{}\nstderr:\n{}",
        out.status.code(),
        String::from_utf8_lossy(&out.stdout),
        String::from_utf8_lossy(&out.stderr)
    );
}

fn sample_task(slug: &str, status: &str) -> Value {
    json!({
        "slug": slug,
        "title": format!("任务 {slug}"),
        "description": "摘要",
        "status": status,
        "detail": {
            "business": "量潮课堂",
            "status": "待认领",
            "background": "背景",
            "content": ["内容"],
            "inputs": ["输入"],
            "deliverable": "交付物",
            "acceptance": ["验收"],
            "notes": ["备注"]
        }
    })
}

fn write_task_file(name: &str, value: &Value) -> PathBuf {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_nanos();
    let path = std::env::temp_dir().join(format!(
        "qtcloud-crowd-cli-{}-{nanos}-{name}.json",
        std::process::id()
    ));
    fs::write(&path, serde_json::to_string_pretty(value).unwrap()).unwrap();
    path
}

#[test]
fn tasks_list_reads_provider() {
    let mock = MockServer::start(vec![(
        200,
        json!([sample_task("t1", "published")]).to_string(),
    )]);
    let out = run(&mock.base, &["tasks", "list", "--status", "published"]);
    assert_ok(&out);

    let req = mock.take();
    assert_eq!(req.method, "GET");
    assert_eq!(req.path, "/tasks?status=published");

    let stdout = String::from_utf8_lossy(&out.stdout);
    assert!(stdout.contains("t1"));
    assert!(stdout.contains("任务 t1"));
}

#[test]
fn tasks_publish_puts_published_to_provider() {
    let path = write_task_file("publish", &sample_task("new-task", "pending"));
    let mock = MockServer::start(vec![(
        200,
        sample_task("new-task", "published").to_string(),
    )]);
    let out = run(&mock.base, &["tasks", "publish", path.to_str().unwrap()]);
    assert_ok(&out);

    let req = mock.take();
    assert_eq!(req.method, "PUT");
    assert_eq!(req.path, "/tasks");
    let body: Value = serde_json::from_str(&req.body).unwrap();
    assert_eq!(body["slug"], "new-task");
    assert_eq!(body["status"], "published");

    let _ = fs::remove_file(path);
}

#[test]
fn tasks_offline_reads_then_puts_pending() {
    let mock = MockServer::start(vec![
        (
            200,
            json!([sample_task("old-task", "published")]).to_string(),
        ),
        (200, sample_task("old-task", "pending").to_string()),
    ]);
    let out = run(&mock.base, &["tasks", "offline", "old-task"]);
    assert_ok(&out);

    let first = mock.take();
    assert_eq!(first.method, "GET");
    assert_eq!(first.path, "/tasks");

    let second = mock.take();
    assert_eq!(second.method, "PUT");
    assert_eq!(second.path, "/tasks");
    let body: Value = serde_json::from_str(&second.body).unwrap();
    assert_eq!(body["slug"], "old-task");
    assert_eq!(body["status"], "pending");

    let stdout = String::from_utf8_lossy(&out.stdout);
    assert!(stdout.contains("已下线"));
}

#[test]
fn tasks_publish_rejects_missing_detail_key_before_request() {
    let mut task = sample_task("bad-task", "pending");
    task["detail"].as_object_mut().unwrap().remove("notes");
    let path = write_task_file("bad", &task);
    let out = run(
        "http://127.0.0.1:9",
        &["tasks", "publish", path.to_str().unwrap()],
    );

    assert!(!out.status.success());
    let stderr = String::from_utf8_lossy(&out.stderr);
    assert!(stderr.contains("detail 缺 notes"), "stderr: {stderr}");

    let _ = fs::remove_file(path);
}

#[test]
fn partners_certify_reads_then_puts_certified() {
    let mock = MockServer::start(vec![
        (
            200,
            json!([{ "id": "p1", "name": "张三", "type": "agent", "certified": false }])
                .to_string(),
        ),
        (
            200,
            json!({ "id": "p1", "name": "张三", "type": "agent", "certified": true }).to_string(),
        ),
    ]);
    let out = run(&mock.base, &["partners", "certify", "p1"]);
    assert_ok(&out);

    let first = mock.take();
    assert_eq!(first.method, "GET");
    assert_eq!(first.path, "/partners");

    let second = mock.take();
    assert_eq!(second.method, "PUT");
    assert_eq!(second.path, "/partners");
    let body: Value = serde_json::from_str(&second.body).unwrap();
    assert_eq!(body["id"], "p1");
    assert_eq!(body["type"], "agent");
    assert_eq!(body["certified"], true);
}

#[test]
fn settlements_add_reads_then_posts() {
    let mock = MockServer::start(vec![
        (200, json!([sample_task("t1", "done")]).to_string()),
        (
            200,
            json!([{ "id": "p1", "name": "张三", "type": "agent", "certified": true }]).to_string(),
        ),
        (200, "[]".to_string()),
        (200, "{}".to_string()),
    ]);
    let out = run(&mock.base, &["settlements", "add", "t1", "p1", "12.5"]);
    assert_ok(&out);

    let tasks = mock.take();
    assert_eq!(tasks.method, "GET");
    assert_eq!(tasks.path, "/tasks");

    let partners = mock.take();
    assert_eq!(partners.method, "GET");
    assert_eq!(partners.path, "/partners");

    let settlements = mock.take();
    assert_eq!(settlements.method, "GET");
    assert_eq!(settlements.path, "/settlements");

    let post = mock.take();
    assert_eq!(post.method, "POST");
    assert_eq!(post.path, "/settlements");
    let body: Value = serde_json::from_str(&post.body).unwrap();
    assert_eq!(body["task_id"], "t1");
    assert_eq!(body["partner_id"], "p1");
    assert_eq!(body["amount"], 12.5);
    assert!(body["id"].as_str().unwrap().starts_with("stl-"));
    assert!(!body["settled_at"].as_str().unwrap().is_empty());
}

#[test]
fn tasks_update_puts_partial_patch_to_detail() {
    let patch = json!({ "title": "新标题", "detail": { "acceptance": ["新验收"] } });
    let path = write_task_file("update", &patch);
    let mock = MockServer::start(vec![(200, sample_task("t1", "published").to_string())]);
    let out = run(
        &mock.base,
        &["tasks", "update", "t1", path.to_str().unwrap()],
    );
    assert_ok(&out);

    let req = mock.take();
    assert_eq!(req.method, "PUT");
    assert_eq!(req.path, "/tasks/t1");
    let body: Value = serde_json::from_str(&req.body).unwrap();
    assert_eq!(body["title"], "新标题");
    assert!(body.get("slug").is_none(), "只应发送 patch 字段: {body}");

    let stdout = String::from_utf8_lossy(&out.stdout);
    assert!(stdout.contains("已更新"));

    let _ = fs::remove_file(path);
}

#[test]
fn tasks_update_rejects_slug_mismatch_before_request() {
    let patch = json!({ "slug": "t9", "title": "新标题" });
    let path = write_task_file("update-mismatch", &patch);
    let out = run(
        "http://127.0.0.1:9",
        &["tasks", "update", "t1", path.to_str().unwrap()],
    );

    assert!(!out.status.success());
    let stderr = String::from_utf8_lossy(&out.stderr);
    assert!(stderr.contains("不一致"), "stderr: {stderr}");

    let _ = fs::remove_file(path);
}

#[test]
fn tasks_delete_requires_yes_before_request() {
    let out = run("http://127.0.0.1:9", &["tasks", "delete", "t1"]);

    assert!(!out.status.success());
    let stderr = String::from_utf8_lossy(&out.stderr);
    assert!(stderr.contains("--yes"), "stderr: {stderr}");
}

#[test]
fn tasks_delete_sends_delete_with_force() {
    let mock = MockServer::start(vec![(200, sample_task("t1", "done").to_string())]);
    let out = run(&mock.base, &["tasks", "delete", "t1", "--yes", "--force"]);
    assert_ok(&out);

    let req = mock.take();
    assert_eq!(req.method, "DELETE");
    assert_eq!(req.path, "/tasks/t1?force=1");

    let stdout = String::from_utf8_lossy(&out.stdout);
    assert!(stdout.contains("已删除任务"));
}

#[test]
fn partners_update_puts_partial_patch_to_detail() {
    let mock = MockServer::start(vec![(
        200,
        json!({ "id": "p1", "name": "张三丰", "type": "agent", "certified": false }).to_string(),
    )]);
    let out = run(
        &mock.base,
        &["partners", "update", "p1", "--name", "张三丰"],
    );
    assert_ok(&out);

    let req = mock.take();
    assert_eq!(req.method, "PUT");
    assert_eq!(req.path, "/partners/p1");
    let body: Value = serde_json::from_str(&req.body).unwrap();
    assert_eq!(body["name"], "张三丰");
    assert_eq!(
        body.as_object().unwrap().len(),
        1,
        "只应发送传入字段: {body}"
    );
}

#[test]
fn partners_update_requires_a_field() {
    let out = run("http://127.0.0.1:9", &["partners", "update", "p1"]);

    assert!(!out.status.success());
    let stderr = String::from_utf8_lossy(&out.stderr);
    assert!(stderr.contains("至少传"), "stderr: {stderr}");
}

#[test]
fn partners_delete_sends_delete() {
    let mock = MockServer::start(vec![(
        200,
        json!({ "id": "p1", "name": "张三", "type": "agent", "certified": true }).to_string(),
    )]);
    let out = run(&mock.base, &["partners", "delete", "p1", "--yes"]);
    assert_ok(&out);

    let req = mock.take();
    assert_eq!(req.method, "DELETE");
    assert_eq!(req.path, "/partners/p1");

    let stdout = String::from_utf8_lossy(&out.stdout);
    assert!(stdout.contains("已删除执行方"));
}

#[test]
fn settlements_delete_sends_delete() {
    let mock = MockServer::start(vec![(
        200,
        json!({ "id": "s1", "task_id": "t1", "partner_id": "p1", "amount": 12.5, "settled_at": "2026-12-19T10:00:00Z" }).to_string(),
    )]);
    let out = run(&mock.base, &["settlements", "delete", "s1", "--yes"]);
    assert_ok(&out);

    let req = mock.take();
    assert_eq!(req.method, "DELETE");
    assert_eq!(req.path, "/settlements/s1");

    let stdout = String::from_utf8_lossy(&out.stdout);
    assert!(stdout.contains("已删除结算"));
}
