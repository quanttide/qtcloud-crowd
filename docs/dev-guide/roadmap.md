# ROADMAP

## 当前主线：任务契约对齐 qtclass（0.1.0）

qtclass 已在线上生产，众包云尚未投入实际使用；任务契约以 qtclass 任务书为准，众包侧跟随改造。

- [x] provider：`Task` 改为 `slug/title/description/detail/status`，验收标准走 `detail.acceptance`；种子数据迁入课堂线上 10 本任务书
- [x] provider：`GET /tasks?status=published` 输出 qtclass 任务书契形，供 qtclass-provider 拉取
- [x] lite：任务契约 `id` → `slug`，路由与档案同步脚本同步
- [x] studio / cli：任务模型对齐 `slug + detail`
- [x] 生产数据迁移（2026-12-19）：课堂线上 10 本任务书已写入 OSS 后台桶 `qtcloud-crowd-provider/data/crowd.json`（旧数据备份于 `_backup/2026-12-19/`）
- [x] 众包 provider 部署 alpha.5 并在生产验证 `GET /tasks?status=published`（返回 10 本 published 任务书）
- [x] cli 云端化（2026-12-19）：移除本地数据文件，全部命令走 provider HTTP API；新增 `tasks publish` / `tasks offline`；默认生产 API
- [x] provider 路由去掉 `/api` 前缀（2026-12-19）：统一为 `/tasks` / `/partners` / `/settlements`；网关对外 `/qtcloud-crowd/...`；qtclass 与 cli 同步切换
- [x] 上线验证（2026-12-19）：provider alpha.6 与网关新路径已部署；`/qtcloud-crowd/tasks|partners|settlements` 均 200，旧 `/qtcloud-crowd/api/*` 为 404
- [ ] 认领/交付写回与课堂实践验收打通（与 qtclass-provider 0.5.0 一并规划）

## 版本计划

### provider/v0.1.0-alpha.7 + cli/v0.1.0-alpha.4（本版已实现，未发布）

- [x] provider：任务详情/局部更新/删除、执行方详情/局部更新/删除、结算单笔读取/删除；引用与状态守卫
- [x] cli：`tasks update/delete`、`partners update/delete`、`settlements delete`，删除必须 `--yes`
- [x] 网关脚本补 `PUT/DELETE /qtcloud-crowd/partners/{id}`、`GET/DELETE /qtcloud-crowd/settlements/{id}`
- [x] 打 tag：`provider/v0.1.0-alpha.7`、`cli/v0.1.0-alpha.4`（2026-12-20）
- [ ] 部署 provider alpha.7 并执行 `scripts/api-gateway/deploy.sh`（新增路由上线）
- [ ] 上线验证：详情/更新/删除路径 200，守卫返回 409，未知对象 404

### provider/v0.1.0-alpha.8 + cli/v0.1.0-alpha.5（下一版）

- [ ] 管理面鉴权：写接口（PUT/POST/DELETE）要求管理令牌，网关不再全站 ANONYMOUS
- [ ] 软删除与审计：删除留 tombstone + 操作人/时间，可恢复
- [ ] 审核接口收敛：provider 实现 `POST /tasks/{slug}/review`，CLI 从 `PUT /tasks` 切换
- [ ] 写回 API 进 CLI：`tasks claim/deliver`，打通课堂实践验收闭环

### provider/v0.1.0-alpha.9（未排期）

- [ ] 结算冲正：账本不直接删，改用负向记录冲正
- [ ] 多租户扩展：`data/{tenant}/crowd.json` 与路径前缀

## 待办

- [ ] studio 打 tag 并发布
- [x] cli 打 tag 并发布（`cli/v0.1.0-alpha.3`）
