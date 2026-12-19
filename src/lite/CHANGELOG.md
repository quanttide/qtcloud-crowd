# CHANGELOG

所有显著变更都将记录在此文件中。

格式基于 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.0.0/)。

---

## [0.1.0-beta.4] - 2026-12-19

### Changed

- 任务契约对齐 qtclass：`Task.id` → `Task.slug`，路由参数 `/tasks/:slug`；档案同步脚本生成 `slug`
- 静态载荷重新生成（与 `data/profile` 对账一致）

## [0.1.0-beta.3] - 2026-12-07

### Added

- 同步档案新增的「收集外部反馈」类别与三本反馈任务（课堂 Site / 课堂 Lite / 众包 Lite），任务清单 8 本变 11 本

## [0.1.0-beta.2] - 2026-12-07

### Added

- 同步档案新增的「给量潮课堂 Lite 提一个 PR」（贡献类），任务清单 6 本变 7 本

## [0.1.0-beta.2] - 2026-12-07

### Added

- 同步档案的贡献类两本任务（Site 与 Lite 各提一个 PR），任务清单 7 本变 8 本

## [0.1.0-beta.1] - 2026-12-07

### Changed

- **静态载荷改为从众包档案生成**：新增 `scripts/sync-profile.mjs`，读 `data/profile/quanttide-tech/tasks/*.md` 与 `categories/*.md`，生成 `src/lite/src/data/tasks.json`、`categories.json`；`models/task.ts` 与 `models/template.ts` 只留类型、两把尺枚举与 import，手写数据整体删除
- **两把尺改由档案定义**：取值写在档案 frontmatter 的 `requirement` / `acceptance`，页面侧不再手写
- **空挂类别消失**：类别改由档案 `published` 决定去留，作品发行（小说发行不上架）不再显示为一个没有任务的类别

### Added

- `npm run sync` / `npm run sync:check`：生成与对账；`.github/workflows/ci-lite.yml` 在 PR 与主分支提交上跑 test + drift check，档案改了不重新生成会红

## [0.1.0-alpha.7] - 2026-12-07

### Added

- **新增两本任务**：给量潮课堂 Site 提一个 Issue、给量潮课堂 Lite 提一个 Issue（类别：提案）——与 `data/profile/quanttide-tech/tasks/proposal-qtclass-*.md` 同源，任务清单由四本变六本
- **模板页改多类别**：`models/template.ts` 由单一 `CATEGORY` 改为 `CATEGORIES`，新增作品发行、提案、从用户到贡献者三类；模板页一类一块渲染

---

## [0.1.0-alpha.6] - 2026-11-29

### Removed

- **删模板数据「渠道推广任务」**：它是模板占位，不是可接任务，混在清单里；任务契约的 `meta` 附加行字段一并移除（已无任务使用）
- 列表页引导语去掉「按报名引导接单」（Issue 认领已取消）

## [0.1.0-alpha.5] - 2026-11-29

### Changed

- **页面改两页签 + 任务详情页**：底部导航拆为「任务清单 / 模板」，点卡片压入任务详情；详情按档案结构逐字段渲染（任务背景 / 任务内容 / 任务输入 / 交付物 / 验收 / 其他），不落原始 Markdown
- **任务详情对齐档案**：四条试用任务与 `data/profile/quanttide-tech/tasks/trial-*.md` 同源，slug 同步改为 `trial-*`；列表页摘要改为「试用 X，帮我们发现它有什么用。」
- **模板区改类别模板**：旧六步一般方法 + 成立判据 + 类别表 → `data/profile/quanttide-tech/categories/trial-website.md` 的网站测评类别（类别说明 / 固定方法 / 产出）
- **删代金券与 Issue 认领**：任务的 `reward` / `applyGuide` 字段取消（结算与报名改走 `meta` 附加行），档案侧同步删除

### Added

- 引入 `react-router-dom`，路由与页签集中在 `routes.ts`

## [0.1.0-alpha.4] - 2026-11-28

### Changed

- **品牌改「量潮众包云」**（原误作「量潮众包」）：顶栏、页脚、页面 title 与描述、README、测试同步
- **报酬纠错**：四条任务与模板六步中的 1000 元代金券 → 10 元代金券
- **试点任务（qtdata）改三角度口径**：技术实现 / 产品功能 / 市场推广（原四维打分），交付物与验收对齐「业务如何找到市场」；另三条待验收后再铺开

## [0.1.0-alpha.3] - 2026-11-28

### Added

- **四条标准化测评任务入库存**：qtdata / qtclass / qtcloud / qtconsult 四个业务平台 Lite 的测评任务（两把尺均为 精确 / 封闭——六步模板产出、验收清单可机械判定），与 qtclass lite 货架上架的四本任务书同源
- 类别表「测评报告」转已开放，对象从「站点 / 产品」收窄到四个业务平台 Lite

## [0.1.0-alpha.2] - 2026-11-28

### Added

- **两把尺标签体系**（自 `qtclass-lite` 转入）：需求的精确程度（模糊 / 半精确 / 精确）× 验收标准的开放程度（封闭 / 半开放 / 开放）——枚举与显示名、两排常驻分段筛选（行内回显选中态）、任务卡片标签标注；本仓为库存，负责分类，qtclass lite 实践为货架，只管展示
- 任务契约扩 `tags` 字段（黄页四字段 + 两把尺），载荷已标注

## [0.1.0-alpha.1] - 2026-11-28

### Added

- 首切片（Web 形态，遵循 qtclass-lite 惯例）：可接任务清单单页——published 任务卡片（标题 / 说明 / 结算 / 报名引导），无导航、无配置
- 任务契约与静态载荷：`models/task.ts`（黄页快照四字段），只收 `status=published` 任务，内部数据（验收准则、执行方、结算）不进公开层
- **模板/类别**：`models/template.ts` 固化这类任务的一般方法（六步）与成立判据、类别表；事实源自众包档案 `data/profile/standardized-small-task.md`。本仓为**库存**，qtclass lite 实践为**货架**
- 部署工作流 `deploy-lite.yml`：`lite/*` tag 构建后上传 OSS 桶 `qtcloud-crowd-lite` 并刷新 CDN `lite.crowd.cloud.quanttide.com`
