// 从众包档案（data/profile）生成 lite 的静态载荷（任务契约以 qtclass 为准：slug + detail）。
// 事实源是档案：frontmatter 定元数据与两把尺，正文章节定任务详情。本脚本只做搬运，
// 不发明内容；页面侧（models/）只留类型与枚举，不再手写任务与类别。
//
// 用法：
//   node scripts/sync-profile.mjs                      # 默认读 ../../data/profile（域层档案仓）
//   node scripts/sync-profile.mjs --profile <path>     # 指定档案仓路径
//   node scripts/sync-profile.mjs --check              # 只校验：生成结果与仓内文件不一致时非零退出
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')
const outDir = join(root, 'src/lite/src/data')

const args = process.argv.slice(2)
const check = args.includes('--check')
const profileArg = args.indexOf('--profile')
const profileDir = resolve(
  root,
  profileArg >= 0 ? args[profileArg + 1] : '../../data/profile',
)

const SOURCE = join(profileDir, 'quanttide-tech')

// 两把尺取值：与 models/task.ts 的枚举同源，这里是生成侧的唯一入口
const REQUIREMENTS = new Set(['fuzzy', 'semi', 'precise'])
const ACCEPTANCES = new Set(['closed', 'semi', 'open'])
const CATEGORY_STATUS = new Set(['open', 'draft'])

function fail(msg) {
  console.error(`sync-profile: ${msg}`)
  process.exit(1)
}

function parseArchive(file) {
  if (!existsSync(file)) fail(`档案不存在：${file}`)
  const raw = readFileSync(file, 'utf-8')
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  if (!m) fail(`缺 frontmatter：${file}`)

  const meta = {}
  for (const line of m[1].split('\n')) {
    if (!line.trim()) continue
    const at = line.indexOf(':')
    if (at < 0) fail(`frontmatter 行无法解析：${file} → ${line}`)
    meta[line.slice(0, at).trim()] = line.slice(at + 1).trim()
  }

  // 正文按二级标题切节：## 任务背景 / ## 任务内容 ...
  const body = m[2]
  const title = (body.match(/^# (.+)$/m) || [])[1] || ''
  const sections = {}
  for (const chunk of body.split(/^## /m).slice(1)) {
    const nl = chunk.indexOf('\n')
    sections[chunk.slice(0, nl).trim()] = chunk.slice(nl + 1).trim()
  }
  return { title, meta, sections, file }
}

// 档案里用 Markdown 排版（加粗、行内代码、链接），lite 是纯文本渲染：去掉标记只留字
function plain(text) {
  return text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim()
}

// 只取列表项（有序或无序），跳过小节引导句——引导句不是步骤
function items(section) {
  return section
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => /^(\d+\.|[-*])\s+/.test(line))
    .map((line) =>
      plain(line.replace(/^-\s*\[[ x]\]\s*/, '').replace(/^\d+\.\s*/, '').replace(/^[-*]\s+/, '')),
    )
}

// 段落：整节按空行切，去掉标记
function paragraphs(section) {
  return section
    .split(/\n\s*\n/)
    .map((para) => plain(para.replace(/\n/g, ' ')))
    .filter(Boolean)
}

function required(meta, key, file) {
  const value = meta[key]
  if (!value) fail(`frontmatter 缺 ${key}：${file}`)
  return value
}

function tasks() {
  const dir = join(SOURCE, 'tasks')
  const list = []
  for (const name of readdirSync(dir).filter((f) => f.endsWith('.md')).sort()) {
    const { title, meta, sections, file } = parseArchive(join(dir, name))
    const id = name.replace(/\.md$/, '')
    if (meta.published !== 'true') continue

    const requirement = required(meta, 'requirement', file)
    const acceptance = required(meta, 'acceptance', file)
    if (!REQUIREMENTS.has(requirement)) fail(`requirement 取值非法：${file} → ${requirement}`)
    if (!ACCEPTANCES.has(acceptance)) fail(`acceptance 取值非法：${file} → ${acceptance}`)

    const background = paragraphs(sections['任务背景'] || '').join('\n')
    if (!background) fail(`缺 任务背景：${file}`)

    list.push({
      slug: id,
      title,
      // 列表页摘要：档案写了 summary 就用它，没写回退任务背景第一句
      description: plain(meta.summary || '') || background.split('。')[0] + '。',
      tags: { requirement, acceptance },
      detail: {
        business: required(meta, 'business', file),
        category: required(meta, 'category', file),
        status: required(meta, 'status', file),
        background,
        content: items(sections['任务内容'] || ''),
        inputs: items(sections['任务输入'] || ''),
        deliverable: paragraphs(sections['交付物'] || '').join('\n'),
        acceptance: items(sections['验收'] || ''),
        notes: items(sections['其他'] || ''),
      },
    })
  }
  return list
}

function categories() {
  const dir = join(SOURCE, 'categories')
  const list = []
  for (const name of readdirSync(dir).filter((f) => f.endsWith('.md')).sort()) {
    const { title, meta, sections, file } = parseArchive(join(dir, name))
    if (meta.published !== 'true') continue
    const status = required(meta, 'status', file)
    if (!CATEGORY_STATUS.has(status)) fail(`类别 status 取值非法：${file} → ${status}`)
    list.push({
      // 显示名取档案标题（如「网站测评」），frontmatter category 是类别词（如「测评」）
      name: title,
      object: required(meta, 'object', file),
      status,
      intro: paragraphs(sections['类别说明'] || ''),
      method: items(sections['固定方法'] || ''),
      output: paragraphs(sections['产出'] || ''),
    })
  }
  return list
}

const payloads = {
  'tasks.json': tasks(),
  'categories.json': categories(),
}

if (check) {
  let drift = 0
  for (const [file, data] of Object.entries(payloads)) {
    const path = join(outDir, file)
    const expected = `${JSON.stringify(data, null, 2)}\n`
    const actual = existsSync(path) ? readFileSync(path, 'utf-8') : ''
    if (actual !== expected) {
      console.error(`sync-profile: ${file} 与档案不一致，请运行 npm run sync`)
      drift++
    }
  }
  if (drift > 0) process.exit(1)
  console.log('sync-profile: 与档案一致')
} else {
  mkdirSync(outDir, { recursive: true })
  for (const [file, data] of Object.entries(payloads)) {
    writeFileSync(join(outDir, file), `${JSON.stringify(data, null, 2)}\n`, 'utf-8')
  }
  console.log(
    `sync-profile: 写入 ${payloads['tasks.json'].length} 本任务、${payloads['categories.json'].length} 个类别`,
  )
}
