// 任务契约：列表页放摘要与两把尺，详情页放结构化任务详情——详情按字段渲染，不落原始 Markdown。
// 静态载荷：provider 未接通期间的公开层副本（源 src/provider/data/crowd.json，内部字段不迁入）
// + 标准化小任务（试用）。页面只认本形状；provider 数据 API 接通后换数据源，页面不动
export interface TaskMeta {
  label: string
  value: string
}

// 详情页结构：档案 data/profile/quanttide-tech/tasks/trial-*.md 的结构化副本，一个字段对应档案一个章节
export interface TaskDetail {
  business: string
  category: string
  status: string
  background: string
  content: string[]
  inputs: string[]
  deliverable: string
  acceptance: string[]
  notes: string[]
}

export interface Task {
  id: string
  title: string
  // 列表页一行摘要
  description: string
  // 两把尺：需求的精确程度 × 验收标准的开放程度——筛选器与卡片共用（自 qtclass-lite 转入）
  tags: TaskTags
  // 结算 / 报名等附加行（非试用任务）
  meta?: TaskMeta[]
  // 试用任务的结构化详情；无详情的任务，详情页只渲染摘要与附加行
  detail?: TaskDetail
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

// 试用任务的静态载荷：与档案 data/profile/quanttide-tech/tasks/trial-*.md 同源，正文不改写只换载体
const trial = (
  id: string,
  title: string,
  description: string,
  business: string,
  url: string,
  materials: string,
  path: string,
): Task => ({
  id,
  title,
  description,
  tags: { requirement: 'precise', acceptance: 'closed' },
  detail: {
    business,
    category: '测评',
    status: '待认领',
    background: `${business} Lite（${url}）已上线公测。请试用它，帮我们发现它有什么用。`,
    content: [
      `照主路径走一遍（${path}），记下每一步做了什么、在哪卡住；`,
      '三类问题分开记：打不开、走不通、说不清（看不出给谁用、能干嘛）；',
      '回答三问：我拿它干成了什么？有没有我没料到有用的地方？我还想让它替我干什么？',
    ],
    inputs: [
      `站点地址：${url}（公开可访问，无需后台账号）`,
      `对照材料：${materials}`,
      '自理：截图工具、浏览器窄屏调试',
    ],
    deliverable: '一份试用记录（Markdown），含走查路径、卡点清单、发现清单。',
    acceptance: [
      '走查路径完整，卡点落到具体步骤',
      '三类问题分开记，没有混在一起',
      '每条发现落到具体场景（我本来想做 X，它做到了 / 没做到 Y）',
    ],
    notes: [
      '发现比打分值钱：我们想知道它对你有什么用，不是它能得几分。',
      '每条判断落到具体场景，不收「体验流畅」「设计美观」这类无据表述。',
    ],
  },
})

export const TASKS: Task[] = [
  {
    id: 't3',
    title: '渠道推广任务',
    description: '按量潮标准完成渠道推广，覆盖目标渠道并回传推广数据',
    meta: [
      { label: '结算', value: '按量潮标准结算' },
      { label: '报名', value: '联系量潮运营报名，提交渠道资源清单' },
    ],
    tags: { requirement: 'fuzzy', acceptance: 'semi' },
  },
  trial(
    'trial-qtdata-lite',
    '测评量潮数据 Lite',
    '试用 lite.data.cloud.quanttide.com，帮我们发现它有什么用。',
    '量潮数据',
    'lite.data.cloud.quanttide.com',
    '仓内 README 与 CHANGELOG',
    '首页 → 数据功能页 → 返回',
  ),
  trial(
    'trial-qtclass-lite',
    '测评量潮课堂 Lite',
    '试用 lite.class.quanttide.com，帮我们发现它有什么用。',
    '量潮课堂',
    'lite.class.quanttide.com',
    '课程三页签结构与仓内 README',
    '首页 → 课程主页 → 课时页 → 返回',
  ),
  trial(
    'trial-qtcloud-lite',
    '测评量潮云 Lite',
    '试用 lite.cloud.quanttide.com，帮我们发现它有什么用。',
    '量潮云',
    'lite.cloud.quanttide.com',
    '功能列表与仓内 README',
    '首页 → 功能详情 → 返回',
  ),
  trial(
    'trial-qtconsult-lite',
    '测评量潮咨询 Lite',
    '试用 lite.consult.cloud.quanttide.com，帮我们发现它有什么用。',
    '量潮咨询',
    'lite.consult.cloud.quanttide.com',
    '咨询方案清单与仓内 README',
    '首页 → 方案详情 → 返回',
  ),
]
