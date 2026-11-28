import { useState } from 'react'
import {
  ACCEPTANCES,
  REQUIREMENTS,
  TASKS,
  acceptanceLabel,
  requirementLabel,
  type AcceptanceFilter,
  type RequirementFilter,
} from './models/task'
import { CATEGORIES, GATES, METHOD, categoryStatusLabel } from './models/template'
import './App.css'

// 单页清单：可接任务黄页快照（两把尺筛选 + 卡片标注）+ 模板/类别（这类任务的一般方法固定在此）
function App() {
  const [requirement, setRequirement] = useState<RequirementFilter>('all')
  const [acceptance, setAcceptance] = useState<AcceptanceFilter>('all')

  const tasks = TASKS.filter(
    (task) =>
      (requirement === 'all' || task.tags.requirement === requirement) &&
      (acceptance === 'all' || task.tags.acceptance === acceptance),
  )

  return (
    <div className="liteApp">
      <header className="liteHeader">
        <span className="liteBrand">量潮众包云 Lite</span>
      </header>
      <main className="liteMain">
        <p className="liteLead">
          当前可接任务——量潮自营发单、统一验收、按标准结算。任务由量潮发布，按报名引导接单。
        </p>

        <div className="filterBar">
          <div className="filterRow" role="group" aria-label="需求的精确程度">
            <span className="filterLabel">需求：</span>
            <div className="filterSegs">
              <button
                type="button"
                className={`filterSeg${requirement === 'all' ? ' active' : ''}`}
                aria-pressed={requirement === 'all'}
                onClick={() => setRequirement('all')}
              >
                全部
              </button>
              {REQUIREMENTS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={`filterSeg${requirement === item.value ? ' active' : ''}`}
                  aria-pressed={requirement === item.value}
                  onClick={() => setRequirement(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="filterRow" role="group" aria-label="验收标准的开放程度">
            <span className="filterLabel">验收：</span>
            <div className="filterSegs">
              <button
                type="button"
                className={`filterSeg${acceptance === 'all' ? ' active' : ''}`}
                aria-pressed={acceptance === 'all'}
                onClick={() => setAcceptance('all')}
              >
                全部
              </button>
              {ACCEPTANCES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={`filterSeg${acceptance === item.value ? ' active' : ''}`}
                  aria-pressed={acceptance === item.value}
                  onClick={() => setAcceptance(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {TASKS.length === 0 && <p className="liteEmpty">当前暂无可接任务。</p>}
        {TASKS.length > 0 && tasks.length === 0 && (
          <p className="liteEmpty">没有符合筛选条件的任务。</p>
        )}
        {tasks.map((task) => {
          const tags = [
            task.tags.requirement ? `需求：${requirementLabel(task.tags.requirement)}` : null,
            task.tags.acceptance ? `验收：${acceptanceLabel(task.tags.acceptance)}` : null,
          ].filter(Boolean)
          return (
            <article key={task.id} className="taskCard">
              <h2>{task.title}</h2>
              <p className="taskDesc">{task.description}</p>
              <p className="taskMeta">结算：{task.reward}</p>
              <p className="taskMeta">报名：{task.applyGuide}</p>
              {tags.length > 0 && <p className="taskTags">{tags.join(' · ')}</p>}
            </article>
          )
        })}

        <section className="methodSection" aria-labelledby="methodTitle">
          <h2 id="methodTitle" className="sectionTitle">
            任务模板 · 一般方法
          </h2>
          <p className="methodLead">这类任务怎么写，六步固定下来；换对象不换方法。</p>
          <ol className="methodSteps">
            {METHOD.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>

          <h3 className="subTitle">成立判据</h3>
          <ul className="gateList">
            {GATES.map((gate) => (
              <li key={gate}>{gate}</li>
            ))}
          </ul>
          <p className="methodNote">三条有一条不成立 → 退回重写，不上架。</p>

          <h3 className="subTitle">类别</h3>
          <ul className="categoryList">
            {CATEGORIES.map((category) => (
              <li key={category.name} className="categoryRow">
                <span className="categoryName">{category.name}</span>
                <span className="categoryTarget">{category.target}</span>
                <span className={`categoryStatus ${category.status}`}>
                  {categoryStatusLabel(category.status)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer className="liteFooter">量潮众包云 Lite</footer>
    </div>
  )
}

export default App
