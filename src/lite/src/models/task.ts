// 任务契约：可接任务黄页快照——公开层放 title/description/reward/applyGuide + 两把尺标签，
// 验收准则、执行方与结算等内部数据留后台（见 docs/dev-guide/roadmap.md 公开桶语义）。
// 页面只认本形状；provider 数据 API（GET /api/tasks?status=published）接通后换数据源，页面不动
export interface Task {
  id: string
  title: string
  description: string
  reward: string
  applyGuide: string
  // 两把尺：需求的精确程度 × 验收标准的开放程度——筛选器与卡片共用（自 qtclass-lite 转入）
  tags: TaskTags
}

// 两把尺：取值与显示名——筛选器与卡片共用的单一事实源
export const REQUIREMENTS = [
  { value: 'fuzzy', label: '模糊' },
  { value: 'semi', label: '半精确' },
  { value: 'precise', label: '精确' },
] as const

export const ACCEPTANCES = [
  { value: 'closed', label: '封闭' },
  { value: 'semi', label: '半开放' },
  { value: 'open', label: '开放' },
] as const

export type RequirementValue = (typeof REQUIREMENTS)[number]['value']
export type AcceptanceValue = (typeof ACCEPTANCES)[number]['value']
export type RequirementFilter = 'all' | RequirementValue
export type AcceptanceFilter = 'all' | AcceptanceValue

export interface TaskTags {
  requirement?: RequirementValue
  acceptance?: AcceptanceValue
}

export function requirementLabel(value: RequirementValue): string {
  return REQUIREMENTS.find((item) => item.value === value)?.label ?? value
}

export function acceptanceLabel(value: AcceptanceValue): string {
  return ACCEPTANCES.find((item) => item.value === value)?.label ?? value
}

// 静态载荷：provider 未接通期间的公开层副本——只收 status=published 的任务
// （源 src/provider/data/crowd.json，内部字段不迁入）+ 标准化小任务（测评报告）
export const TASKS: Task[] = [
  {
    id: 't3',
    title: '渠道推广任务',
    description: '按量潮标准完成渠道推广，覆盖目标渠道并回传推广数据',
    reward: '按量潮标准结算',
    applyGuide: '联系量潮运营报名，提交渠道资源清单',
    tags: { requirement: 'fuzzy', acceptance: 'semi' },
  },
  {
    id: 'review-qtdata-lite',
    title: '测评量潮数据 Lite',
    description: '从技术实现、产品功能、市场推广三个角度测评 lite.data.cloud.quanttide.com，产出三角度测评报告与三个可立即改的推广动作。',
    reward: '10 元代金券；也可自报价，最终协商',
    applyGuide: '在 Issue 认领，报告提交至 Issue 并引用站点地址与抽查路径',
    tags: { requirement: 'precise', acceptance: 'closed' },
  },
  {
    id: 'review-qtclass-lite',
    title: '测评量潮课堂 Lite',
    description: '用统一方法测评 lite.class.quanttide.com，产出四维打分与三问题一亮点的测评报告。',
    reward: '10 元代金券；也可自报价，最终协商',
    applyGuide: '在 Issue 认领，报告提交至 Issue 并引用站点地址与抽查路径',
    tags: { requirement: 'precise', acceptance: 'closed' },
  },
  {
    id: 'review-qtcloud-lite',
    title: '测评量潮云 Lite',
    description: '用统一方法测评 lite.cloud.quanttide.com，产出四维打分与三问题一亮点的测评报告。',
    reward: '10 元代金券；也可自报价，最终协商',
    applyGuide: '在 Issue 认领，报告提交至 Issue 并引用站点地址与抽查路径',
    tags: { requirement: 'precise', acceptance: 'closed' },
  },
  {
    id: 'review-qtconsult-lite',
    title: '测评量潮咨询 Lite',
    description: '用统一方法测评 lite.consult.cloud.quanttide.com，产出四维打分与三问题一亮点的测评报告。',
    reward: '10 元代金券；也可自报价，最终协商',
    applyGuide: '在 Issue 认领，报告提交至 Issue 并引用站点地址与抽查路径',
    tags: { requirement: 'precise', acceptance: 'closed' },
  },
]
