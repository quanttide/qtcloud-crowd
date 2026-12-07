import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import App from './App'
import { ACCEPTANCES, REQUIREMENTS } from './models/task'

// 清单页压入详情后，下一条用例从根路径起步
afterEach(() => {
  cleanup()
  window.history.pushState({}, '', '/')
})

describe('任务清单', () => {
  it('品牌', () => {
    render(<App />)
    expect(screen.getAllByText(/量潮众包云 Lite/).length).toBeGreaterThan(0)
  })

  it('模板数据（渠道推广）不在清单里', () => {
    render(<App />)
    expect(screen.queryByText('渠道推广任务')).toBeNull()
    expect(screen.queryByText(/按量潮标准结算/)).toBeNull()
    expect(screen.queryByText(/联系量潮运营报名/)).toBeNull()
  })

  it('四本试用任务进清单', () => {
    render(<App />)
    expect(screen.getAllByText(/帮我们发现它有什么用/)).toHaveLength(4)
    expect(screen.getByText('测评量潮咨询 Lite')).toBeInTheDocument()
  })

  it('新增两本提案任务进清单', () => {
    render(<App />)
    expect(screen.queryByText('小说发行工作室')).toBeNull()
    expect(screen.getByText('给量潮课堂 Site 提一个 Issue')).toBeInTheDocument()
    expect(screen.getByText('给量潮课堂 Lite 提一个 Issue')).toBeInTheDocument()
  })

  it('后台内部数据不进公开层', () => {
    render(<App />)
    expect(screen.queryByText('撰写季度财报摘要')).toBeNull()
    expect(screen.queryByText('校对英文翻译稿')).toBeNull()
    expect(screen.queryByText(/推广数据完整/)).toBeNull()
  })

  it('卡片标注两把尺（四条均为精确 / 封闭）', () => {
    render(<App />)
    expect(screen.getAllByText(/需求：精确/)).toHaveLength(4)
    expect(screen.getAllByText(/验收：封闭/)).toHaveLength(4)
  })

  it('底部只有两个页签：任务清单、模板', () => {
    render(<App />)
    const nav = screen.getByRole('navigation', { name: '底部导航' })
    expect(within(nav).getAllByRole('link')).toHaveLength(2)
    expect(within(nav).getByRole('link', { name: /任务清单/ })).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: /模板/ })).toBeInTheDocument()
  })
})

describe('任务详情', () => {
  function openQtdata() {
    render(<App />)
    fireEvent.click(screen.getByRole('link', { name: '任务详情：测评量潮数据 Lite' }))
  }

  it('点卡片进详情，按档案结构渲染六个章节', () => {
    openQtdata()
    expect(
      screen.getByRole('heading', { level: 1, name: '测评量潮数据 Lite' }),
    ).toBeInTheDocument()
    for (const heading of ['任务背景', '任务内容', '任务输入', '交付物', '验收', '其他']) {
      expect(screen.getByRole('heading', { level: 2, name: heading })).toBeInTheDocument()
    }
    expect(screen.getByText(/业务：量潮数据 · 类别：测评/)).toBeInTheDocument()
    expect(screen.getByText('待认领')).toBeInTheDocument()
    expect(screen.getByText(/首页 → 数据功能页 → 返回/)).toBeInTheDocument()
    expect(screen.getByText(/它做到了 \/ 没做到 Y/)).toBeInTheDocument()
  })

  it('详情不含代金券与 Issue', () => {
    openQtdata()
    expect(screen.queryByText(/代金券/)).toBeNull()
    expect(screen.queryByText(/Issue/)).toBeNull()
  })

  it('详情为压入页，隐藏底部页签', () => {
    openQtdata()
    expect(screen.queryByRole('navigation', { name: '底部导航' })).toBeNull()
    expect(screen.getByRole('link', { name: '← 任务清单' })).toBeInTheDocument()
  })

  it('不存在的任务给空态', () => {
    window.history.pushState({}, '', '/tasks/nope')
    render(<App />)
    expect(screen.getByText('任务不存在或已下架。')).toBeInTheDocument()
  })
})

describe('模板页', () => {
  function openTemplate() {
    render(<App />)
    fireEvent.click(screen.getByRole('link', { name: /模板/ }))
  }

  it('类别说明与固定方法渲染', () => {
    openTemplate()
    expect(screen.getByRole('heading', { level: 2, name: '任务模板' })).toBeInTheDocument()
    expect(screen.getByText('网站测评')).toBeInTheDocument()
    expect(screen.getByText(/对象：已上线的量潮业务平台 Lite 站/)).toBeInTheDocument()
    expect(screen.getByText(/走一遍——照主路径/)).toBeInTheDocument()
    expect(screen.getByText(/发现——回答三问/)).toBeInTheDocument()
  })

  it('三个已上架的类别渲染，作品发行不上架', () => {
    openTemplate()
    for (const name of ['网站测评', '提案', '从用户到贡献者']) {
      expect(screen.getByRole('heading', { level: 3, name })).toBeInTheDocument()
    }
    expect(screen.getByText(/受理才算提案成立/)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 3, name: '作品发行' })).toBeNull()
    expect(screen.getByText(/只提 PR 不指 Issue 是无据/)).toBeInTheDocument()
  })

  it('产出渲染，旧六步法与代金券不再出现', () => {
    openTemplate()
    expect(screen.getByText(/一份试用记录：走查路径、卡点清单、发现清单/)).toBeInTheDocument()
    expect(screen.queryByText(/立题——一句话写清对象与目标/)).toBeNull()
    expect(screen.queryByText(/成立判据/)).toBeNull()
    expect(screen.queryByText(/记报酬/)).toBeNull()
    expect(screen.queryByText(/代金券/)).toBeNull()
  })
})

describe('两把尺', () => {
  it('枚举与显示名', () => {
    expect(REQUIREMENTS.map((r) => r.value)).toEqual(['fuzzy', 'semi', 'precise'])
    expect(REQUIREMENTS.map((r) => r.label)).toEqual(['模糊', '半精确', '精确'])
    expect(ACCEPTANCES.map((a) => a.value)).toEqual(['closed', 'semi', 'open'])
    expect(ACCEPTANCES.map((a) => a.label)).toEqual(['封闭', '半开放', '开放'])
  })

  it('两排选项常驻可见（无弹层），选中态行内回显', () => {
    render(<App />)
    expect(screen.queryByRole('dialog')).toBeNull()
    for (const label of ['模糊', '半精确', '封闭', '半开放']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument()
    }

    fireEvent.click(screen.getByRole('button', { name: '精确' }))
    const row = screen.getByRole('group', { name: '需求的精确程度' })
    expect(within(row).getByRole('button', { name: '精确' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(within(row).getByRole('button', { name: '全部' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('筛掉不匹配的任务，无交集时给空态', () => {
    render(<App />)
    expect(screen.getAllByText(/测评量潮/)).toHaveLength(4)
    // 四条均为 精确 / 封闭：筛模糊或开放都无交集
    fireEvent.click(screen.getByRole('button', { name: '模糊' }))
    expect(screen.queryByText('测评量潮数据 Lite')).toBeNull()
    expect(screen.getByText('没有符合筛选条件的任务。')).toBeInTheDocument()

    const reqRow = screen.getByRole('group', { name: '需求的精确程度' })
    fireEvent.click(within(reqRow).getByRole('button', { name: '全部' }))
    expect(screen.getAllByText(/测评量潮/)).toHaveLength(4)

    const accRow = screen.getByRole('group', { name: '验收标准的开放程度' })
    fireEvent.click(within(accRow).getByRole('button', { name: '开放' }))
    expect(screen.getByText('没有符合筛选条件的任务。')).toBeInTheDocument()

    fireEvent.click(within(accRow).getByRole('button', { name: '全部' }))
    expect(screen.getAllByText(/测评量潮/)).toHaveLength(4)
  })
})
