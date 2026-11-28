import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import App from './App'

// 冒烟：品牌、可接任务与报名引导必须渲染；后台内部数据不得出现在公开层
describe('可接任务清单渲染', () => {
  it('品牌', () => {
    render(<App />)
    expect(screen.getAllByText(/量潮众包 Lite/).length).toBeGreaterThan(0)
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
    expect(screen.getByText(/记报酬——1000 元代金券/)).toBeInTheDocument()
    expect(screen.getByText(/三条有一条不成立/)).toBeInTheDocument()
  })

  it('类别表渲染且状态标签可读', () => {
    render(<App />)
    expect(screen.getByText('测评报告')).toBeInTheDocument()
    expect(screen.getByText('站点 / 产品')).toBeInTheDocument()
    expect(screen.getByText('待建')).toBeInTheDocument()
  })

  it('模板区不泄后台内部字段', () => {
    render(<App />)
    // 验收准则、执行方、结算金额等内部数据不出现在公开层
    expect(screen.queryByText(/推广数据完整/)).toBeNull()
    expect(screen.queryByText(/888/)).toBeNull()
    expect(screen.queryByText(/张三/)).toBeNull()
  })
})

afterEach(cleanup)
