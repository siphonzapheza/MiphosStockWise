import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './lib/AuthProvider'
import ToastProvider from './components/ui/Toast'
import AppLayout from './components/layout/AppLayout'
import ProtectedRoute from './components/auth/ProtectedRoute'
import Login from './pages/Login'
import Register from './pages/Register'
import ResetPassword from './pages/ResetPassword'
import UpdatePassword from './pages/UpdatePassword'
import Dashboard from './pages/Dashboard'
import Products from './pages/Products'
import RecordSale from './pages/RecordSale'
import StockMovements from './pages/StockMovements'
import Reports from './pages/Reports'
import StaffManagement from './pages/StaffManagement'
import Settings from './pages/Settings'
import NotFound from './pages/NotFound'

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/update-password" element={<UpdatePassword />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/sale" element={<RecordSale />} />
                <Route path="/movements" element={<StockMovements />} />
                <Route path="/reports" element={<Reports />} />
              </Route>
            </Route>

            {/* Owner-only pages */}
            <Route element={<ProtectedRoute requireOwner />}>
              <Route element={<AppLayout />}>
                <Route path="/products" element={<Products />} />
                <Route path="/staff" element={<StaffManagement />} />
                <Route path="/settings" element={<Settings />} />
              </Route>
            </Route>

            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  )
}
