// 模板/类别契约：类别的固定方法——公开层固化每类任务怎么写。
// 事实源 data/profile/quanttide-tech/categories/*.md，这里是静态副本；页面只认本形状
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

export const CATEGORIES: Category[] = [
  {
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
  },
  {
    name: '作品发行',
    object: '已获授权的作品',
    status: 'open',
    intro: ['通过真实平台操作验证作品卖点与读者反馈，而非仅提交推广方案。'],
    method: [
      '核对授权、作品现状与数据基线，存档改动前页面。',
      '提炼卖点，准备至少两种可比较的推广切口，组织陌生读者测试。',
      '在授权范围内实际优化作品展示并发布推广内容，记录执行证据和反馈。',
      '复盘数据及平台限制，交还临时权限。',
    ],
    output: ['实际发行动作、推广成品及可核验的执行记录。'],
  },
  {
    name: '提案',
    object: '使用中卡住、还没进仓的问题',
    status: 'open',
    intro: [
      '仓库的账不是从「我有个想法」开始，是从一条被受理的提案开始。本类只做这一段：把用出来的问题写成 Issue，并被维护者受理。没有改动，没有 commit。',
      '受理才算提案成立——自己开一条没人认的票，等于没提。受理之后的改动归「从用户到贡献者」。',
    ],
    method: [
      '走一遍并记下卡点——照主路径走到底，记清「我在哪一步想干什么、它没让我干成」。落到具体页面与步骤，不写「建议优化体验」。',
      '查重——列出目标仓里全部 Issue（含已关闭的）与对应端 ROADMAP／TODO，说明为什么不重复，并避开已写明等定型或明确不做的方向。',
      '开 Issue 并等受理——标题带 scope 前缀，正文三件：现象、期望、验收。维护者明确回复认可，或加上 enhancement、good first issue 一类标签，且未被标 duplicate、invalid、wontfix、未被关闭，才算受理。',
    ],
    output: [
      '一条已受理的 Issue：链接，加受理凭据（维护者回复或标签）。',
      '只提了没受理是没成；受理了但把三件事塞进一条也不算——一条只提一件事。',
    ],
  },
  {
    name: '从用户到贡献者',
    object: '已有一条被受理的 Issue、还没提交过改动的人',
    status: 'open',
    intro: [
      '本类不看产出多少，只看一个已受理的 Issue 有没有变成他名下的合并。路径全程在 GitHub 上，痕迹自己留下，不用另外写说明。',
      '起点是一条已被维护者受理的 Issue，走查与查重归「提案」，本类不重复。',
    ],
    method: [
      '承接一条已受理的 Issue——拿维护者已经认了的那条，确认范围与验收；写得含糊就回 Issue 里问清，不先动手。',
      '开 PR——在受理的那条 Issue 上改代码，PR 标题带 Issue 号，描述写清改了什么、动了哪些路径；一次只做一件事，评审意见在同一 PR 内改完再合。',
      '拿到被验收的 commit——PR 经评审合并，记下合并后的 commit 号，commit 上是他的名字。',
    ],
    output: [
      '一个被关闭的 Issue、一个已合并的 PR、一个带他署名的 commit 号。',
      '三者缺一不算完成：Issue 没受理就动手是抢跑，只提 PR 不指 Issue 是无据，合了但 commit 里没有他的名字是没成。',
    ],
  },
]

export const CATEGORY_STATUS: Record<Category['status'], string> = {
  open: '开放',
  draft: '待建',
}

export function categoryStatusLabel(status: Category['status']): string {
  return CATEGORY_STATUS[status] ?? status
}
