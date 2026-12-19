// 路由路径与链接地址的唯一来源
export const ROUTE_PATHS = {
  taskList: '/',
  template: '/template',
  taskItem: '/tasks/:slug',
} as const

// 底部导航两个页签（顺序即导航顺序：任务清单、模板）
export const TABS = [
  { path: ROUTE_PATHS.taskList, label: '任务清单', icon: 'list' },
  { path: ROUTE_PATHS.template, label: '模板', icon: 'template' },
] as const

export type TabIcon = (typeof TABS)[number]['icon']

// 页签根路径显示底部导航；任务详情为压入页，按微信惯例隐藏页签
export function isTabPath(pathname: string): boolean {
  return pathname === ROUTE_PATHS.taskList || pathname === ROUTE_PATHS.template
}

export function taskPath(slug: string): string {
  return `/tasks/${slug}`
}
