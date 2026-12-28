import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Activity, Bell, LayoutDashboard, LogOut, Menu, Package, Receipt, Refrigerator, ScrollText, Users,
} from 'lucide-react';
import { fetchNotifications } from '../api/adminApi';
import { useAuth } from '../AuthContext';
import { useAdminStream } from '../hooks/useAdminStream';
import { useDebouncedCallback } from '../hooks/useDebouncedCallback';
import { affectsNotifications } from '../lib/eventStream';
import InstallPWA from './InstallPWA';
import { Dialog, IconButton } from './ui';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'ภาพรวม', Icon: LayoutDashboard },
  { to: '/machines', label: 'ตู้และช่องสินค้า', Icon: Refrigerator },
  { to: '/products', label: 'สินค้า', Icon: Package },
  { to: '/transactions', label: 'การชำระเงิน', Icon: Receipt },
  { to: '/notifications', label: 'การแจ้งเตือน', Icon: Bell },
  { to: '/users', label: 'ผู้ใช้และสิทธิ์', Icon: Users },
  { to: '/logs', label: 'ประวัติการทำงาน', Icon: ScrollText },
  { to: '/metrics', label: 'สถิติบอร์ดวงจร', Icon: Activity },
];

/** นับจากเซิร์ฟเวอร์ทุกครั้ง เพราะผู้ดูแลหลายคนอ่านรายการเดียวกันได้ และหนึ่งรายการมีได้หลายเหตุการณ์ */
function useUnreadCount() {
  const [count, setCount] = useState(0);

  const refresh = useDebouncedCallback(() => {
    fetchNotifications({ unreadOnly: true, limit: 1 })
      .then((res) => setCount(res.meta.total))
      .catch(() => {}); // ตัวเลขเสริม: หน้าแจ้งเตือนแสดง error เองเมื่อโหลดไม่ได้
  }, 300);

  useEffect(() => {
    refresh();
    window.addEventListener('notif:changed', refresh);
    return () => window.removeEventListener('notif:changed', refresh);
  }, [refresh]);

  useAdminStream((event) => { if (affectsNotifications(event)) refresh(); });

  return count;
}

function Brand() {
  return (
    <span className="flex items-center gap-3">
      <img src="/logo-v1.png" alt="" className="size-10 rounded-md object-cover" />
      <span>
        <span className="block font-bold">บ้านกล่องเค้ก</span>
        <span className="block text-sm text-fg-secondary">ระบบจัดการตู้</span>
      </span>
    </span>
  );
}

function Navigation({ unread, onNavigate }) {
  return (
    <nav aria-label="เมนูหลัก">
      <ul className="space-y-1">
        {NAV_ITEMS.map(({ to, label, Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              onClick={onNavigate}
              className={({ isActive }) => `flex min-h-(--size-control-md) items-center gap-3 rounded-md px-3 text-sm font-medium ${
                isActive ? 'bg-primary-soft text-primary' : 'text-fg-secondary hover:bg-secondary hover:text-fg'
              }`}
            >
              <Icon aria-hidden="true" className="size-5 shrink-0" />
              <span className="flex-1">{label}</span>
              {to === '/notifications' && unread > 0 && (
                <span className="rounded-sm bg-danger px-1.5 text-xs font-semibold text-on-dark">
                  {unread > 99 ? '99+' : unread}<span className="sr-only"> รายการที่ยังไม่อ่าน</span>
                </span>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Account() {
  const { user, logout } = useAuth();
  const [leaving, setLeaving] = useState(false);
  return (
    <div className="flex items-center gap-2 border-t border-line p-4">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{user.name ?? user.email}</p>
        <p className="text-sm text-fg-muted">ผู้ดูแลระบบ</p>
      </div>
      <IconButton label="ออกจากระบบ" Icon={LogOut} loading={leaving} onClick={() => { setLeaving(true); logout(); }} />
    </div>
  );
}

export default function AppLayout() {
  const unread = useUnreadCount();
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <div className="lg:flex">
      <a href="#main" className="sr-only z-(--z-toast) bg-surface p-3 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">ข้ามไปเนื้อหาหลัก</a>

      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-surface lg:flex">
        <div className="p-4"><Brand /></div>
        <div className="flex-1 overflow-y-auto p-3"><Navigation unread={unread} /></div>
        <InstallPWA />
        <Account />
      </aside>

      <header className="sticky top-0 z-(--z-sticky) flex items-center justify-between border-b border-line bg-surface px-4 py-2 lg:hidden">
        <Brand />
        <button type="button" aria-label="เปิดเมนู" aria-haspopup="dialog" onClick={() => setMenuOpen(true)} className="ds-icon-btn">
          <Menu aria-hidden="true" />
        </button>
      </header>

      {menuOpen && (
        <Dialog drawer title="เมนู" onClose={() => setMenuOpen(false)} footer={<div className="-mx-6 -my-4 w-screen max-w-[26rem]"><InstallPWA /><Account /></div>}>
          <Navigation unread={unread} onNavigate={() => setMenuOpen(false)} />
        </Dialog>
      )}

      <main id="main" tabIndex={-1} className="min-w-0 flex-1 outline-none">
        <div className="mx-auto max-w-page px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
