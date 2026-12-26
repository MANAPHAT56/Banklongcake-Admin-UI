import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, ShieldOff, Users } from 'lucide-react';
import { fetchUsers, updateUserRole } from '../api/adminApi';
import { useAuth } from '../AuthContext';
import {
  Button, Card, ConfirmDialog, EmptyState, ErrorState, FilterBar, PageHeader, Pagination, SearchInput, Select, SkeletonList, StatusBadge,
} from '../components/ui';
import { formatDate } from '../lib/format';
import { ROLE } from '../lib/status';
import { useNotif } from '../NotifContext';

const LIMIT = 20;
const DEFAULT_FILTERS = { search: '', role: '' };
const ERROR_TEXT = {
  LAST_ADMIN: 'บัญชีนี้เป็นผู้ดูแลคนสุดท้าย เพิ่มผู้ดูแลคนอื่นก่อนจึงจะถอนสิทธิ์ได้',
  USER_NOT_FOUND: 'ไม่พบบัญชีนี้แล้ว ปิดหน้าต่างนี้แล้วโหลดรายชื่อใหม่',
};

function RoleDialog({ target, onSaved, onClose }) {
  const { addNotification } = useNotif();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const granting = target.role !== 'ADMIN';

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await updateUserRole(target.id, granting ? 'ADMIN' : 'USER');
      addNotification({ type: 'success', title: granting ? 'ให้สิทธิ์ผู้ดูแลแล้ว' : 'ถอนสิทธิ์ผู้ดูแลแล้ว', message: target.email });
      onSaved();
    } catch (err) {
      setError(ERROR_TEXT[err.code] ?? `${err.message} สิทธิ์ยังเป็นแบบเดิม`);
      setBusy(false);
    }
  }

  return (
    <ConfirmDialog
      title={granting ? 'ให้สิทธิ์ผู้ดูแล' : 'ถอนสิทธิ์ผู้ดูแล'}
      confirmLabel={granting ? 'ให้สิทธิ์ผู้ดูแล' : 'ถอนสิทธิ์ผู้ดูแล'}
      tone={granting ? 'primary' : 'danger'}
      busy={busy}
      error={error}
      onConfirm={save}
      onClose={onClose}
    >
      <p>บัญชี <strong className="break-all text-fg">{target.email}</strong></p>
      <p>
        {granting
          ? 'บัญชีนี้จะจัดการตู้ สินค้า การชำระเงิน และสิทธิ์ของผู้ใช้คนอื่นได้ทันที ตรวจอีเมลให้แน่ใจก่อนยืนยัน'
          : 'บัญชีนี้จะเข้าระบบจัดการตู้ไม่ได้ทันที บัญชีและประวัติการทำงานยังอยู่ และให้สิทธิ์ใหม่ได้ภายหลัง'}
      </p>
    </ConfirmDialog>
  );
}

export default function UsersPage() {
  const { user: me } = useAuth();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [target, setTarget] = useState(null);

  const load = useCallback(async (isCurrent = () => true) => {
    setLoading(true);
    try {
      const data = await fetchUsers({ ...filters, page, limit: LIMIT });
      if (!isCurrent()) return;
      // เปลี่ยนสิทธิ์ขณะกรองอยู่อาจทำให้หน้าสุดท้ายว่าง
      if (data.users.length === 0 && page > 1) { setPage(Math.max(1, data.pagination.totalPages)); return; }
      setResult(data);
      setError(null);
    } catch (err) {
      if (isCurrent()) setError(err.message);
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [filters, page]);

  // รอให้พิมพ์จบ และทิ้งคำตอบของตัวกรองเก่าที่กลับมาช้ากว่า
  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => load(() => current), 250);
    return () => { current = false; clearTimeout(timer); };
  }, [load]);

  const set = (field) => (event) => { setPage(1); setFilters((prev) => ({ ...prev, [field]: event.target.value })); };
  const filtered = Boolean(filters.search || filters.role);

  return (
    <>
      <PageHeader title="ผู้ใช้และสิทธิ์" description="ให้ผู้ดูแลคนใหม่สมัครบัญชีที่หน้าเข้าสู่ระบบก่อน แล้วให้สิทธิ์จากหน้านี้" />
      <FilterBar
        search={<SearchInput hideLabel label="ค้นหาผู้ใช้" placeholder="ค้นหาด้วยอีเมล" value={filters.search} onChange={set('search')} />}
        activeCount={filters.role ? 1 : 0}
        onClear={() => { setPage(1); setFilters((prev) => ({ ...DEFAULT_FILTERS, search: prev.search })); }}
      >
        <Select label="สิทธิ์" value={filters.role} onChange={set('role')}>
          <option value="">ทั้งหมด</option>
          {Object.entries(ROLE).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
        </Select>
      </FilterBar>

      {error && <div className="mb-6"><ErrorState message={error} onRetry={() => load()} /></div>}
      {!result && loading && <SkeletonList rows={6} />}
      {result && !error && (
        <div className="space-y-4" aria-busy={loading}>
          <Card flush>
            {result.users.length === 0 ? (
              <EmptyState
                Icon={Users}
                title="ไม่พบผู้ใช้ที่ตรงกับตัวกรอง"
                message="ตรวจตัวสะกดของอีเมล หรือให้เจ้าของบัญชีสมัครก่อน"
                action={filtered && <Button onClick={() => { setPage(1); setFilters(DEFAULT_FILTERS); }}>ล้างตัวกรอง</Button>}
              />
            ) : (
              <ul className="divide-y divide-line">
                {result.users.map((user) => (
                  <li key={user.id} className="grid items-center gap-x-4 gap-y-2 px-4 py-3 md:grid-cols-[minmax(0,1fr)_9rem_11rem]">
                    <div className="min-w-0">
                      <p className="font-medium break-all">{user.email}</p>
                      <p className="text-sm text-fg-muted">สมัครเมื่อ {formatDate(user.created_at)}</p>
                    </div>
                    <div><StatusBadge map={ROLE} value={user.role} /></div>
                    <div className="md:text-right">
                      {/* กันผู้ดูแลถอนสิทธิ์ตัวเองโดยไม่ตั้งใจ */}
                      {user.id === me.id ? <span className="text-sm text-fg-muted">บัญชีของคุณ</span> : (
                        <Button
                          size="sm"
                          Icon={user.role === 'ADMIN' ? ShieldOff : ShieldCheck}
                          aria-label={`${user.role === 'ADMIN' ? 'ถอนสิทธิ์' : 'ให้สิทธิ์ผู้ดูแล'} ${user.email}`}
                          onClick={() => setTarget(user)}
                        >
                          {user.role === 'ADMIN' ? 'ถอนสิทธิ์' : 'ให้สิทธิ์ผู้ดูแล'}
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Pagination page={page} totalPages={result.pagination.totalPages} total={result.pagination.total} limit={LIMIT} onChange={setPage} />
        </div>
      )}
      {target && <RoleDialog target={target} onSaved={() => { setTarget(null); load(); }} onClose={() => setTarget(null)} />}
    </>
  );
}
