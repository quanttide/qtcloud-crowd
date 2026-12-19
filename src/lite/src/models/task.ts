// 任务契约：列表页放摘要与两把尺，详情页放结构化任务详情——详情按字段渲染，不落原始 Markdown。
// 数据由 scripts/sync-profile.mjs 从众包档案（data/profile/quanttide-tech/tasks/*.md）生成到
// data/tasks.json，本文件只留形状与枚举；任务内容一律不在页面侧手写，防档案与页面漂移。
// provider 数据 API 接通后换数据源（GET /api/tasks?status=published），页面不动。
import tasksData from '../data/tasks.json'

// 详情页结构：档案 frontmatter 与章节的结构化副本，一个字段对应档案一处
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
  slug: string
  title: string
  // 列表页一行摘要（档案 frontmatter 的 summary）
  description: string
  // 两把尺：需求的精确程度 × 验收标准的开放程度——筛选器与卡片共用（自 qtclass-lite 转入）
  tags: TaskTags
  // 结构化的任务详情
  detail: TaskDetail
}

// 两把尺：取值与显示名——筛选器与卡片共用的单一事实源。
// 取值本身由档案 frontmatter 决定，这里是允许集与中文显示名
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

// 静态载荷：生成自档案，只收 published: true 的任务
export const TASKS: Task[] = tasksData as Task[]
