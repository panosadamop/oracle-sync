import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Layout from '@/components/Layout'
import Dashboard from '@/pages/Dashboard'
import TableMappingPage from '@/pages/TableMapping'
import TransformationsPage from '@/pages/Transformations'
import SchedulerPage from '@/pages/Scheduler'
import LogsPage from '@/pages/Logs'
import { Toaster } from '@/components/ui/toaster'

export default function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/mappings" element={<TableMappingPage />} />
          <Route path="/transformations" element={<TransformationsPage />} />
          <Route path="/scheduler" element={<SchedulerPage />} />
          <Route path="/logs" element={<LogsPage />} />
        </Routes>
      </Layout>
      <Toaster />
    </BrowserRouter>
  )
}
