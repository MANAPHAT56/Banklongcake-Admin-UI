import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './AuthContext';
import { NotifProvider } from './NotifContext';
import { ProtectedRoute } from './ProtectedRoute';
import AdminLogs from './components/AdminLogs';
import AppLayout from './components/AppLayout';
import AuthSystem from './components/Auth';
import GlobalNotification from './components/GlobalNotification';
import NotificationsPage from './components/NotificationsPage';
import ProductDashboard from './components/productDashboard';
import TransactionsPage from './components/TransactionsPage';
import DashboardPage from './pages/DashboardPage';
import MachineCreatePage from './pages/MachineCreatePage';
import MachineDetailPage from './pages/MachineDetailPage';
import MachineEditPage from './pages/MachineEditPage';
import MachineListPage from './pages/MachineListPage';
import MetricsPage from './pages/MetricsPage';
import UsersPage from './pages/UsersPage';

export default function App() {
  return (
    <NotifProvider>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<AuthSystem />} />
            <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/machines" element={<MachineListPage />} />
              <Route path="/machines/new" element={<MachineCreatePage />} />
              <Route path="/machines/:machineUuid" element={<MachineDetailPage />} />
              <Route path="/machines/:machineUuid/edit" element={<MachineEditPage />} />
              <Route path="/products" element={<ProductDashboard />} />
              <Route path="/transactions" element={<TransactionsPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/metrics" element={<MetricsPage />} />
              <Route path="/users" element={<UsersPage />} />
              <Route path="/logs" element={<AdminLogs />} />
            </Route>
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
          <GlobalNotification />
        </AuthProvider>
      </BrowserRouter>
    </NotifProvider>
  );
}
