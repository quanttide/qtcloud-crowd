# CHANGELOG

## Unreleased

### Changed

- 任务契约以 qtclass 任务书为准：provider / lite / studio / cli 统一改用 `slug` + `detail`；qtclass-provider 以本仓 `published` 任务为任务定义主源
- provider 种子数据迁入课堂线上 10 本任务书（全部 `published`）

### Added

- 新增 lite 组件（`src/lite`，任务清单 / 模板两页签 + 任务详情页，库存侧）；最新 `lite/v0.1.0-alpha.5` 已上线 `lite.crowd.cloud.quanttide.com`。

### Fixed

- API 网关部署脚本补充任务根路径的 `PUT /qtcloud-crowd/api/tasks` 路由，与 provider 任务写入接口保持一致。
