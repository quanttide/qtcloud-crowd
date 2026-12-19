# CHANGELOG

## Unreleased

### Changed

- cli 云端化：移除本地数据文件（`--data` / `QTCLOUD_CROWD_DATA` / 自动初始化），全部命令改走 provider HTTP API，默认连接生产 API
- 任务契约以 qtclass 任务书为准：provider / lite / studio / cli 统一改用 `slug` + `detail`；qtclass-provider 以本仓 `published` 任务为任务定义主源
- provider 种子数据迁入课堂线上 10 本任务书（全部 `published`）

### Added

- provider 补齐管理面更新与删除：`GET/PUT/DELETE /tasks/{slug}`、`GET/PUT/DELETE /partners/{id}`、`GET/DELETE /settlements/{id}`；任务/执行方删除带引用与状态守卫（`?force=1` 放行），结算只增删不改数
- cli 新增 `tasks update/delete`、`partners update/delete`、`settlements delete`（删除必须 `--yes`）
- cli 新增 `tasks publish` / `tasks offline`：上架任务书（发请求前按 qtclass 任务书契形整批校验）、下线已上架任务（`published → pending`，保留数据）
- 新增 lite 组件（`src/lite`，任务清单 / 模板两页签 + 任务详情页，库存侧）；最新 `lite/v0.1.0-alpha.5` 已上线 `lite.crowd.cloud.quanttide.com`。

### Fixed

- API 网关脚本补齐 `PUT/DELETE /qtcloud-crowd/partners/{id}` 与 `GET/DELETE /qtcloud-crowd/settlements/{id}`（任务详情 `GET/PUT/DELETE` 已在既有脚本中）
- qtcloud-crowd provider 去掉路由 `/api` 前缀：统一为 `/tasks` / `/partners` / `/settlements`；API 网关对外路径同步为 `/qtcloud-crowd/...`，并补上 `PUT /qtcloud-crowd/partners`
- API 网关部署脚本改为幂等更新：路径变化的既有 API 先 `AbolishApi` 下线再删除重建（网关不允许修改已发布 API 的请求路径）
