import { Navigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from './AuthContext';
import { Button } from './components/ui';

export const ProtectedRoute = ({ children }) => {
  const { user, logout } = useAuth();

  if (!user) return <Navigate to="/login" replace />;
  if (user.role?.toLowerCase() !== 'admin') {
    return (
      <main className="mx-auto max-w-dialog px-4 py-12">
        <h1 className="text-2xl font-bold">บัญชีนี้ไม่มีสิทธิ์ผู้ดูแล</h1>
        <p className="mt-2 mb-6 text-fg-secondary">
          คุณเข้าสู่ระบบด้วย {user.email} ให้ผู้ดูแลระบบเพิ่มสิทธิ์ให้บัญชีนี้ หรือออกแล้วเข้าด้วยบัญชีอื่น
        </p>
        <Button variant="primary" Icon={LogOut} onClick={logout}>ออกจากระบบ</Button>
      </main>
    );
  }
  return children;
};
