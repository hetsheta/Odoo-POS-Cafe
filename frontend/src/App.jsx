import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import AppLayout from '@/components/layout/AppLayout'
import LoginPage from '@/pages/LoginPage'
import SignupPage from '@/pages/SignupPage'
import POSPage from '@/pages/POSPage'
import KDSPage from '@/pages/KDSPage'
import DashboardPage from '@/pages/DashboardPage'
import ProductsPage from '@/pages/ProductsPage'
import FloorsPage from '@/pages/FloorsPage'
import SessionsPage from '@/pages/SessionsPage'
import PaymentMethodsPage from '@/pages/PaymentMethodsPage'
import CustomerDisplayPage from '@/pages/CustomerDisplayPage'
import SelfOrderPage from '@/pages/SelfOrderPage'
import CustomersPage from '@/pages/CustomersPage'
import BookingsPage from '@/pages/BookingsPage'
import StoreSettingsPage from '@/pages/StoreSettingsPage'

function PrivateRoute({ children }) {
  const token = useAuthStore((s) => s.token)
  return token ? children : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/customer-display" element={<CustomerDisplayPage />} />
      <Route path="/self-order/:token" element={<SelfOrderPage />} />
      <Route
        path="/"
        element={
          <PrivateRoute>
            <AppLayout />
          </PrivateRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="pos" element={<POSPage />} />
        <Route path="kds" element={<KDSPage />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="floors" element={<FloorsPage />} />
        <Route path="customers" element={<CustomersPage />} />
        <Route path="bookings" element={<BookingsPage />} />
        <Route path="store-settings" element={<StoreSettingsPage />} />
        <Route path="sessions" element={<SessionsPage />} />
        <Route path="payment-methods" element={<PaymentMethodsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
