# Changelog

> 本文件为 `cli` scope（Rust 管理方 CLI）的版本记录。

## [Unreleased]

## [0.1.0-alpha.4] - 2026-12-20

### Added

- `tasks update <slug> --file <patch.json>`：局部更新任务（只提交文件里的字段，`detail` 按字段合并）
- `tasks delete <slug> --yes [--force]`：删除任务；默认拒绝已认领/已完成/已结算任务
- `partners update <id> --name/--type/--certified`：局部更新执行方
- `partners delete <id> --yes [--force]`：删除执行方；默认拒绝仍被任务或结算引用的执行方
- `settlements delete <id> --yes`：删除单笔结算（账本更正，不提供改数）

## [0.1.0-alpha.3] - 2026-12-19

### Fixed

- 适配 provider 路由去掉 `/api` 前缀：CLI 改调 `/tasks` / `/partners` / `/settlements`

## [0.1.0-alpha.2] - 2026-12-19

### Changed

- 任务模型对齐 qtclass 任务书：`id/content/acceptance_criteria` → `slug/description/detail`；审核参数改为 slug，验收标准读取 `detail.acceptance`
- CLI 移除本地数据文件能力：删除 `--data`、`QTCLOUD_CROWD_DATA` 与文件自动初始化，全部命令改走 qtcloud-crowd provider HTTP API
- 默认连接生产 API `https://api.quanttide.com/qtcloud-crowd`，可用 `--api-base` 或 `QTCLOUD_CROWD_API_BASE` 覆盖
- 任务对象按 JSON 原样读写，保留 `tags`、`partner_id`，不再因本地结构体丢字段

### Added

- `tasks publish <file>`：上架任务书（支持单任务/数组/`{tasks:[...]}`），发请求前按 qtclass 任务书契形整批校验
- `tasks offline <slug>`：下线已上架任务（`published → pending`，保留数据）

## [0.1.0-alpha.1] - 2026-08-25

### 新增

- 初始版本：任务审核、执行方认证、结算记录 CLI