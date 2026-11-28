import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ACCEPTANCES,
  REQUIREMENTS,
  TASKS,
  acceptanceLabel,
  requirementLabel,
  type AcceptanceFilter,
  type RequirementFilter,
} from '../models/task'
import { taskPath } from '../routes'

// 任务清单页：两把尺筛选 + 卡片；点卡片压入任务详情
function TaskList() {
  const [requirement, setRequirement] = useState<RequirementFilter>('all')
  const [acceptance, setAcceptance] = useState<AcceptanceFilter>('all')

  const tasks = TASKS.filter(
    (task) =>
      (requirement === 'all' || task.tags.requirement === requirement) &&
      (acceptance === 'all' || task.tags.acceptance === acceptance),
  )

  return (
    <>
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
          <Link
            key={task.id}
            to={taskPath(task.id)}
            className="taskCard"
            aria-label={`任务详情：${task.title}`}
          >
            <h2>{task.title}</h2>
            <p className="taskDesc">{task.description}</p>
            {task.meta?.map((row) => (
              <p key={row.label} className="taskMeta">
                {row.label}：{row.value}
              </p>
            ))}
            {tags.length > 0 && <p className="taskTags">{tags.join(' · ')}</p>}
            <span className="taskOpen" aria-hidden="true">
              任务详情 ›
            </span>
          </Link>
        )
      })}
    </>
  )
}

export default TaskList
