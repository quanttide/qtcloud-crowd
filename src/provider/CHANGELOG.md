# Changelog

> 本文件为 `provider` scope（Go 服务端）的版本记录。

## [Unreleased]

### Removed

- 移除仓库内本地种子 `src/provider/data/crowd.json`：本地开发与冒烟测试都从空数据集开始，测试自造数据；避免本地夹具与线上事实源漂移

## [0.1.0-alpha.7] - 2026-12-20

### Added

- 任务详情与局部更新：`GET /tasks/{slug}`、`PUT /tasks/{slug}`（只覆盖请求体出现的字段；`detail` 按字段合并、数组整体替换；`slug` 不可改）
- 任务删除：`DELETE /tasks/{slug}`，默认拒绝已认领（accepted）、已完成（done）、已有结算的任务，`?force=1` 放行
- 执行方详情、局部更新与删除：`GET/PUT/DELETE /partners/{id}`，删除默认拒绝仍被任务或结算引用的执行方，`?force=1` 放行
- 结算单笔读取与删除：`GET/DELETE /settlements/{id}`；结算按账本处理，只增删不改数

### Changed

- 任务写入校验统一：`slug` 必填、`status` 必须是 pending/reviewing/published/accepted/done、进入 reviewing/published 必须有验收标准（`PUT /tasks` 同步生效）
- `/tasks/{slug}`、`/partners/{id}`、`/settlements/{id}` 详情路由补齐；集合路径上不支持的方法返回 405（不再落到 404）

## [0.1.0-alpha.6] - 2026-12-19

### Fixed（破坏性，调用方同步切换）

- 去掉 provider 路由的 `/api` 前缀：任务 `/tasks`（含 `/{slug}/claim`、`/{slug}/deliver`）、执行方 `/partners`、结算 `/settlements`
- API 网关对外路径同步为 `/qtcloud-crowd/tasks`、`/qtcloud-crowd/partners`、`/qtcloud-crowd/settlements`；既有 API 下线后按新路径重建，新增 `PUT /qtcloud-crowd/partners`
- qtclass-provider 与 qtcloud-crowd cli 同步切换到无 `/api` 路径

## [0.1.0-alpha.5] - 2026-12-19

### Changed（破坏性，众包尚未投入实际使用）

- **任务契约以 qtclass 任务书为准**：`Task` 字段改为 `slug` / `title` / `description` / `detail{business,category,status,background,content,inputs,deliverable,acceptance,notes}` / `status`（审核认领生命周期）；移除旧 `id` / `content` / `acceptance_criteria` / `reward` / `apply_guide`
- 验收准则兜底改为校验 `detail.acceptance` 非空；`PUT /api/tasks` 改为要求 `slug`；认领/交付路径参数由 `{id}` 改为 `{slug}`（路径形态不变）
- 种子数据 `data/crowd.json` 迁入课堂线上 10 本任务书（全部 `published`），供 qtclass-provider `/tasks`、`/content` 读取

### Added

- `Task.Detail` / `Task.Tags` 模型；保留库存侧两把尺 `tags` 与 `detail.category` 作为可选扩展，课堂货架不消费

### 测试

- handler / smoke 测试改用 `slug + detail` 契形，覆盖 published 过滤、验收标准兜底、状态机与写回

## [0.1.0-alpha.4] - 2026-12-14

### Added

- `GET /healthz` 存活检查（免鉴权）：探活口径全树统一为 `/healthz`。

## [0.1.0-alpha.3] - 2026-08-26

### Changed

- GET /api/tasks 支持 status 过滤（?status=published——上架查询）
- 移除冗余 publish 代码（后台不再投递公开桶——前台经 qtcrowd-provider 数据 API 读）


### 移除

- 删除发布投递层 `internal/publish/`（审核通过不再写前台公开桶）——新架构下前台只从
  qtcrowd-provider 数据 API 读（`GET /api/tasks?status=published` 上架拉取），后台不建/不投递公开桶；
  published 状态机保留
- store 接口移除 `PutPublic/DeletePublic`（local/OSS 实现及测试同步清理）
- 环境变量 `QTCLOUD_OSS_PUBLIC_BUCKET` 移除（main.go / terraform fc.tf / README 同步）

### 新增

- `GET /api/tasks` 支持 `?status=` 过滤（如 `?status=published`）——前台 qtcrowd-provider 上架拉取契约：
  只返回指定状态任务；不带 status 返回全部；非法 status 返回 400

## [0.1.0-alpha.2] - 2026-08-26

### 修复

- 使用阿里云官方 OSS SDK 替代手动签名，修复 403 SignatureDoesNotMatch 错误
- 修复 OSS URL 缺少 https:// 前缀的问题

### 新增

- OSS 共享数据层：Task 状态机含 published（pending→reviewing→published→accepted→done），审核通过发布黄页快照到公开桶（`public/tasks/{id}.json`）
- 发布层 `internal/publish/`：发布/撤回公开对象（local 模式 `data/public/`，OSS 模式公开桶 `QTCLOUD_OSS_PUBLIC_BUCKET`）
- 写回 API：`POST /api/tasks/{id}/claim`（published→accepted）+ `/deliver`（accepted→reviewing）
- store 扩展：`PutPublic/DeletePublic`

## [0.1.0-alpha.1] - 2026-08-26

### 新增

- 初始版本：任务/执行方/结算三资源 REST API + 本地/OSS 存储