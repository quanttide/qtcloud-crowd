import { CATEGORY, categoryStatusLabel } from '../models/template'

// 模板页：网站测评类别的固定方法——与任务清单分列两个页签
function Template() {
  return (
    <section className="methodSection" aria-labelledby="templateTitle">
      <div className="sectionHead">
        <div>
          <p>Template</p>
          <h2 id="templateTitle">任务模板</h2>
        </div>
      </div>

      <div className="categoryHead">
        <h3 className="categoryName">{CATEGORY.name}</h3>
        <span className={`categoryStatus ${CATEGORY.status}`}>
          {categoryStatusLabel(CATEGORY.status)}
        </span>
      </div>
      <p className="methodLead">对象：{CATEGORY.object}</p>

      {CATEGORY.intro.map((para) => (
        <p key={para} className="methodPara">
          {para}
        </p>
      ))}

      <h3 className="subTitle">固定方法</h3>
      <ol className="methodSteps">
        {CATEGORY.method.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>

      <h3 className="subTitle">产出</h3>
      {CATEGORY.output.map((para) => (
        <p key={para} className="methodPara">
          {para}
        </p>
      ))}
    </section>
  )
}

export default Template
