# CHANGELOG

所有显著变更都将记录在此文件中。

格式基于 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.0.0/)。

---

## [0.1.0-alpha.1] - 2026-11-28

### Added

- 首切片（Web 形态，遵循 qtclass-lite 惯例）：可接任务清单单页——published 任务卡片（标题 / 说明 / 结算 / 报名引导），无导航、无配置
- 任务契约与静态载荷：`models/task.ts`（黄页快照四字段），只收 `status=published` 任务，内部数据（验收准则、执行方、结算）不进公开层
- **模板/类别**：`models/template.ts` 固化这类任务的一般方法（六步）与成立判据、类别表；事实源自众包档案 `data/profile/standardized-small-task.md`。本仓为**库存**，qtclass lite 实践为**货架**
- 部署工作流 `deploy-lite.yml`：`lite/*` tag 构建后上传 OSS 桶 `qtcloud-crowd-lite` 并刷新 CDN `lite.crowd.cloud.quanttide.com`
