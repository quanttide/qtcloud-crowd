# CHANGELOG

## Unreleased

### Changed

- cli 云端化：移除本地数据文件（`--data` / `QTCLOUD_CROWD_DATA` / 自动初始化），全部命令改走 provider HTTP API，默认连接生产 API
- 任务契约以 qtclass 任务书为准：provider / lite / studio / cli 统一改用 `slug` + `detail`；qtclass-provider 以本仓 `published` 任务为任务定义主源
- provider 种子数据迁入课堂线上 10 本任务书（全部 `published`）

### Added

- cli 新增 `tasks publish` / `tasks offline`：上架任务书（发请求前按 qtclass 任务书契形整批校验）、下线已上架任务（`published → pending`，保留数据）
- 新增 lite 组件（`src/lite`，任务清单 / 模板两页签 + 任务详情页，库存侧）；最新 `lite/v0.1.0-alpha.5` 已上线 `lite.crowd.cloud.quanttide.com`。

### Fixed

- API 网关部署脚本补充任务根路径的 `PUT /qtcloud-crowd/api/tasks` 路由，与 provider 任务写入接口保持一致。
