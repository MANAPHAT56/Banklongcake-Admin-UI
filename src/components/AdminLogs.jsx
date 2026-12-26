import { useCallback, useEffect, useState } from 'react';
import { fetchAdminLogs, fetchMachines } from '../api/adminApi';
import { formatDateTime } from '../lib/format';
import { ACTIONS, actionLabel, describeChanges, describeFacts } from '../lib/logs';
import { Badge, Button, Card, Dialog, EmptyState, ErrorState, Facts, FilterBar, PageHeader, Pagination, Select, SkeletonList } from './ui';

const LIMIT = 20;
const DEFAULT_FILTERS = { action: '', machineUuid: '' };
const actor = (log) => log.user?.email ?? 'ไม่ทราบผู้ดำเนินการ';

function LogDialog({ log, onClose }) {
  const changes = describeChanges(log.details);
  return (
    <Dialog title={actionLabel(log)} description={formatDateTime(log.created_at)} onClose={onClose}>
      <div className="space-y-6">
        {changes.length > 0 && (
          <table className="ds-table">
            <thead><tr><th scope="col">รายการ</th><th scope="col">เดิม</th><th scope="col">ใหม่</th></tr></thead>
            <tbody>
              {changes.map(({ key, label, from, to }) => (
                <tr key={key}><th scope="row">{label}</th><td className="break-all">{from}</td><td className="font-semibold break-all">{to}</td></tr>
              ))}
            </tbody>
          </table>
        )}
        <Facts className="sm:grid-cols-2" items={[...describeFacts(log.details), ['ตู้', log.machine?.name ?? 'ไม่เกี่ยวกับตู้'], ['ผู้ดำเนินการ', actor(log)]]} />
      </div>
    </Dialog>
  );
}

export default function AdminLogs() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [machines, setMachines] = useState([]);
  const [selected, setSelected] = useState(null);

  useEffect(() => { fetchMachines().then(setMachines).catch(() => {}); }, []); // ตัวกรองเสริม: ถ้าโหลดไม่ได้ยังดูประวัติได้

  const load = useCallback(async () => {
    try {
      setResult(await fetchAdminLogs({ ...filters, page, limit: LIMIT }));
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }, [filters, page]);
  useEffect(() => { load(); }, [load]);

  const set = (field) => (event) => { setPage(1); setFilters((prev) => ({ ...prev, [field]: event.target.value })); };
  const total = result?.pagination?.total ?? result?.meta?.total ?? result?.total ?? 0;
  const logs = result?.logs ?? [];

  return (
    <>
      <PageHeader title="ประวัติการทำงาน" description="สิ่งที่ผู้ดูแลทำกับตู้ ช่อง สินค้า และสิทธิ์ผู้ใช้" />
      <FilterBar
        activeCount={Object.values(filters).filter(Boolean).length}
        onClear={() => { setPage(1); setFilters(DEFAULT_FILTERS); }}
      >
        <Select label="การทำงาน" value={filters.action} onChange={set('action')}>
          <option value="">ทั้งหมด</option>
          {Object.entries(ACTIONS).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
        </Select>
        <Select label="ตู้" value={filters.machineUuid} onChange={set('machineUuid')}>
          <option value="">ทุกตู้</option>
          {machines.map((machine) => <option key={machine.machine_uuid} value={machine.machine_uuid}>{machine.name}</option>)}
        </Select>
      </FilterBar>

      {error && <ErrorState message={error} onRetry={load} />}
      {!result && !error && <SkeletonList rows={8} />}
      {result && !error && (
        <div className="space-y-4">
          <Card flush>
            {logs.length === 0 ? <EmptyState title="ไม่พบประวัติ" message="ลองเลือกการทำงานหรือตู้อื่น" /> : (
              <ul className="divide-y divide-line">
                {logs.map((log) => (
                  <li key={log.id} className="grid items-center gap-x-4 gap-y-1 px-4 py-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_minmax(0,1.5fr)_auto]">
                    <div><Badge tone={ACTIONS[log.action]?.tone}>{actionLabel(log)}</Badge></div>
                    <p className="truncate font-medium">{log.machine?.name ?? log.details?.name ?? log.details?.email ?? ''}</p>
                    <div className="min-w-0 text-sm">
                      <p className="truncate text-fg-secondary">{actor(log)}</p>
                      <p className="text-fg-muted">{formatDateTime(log.created_at)}</p>
                    </div>
                    <Button size="sm" onClick={() => setSelected(log)}>ดูรายละเอียด</Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Pagination page={page} totalPages={Math.ceil(total / LIMIT)} total={total} limit={LIMIT} onChange={setPage} />
        </div>
      )}
      {selected && <LogDialog log={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
