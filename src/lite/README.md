# 量潮众包云 Lite

库存侧：可接任务清单 + 任务模板，两个页签分列。执行方看到的那本黄页——当前可接任务（published）、任务详情（档案结构按字段渲染），以及这类任务的固定方法（网站测评类别模板）。管理方的审核/认证/结算在 studio，本站不涉内部数据。

与 `qtclass-lite` 分工：**本仓是库存**（有什么任务、怎么写任务），**qtclass lite 实践是货架**（学员拣什么任务）。

Web 形态，React + Vite + TypeScript + vitest + eslint，遵循同族 `qtclass-lite` 惯例；部署走 `.github/workflows/deploy-lite.yml`（`lite/*` tag → OSS 桶 `qtcloud-crowd-lite` + CDN `lite.crowd.cloud.quanttide.com`）。

## 开发

```bash
npm install
npm run dev      # 本地预览
npm run build    # tsc + vite 构建
npm run lint
npm test
```

## 结构

```
src/
├── routes.ts              # 路由路径与页签的唯一来源
├── components/TabBar.tsx  # 底部导航：任务清单 / 模板（详情为压入页，隐藏页签）
├── pages/TaskList.tsx     # 任务清单：两排筛选 + 卡片（含两把尺标注）
├── pages/Template.tsx     # 模板：网站测评类别的固定方法
├── pages/TaskDetail.tsx   # 任务详情：按字段渲染档案结构，不落原始 Markdown
├── data/tasks.json        # 生成物：任务静态载荷（勿手改，改档案后 npm run sync）
├── data/categories.json   # 生成物：类别静态载荷（勿手改）
├── models/task.ts         # 任务契约（摘要 + 两把尺 + 结构化详情），只留形状与枚举
├── models/template.ts     # 模板/类别契约：类别说明、固定方法、产出
└── App.tsx                # 外壳：顶栏 + 路由 + 底部两页签
```

两把尺（需求的精确程度 / 验收标准的开放程度）自 `qtclass-lite` 转入：枚举、筛选器与卡片标注共用 `models/task.ts` 的取值与显示名——本仓是库存，负责分类；qtclass lite 实践是货架，只管展示。

## 数据面

契约静态先行：页面只认 `models/task.ts` 的 `Task` 形状。载荷**由众包档案生成**，不在本仓手写：

```bash
npm run sync         # 读 ../../data/profile（域层档案仓）→ 写 src/data/*.json
npm run sync:check   # 只校验：与档案不一致就非零退出（CI 跑这条）
```

- 事实源：`data/profile/quanttide-tech/tasks/*.md` 与 `categories/*.md`，元数据（含两把尺 `requirement` / `acceptance`）在 frontmatter，详情在正文章节
- 只收 `published: true` 的档案：档案存在但不发布（如小说发行）是显式状态，不会在页面留一个空挂类别
- 生成物 `src/data/*.json` 是构建输入，改了档案不跑 `npm run sync` 就是漂移，CI 的 drift check 会红
- provider 数据 API（`GET /api/tasks?status=published`）接通后换数据源，页面不动

公开层放 `title / description` 加两把尺标签，任务详情另挂结构化字段（业务 / 类别 / 状态 / 任务背景 / 任务内容 / 任务输入 / 交付物 / 验收 / 其他）——报酬与 Issue 认领暂不展示。验收准则、执行方与结算等内部数据留后台，不进本站（见 `docs/dev-guide/roadmap.md` 公开桶语义）。

模板/类别同理：生成自 `categories/*.md`，不再两边各自维护。

## 部署

链路：推送 `lite/*` tag → GitHub Actions（本包构建）→ OSS 桶 `qtcloud-crowd-lite` → CDN `lite.crowd.cloud.quanttide.com`。

- 流水线：`.github/workflows/deploy-lite.yml`（对齐同族 qtclass / qtcloud-org；只由 tag 触发，不设手动触发）
- 基础设施：`../../manifests/terraform/lite.tf`（桶 `qtcloud-crowd-lite`）+ `cdn.tf`（CDN `lite.crowd.cloud.quanttide.com`、强制 HTTPS、DNS CNAME）；证书 acme.sh 单域名续期自动重绑（`~/.acme.sh/deploy-cdn-cert-crowd-lite.sh`）
- 已发布：`lite/v0.1.0-alpha.7`（2026-12-07），线上 https://lite.crowd.cloud.quanttide.com
