import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Pencil, Power } from 'lucide-react';
import { fetchAdminLogs, fetchMachine, updateMachineStatusApi } from '../api/adminApi';
import MachineFirmware from '../components/machines/MachineFirmware';
import MachineQr from '../components/machines/MachineQr';
import SlotManager from '../components/slots/SlotManager';
import { Alert, Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, Facts, PageHeader, Select, SkeletonList, StatusBadge, Tabs } from '../components/ui';
import { useMachineStream } from '../hooks/useMachineStream';
import { formatDateTime, formatDuration, formatMoney, formatNumber } from '../lib/format';
import { actionLabel } from '../lib/logs';
import { CONNECTION, OPERATIONAL, SERVICE } from '../lib/status';
import { useNotif } from '../NotifContext';

const TABS = [
  { value: 'slots', label: 'ช่องสินค้า' },
  { value: 'qr', label: 'QR หน้าตู้' },
  { value: 'overview', label: 'ข้อมูลตู้' },
  { value: 'logs', label: 'ประวัติการทำงาน' },
  { value: 'firmware', label: 'เฟิร์มแวร์' },
];

function mergeEvent(machine, event) {
  const live = event.telemetry ?? {};
  const pick = (snake, camel) => live[camel] ?? live[snake] ?? machine.telemetry?.[snake];
  return {
    ...machine,
    connection_status: event.connectionStatus ?? machine.connection_status,
    operational_state: event.operationalState ?? machine.operational_state,
    last_seen_at: event.lastSeenAt ?? event.last_seen_at ?? machine.last_seen_at,
    telemetry: {
      firmware_version: pick('firmware_version', 'firmwareVersion'),
      restart_count: pick('restart_count', 'restartCount'),
      free_heap: pick('free_heap', 'freeHeap'),
      uptime_seconds: pick('uptime_seconds', 'uptimeSeconds'),
      rssi: pick('rssi', 'rssi'),
      carrier: pick('carrier', 'carrier'),
      signal_type: pick('signal_type', 'signalType'),
    },
  };
}

function Overview({ machine }) {
  const { telemetry } = machine;
  const hasPosition = machine.latitude != null && machine.longitude != null;
  return (
    <div className="space-y-6">
      <Card title="ข้อมูลตู้">
        <Facts items={[
          ['ชื่อตู้', machine.name],
          ['ที่ตั้ง', machine.location],
          ['จังหวัด', machine.province || null],
          ['พิกัด', hasPosition ? (
            <a className="underline" target="_blank" rel="noreferrer" title="เปิดใน Google Maps" href={`https://www.google.com/maps/search/?api=1&query=${machine.latitude},${machine.longitude}`}>
              {machine.latitude}, {machine.longitude}
            </a>
          ) : null],
          ['รหัสตู้', machine.machine_uuid],
        ]} />
      </Card>
      <Card title="การขาย">
        <Facts items={[
          ['จำนวนที่ขาย', `${formatNumber(machine.sales_count)} รายการ`],
          ['รายได้รวม', formatMoney(machine.total_revenue)],
          ['ขายล่าสุด', machine.last_transaction_at ? formatDateTime(machine.last_transaction_at) : 'ยังไม่มีการขาย'],
        ]} />
      </Card>
      <Card title="การทำงานของตู้">
        <Facts items={[
          ['ติดต่อล่าสุด', machine.last_seen_at ? formatDateTime(machine.last_seen_at) : 'ยังไม่เคยเชื่อมต่อ'],
          ['เปิดเครื่องต่อเนื่อง', formatDuration(telemetry.uptime_seconds)],
          ['จำนวนครั้งที่เริ่มใหม่', telemetry.restart_count],
          ['เวอร์ชันเฟิร์มแวร์', telemetry.firmware_version],
          ['ความแรงสัญญาณ', telemetry.rssi == null ? null : `${telemetry.rssi} dBm`],
          ['เครือข่าย', [telemetry.carrier, telemetry.signal_type].filter(Boolean).join(' ') || null],
          ['หน่วยความจำว่าง', telemetry.free_heap == null ? null : `${formatNumber(Math.round(telemetry.free_heap / 1024))} KB`],
        ]} />
      </Card>
    </div>
  );
}

function MachineLogs({ machineUuid }) {
  const [logs, setLogs] = useState(null);
  const [error, setError] = useState(null);
  const load = useCallback(async () => {
    try {
      setError(null);
      setLogs((await fetchAdminLogs({ machineUuid, limit: 20 })).logs ?? []);
    } catch (err) {
      setError(err.message);
    }
  }, [machineUuid]);
  useEffect(() => { load(); }, [load]);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!logs) return <SkeletonList />;
  return (
    <Card title="20 รายการล่าสุด" actions={<Link to="/logs" className="ds-btn ds-btn-secondary ds-btn-sm">ดูประวัติทั้งหมด</Link>} flush>
      {logs.length === 0 ? <EmptyState title="ยังไม่มีประวัติของตู้นี้" /> : (
        <ul className="divide-y divide-line">
          {logs.map((log) => (
            <li key={log.id} className="flex flex-wrap justify-between gap-x-4 px-4 py-3">
              <div>
                <p className="font-medium">{actionLabel(log)}</p>
                <p className="text-sm text-fg-secondary">{log.user?.email ?? 'ไม่ทราบผู้ดำเนินการ'}</p>
              </div>
              <p className="text-sm text-fg-muted">{formatDateTime(log.created_at)}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function ServiceStatusDialog({ machine, onSaved, onClose }) {
  const { addNotification } = useNotif();
  const [status, setStatus] = useState(machine.service_status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await updateMachineStatusApi(machine.machine_uuid, status);
      addNotification({ type: 'success', title: 'เปลี่ยนการให้บริการแล้ว', message: `${machine.name}: ${SERVICE[status].label}` });
      onSaved(status);
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <ConfirmDialog
      title={`เปลี่ยนการให้บริการ ${machine.name}`}
      confirmLabel="เปลี่ยนการให้บริการ"
      busy={busy}
      error={error}
      confirmDisabled={status === machine.service_status}
      onConfirm={save}
      onClose={onClose}
    >
      <p>มีผลกับทุกช่องในตู้ ถ้าต้องการหยุดขายแค่บางช่อง ให้ปิดใช้งานช่องนั้นแทน</p>
      <Select label="การให้บริการ" value={status} disabled={busy} onChange={(event) => setStatus(event.target.value)}>
        {Object.entries(SERVICE).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
      </Select>
    </ConfirmDialog>
  );
}

export default function MachineDetailPage() {
  const { machineUuid } = useParams();
  const [params, setParams] = useSearchParams();
  const [machine, setMachine] = useState(null);
  const [error, setError] = useState(null);
  const [changingService, setChangingService] = useState(false);
  const tab = TABS.some(({ value }) => value === params.get('tab')) ? params.get('tab') : 'slots';

  const load = useCallback(async () => {
    try {
      setError(null);
      setMachine(await fetchMachine(machineUuid, { includeDeleted: true }));
    } catch (err) {
      setError(err.message);
    }
  }, [machineUuid]);

  useEffect(() => { load(); }, [load]);

  useMachineStream(machineUuid, (event) => {
    if (['machine_status', 'connection_status', 'telemetry_update'].includes(event.type)) {
      setMachine((prev) => prev && mergeEvent(prev, event));
    }
  });

  if (error) return <ErrorState title="เปิดข้อมูลตู้ไม่สำเร็จ" message={error} onRetry={load} />;
  if (!machine) return <SkeletonList rows={4} className="h-24" />;

  const offline = machine.connection_status !== 'ONLINE';

  return (
    <>
      <PageHeader
        title={machine.name}
        description={[machine.location, machine.province].filter(Boolean).join(', ')}
        badges={(
          <>
            {machine.is_deleted && <Badge tone="danger">ถูกลบ</Badge>}
            <StatusBadge map={CONNECTION} value={machine.connection_status} />
            <StatusBadge map={SERVICE} value={machine.service_status} />
            <StatusBadge map={OPERATIONAL} value={machine.operational_state} />
          </>
        )}
        actions={!machine.is_deleted && (
          <>
            <Button Icon={Power} onClick={() => setChangingService(true)}>เปลี่ยนการให้บริการ</Button>
            <Link to="edit" className="ds-btn ds-btn-secondary"><Pencil aria-hidden="true" />แก้ไขข้อมูล</Link>
          </>
        )}
      />

      {machine.is_deleted && <Alert tone="warning" title="ตู้นี้ถูกลบแล้ว" className="mb-6">กู้คืนจากรายการตู้ก่อนจึงจะแก้ไขช่องหรือสั่งงานตู้ได้</Alert>}
      {!machine.is_deleted && offline && (
        <Alert tone="warning" title="ตู้ไม่ได้ออนไลน์" className="mb-6">
          {machine.last_seen_at ? `ติดต่อครั้งล่าสุด ${formatDateTime(machine.last_seen_at)} ` : 'ตู้ยังไม่เคยเชื่อมต่อ '}
          การแก้ไขช่องจะบันทึกในระบบ แต่ยังยืนยันไม่ได้ว่าตู้แสดงผลตามแล้ว
        </Alert>
      )}

      <Tabs label="ข้อมูลของตู้" tabs={TABS} value={tab} onChange={(value) => setParams({ tab: value }, { replace: true })}>
        {tab === 'slots' && <SlotManager machineUuid={machineUuid} connection={machine.connection_status} readOnly={machine.is_deleted} />}
        {tab === 'qr' && (machine.is_deleted
          ? <EmptyState title="ตู้ที่ถูกลบไม่มี QR" />
          : <MachineQr machine={machine} />)}
        {tab === 'overview' && <Overview machine={machine} />}
        {tab === 'firmware' && (machine.is_deleted
          ? <EmptyState title="ตู้ที่ถูกลบอัปเดตเฟิร์มแวร์ไม่ได้" />
          : <MachineFirmware machine={machine} />)}
        {tab === 'logs' && <MachineLogs machineUuid={machineUuid} />}
      </Tabs>

      {changingService && (
        <ServiceStatusDialog
          machine={machine}
          onSaved={(status) => setMachine((prev) => ({ ...prev, service_status: status }))}
          onClose={() => setChangingService(false)}
        />
      )}
    </>
  );
}
