import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import App from './App'
import { ACCEPTANCES, REQUIREMENTS } from './models/task'

// 冒烟：品牌、可接任务与报名引导必须渲染；后台内部数据不得出现在公开层
describe('可接任务清单渲染', () => {
  it('品牌', () => {
    render(<App />)
    expect(screen.getAllByText(/量潮众包云 Lite/).length).toBeGreaterThan(0)
  })

  const published = ['渠道推广任务', /结算：按量潮标准结算/, /报名：联系量潮运营报名，提交渠道资源清单/]
  for (const text of published) {
    it(`公开字段 ${text}`, () => {
      render(<App />)
      expect(screen.getAllByText(text).length).toBeGreaterThan(0)
    })
  }

  it('后台内部数据不进公开层', () => {
    render(<App />)
    // 非 published 任务（reviewing / done）不出现
    expect(screen.queryByText('撰写季度财报摘要')).toBeNull()
    expect(screen.queryByText('校对英文翻译稿')).toBeNull()
    // published 任务的验收准则属内部字段，不出现
    expect(screen.queryByText(/推广数据完整/)).toBeNull()
  })

  it('试点任务用三角度测评口径（qtdata）', () => {
    render(<App />)
    expect(screen.getByText(/从技术实现、产品功能、市场推广三个角度测评 lite\.data\.cloud\.quanttide\.com/)).toBeInTheDocument()
    // 另三条仍是旧口径，待验收后铺开
    expect(screen.getAllByText(/四维打分与三问题一亮点/).length).toBe(3)
  })

  it('卡片标注两把尺', () => {
    render(<App />)
    expect(screen.getByText(/需求：模糊/)).toBeInTheDocument()
    expect(screen.getByText(/验收：半开放/)).toBeInTheDocument()
  })

  it('无导航与配置项', () => {
    render(<App />)
    expect(document.querySelectorAll('nav').length).toBe(0)
    expect(screen.queryByText(/设置|配置/)).toBeNull()
  })
})

// 模板/类别：这类任务的一般方法固定在公开层
describe('模板 · 一般方法', () => {
  it('六步方法与成立判据渲染', () => {
    render(<App />)
    expect(screen.getByText('任务模板 · 一般方法')).toBeInTheDocument()
    expect(screen.getByText(/立题——一句话写清对象与目标/)).toBeInTheDocument()
    expect(screen.getByText(/记报酬——10 元代金券/)).toBeInTheDocument()
    expect(screen.getByText(/三条有一条不成立/)).toBeInTheDocument()
  })

  it('类别表渲染且状态标签可读', () => {
    render(<App />)
    expect(screen.getByText('测评报告')).toBeInTheDocument()
    expect(screen.getByText(/业务平台 Lite/)).toBeInTheDocument()
    expect(screen.getByText('已开放')).toBeInTheDocument()
  })

  it('模板区不泄后台内部字段', () => {
    render(<App />)
    // 验收准则、执行方、结算金额等内部数据不出现在公开层
    expect(screen.queryByText(/推广数据完整/)).toBeNull()
    expect(screen.queryByText(/888/)).toBeNull()
    expect(screen.queryByText(/张三/)).toBeNull()
  })
})

// 两把尺（自 qtclass-lite 转入）：枚举、筛选与卡片标注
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
    // 渠道推广是 fuzzy/semi，四个测评任务是 precise/closed
    expect(screen.getByText('渠道推广任务')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '精确' }))
    expect(screen.queryByText('渠道推广任务')).toBeNull()
    // 精确任务仍在
    expect(screen.getByText('测评量潮数据 Lite')).toBeInTheDocument()
    expect(screen.queryByText('没有符合筛选条件的任务。')).toBeNull()

    // 精确 × 开放无交集 → 空态
    const accRow = screen.getByRole('group', { name: '验收标准的开放程度' })
    fireEvent.click(within(accRow).getByRole('button', { name: '开放' }))
    expect(screen.getByText('没有符合筛选条件的任务。')).toBeInTheDocument()

    // 两排都改回「全部」后应重新出现
    const reqRow = screen.getByRole('group', { name: '需求的精确程度' })
    fireEvent.click(within(reqRow).getByRole('button', { name: '全部' }))
    fireEvent.click(within(accRow).getByRole('button', { name: '全部' }))
    expect(screen.getByText('渠道推广任务')).toBeInTheDocument()
    expect(screen.getByText('测评量潮数据 Lite')).toBeInTheDocument()
  })
})

afterEach(cleanup)
