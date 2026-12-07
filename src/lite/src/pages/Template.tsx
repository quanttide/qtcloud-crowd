import { CATEGORIES, categoryStatusLabel } from '../models/template'

// 模板页：各类别的固定方法——与任务清单分列两个页签；换对象不换方法，一类一块
function Template() {
  return (
    <section className="methodSection" aria-labelledby="templateTitle">
      <div className="sectionHead">
        <div>
          <p>Template</p>
          <h2 id="templateTitle">任务模板</h2>
        </div>
      </div>

      {CATEGORIES.map((category) => (
        <article key={category.name} className="methodCategory">
          <div className="categoryHead">
            <h3 className="categoryName">{category.name}</h3>
            <span className={`categoryStatus ${category.status}`}>
              {categoryStatusLabel(category.status)}
            </span>
          </div>
          <p className="methodLead">对象：{category.object}</p>

          {category.intro.map((para) => (
            <p key={para} className="methodPara">
              {para}
            </p>
          ))}

          <h4 className="subTitle">固定方法</h4>
          <ol className="methodSteps">
            {category.method.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>

          <h4 className="subTitle">产出</h4>
          {category.output.map((para) => (
            <p key={para} className="methodPara">
              {para}
            </p>
          ))}
        </article>
      ))}
    </section>
  )
}

export default Template
