import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import TabBar from './components/TabBar'
import TaskList from './pages/TaskList'
import Template from './pages/Template'
import TaskDetail from './pages/TaskDetail'
import { ROUTE_PATHS } from './routes'
import './App.css'

// 路由表单独导出，便于测试
export function AppRoutes() {
  return (
    <Routes>
      <Route path={ROUTE_PATHS.taskList} element={<TaskList />} />
      <Route path={ROUTE_PATHS.template} element={<Template />} />
      <Route path={ROUTE_PATHS.taskItem} element={<TaskDetail />} />
      <Route path="*" element={<Navigate to={ROUTE_PATHS.taskList} replace />} />
    </Routes>
  )
}

// 外壳：微信式顶栏 + 两个页签（任务清单 / 模板）；任务详情为压入页，隐藏页签
function App() {
  return (
    <BrowserRouter>
      <div className="liteApp">
        <header className="liteHeader">
          <span className="liteBrand">量潮众包云 Lite</span>
        </header>
        <main className="liteMain">
          <AppRoutes />
        </main>
        <TabBar />
      </div>
    </BrowserRouter>
  )
}

export default App
