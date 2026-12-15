import { BrowserRouter, Route, Routes } from 'react-router'
import AppLayout from './components/AppLayout'
import PrivateRoute from './components/PrivateRoute'
import BuilderPage from './pages/BuilderPage'
import HistoryPage from './pages/HistoryPage'
import LoginPage from './pages/LoginPage'
import NotFoundPage from './pages/NotFoundPage'
import RegisterPage from './pages/RegisterPage'
import RunPage from './pages/RunPage'
import ServicesPage from './pages/ServicesPage'
import VerifyPage from './pages/VerifyPage'
import WorkflowsPage from './pages/WorkflowsPage'

// Une route par écran du parcours ; chaque nouvelle page s'ajoute ici.
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PrivateRoute />}>
          <Route element={<AppLayout />}>
            <Route index element={<WorkflowsPage />} />
            <Route path="services" element={<ServicesPage />} />
            <Route path="workflows/new" element={<BuilderPage />} />
            <Route path="workflows/:id" element={<BuilderPage />} />
            <Route path="workflows/:id/history" element={<HistoryPage />} />
            <Route path="workflows/:id/runs/:runId" element={<RunPage />} />
          </Route>
        </Route>
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="verify" element={<VerifyPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}
