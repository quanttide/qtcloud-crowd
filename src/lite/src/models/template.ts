// 模板/类别契约：类别的固定方法——公开层固化每类任务怎么写。
// 数据由 scripts/sync-profile.mjs 从众包档案（data/profile/quanttide-tech/categories/*.md）
// 生成到 data/categories.json，本文件只留形状与状态显示名；不手写类别内容，防档案与页面漂移。
import categoriesData from '../data/categories.json'

export interface Category {
  name: string
  object: string
  status: 'open' | 'draft'
  // 类别说明（段落）
  intro: string[]
  // 固定方法（编号步骤）
  method: string[]
  // 产出（段落）
  output: string[]
}

// 静态载荷：生成自档案，只收 published: true 的类别
export const CATEGORIES: Category[] = categoriesData as Category[]

export const CATEGORY_STATUS: Record<Category['status'], string> = {
  open: '开放',
  draft: '待建',
}

export function categoryStatusLabel(status: Category['status']): string {
  return CATEGORY_STATUS[status] ?? status
}
