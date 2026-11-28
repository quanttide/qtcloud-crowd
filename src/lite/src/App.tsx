import { TASKS } from './models/task'
import { CATEGORIES, GATES, METHOD, categoryStatusLabel } from './models/template'
import './App.css'

// 单页清单：可接任务黄页快照 + 模板/类别（这类任务的一般方法固定在此）
function App() {
  return (
    <div className="liteApp">
      <header className="liteHeader">
        <span className="liteBrand">量潮众包 Lite</span>
      </header>
      <main className="liteMain">
        <p className="liteLead">
          当前可接任务——量潮自营发单、统一验收、按标准结算。任务由量潮发布，按报名引导接单。
        </p>
        {TASKS.length === 0 ? (
          <p className="liteEmpty">当前暂无可接任务。</p>
        ) : (
          <ul className="taskList">
            {TASKS.map((task) => (
              <li key={task.id} className="taskCard">
                <h2>{task.title}</h2>
                <p className="taskDesc">{task.description}</p>
                <p className="taskMeta">结算：{task.reward}</p>
                <p className="taskMeta">报名：{task.applyGuide}</p>
              </li>
            ))}
          </ul>
        )}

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
      <footer className="liteFooter">量潮众包 Lite</footer>
    </div>
  )
}

export default App
