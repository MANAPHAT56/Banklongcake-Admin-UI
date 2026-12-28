import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { fetchMachineMetrics, fetchMachines } from '../api/adminApi';
import MetricChart from '../components/MetricChart';
import { Alert, Button, Card, EmptyState, ErrorState, PageHeader, Select, Skeleton } from '../components/ui';
import { formatDuration, formatNumber } from '../lib/format';

const HOUR = 3_600_000;
const RANGES = [
  { value: '24h', label: '24 ชั่วโมงล่าสุด' },
  { value: '7d', label: '7 วันล่าสุด' },
  { value: '90d', label: '90 วันล่าสุด' },
  { value: '1y', label: '1 ปีล่าสุด' },
];

const AVERAGE = '#257de0';
const LOWEST = '#f47230';
const CORE_0 = '#00b894';
const CORE_1 = '#6a4ce2';

const timeZone = 'Asia/Bangkok';
const hourTick = new Intl.DateTimeFormat('th-TH', { hour: '2-digit', minute: '2-digit', timeZone });
const dayTick = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', timeZone });
const fullHour = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone });
const fullDay = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeZone });

const formatKb = (value) => `${formatNumber(Math.round(value / 1024))} KB`;
const formatPercent = (value) => `${formatNumber(value)}%`;
const formatDbm = (value) => `${formatNumber(value)} dBm`;
const orDash = (value, format) => (value === null ? 'ไม่มีข้อมูล' : format(value));

const least = (points, key) => points.reduce((low, point) => (point[key] !== null && (low === null || point[key] < low) ? point[key] : low), null);
const most = (points, key) => points.reduce((high, point) => (point[key] !== null && (high === null || point[key] > high) ? point[key] : high), null);

function Figure({ label, value, detail }) {
  return (
    <div className="p-4">
      <dt className="text-sm text-fg-secondary">{label}</dt>
      <dd className="mt-1 text-2xl font-bold">{value}</dd>
      <dd className="text-sm text-fg-muted">{detail}</dd>
    </div>
  );
}

function MetricsTable({ points, formatTime }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-3xl text-sm tabular-nums">
        <caption className="sr-only">สถิติของบอร์ดแยกตามช่วงเวลา</caption>
        <thead>
          <tr className="border-b border-line text-left text-fg-secondary">
            {['เวลา', 'RAM เหลือเฉลี่ย', 'RAM เหลือต่ำสุด', 'CPU core 0', 'CPU core 1', 'WiFi เฉลี่ย', 'WiFi ต่ำสุด', 'รีสตาร์ต'].map((name) => (
              <th key={name} scope="col" className="px-4 py-2 font-medium">{name}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {points.toReversed().map((point) => (
            <tr key={point.time}>
              <th scope="row" className="px-4 py-2 text-left font-medium whitespace-nowrap">{formatTime(point.time, 'full')}</th>
              <td className="px-4 py-2">{formatKb(point.free_heap_avg)}</td>
              <td className="px-4 py-2">{formatKb(point.lowest)}</td>
              <td className="px-4 py-2">{orDash(point.cpu0_avg, formatPercent)}</td>
              <td className="px-4 py-2">{orDash(point.cpu1_avg, formatPercent)}</td>
              <td className="px-4 py-2">{formatDbm(point.rssi_avg)}</td>
              <td className="px-4 py-2">{formatDbm(point.rssi_min)}</td>
              <td className="px-4 py-2">{formatNumber(point.restarts)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Metrics({ data }) {
  const hourly = data.period === 'HOUR';
  const step = hourly ? HOUR : 24 * HOUR;
  const start = Date.parse(data.starts_at);
  const end = Math.max(Date.parse(data.ends_at), start + step);
  // lowest_free_heap นับตั้งแต่บูต จึงจับช่วงที่ RAM ตกระหว่าง heartbeat ได้ เฟิร์มแวร์เดิมไม่ส่งค่านี้
  const points = data.points.map((point) => ({
    ...point, time: Date.parse(point.starts_at), lowest: point.lowest_free_heap ?? point.free_heap_min,
  }));

  if (points.length === 0) {
    return <Card><EmptyState title="ยังไม่มีสถิติในช่วงนี้" message="ระบบเริ่มเก็บเมื่อตู้ออนไลน์และส่งข้อมูลเข้ามา" /></Card>;
  }

  const formatTime = (time, kind) => {
    if (kind === 'full') return (hourly ? fullHour : fullDay).format(time);
    return (data.range === '24h' ? hourTick : dayTick).format(time);
  };
  const totalHeap = most(points, 'total_heap');
  const heapTop = Math.ceil((totalHeap ?? most(points, 'free_heap_avg') * 1.25) / 40960) * 40960;
  const cpuPeak = Math.max(most(points, 'cpu0_max') ?? -1, most(points, 'cpu1_max') ?? -1);
  const chart = { points, start, end, step, formatTime };

  return (
    <div className="space-y-6">
      <dl className="ds-card grid divide-y divide-line sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4">
        <Figure
          label="RAM เหลือต่ำสุด"
          value={formatKb(least(points, 'lowest'))}
          detail={totalHeap ? `จากทั้งหมด ${formatKb(totalHeap)}` : 'ยิ่งน้อยยิ่งเสี่ยงบอร์ดค้าง'}
        />
        <Figure label="CPU สูงสุด" value={cpuPeak < 0 ? 'ไม่มีข้อมูล' : formatPercent(cpuPeak)} detail="ค่าสูงสุดของ core ใด core หนึ่ง" />
        <Figure label="สัญญาณ WiFi ต่ำสุด" value={formatDbm(least(points, 'rssi_min'))} detail="ต่ำกว่า -75 dBm มักหลุดบ่อย" />
        <Figure
          label="รีสตาร์ต"
          value={`${formatNumber(points.reduce((total, point) => total + point.restarts, 0))} ครั้ง`}
          detail={`เปิดต่อเนื่องนานสุด ${formatDuration(most(points, 'uptime_max'))}`}
        />
      </dl>

      <div className="grid gap-6 xl:grid-cols-2">
        <MetricChart
          {...chart}
          title="RAM ที่เหลือ (KB)"
          domain={[0, heapTop]}
          series={[{ key: 'free_heap_avg', label: 'เฉลี่ย', color: AVERAGE }, { key: 'lowest', label: totalHeap ? 'ต่ำสุดตั้งแต่บอร์ดเปิด' : 'ต่ำสุด', color: LOWEST }]}
          formatValue={formatKb}
          formatTick={(value) => formatNumber(Math.round(value / 1024))}
        />
        {cpuPeak < 0 ? (
          <Card title="CPU เฉลี่ย"><EmptyState title="ยังไม่มีค่า CPU" message="เฟิร์มแวร์ที่ตู้ใช้อยู่ยังไม่ส่งค่านี้ แฟลชเฟิร์มแวร์ล่าสุดแล้วค่าจะเริ่มเข้ามา" /></Card>
        ) : (
          <MetricChart
            {...chart}
            title="CPU เฉลี่ย"
            domain={[0, 100]}
            series={[{ key: 'cpu0_avg', label: 'core 0', color: CORE_0 }, { key: 'cpu1_avg', label: 'core 1', color: CORE_1 }]}
            formatValue={formatPercent}
            formatTick={formatPercent}
          />
        )}
        <div className="xl:col-span-2">
          <MetricChart
            {...chart}
            title="สัญญาณ WiFi (dBm ใกล้ 0 คือแรง)"
            domain={[-100, 0]}
            series={[{ key: 'rssi_avg', label: 'เฉลี่ย', color: AVERAGE }, { key: 'rssi_min', label: 'ต่ำสุด', color: LOWEST }]}
            formatValue={formatDbm}
            formatTick={formatNumber}
          />
        </div>
      </div>

      <Card title="ตัวเลขทั้งหมด" description={hourly ? 'หนึ่งแถวต่อชั่วโมง' : 'หนึ่งแถวต่อวัน'} flush>
        <MetricsTable points={points} formatTime={formatTime} />
      </Card>
    </div>
  );
}

export default function MetricsPage() {
  const [params, setParams] = useSearchParams();
  const [machines, setMachines] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const request = useRef(0);

  const range = RANGES.some(({ value }) => value === params.get('range')) ? params.get('range') : '24h';
  const machineUuid = params.get('machine') ?? machines?.[0]?.machine_uuid;

  const loadMachines = useCallback(() => {
    setError(null);
    fetchMachines().then(setMachines).catch((err) => setError(err.message));
  }, []);

  // เปลี่ยนตู้หรือช่วงเวลาเร็ว ๆ: ใช้ผลของคำขอล่าสุดเท่านั้น
  const load = useCallback(async () => {
    if (!machineUuid) return;
    request.current += 1;
    const current = request.current;
    setLoading(true);
    try {
      const result = await fetchMachineMetrics(machineUuid, range);
      if (current === request.current) { setData(result); setError(null); }
    } catch (err) {
      if (current === request.current) setError(err.message);
    } finally {
      if (current === request.current) setLoading(false);
    }
  }, [machineUuid, range]);

  useEffect(loadMachines, [loadMachines]);
  useEffect(() => { setData(null); load(); }, [load]);

  const change = (key) => (event) => {
    const next = new URLSearchParams(params);
    next.set(key, event.target.value);
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="สถิติบอร์ดวงจร"
        description="RAM, CPU และสัญญาณ WiFi ของ ESP32 ในแต่ละตู้"
        actions={<Button Icon={RefreshCw} loading={loading} disabled={!machineUuid} onClick={load}>รีเฟรช</Button>}
      />
      {machines?.length > 0 && (
        <div className="mb-6 grid gap-4 sm:max-w-xl sm:grid-cols-2">
          <Select label="ตู้" value={machineUuid} onChange={change('machine')}>
            {machines.map((machine) => <option key={machine.machine_uuid} value={machine.machine_uuid}>{machine.name}</option>)}
          </Select>
          <Select label="ช่วงเวลา" value={range} onChange={change('range')}>
            {RANGES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </div>
      )}
      {error && <div className="mb-6"><ErrorState message={error} onRetry={machines ? load : loadMachines} /></div>}
      {machines?.length === 0 && (
        <Alert title="ยังไม่มีตู้"><Link to="/machines/new" className="font-semibold underline underline-offset-4">เพิ่มตู้แรก</Link></Alert>
      )}
      {!data && !error && machines?.length !== 0 && (
        <div role="status" className="space-y-6">
          <span className="sr-only">กำลังโหลดสถิติ</span>
          <Skeleton className="h-28" />
          <div className="grid gap-6 xl:grid-cols-2"><Skeleton className="h-64" /><Skeleton className="h-64" /></div>
        </div>
      )}
      {data && <Metrics data={data} />}
    </>
  );
}
