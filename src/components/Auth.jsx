import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';
import { apiFetch } from '../api/adminApi';
import { useAuth } from '../AuthContext';
import { Alert, Button, Input } from './ui';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

const MODE = {
  login: { title: 'เข้าสู่ระบบ', action: 'เข้าสู่ระบบ', endpoint: '/api/auth/login', autoComplete: 'current-password' },
  register: { title: 'สมัครบัญชี', action: 'สมัครบัญชี', endpoint: '/api/auth/register', autoComplete: 'new-password' },
};

function errorMessage(error) {
  if (error.status === 401) return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
  if (error.status === 429) return 'ลองเข้าสู่ระบบหลายครั้งเกินไป รอสักครู่แล้วลองใหม่';
  return error.message;
}

export default function AuthSystem() {
  const { user, setUser } = useAuth();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  if (user) return <Navigate to="/dashboard" replace />;
  const current = MODE[mode];

  async function signIn(endpoint, body) {
    setBusy(true);
    setError(null);
    try {
      const data = await apiFetch(endpoint, { method: 'POST', body: JSON.stringify(body), signIn: true });
      setUser(data.user);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  const update = (field) => (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }));

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-8">
      <div className="w-full max-w-sm">
        <img src="/logo-v1.png" alt="" className="size-16 rounded-lg object-cover" />
        <p className="mt-4 text-fg-secondary">บ้านกล่องเค้ก ระบบจัดการตู้</p>
        <h1 className="text-2xl font-bold">{current.title}</h1>

        <form className="mt-6 space-y-4" onSubmit={(event) => { event.preventDefault(); signIn(current.endpoint, form); }}>
          {error && <Alert tone="danger">{error}</Alert>}
          <Input label="อีเมล" type="email" autoComplete="email" required value={form.email} onChange={update('email')} />
          <div className="relative">
            <Input
              label="รหัสผ่าน"
              type={showPassword ? 'text' : 'password'}
              autoComplete={current.autoComplete}
              required
              value={form.password}
              onChange={update('password')}
              style={{ paddingRight: '3rem' }}
            />
            <button type="button" aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'} onClick={() => setShowPassword((v) => !v)} className="ds-icon-btn absolute right-0 bottom-0">
              {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </button>
          </div>
          <Button type="submit" variant="primary" size="lg" loading={busy} className="w-full">{current.action}</Button>
        </form>

        {GOOGLE_CLIENT_ID && (
          <div className="mt-6 border-t border-line pt-6">
            <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
              <GoogleLogin
                onSuccess={(response) => signIn('/api/auth/google', { token: response.credential })}
                onError={() => setError('เข้าสู่ระบบด้วย Google ไม่สำเร็จ ลองใหม่หรือใช้อีเมลแทน')}
                theme="outline"
                ux_mode="popup"
                use_fedcm_for_prompt
              />
            </GoogleOAuthProvider>
          </div>
        )}

        <p className="mt-6 text-sm text-fg-secondary">
          {mode === 'login' ? 'ยังไม่มีบัญชี' : 'มีบัญชีแล้ว'}{' '}
          <button
            type="button"
            className="min-h-(--size-control-sm) font-semibold text-primary underline underline-offset-4"
            onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(null); }}
          >
            {mode === 'login' ? MODE.register.action : MODE.login.action}
          </button>
        </p>
      </div>
    </main>
  );
}
