# 量潮众包 Lite

可接任务清单——执行方看到的那本黄页：当前可接任务（published）与报名引导，按量潮标准接单、按标准结算。管理方的审核/认证/结算在 studio，本站不涉内部数据。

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
├── models/task.ts     # 任务契约（黄页快照四字段）与静态载荷（单一事实源）
└── App.tsx            # 单页清单：任务卡片（标题 / 说明 / 结算 / 报名），无导航无配置
```

## 数据面

契约静态先行：页面只认 `models/task.ts` 的 `Task` 形状，数据源当前为仓内静态载荷（只收 `status=published` 的任务，源 `src/provider/data/crowd.json`）；provider 数据 API（`GET /api/tasks?status=published`）接通后换数据源，页面不动。

公开层只放 `title / description / reward / applyGuide` 四个字段——验收准则、执行方与结算等内部数据留后台，不进本站（见 `docs/dev-guide/roadmap.md` 公开桶语义）。

## 部署

链路：推送 `lite/*` tag → GitHub Actions（本包构建）→ OSS 桶 `qtcloud-crowd-lite` → CDN `lite.crowd.cloud.quanttide.com`。

- 流水线：`.github/workflows/deploy-lite.yml`（对齐同族 qtclass / qtcloud-org；只由 tag 触发，不设手动触发）
- 前置：OSS 桶与 CDN 域名需先就位（bucket 命名 `{repo}-lite`，域名 `lite.<产品>.cloud.quanttide.com`）
- 首发：待版本号（用户定）后切 `lite/<版本>` tag 触发
