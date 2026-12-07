// 任务契约：列表页放摘要与两把尺，详情页放结构化任务详情——详情按字段渲染，不落原始 Markdown。
// 静态载荷：provider 未接通期间的公开层副本（源 src/provider/data/crowd.json，内部字段不迁入）
// + 标准化小任务（试用）。页面只认本形状；provider 数据 API 接通后换数据源，页面不动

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
  // 试用任务的结构化详情
  detail: TaskDetail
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
  {
    id: 'novel-distribution',
    title: '小说发行工作室',
    description: '对一部获授权的连载小说做真实发行推广，跑通展示优化、推广发布与反馈复盘。',
    tags: { requirement: 'semi', acceptance: 'semi' },
    detail: {
      business: '小说发行',
      category: '发行',
      status: '待认领',
      background:
        '对已获作者授权的晋江连载小说开展真实发行推广。工作室不创作正文，目标是让陌生读者愿意点开作品并继续阅读，跑通作品展示优化、推广发布与反馈复盘的闭环。',
      content: [
        '核对作品与授权素材，存档作品页和数据基线；明确渠道负责人及交接安排。',
        '提炼作品类型、差异化卖点、人物魅力与阅读吸引力，准备至少两个可比较的切口；封面缩小后仍能辨识类型。',
        '在晋江实际完成至少一项获授权的作品页优化（文案、封面或试读展示等），核对发布结果；正文与设定修改须经作者确认。',
        '在授权小红书账号实际发布至少一条面向陌生读者的推广内容，记录发布链接和反馈。',
        '组织至少五名未接触作品的读者测试物料，记录其对类型与卖点的理解；每周复盘阅读、收藏及评论等实际可获取的数据。',
        '汇总执行证据与复盘，任务结束交还权限；可选整理可复用物料及发行摩擦清单。',
      ],
      inputs: [
        '作品链接、已发布正文及授权素材，由负责人在启动时提供。',
        '晋江及小红书任务期授权，由负责人单独交付。',
        '启动前确认交付日期、数据基线及预警阈值、分工轮换、跨部门接口和交付位置。',
      ],
      deliverable:
        '晋江作品页实际更新记录、小红书推广成品及可访问链接、陌生读者测试记录、执行截图与复盘纪要；提交至启动时确认的交付位置。',
      acceptance: [
        '晋江至少一项发行动作实际发布，后台记录与作品页一致。',
        '小红书至少一条推广内容实际发布，链接可访问且发布后 24 小时内未删除。',
        '至少五名陌生读者参与测试，其中至少三人能准确概括作品类型并说出吸引自己的卖点。',
        '提供改动前后截图、发布链接、测试记录和复盘记录。',
        '全程符合平台规则及授权范围，素材原创或已授权。',
      ],
      notes: [
        '不刷量、不买榜、不虚假宣传、不违规引流；不泄露作者身份，不擅自转载正文或大段剧透。',
        '作者保留正文、设定、账号处置、预算及重大宣传口径决策权；工作室在已确认口径和授权范围内自主发布并留痕。',
        '不强制催稿、不承诺未确认的更新节奏；不修改账号密码或绑定信息，不删除原有内容。',
        '发生平台异常立即暂停并报告；舆论争议 24 小时内报告。成员退出须完成交接。',
        '不以排名、收藏增量或主观社媒反馈作为通过条件；数据只用于复盘，不公开内部数据。',
      ],
    },
  },
  {
    id: 'proposal-qtclass-site',
    title: '给量潮课堂 Site 提一个 Issue',
    description: '走一遍 class.quanttide.com，在 qtclass 仓提一个不重复的 Issue 并拿到受理。',
    tags: { requirement: 'semi', acceptance: 'semi' },
    detail: {
      business: '量潮课堂',
      category: '提案',
      status: '待认领',
      background:
        '量潮课堂 Site（class.quanttide.com）是招生门面，v0.2.0 已上线：首页、课堂页三个班招生卡片、班级详情、实践页介绍。但 quanttide/qtclass 仓里目前没有一条 Site 的 Issue——这条线还没有人从「用」走到「提」。本单只做第一段：以用户身份提一个 Issue，并被维护者受理。',
      content: [
        '打开 class.quanttide.com 走一遍：首页 → 课堂 /classroom → 任选一个班级详情 → 实践 /practice → 返回，记下在哪一步看出问题或缺东西。',
        '在 quanttide/qtclass 开一个 Issue，标题带 scope 前缀（feat(site): 或 bug(site):），正文写清三件：现象（在哪一步、看到什么）、期望（要改成什么）、验收（怎么判断改好了）。',
        '去重：先列出仓里全部 Issue（含已关闭的 #3），说明为什么不重复；再对照 src/site/ROADMAP.md 与 src/site/TODO.md，不提已写明等定型的部分（报名与询价在线化、B/G 线索表单）。',
      ],
      inputs: [
        '站点：class.quanttide.com（公开可访问，无需账号）',
        '仓库：github.com/quanttide/qtclass',
        '对照材料：src/site/ROADMAP.md、src/site/TODO.md、仓内全部 Issue 列表',
        '自理：浏览器与截图工具',
      ],
      deliverable: '一个 Issue 链接，开在 quanttide/qtclass，且已被维护者受理。',
      acceptance: [
        'Issue 开在 quanttide/qtclass，标题带 (site) scope 前缀',
        '正文含三件：现象、期望、验收，各自落到具体页面与步骤',
        '写明检索过的关键词与对照过的已有 Issue 编号（含已关闭的），据此说明不重复',
        '维护者明确回复认可，或加上 enhancement、good first issue 一类标签',
        '未被标记 duplicate、invalid、wontfix，且未被关闭',
      ],
      notes: [
        '一条 Issue 只提一件事；把三件事写进一条等于没提。',
        '不提已写明等定型的：报名与询价的在线化、B/G 线索表单。',
        '收「我在哪一步想干什么、它没让我干成」，不收「建议优化体验」这类无据表述。',
        '本单只到 Issue 被受理为止；开 PR 与合并后拿到 commit 是「从用户到贡献者」那一段。',
      ],
    },
  },
  {
    id: 'proposal-qtclass-lite',
    title: '给量潮课堂 Lite 提一个 Issue',
    description: '走一遍 lite.class.quanttide.com，在 qtclass 仓提一个不重复的 Issue 并拿到受理。',
    tags: { requirement: 'semi', acceptance: 'semi' },
    detail: {
      business: '量潮课堂',
      category: '提案',
      status: '待认领',
      background:
        '量潮课堂 Lite（lite.class.quanttide.com）是学员面，现在处在静态探针阶段：实践侧货架已清空，19 篇旧任务书下线后待回填，课堂侧 v0.3.5 已发布。仓里已有两条 Lite 的 Issue（#1 数据模型讨论、#2 UI 细节），说明这条线已经开始收账，但还缺从「用」这边提出来的问题。本单只做第一段：以用户身份提一个 Issue，并被维护者受理。',
      content: [
        '打开 lite.class.quanttide.com 走一遍：理论页（四段课程主页）→ 实践页 → 反馈页 → 返回，记下在哪一步看出问题或缺东西。',
        '在 quanttide/qtclass 开一个 Issue，标题带 scope 前缀（feat(lite): 或 bug(lite):），正文写清三件：现象（在哪一步、看到什么）、期望（要改成什么）、验收（怎么判断改好了）。',
        '去重：先列出仓里全部 Issue（含已关闭的 #3），说明为什么不重复。特别注意 #1 已在讨论数据模型，#2 已列了卡片骨架、列表间距、字号下限与无障碍适配三处，这些点不要再提一遍。',
        '对照 src/lite/ROADMAP.md，不提已写明等契约的部分：登录、提交通道、任务列表、状态机投影、AI 即时判定。',
      ],
      inputs: [
        '站点：lite.class.quanttide.com（公开可访问，无需账号）',
        '仓库：github.com/quanttide/qtclass',
        '对照材料：src/lite/ROADMAP.md、仓内全部 Issue 列表',
        '自理：浏览器、截图工具、窄屏与 200% 字体放大的走查',
      ],
      deliverable: '一个 Issue 链接，开在 quanttide/qtclass，且已被维护者受理。',
      acceptance: [
        'Issue 开在 quanttide/qtclass，标题带 (lite) scope 前缀',
        '正文含三件：现象、期望、验收，各自落到具体页面与步骤',
        '写明检索过的关键词与对照过的已有 Issue 编号（含已关闭的），并说明与 #1、#2 已列内容不重合',
        '维护者明确回复认可，或加上 enhancement、good first issue 一类标签',
        '未被标记 duplicate、invalid、wontfix，且未被关闭',
      ],
      notes: [
        '一条 Issue 只提一件事；把三件事写进一条等于没提。',
        '货架清空是当前现状，不是 bug——「实践页没任务可做」不算问题，别提。',
        '收「我在哪一步想干什么、它没让我干成」，不收「建议优化体验」这类无据表述。',
        '本单只到 Issue 被受理为止；开 PR 与合并后拿到 commit 是「从用户到贡献者」那一段。',
      ],
    },
  },
]
