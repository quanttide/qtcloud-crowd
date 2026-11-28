# 量潮众包云 Lite

库存侧：可接任务清单 + 任务模板。执行方看到的那本黄页——当前可接任务（published）、报名引导，以及这类任务的「一般方法」（六步模板与类别表）。管理方的审核/认证/结算在 studio，本站不涉内部数据。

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
├── models/task.ts     # 任务契约（黄页快照 + 两把尺标签）与静态载荷（单一事实源）
├── models/template.ts # 模板/类别契约：一般方法六步、成立判据、类别表（单一事实源）
└── App.tsx            # 单页：两排筛选 + 任务卡片（含两把尺标注）+ 模板区，无导航无配置
```

两把尺（需求的精确程度 / 验收标准的开放程度）自 `qtclass-lite` 转入：枚举、筛选器与卡片标注共用 `models/task.ts` 的取值与显示名——本仓是库存，负责分类；qtclass lite 实践是货架，只管展示。

## 数据面

契约静态先行：页面只认 `models/task.ts` 的 `Task` 形状，数据源当前为仓内静态载荷（只收 `status=published` 的任务，源 `src/provider/data/crowd.json`）；provider 数据 API（`GET /api/tasks?status=published`）接通后换数据源，页面不动。

公开层放 `title / description / reward / applyGuide` 四字段加两把尺标签——验收准则、执行方与结算等内部数据留后台，不进本站（见 `docs/dev-guide/roadmap.md` 公开桶语义）。

模板/类别同理：`models/template.ts` 是「这类任务怎么写」的公开固化，事实源为 `data/profile/standardized-small-task.md`（众包档案仓），两边同步维护。

## 部署

链路：推送 `lite/*` tag → GitHub Actions（本包构建）→ OSS 桶 `qtcloud-crowd-lite` → CDN `lite.crowd.cloud.quanttide.com`。

- 流水线：`.github/workflows/deploy-lite.yml`（对齐同族 qtclass / qtcloud-org；只由 tag 触发，不设手动触发）
- 基础设施：`../../manifests/terraform/lite.tf`（桶 `qtcloud-crowd-lite`）+ `cdn.tf`（CDN `lite.crowd.cloud.quanttide.com`、强制 HTTPS、DNS CNAME）；证书 acme.sh 单域名续期自动重绑（`~/.acme.sh/deploy-cdn-cert-crowd-lite.sh`）
- 已发布：`lite/v0.1.0-alpha.1`（2026-11-28），线上 https://lite.crowd.cloud.quanttide.com
