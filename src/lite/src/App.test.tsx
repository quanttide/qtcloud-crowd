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

afterEach(cleanup)
