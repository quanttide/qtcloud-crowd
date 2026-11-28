import { Link, useParams } from 'react-router-dom'
import { TASKS, acceptanceLabel, requirementLabel } from '../models/task'
import { ROUTE_PATHS } from '../routes'

// 任务详情页：按字段渲染档案结构——任务背景 / 任务内容 / 任务输入 / 交付物 / 验收 / 其他。
// 不落原始 Markdown，页面只认 models/task.ts 的 TaskDetail 形状
function TaskDetail() {
  const { id } = useParams()
  const task = TASKS.find((item) => item.id === id)

  if (!task) {
    return (
      <main>
        <p className="liteEmpty">任务不存在或已下架。</p>
        <Link to={ROUTE_PATHS.taskList} className="backLink">
          ← 任务清单
        </Link>
      </main>
    )
  }

  const detail = task.detail
  const tags = [
    task.tags.requirement ? `需求：${requirementLabel(task.tags.requirement)}` : null,
    task.tags.acceptance ? `验收：${acceptanceLabel(task.tags.acceptance)}` : null,
  ].filter(Boolean)

  return (
    <main>
      <Link to={ROUTE_PATHS.taskList} className="backLink">
        ← 任务清单
      </Link>

      <article className="detailCard">
        <div className="detailHead">
          <h1>{task.title}</h1>
          {detail && <span className="detailStatus">{detail.status}</span>}
        </div>

        {detail && (
          <p className="detailMetaRow">
            业务：{detail.business} · 类别：{detail.category}
          </p>
        )}
        <p className="taskDesc">{task.description}</p>
        {tags.length > 0 && <p className="taskTags">{tags.join(' · ')}</p>}

        {task.meta?.map((row) => (
          <p key={row.label} className="taskMeta">
            {row.label}：{row.value}
          </p>
        ))}

        {detail && (
          <>
            <section className="detailSection">
              <h2 className="detailHeading">任务背景</h2>
              <p className="detailPara">{detail.background}</p>
            </section>

            <section className="detailSection">
              <h2 className="detailHeading">任务内容</h2>
              <ol className="detailList">
                {detail.content.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ol>
            </section>

            <section className="detailSection">
              <h2 className="detailHeading">任务输入</h2>
              <ul className="detailList">
                {detail.inputs.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </section>

            <section className="detailSection">
              <h2 className="detailHeading">交付物</h2>
              <p className="detailPara">{detail.deliverable}</p>
            </section>

            <section className="detailSection">
              <h2 className="detailHeading">验收</h2>
              <ul className="checkList">
                {detail.acceptance.map((line) => (
                  <li key={line}>
                    <span className="checkBox" aria-hidden="true" />
                    {line}
                  </li>
                ))}
              </ul>
            </section>

            <section className="detailSection">
              <h2 className="detailHeading">其他</h2>
              <ul className="detailList">
                {detail.notes.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </section>
          </>
        )}
      </article>
    </main>
  )
}

export default TaskDetail
