// 模板/类别契约：标准化小任务的「一般方法」与类别表——公开层固化这类任务怎么写。
// 事实源 data/profile/standardized-small-task.md，这里是静态副本；页面只认本形状
export interface Category {
  name: string
  target: string
  status: 'open' | 'draft'
}

// 一般方法六步：对象可换、目标不换——换个人照做，产出结构一致
export const METHOD: string[] = [
  '立题——一句话写清对象与目标；对象可替换、目标不换。',
  '定输入——列出接单人必须拿到的材料；没给的写明「素材自理」。',
  '走步骤——拆成 3–7 步固定顺序，每步落一个可核对的产出。',
  '出交付——固定格式、固定字段或字数、固定去处（仓库路径或 Issue）。',
  '对验收——写成可勾选清单，每条只判「做到 / 没做到」。',
  '记报酬——1000 元代金券，或自报价协商。',
]

// 成立判据：三条有一条不成立即退回重写，不上架
export const GATES: string[] = [
  '换个人照步骤做，产出结构一致',
  '验收清单可机械判定，无需口头解释',
  '交付物去处明确到仓库路径或 Issue',
]

// 类别 = 本模板的实例：同一套方法换对象即成一个新类别；类别名用任务本身的名词
export const CATEGORIES: Category[] = [
  { name: '测评报告', target: '业务平台 Lite（qtdata / qtclass / qtcloud / qtconsult）', status: 'open' },
]

export const CATEGORY_STATUS: Record<Category['status'], string> = {
  open: '已开放',
  draft: '待建',
}

export function categoryStatusLabel(status: Category['status']): string {
  return CATEGORY_STATUS[status] ?? status
}
