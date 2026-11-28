import { TASKS } from './models/task'
import './App.css'

// 单页清单：可接任务黄页快照——无导航、无配置，执行方看有什么可接、怎么报名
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
      </main>
      <footer className="liteFooter">量潮众包 Lite</footer>
    </div>
  )
}

export default App
