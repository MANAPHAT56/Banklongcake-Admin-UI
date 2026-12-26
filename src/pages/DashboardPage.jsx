import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { fetchDashboard } from '../api/adminApi';
import { Button, Card, EmptyState, ErrorState, PageHeader, Skeleton } from '../components/ui';
import { useAdminStream } from '../hooks/useAdminStream';
import { formatDateTime, formatMoney, formatNumber, timeAgo } from '../lib/format';

const LIVE_EVENTS = new Set(['slot_status_update', 'connection_status', 'stock_update', 'notification.updated', 'notification.resolved']);
const weekday = new Intl.DateTimeFormat('th-TH', { weekday: 'short', timeZone: 'UTC' });
const fullDay = new Intl.DateTimeFormat('th-TH', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

/** ตัวเลขหลักหนึ่งตัวกับรายละเอียดที่อธิบายตัวเลขนั้น */
function Figure({ label, value, details, to, linkLabel }) {
  return (
    <div className="flex flex-col gap-3 p-4">
      <h2 className="font-semibold">{label}</h2>
      <p className="text-3xl font-bold">{value}</p>
      <dl className="flex-1 space-y-1 text-sm">
        {details.map(([name, detail]) => (
          <div key={name} className="flex justify-between gap-4">
            <dt className="text-fg-secondary">{name}</dt>
            <dd className="font-medium tabular-nums">{detail}</dd>
          </div>
        ))}
      </dl>
      <Link to={to} className="text-sm font-semibold text-primary underline underline-offset-4">{linkLabel}</Link>
    </div>
  );
}

function SalesChart({ daily }) {
  const [active, setActive] = useState(null);
  const max = Math.max(...daily.map((day) => day.revenue), 1);
  const shown = daily[active ?? daily.length - 1];
  return (
    <>
      <p className="mb-4 text-sm text-fg-secondary" aria-hidden="true">
        {fullDay.format(new Date(shown.date))}: <strong className="text-fg">{formatMoney(shown.revenue)}</strong> จาก {formatNumber(shown.orders)} รายการ
      </p>
      <div aria-hidden="true" className="flex h-48 gap-2 border-b border-line-strong" onMouseLeave={() => setActive(null)}>
        {daily.map((day, index) => (
          <div key={day.date} onMouseEnter={() => setActive(index)} className="flex flex-1 items-end justify-center">
            <div
              className={`w-full max-w-12 rounded-t-sm ${index === (active ?? daily.length - 1) ? 'bg-primary' : 'bg-primary/45'}`}
              style={{ height: `${(day.revenue / max) * 100}%` }}
            />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="mt-2 flex gap-2 text-center text-sm text-fg-secondary">
        {daily.map((day) => <span key={day.date} className="flex-1">{weekday.format(new Date(day.date))}</span>)}
      </div>
      <table className="sr-only">
        <caption>ยอดขาย 7 วันล่าสุด</caption>
        <thead><tr><th>วัน</th><th>ยอดขาย</th><th>จำนวนรายการ</th></tr></thead>
        <tbody>
          {daily.map((day) => (
            <tr key={day.date}><th>{fullDay.format(new Date(day.date))}</th><td>{formatMoney(day.revenue)}</td><td>{day.orders}</td></tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function DashboardSkeleton() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">กำลังโหลดภาพรวม</span>
      <Skeleton className="h-56" />
      <div className="grid gap-6 lg:grid-cols-2"><Skeleton className="h-80" /><Skeleton className="h-80" /></div>
    </div>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const timer = useRef(null);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      setData(await fetchDashboard());
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); return () => clearTimeout(timer.current); }, [load]);

  // ตู้หลายเครื่องส่งเหตุการณ์พร้อมกันได้ จึงรวมเป็นการโหลดครั้งเดียว
  useAdminStream((event) => {
    if (!LIVE_EVENTS.has(event.type)) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(load, 1500);
  });

  return (
    <>
      <PageHeader
        title="ภาพรวม"
        description={data ? `ข้อมูลล่าสุด ${formatDateTime(data.generated_at)}` : 'สถานะตู้ ช่องสินค้า และยอดขาย'}
        actions={<Button Icon={RefreshCw} loading={refreshing} onClick={load}>รีเฟรช</Button>}
      />
      {error && <div className="mb-6"><ErrorState message={data ? `${error} ข้อมูลด้านล่างเป็นข้อมูลเดิม` : error} onRetry={load} /></div>}
      {!data && !error && <DashboardSkeleton />}
      {data && (
        <div className="space-y-6">
          <section aria-label="ตัวเลขสำคัญ" className="ds-card grid divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
            <Figure
              label="ตู้ที่ออนไลน์"
              value={`${formatNumber(data.machines.online)} จาก ${formatNumber(data.machines.total)}`}
              details={[
                ['ออฟไลน์', formatNumber(data.machines.offline)],
                ['สัญญาณขาดช่วง', formatNumber(data.machines.stale)],
                ['ซ่อมบำรุงหรือปิดให้บริการ', formatNumber(data.machines.maintenance + data.machines.inactive)],
              ]}
              to="/machines"
              linkLabel="ดูตู้ทั้งหมด"
            />
            <Figure
              label="ช่องที่เปิดใช้งาน"
              value={`${formatNumber(data.slots.available)} จาก ${formatNumber(data.slots.total)}`}
              details={[
                ['ปิดใช้งาน', formatNumber(data.slots.unavailable)],
                ['สินค้าหมด', formatNumber(data.slots.out_of_stock)],
                ['ยังไม่มีสินค้า', formatNumber(data.slots.empty)],
              ]}
              to="/notifications"
              linkLabel="ดูรายการที่ต้องเติม"
            />
            <Figure
              label="ยอดขายวันนี้"
              value={formatMoney(data.sales.today.revenue)}
              details={[
                ['รายการที่ชำระสำเร็จ', formatNumber(data.sales.today.orders)],
                ['ยอดรวม 7 วัน', formatMoney(data.sales.daily.reduce((sum, day) => sum + day.revenue, 0))],
              ]}
              to="/transactions"
              linkLabel="ดูการชำระเงิน"
            />
          </section>

          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Card title="ยอดขาย 7 วันล่าสุด"><SalesChart daily={data.sales.daily} /></Card>

            <Card title="ปัญหาที่ยังไม่ปิด" flush>
              {data.recent_issues.length === 0 ? <EmptyState title="ไม่มีปัญหาค้างอยู่" /> : (
                <ul className="divide-y divide-line">
                  {data.recent_issues.map((issue) => (
                    <li key={issue.id} className="px-4 py-3">
                      <div className="flex justify-between gap-4">
                        <p className="font-medium">{issue.title}</p>
                        <p className="shrink-0 text-sm text-fg-muted">{timeAgo(issue.updated_at)}</p>
                      </div>
                      <p className="text-sm text-fg-secondary">{issue.message}</p>
                      {issue.machine && (
                        <Link to={`/machines/${issue.machine.machine_uuid}`} className="text-sm font-semibold text-primary underline underline-offset-4">{issue.machine.name}</Link>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <Card title="ช่องที่ปิดใช้งาน" description="ลูกค้าซื้อสินค้าจากช่องเหล่านี้ไม่ได้" flush>
            {data.unavailable_slots.length === 0 ? <EmptyState title="ทุกช่องเปิดใช้งานอยู่" /> : (
              <ul className="divide-y divide-line">
                {data.unavailable_slots.map((slot) => (
                  <li key={`${slot.machine.machine_uuid}-${slot.slot_number}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
                    <div>
                      <p className="font-medium">ช่อง {slot.slot_number} ตู้ {slot.machine.name}</p>
                      <p className="text-sm text-fg-secondary">{slot.reason || 'ไม่ได้ระบุเหตุผล'}</p>
                    </div>
                    <Link
                      to={`/machines/${slot.machine.machine_uuid}?tab=slots&slot=${slot.slot_number}`}
                      className="text-sm font-semibold text-primary underline underline-offset-4"
                    >
                      จัดการช่อง<span className="sr-only"> {slot.slot_number} ตู้ {slot.machine.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
