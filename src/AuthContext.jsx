import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { triggerGlobalStopWatching } from './NotifContext';

const AuthContext = createContext();
const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

// ── Global logout callback (ให้ apiClient เรียกได้) ──────
let _globalLogout = null;
export function registerLogoutCallback(fn) { _globalLogout = fn; }
export function triggerGlobalLogout()       { if (_globalLogout) _globalLogout(); }

export const AuthProvider = ({ children }) => {
  const [user, setUser]       = useState(undefined);
  const [loading, setLoading] = useState(true);
  const navigate              = useNavigate();

  const logout = useCallback(async () => {
    try {
      triggerGlobalStopWatching();
      await fetch(`${API_BASE}/api/auth/logout`, { method: 'POST', credentials: 'include' });
    } catch (_) { /* no-op */ }
    setUser(null);
    navigate('/login', { replace: true });
  }, [navigate]);

  useEffect(() => {
    const verifyUser = async () => {
      try {
        let res = await fetch(`${API_BASE}/api/auth/verify`, { credentials: 'include' });
        
        // If access token is expired or missing, try to refresh
        if (res.status === 401) {
          const refreshRes = await fetch(`${API_BASE}/api/auth/refresh`, {
            method: 'POST',
            credentials: 'include',
          });
          
          if (refreshRes.ok) {
            // Retry verify after successful refresh
            res = await fetch(`${API_BASE}/api/auth/verify`, { credentials: 'include' });
          }
        }
        
        if (res.status === 401) throw new Error('NOT_LOGGED_IN');
        if (!res.ok)            throw new Error('VERIFY_FAILED');
        
        const data = await res.json();
        setUser(data.user);
      } catch (err) {
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    verifyUser();
  }, []);

  useEffect(() => { registerLogoutCallback(logout); }, [logout]);

  if (loading) {
    return (
      <div role="status" className="flex h-dvh items-center justify-center gap-3 text-fg-secondary">
        <Loader2 aria-hidden="true" className="size-6 animate-spin" />
        กำลังตรวจสอบการเข้าสู่ระบบ
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ user, setUser, loading, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
