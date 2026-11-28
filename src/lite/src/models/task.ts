// 任务契约：可接任务黄页快照——公开层只放 title/description/reward/applyGuide 四个字段，
// 验收准则、执行方与结算等内部数据留后台（见 docs/dev-guide/roadmap.md 公开桶语义）。
// 页面只认本形状；provider 数据 API（GET /api/tasks?status=published）接通后换数据源，页面不动
export interface Task {
  id: string
  title: string
  description: string
  reward: string
  applyGuide: string
}

// 静态载荷：provider 未接通期间的公开层副本——只收 status=published 的任务
// （源 src/provider/data/crowd.json，内部字段不迁入）
export const TASKS: Task[] = [
  {
    id: 't3',
    title: '渠道推广任务',
    description: '按量潮标准完成渠道推广，覆盖目标渠道并回传推广数据',
    reward: '按量潮标准结算',
    applyGuide: '联系量潮运营报名，提交渠道资源清单',
  },
]
