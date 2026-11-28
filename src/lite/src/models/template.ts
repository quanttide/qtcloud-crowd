// 模板/类别契约：网站测评类别的固定方法——公开层固化这类任务怎么写。
// 事实源 data/profile/quanttide-tech/categories/trial-website.md，这里是静态副本；页面只认本形状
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

export const CATEGORY: Category = {
  name: '网站测评',
  object: '已上线的量潮业务平台 Lite 站',
  status: 'open',
  intro: [
    '本类任务请体验者试用一个站，帮我们发现它有什么用。',
    '试用分两半：验证是底线——站能不能打开、路能不能走通、看不看得出给谁用；发现才是目的——对他本人有什么用、有没有他没料到的用法、他还想让它替自己干什么。我们从发现里知道该突出什么、该修什么、该往哪推。',
  ],
  method: [
    '走一遍——照主路径从首页走到最深一层再返回，记下每一步做了什么、在哪卡住。',
    '验证——三类问题分开记：打不开（技术）、走不通（功能）、说不清（看不出给谁用、能干嘛）。',
    '发现——回答三问：我拿它干成了什么？有没有我没料到有用的地方？我还想让它替我干什么？',
  ],
  output: [
    '一份试用记录：走查路径、卡点清单、发现清单。每条发现落到具体场景——我本来想做 X，它做到了 / 没做到 Y。不收「体验流畅」「设计美观」这类无据判断。',
  ],
}

export const CATEGORY_STATUS: Record<Category['status'], string> = {
  open: '开放',
  draft: '待建',
}

export function categoryStatusLabel(status: Category['status']): string {
  return CATEGORY_STATUS[status] ?? status
}
