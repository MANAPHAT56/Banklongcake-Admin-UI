import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Refrigerator } from 'lucide-react';
import { deleteMachine, fetchMachines, restoreMachine } from '../api/adminApi';
import MachineCard from '../components/machines/MachineCard';
import { Button, Card, Checkbox, ConfirmDialog, EmptyState, ErrorState, FilterBar, PageHeader, Pagination, SearchInput, Select, SkeletonList } from '../components/ui';
import { useAdminStream } from '../hooks/useAdminStream';
import { THAI_PROVINCES } from '../lib/provinces';
import { CONNECTION, SERVICE } from '../lib/status';
import { useNotif } from '../NotifContext';
import { sseMachineKey } from '../utils/machineRef';

const LIMIT = 12;
const DEFAULT_FILTERS = {
  search: '', province: '', status: '', connectionStatus: '', sort: 'created_at:desc', include_deleted: false,
};
const SORTS = [
  ['created_at:desc', 'เพิ่มล่าสุด'],
  ['name:asc', 'ชื่อ ก ถึง ฮ'],
  ['total_revenue:desc', 'รายได้สูงสุด'],
  ['sales_count:desc', 'จำนวนขายสูงสุด'],
  ['last_seen_at:desc', 'ติดต่อล่าสุด'],
  ['last_seen_at:asc', 'ขาดการติดต่อนานสุด'],
  ['province:asc', 'จังหวัด'],
];
const LIVE_EVENTS = new Set(['machine_status', 'connection_status', 'telemetry_update']);

const options = (map) => Object.entries(map).map(([value, { label }]) => <option key={value} value={value}>{label}</option>);

export default function MachineListPage() {
  const { addNotification } = useNotif();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [live, setLive] = useState({});
  const [pending, setPending] = useState(null); // { action, machine }
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);

  const load = useCallback(async (isCurrent = () => true) => {
    setLoading(true);
    try {
      const { sort, include_deleted: includeDeleted, ...rest } = filters;
      const [sortBy, sortOrder] = sort.split(':');
      const data = await fetchMachines({ ...rest, page, limit: LIMIT, sortBy, sortOrder, include_deleted: includeDeleted ? 'true' : '' });
      if (!isCurrent()) return;
      setResult({ machines: data.data ?? data.machines ?? [], pagination: data.pagination ?? { total: 0, totalPages: 1 } });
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

  useAdminStream((event) => {
    const key = sseMachineKey(event);
    if (!key || !LIVE_EVENTS.has(event.type)) return;
    setLive((prev) => ({
      ...prev,
      [key]: {
        connectionStatus: event.connectionStatus ?? prev[key]?.connectionStatus,
        operationalState: event.operationalState ?? prev[key]?.operationalState,
        lastSeenAt: event.lastSeenAt ?? event.last_seen_at ?? prev[key]?.lastSeenAt,
      },
    }));
  });

  const set = (field) => (event) => {
    const { type, checked, value } = event.target;
    setPage(1);
    setFilters((prev) => ({ ...prev, [field]: type === 'checkbox' ? checked : value }));
  };

  async function confirm() {
    const { action, machine } = pending;
    setBusy(true);
    setActionError(null);
    try {
      await (action === 'delete' ? deleteMachine : restoreMachine)(machine.machine_uuid);
      addNotification({ type: 'success', title: action === 'delete' ? 'ลบตู้แล้ว' : 'กู้คืนตู้แล้ว', message: machine.name });
      setPending(null);
      await load();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const ask = (action, machine) => { setActionError(null); setPending({ action, machine }); };
  const filtered = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);

  return (
    <>
      <PageHeader
        title="ตู้และช่องสินค้า"
        description={result ? `${result.pagination.total} ตู้` : 'กำลังนับจำนวนตู้'}
        actions={<Link to="/machines/new" className="ds-btn ds-btn-primary"><Plus aria-hidden="true" />เพิ่มตู้</Link>}
      />

      <FilterBar
        search={<SearchInput hideLabel label="ค้นหาตู้" placeholder="ค้นหาชื่อ ที่ตั้ง จังหวัด หรือเฟิร์มแวร์" value={filters.search} onChange={set('search')} />}
        activeCount={[filters.connectionStatus, filters.status, filters.province, filters.include_deleted].filter(Boolean).length}
        onClear={() => { setPage(1); setFilters((prev) => ({ ...DEFAULT_FILTERS, search: prev.search, sort: prev.sort })); }}
      >
        <Select label="การเชื่อมต่อ" value={filters.connectionStatus} onChange={set('connectionStatus')}><option value="">ทั้งหมด</option>{options(CONNECTION)}</Select>
        <Select label="การให้บริการ" value={filters.status} onChange={set('status')}><option value="">ทั้งหมด</option>{options(SERVICE)}</Select>
        <Select label="จังหวัด" value={filters.province} onChange={set('province')}><option value="">ทุกจังหวัด</option>{THAI_PROVINCES.map((name) => <option key={name}>{name}</option>)}</Select>
        <Select label="เรียงตาม" value={filters.sort} onChange={set('sort')}>{SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
        <Checkbox label="แสดงตู้ที่ถูกลบด้วย" checked={filters.include_deleted} onChange={set('include_deleted')} />
      </FilterBar>

      {error && <div className="mb-6"><ErrorState message={error} onRetry={() => load()} /></div>}
      {!result && loading && <SkeletonList rows={6} className="h-24" />}
      {result && !error && (
        <div className="space-y-4" aria-busy={loading}>
          <Card flush>
            {result.machines.length === 0 ? (
              <EmptyState
                Icon={Refrigerator}
                title={filtered ? 'ไม่พบตู้ที่ตรงกับตัวกรอง' : 'ยังไม่มีตู้ในระบบ'}
                message={filtered ? 'ลองลดเงื่อนไขหรือค้นหาด้วยคำอื่น' : 'เพิ่มตู้แรกเพื่อเริ่มจัดช่องสินค้า'}
                action={filtered && <Button onClick={() => { setPage(1); setFilters(DEFAULT_FILTERS); }}>ล้างตัวกรอง</Button>}
              />
            ) : (
              <ul className="divide-y divide-line">
                {result.machines.map((machine) => (
                  <MachineCard
                    key={machine.machine_uuid}
                    machine={machine}
                    live={live[machine.machine_uuid]}
                    onDelete={() => ask('delete', machine)}
                    onRestore={() => ask('restore', machine)}
                  />
                ))}
              </ul>
            )}
          </Card>
          <Pagination page={page} totalPages={result.pagination.totalPages} total={result.pagination.total} limit={LIMIT} onChange={setPage} />
        </div>
      )}

      {pending && (
        <ConfirmDialog
          title={pending.action === 'delete' ? `ลบตู้ ${pending.machine.name}` : `กู้คืนตู้ ${pending.machine.name}`}
          confirmLabel={pending.action === 'delete' ? 'ลบตู้' : 'กู้คืนตู้'}
          tone={pending.action === 'delete' ? 'danger' : 'primary'}
          busy={busy}
          error={actionError}
          onConfirm={confirm}
          onClose={() => setPending(null)}
        >
          <p>{pending.action === 'delete' ? 'ตู้จะหายจากรายการและหยุดให้บริการ ประวัติการขายยังอยู่ และกู้คืนตู้ได้ภายหลัง' : 'ตู้จะกลับมาอยู่ในรายการพร้อมข้อมูลเดิม'}</p>
        </ConfirmDialog>
      )}
    </>
  );
}
