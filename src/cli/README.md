# qtcloud-crowd CLI

量潮众包管理云 CLI —— **管理方工具**（不是交易平台）：上架/下线任务、审核验收、管理执行方、记录结算。

CLI 不读写本地数据文件：所有命令都经 **qtcloud-crowd provider HTTP API** 执行，以云端为准。

## 构建

```bash
cd src/cli
cargo build --release
```

## 连接

- 默认：`https://api.quanttide.com/qtcloud-crowd`（生产 provider）
- 覆盖：全局参数 `--api-base <url>` 或环境变量 `QTCLOUD_CROWD_API_BASE`
- 本地开发：`--api-base http://localhost:8080`

```bash
qtcloud-crowd --api-base http://localhost:8080 tasks list
```

## 用法

```bash
# 事：任务
qtcloud-crowd tasks list                              # 列出全部任务
qtcloud-crowd tasks list --status published           # 只看已上架
qtcloud-crowd tasks publish tasks.json                # 上架任务书（文件可为单个任务、数组或 {tasks:[...]}）
qtcloud-crowd tasks offline <slug>                    # 下线已上架任务（published → pending，保留数据）
qtcloud-crowd tasks review <slug> --action approve    # 验收通过 → done
qtcloud-crowd tasks review <slug> --action reject     # 打回 → pending
qtcloud-crowd tasks update <slug> --file patch.json   # 局部更新（只改文件里出现的字段）
qtcloud-crowd tasks delete <slug> --yes               # 删除（--force 跳过状态/结算守卫）

# 人：执行方
qtcloud-crowd partners list                           # 名单 + 认证状态
qtcloud-crowd partners certify <id>                   # 认证 → 已认证
qtcloud-crowd partners update <id> --name 张三 --certified true   # 局部更新
qtcloud-crowd partners delete <id> --yes              # 删除（--force 跳过引用守卫）

# 财：结算
qtcloud-crowd settlements list                        # 结算台账
qtcloud-crowd settlements add <slug> <partner_id> <amount>  # 记一笔（任务必须已验收）
qtcloud-crowd settlements delete <id> --yes           # 删除单笔（账本更正，不可改数）
```

## 上架前的任务书校验

`tasks publish` 在发请求前整批校验，一条不合格就不上架。必填：

- 顶层：`slug`、`title`
- `detail`：`business`、`status`、`background`、`content`、`inputs`、`deliverable`、`acceptance`、`notes`
- `content` / `inputs` / `acceptance` / `notes` 必须是字符串数组
- `acceptance` 至少一条非空（说不清验收 = 不发单）

原因：qtclass-provider 对众包任务做整份列表校验，任何一条缺字段都会让课堂 `/tasks`、`/content` 直接 503。CLI 先挡住，避免把线上课堂打挂。

`tasks publish` 会把 `status` 统一写成 `published`；`tasks offline` 只接受当前为 `published` 的任务，置为 `pending`，不删除数据。

## 数据模型

| 实体 | 字段 |
|------|------|
| Task | `slug` / `title` / `description` / `detail` / `tags?` / `partner_id?` / `status`（pending→reviewing→published→accepted→done） |
| Partner | `id` / `name` / `type`（channel\|agent\|training）/ `certified` |
| Settlement | `id` / `task_id` / `partner_id` / `amount` / `settled_at`（ISO 8601） |

任务对象按 JSON 原样透传（含 `tags`、`partner_id`），CLI 只改生命周期 `status`，不丢服务端字段。

## 更新与删除的边界

- **更新是局部的**：`tasks update` / `partners update` 只提交文件或参数里出现的字段，服务端按字段合并；`detail` 按字段合并、数组整体替换。对象不存在返回 404，未知字段返回 400，`slug` / `id` 不允许改。
- **删除不可恢复**：所有删除命令都必须显式加 `--yes`；`tasks delete` 默认拒绝已认领（accepted）、已完成（done）、已有结算的任务，`partners delete` 默认拒绝仍被任务或结算引用的执行方，要跳过守卫必须再加 `--force`。
- **结算只增删、不改数**：记错只能删掉重记，没有 update 命令；删除前请先确认这是更正而不是抹账。

## 模型层校验

- **上架**：qtclass 任务书契形齐全 + 验收标准非空
- **下线**：仅 `published` 可下线；`accepted` / `done` 不在此列
- **审核**：验收标准为空不能通过；已完成不能重复审核/打回
- **结算**：任务必须已通过验收（status=done）；同一任务只结算一次；执行方必须存在；金额必须为正数
