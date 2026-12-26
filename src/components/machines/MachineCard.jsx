import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { formatMoney, formatNumber, timeAgo } from '../../lib/format';
import { CONNECTION, OPERATIONAL, SERVICE } from '../../lib/status';
import { Badge, IconButton, StatusBadge } from '../ui';

function CopyId({ value }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false); // เบราว์เซอร์ไม่อนุญาต: รหัสยังแสดงให้เลือกคัดลอกเองได้
    }
  }
  return (
    <span className="flex items-center gap-1 text-xs text-fg-muted">
      <span className="truncate" title={value}>{value}</span>
      <button type="button" aria-label="คัดลอกรหัสตู้" onClick={copy} className="shrink-0 rounded-sm p-1.5 hover:bg-secondary">
        {copied ? <Check aria-hidden="true" className="size-4 text-success" /> : <Copy aria-hidden="true" className="size-4" />}
      </button>
      <span role="status" className="sr-only">{copied ? 'คัดลอกแล้ว' : ''}</span>
    </span>
  );
}

/** หนึ่งแถวในรายการตู้ */
export default function MachineCard({ machine, live, onDelete, onRestore }) {
  const uuid = machine.machine_uuid;
  const state = live?.operationalState ?? machine.operational_state;
  const lastSeen = live?.lastSeenAt ?? machine.last_seen_at;

  return (
    <li className="grid items-center gap-4 p-4 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,2fr)_minmax(0,1.3fr)_auto]">
      <div className="min-w-0">
        <Link to={`/machines/${uuid}`} className="font-semibold underline-offset-4 hover:text-primary hover:underline">{machine.name}</Link>
        <p className="text-sm text-fg-secondary">{[machine.location, machine.province].filter(Boolean).join(', ')}</p>
        <CopyId value={uuid} />
      </div>
      <div className="flex flex-wrap gap-2">
        {machine.is_deleted && <Badge tone="danger" Icon={Trash2}>ถูกลบ</Badge>}
        <StatusBadge map={CONNECTION} value={live?.connectionStatus ?? machine.connection_status} />
        <StatusBadge map={SERVICE} value={machine.service_status} />
        {state && state !== 'IDLE' && <StatusBadge map={OPERATIONAL} value={state} />}
      </div>
      <div className="text-sm">
        <p><span className="font-semibold">{formatMoney(machine.total_revenue)}</span> <span className="text-fg-secondary">จาก {formatNumber(machine.sales_count)} รายการ</span></p>
        <p className="text-fg-muted">{lastSeen ? `ติดต่อล่าสุด ${timeAgo(lastSeen)}` : 'ยังไม่เคยเชื่อมต่อ'}</p>
      </div>
      <div className="flex items-center gap-1">
        {machine.is_deleted ? (
          <IconButton label={`กู้คืน ${machine.name}`} Icon={RotateCcw} onClick={onRestore} />
        ) : (
          <>
            <Link to={`/machines/${uuid}?tab=slots`} className="ds-btn ds-btn-secondary">จัดการช่อง</Link>
            <Link to={`/machines/${uuid}/edit`} aria-label={`แก้ไข ${machine.name}`} data-tooltip="แก้ไข" className="ds-icon-btn ds-tooltip"><Pencil aria-hidden="true" /></Link>
            <button type="button" aria-label={`ลบ ${machine.name}`} data-tooltip="ลบ" onClick={onDelete} className="ds-icon-btn ds-tooltip"><Trash2 aria-hidden="true" /></button>
          </>
        )}
      </div>
    </li>
  );
}
