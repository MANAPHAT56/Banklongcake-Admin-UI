// AdminLogs.jsx
import { useEffect, useState, useCallback, useRef } from 'react';
import { fetchAdminLogs, fetchMachines } from '../api/adminApi';
import Navbar from './Navbar';

// ─── Constants ────────────────────────────────────────────────────────────────

const ACTION_META = {
  SLOT_OPENED: {
    label: 'เปิดช่องจ่าย',
    bg: 'bg-orange-50 dark:bg-orange-900/20', text: 'text-orange-700 dark:text-orange-400',
    ring: 'ring-orange-200 dark:ring-orange-800', dot: 'bg-orange-400',
    cardBorder: 'border-l-orange-400', headerBg: 'bg-orange-50/80 dark:bg-orange-900/20',
  },
  SLOT_UPDATED: {
    label: 'แก้ไข Slot',
    bg: 'bg-indigo-50 dark:bg-indigo-900/20', text: 'text-cb-primary-deep dark:text-indigo-400',
    ring: 'ring-indigo-200 dark:ring-indigo-800', dot: 'bg-indigo-400',
    cardBorder: 'border-l-indigo-400', headerBg: 'bg-indigo-50/80 dark:bg-indigo-900/20',
  },
  MACHINE_STATUS_UPDATED: {
    label: 'เปลี่ยนสถานะตู้',
    bg: 'bg-emerald-50 dark:bg-emerald-900/20', text: 'text-emerald-700 dark:text-emerald-400',
    ring: 'ring-emerald-200 dark:ring-emerald-800', dot: 'bg-emerald-400',
    cardBorder: 'border-l-emerald-400', headerBg: 'bg-emerald-50/80 dark:bg-emerald-900/20',
  },
  PRODUCT_CREATED: {
    label: 'เพิ่มสินค้า',
    bg: 'bg-sky-50 dark:bg-sky-900/20', text: 'text-sky-700 dark:text-sky-400',
    ring: 'ring-sky-200 dark:ring-sky-800', dot: 'bg-sky-400',
    cardBorder: 'border-l-sky-400', headerBg: 'bg-sky-50/80 dark:bg-sky-900/20',
  },
  PRODUCT_UPDATED: {
    label: 'แก้ไขสินค้า',
    bg: 'bg-violet-50 dark:bg-violet-900/20', text: 'text-violet-700 dark:text-violet-400',
    ring: 'ring-violet-200 dark:ring-violet-800', dot: 'bg-violet-400',
    cardBorder: 'border-l-violet-400', headerBg: 'bg-violet-50/80 dark:bg-violet-900/20',
  },
  PRODUCT_DELETED: {
    label: 'ลบสินค้า',
    bg: 'bg-red-50 dark:bg-red-900/20', text: 'text-red-700 dark:text-red-400',
    ring: 'ring-red-200 dark:ring-red-800', dot: 'bg-red-400',
    cardBorder: 'border-l-red-400', headerBg: 'bg-red-50/80 dark:bg-red-900/20',
  },
  PRODUCT_RESTORED: {
    label: 'กู้คืนสินค้า',
    bg: 'bg-teal-50 dark:bg-teal-900/20', text: 'text-teal-700 dark:text-teal-400',
    ring: 'ring-teal-200 dark:ring-teal-800', dot: 'bg-teal-400',
    cardBorder: 'border-l-teal-400', headerBg: 'bg-teal-50/80 dark:bg-teal-900/20',
  },
};

const DEFAULT_META = {
  label: 'อื่นๆ',
  bg: 'bg-cb-bg-soft dark:bg-slate-700', text: 'text-cb-ink-soft dark:text-slate-400',
  ring: 'ring-slate-200 dark:ring-slate-600', dot: 'bg-slate-400',
  cardBorder: 'border-l-slate-300', headerBg: 'bg-slate-50 dark:bg-slate-700/50',
};

const STATUS_LABEL = {
  ACTIVE:      'เปิดใช้งาน',
  INACTIVE:    'ปิดใช้งาน',
  MAINTENANCE: 'ซ่อมบำรุง',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('th-TH', {
    day: '2-digit', month: 'short', year: '2-digit',
    hour: '2-digit', minute: '2-digit',
  });
}

function formatPrice(val) {
  if (val === null || val === undefined) return null;
  return `฿${Number(val).toLocaleString('th-TH', { minimumFractionDigits: 2 })}`;
}

function hasDetails(details) {
  return details && Object.keys(details).length > 0;
}

// ─── Detail Modal ─────────────────────────────────────────────────────────────

function DetailRow({ label, value, highlight }) {
  if (value === null || value === undefined) return null;
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 border-b border-cb-secondary/40 dark:border-slate-700/60 last:border-0">
      <span className="text-xs font-medium text-cb-ink-soft dark:text-slate-400 shrink-0 w-28">{label}</span>
      <span className={`text-sm font-mono text-right ${highlight ? 'text-cb-primary-deep dark:text-indigo-400 font-semibold' : 'text-cb-ink dark:text-slate-200'}`}>
        {value}
      </span>
    </div>
  );
}

function ChangeRow({ label, change, format }) {
  if (!change) return null;
  const from = format ? format(change.from) : String(change.from ?? '—');
  const to   = format ? format(change.to)   : String(change.to   ?? '—');
  const changed = change.from !== change.to;
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-cb-secondary/40 dark:border-slate-700/60 last:border-0">
      <span className="text-xs font-medium text-cb-ink-soft dark:text-slate-400 shrink-0 w-28">{label}</span>
      <span className="text-sm font-mono text-right flex flex-col items-end gap-0.5">
        <span className="text-cb-ink-faint dark:text-slate-600 line-through text-xs">{from}</span>
        <span className={changed ? 'text-cb-primary-deep dark:text-indigo-400 font-semibold' : 'text-cb-ink dark:text-slate-200'}>{to}</span>
      </span>
    </div>
  );
}

function ImageChangeRow({ label, change }) {
  if (!change) return null;
  const changed = change.from !== change.to;
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-cb-secondary/40 dark:border-slate-700/60 last:border-0">
      <span className="text-xs font-medium text-cb-ink-soft dark:text-slate-400 shrink-0 w-28">{label}</span>
      <div className="flex flex-col items-end gap-1">
        {change.from
          ? <img src={change.from} alt="เดิม" className="h-10 w-10 rounded object-cover opacity-40 ring-1 ring-slate-200 dark:ring-slate-600" />
          : <span className="text-xs text-cb-ink-faint dark:text-slate-600">—</span>
        }
        {changed && (
          <>
            <span className="text-xs text-cb-ink-faint dark:text-slate-600">↓</span>
            {change.to
              ? <img src={change.to} alt="ใหม่" className="h-10 w-10 rounded object-cover ring-1 ring-indigo-300 dark:ring-indigo-700" />
              : <span className="text-xs text-cb-ink-faint dark:text-slate-600">—</span>
            }
          </>
        )}
      </div>
    </div>
  );
}

function DetailModal({ log, onClose }) {
  const backdropRef = useRef(null);
  const { action, details, machine, user, created_at } = log;
  const meta = ACTION_META[action] ?? DEFAULT_META;

  function handleBackdrop(e) {
    if (e.target === backdropRef.current) onClose();
  }

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function renderBody() {
    if (!details) return <p className="text-sm text-cb-ink-faint dark:text-slate-500 py-3">ไม่มีข้อมูลเพิ่มเติม</p>;

    switch (action) {
      case 'SLOT_OPENED':
        return (
          <>
            <DetailRow label="Slot"       value={`#${details.slotNumber}`} highlight />
            <DetailRow label="สาเหตุ"     value={details.reason} />
            {details.commandId && <DetailRow label="Command ID" value={details.commandId} />}
          </>
        );
      case 'SLOT_UPDATED': {
        const c = details.changes ?? {};
        return (
          <>
            <DetailRow label="Slot"       value={`#${details.slotNumber}`} />
            <ChangeRow label="สินค้า"     change={c.productName} />
            <ChangeRow label="Stock"      change={c.stockQuantity} format={v => v !== null && v !== undefined ? `${v} ชิ้น` : '—'} />
            <ChangeRow label="ราคา"       change={c.price} format={formatPrice} />
            <ImageChangeRow label="รูปภาพ" change={c.imageUrl} />
          </>
        );
      }
      case 'MACHINE_STATUS_UPDATED': {
        const c = details.changes ?? {};
        return (
          <ChangeRow label="สถานะ" change={c.status} format={v => STATUS_LABEL[v] ?? v ?? '—'} />
        );
      }
      case 'PRODUCT_CREATED':
        return (
          <>
            {details.productId && <DetailRow label="รหัสสินค้า" value={details.productId} />}
            <DetailRow label="ชื่อสินค้า"  value={details.name} highlight />
            <DetailRow label="ราคา"        value={formatPrice(details.price)} />
            {details.description && <DetailRow label="คำอธิบาย" value={details.description} />}
            {details.imageUrl && (
              <div className="flex items-start justify-between gap-4 py-2.5">
                <span className="text-xs font-medium text-cb-ink-soft dark:text-slate-400 shrink-0 w-28">รูปภาพ</span>
                <img src={details.imageUrl} alt="สินค้า" className="h-14 w-14 rounded-lg object-cover ring-1 ring-slate-200 dark:ring-slate-600" />
              </div>
            )}
          </>
        );
      case 'PRODUCT_UPDATED': {
        const c = details.changes ?? {};
        return (
          <>
            {details.productId && <DetailRow label="รหัสสินค้า" value={details.productId} />}
            <ChangeRow label="ชื่อสินค้า"  change={c.name} />
            <ChangeRow label="ราคา"        change={c.price}       format={formatPrice} />
            <ChangeRow label="คำอธิบาย"   change={c.description} />
            <ImageChangeRow label="รูปภาพ" change={c.imageUrl} />
          </>
        );
      }
      case 'PRODUCT_DELETED':
      case 'PRODUCT_RESTORED':
        return (
          <>
            {details.productId && <DetailRow label="รหัสสินค้า" value={details.productId} />}
            <DetailRow label="ชื่อสินค้า" value={details.name} highlight />
            <DetailRow label="ราคา"       value={formatPrice(details.price)} />
          </>
        );
      default:
        return (
          <pre className="text-xs text-cb-ink-soft dark:text-slate-400 bg-cb-bg-soft dark:bg-slate-700/50 rounded-lg p-3 overflow-x-auto whitespace-pre-wrap break-all my-1">
            {JSON.stringify(details, null, 2)}
          </pre>
        );
    }
  }

  return (
    <div
      ref={backdropRef}
      onClick={handleBackdrop}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(2px)' }}
    >
      <div
        className="w-full sm:max-w-sm bg-white dark:bg-slate-800 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden"
        style={{ animation: 'modalIn 0.18s ease-out' }}
      >
        {/* header */}
        <div className={`px-5 py-4 flex items-center justify-between ${meta.bg}`}>
          <div className="flex items-center gap-2.5">
            <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
            <span className={`text-sm font-semibold ${meta.text}`}>{meta.label}</span>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-cb-ink-faint dark:text-slate-500 hover:bg-black/5 dark:hover:bg-white/5 hover:text-cb-ink-soft transition-colors"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* detail rows */}
        <div className="px-5 py-1">{renderBody()}</div>

        {/* footer */}
        <div className="px-5 py-3 mt-1 bg-cb-bg-soft dark:bg-slate-700/40 border-t border-cb-secondary/40 dark:border-slate-700 space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-cb-ink-faint dark:text-slate-500">ตู้</span>
            <span className="text-cb-ink dark:text-slate-200 font-medium">{machine?.name ?? '—'}</span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-cb-ink-faint dark:text-slate-500">ผู้ดำเนินการ</span>
            <span className="text-cb-ink dark:text-slate-200 font-medium">{user?.email ?? `#${user?.id ?? '—'}`}</span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-cb-ink-faint dark:text-slate-500">เวลา</span>
            <span className="text-cb-ink-soft dark:text-slate-400 font-mono">{formatDate(created_at)}</span>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes modalIn {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}

// ─── Action Badge ─────────────────────────────────────────────────────────────

function ActionBadge({ action }) {
  const meta = ACTION_META[action] ?? DEFAULT_META;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${meta.bg} ${meta.text} ${meta.ring}`}>
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

// ─── Desktop Skeleton Row ─────────────────────────────────────────────────────

function SkeletonRow() {
  return (
    <tr className="border-b border-cb-secondary/40 dark:border-slate-700/50">
      {[...Array(5)].map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-4 animate-pulse rounded bg-cb-bg-soft dark:bg-slate-700" style={{ width: `${[60, 100, 80, 50, 90][i]}px` }} />
        </td>
      ))}
    </tr>
  );
}

// ─── Mobile / Tablet Log Card ─────────────────────────────────────────────────

function LogCardRow({ label, value, mono = false, faint = false }) {
  if (!value && value !== 0) return null;
  return (
    <div className="flex items-start justify-between gap-3 py-1.5 border-b border-slate-100 dark:border-slate-700/60 last:border-0">
      <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide shrink-0 pt-0.5 w-20">
        {label}
      </span>
      <span className={`text-[13px] text-right break-all leading-snug
        ${mono ? 'font-mono' : 'font-medium'}
        ${faint ? 'text-slate-400 dark:text-slate-500 text-[11px]' : 'text-slate-700 dark:text-slate-200'}
      `}>
        {value}
      </span>
    </div>
  );
}

function LogCard({ log, onDetail }) {
  const meta = ACTION_META[log.action] ?? DEFAULT_META;
  const showDetail = hasDetails(log.details);

  return (
    <article
      className={`
        relative rounded-2xl border border-slate-200 dark:border-slate-700
        border-l-4 ${meta.cardBorder}
        bg-white dark:bg-slate-800
        shadow-[0_1px_3px_rgba(0,0,0,0.06),0_4px_12px_rgba(0,0,0,0.04)]
        dark:shadow-[0_1px_3px_rgba(0,0,0,0.3)]
        overflow-hidden transition-transform duration-100 active:scale-[0.99]
      `}
    >
      {/* Card header: badge + timestamp */}
      <div className={`px-4 pt-3 pb-2.5 flex items-center justify-between gap-2 ${meta.headerBg}`}>
        <ActionBadge action={log.action} />
        <time className="text-[11px] font-mono text-slate-400 dark:text-slate-500 whitespace-nowrap tabular-nums shrink-0">
          {formatDate(log.created_at)}
        </time>
      </div>

      {/* Card body: label-value rows */}
      <div className="px-4 py-2.5">
        <LogCardRow label="ตู้"         value={log.machine?.name ?? '—'} />
        <LogCardRow label="ผู้ดำเนินการ" value={log.user?.email ?? `#${log.user?.id ?? '—'}`} mono />
      </div>

      {/* Footer: detail button */}
      {showDetail && (
        <div className="px-4 pb-3 -mt-1">
          <button
            onClick={() => onDetail(log)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cb-secondary/60 dark:border-slate-600 px-3 py-1.5 text-xs font-semibold text-cb-ink-soft dark:text-slate-400 hover:border-indigo-300 dark:hover:border-indigo-700 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 hover:text-cb-primary-deep dark:hover:text-indigo-400 transition-colors"
          >
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            ดูรายละเอียด
          </button>
        </div>
      )}
    </article>
  );
}

// ─── Mobile Skeleton Card ─────────────────────────────────────────────────────

function SkeletonCard() {
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 border-l-4 border-l-slate-200 dark:border-l-slate-600 bg-white dark:bg-slate-800 overflow-hidden">
      <div className="px-4 pt-3 pb-2.5 flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-700/40">
        <div className="h-6 w-24 bg-slate-200 dark:bg-slate-600 animate-pulse rounded-full" />
        <div className="h-3 w-20 bg-slate-100 dark:bg-slate-700 animate-pulse rounded" />
      </div>
      <div className="px-4 py-2.5 space-y-3">
        {[60, 80].map((w, i) => (
          <div key={i} className="flex justify-between border-b border-slate-100 dark:border-slate-700/60 pb-1.5 last:border-0">
            <div className="h-3 w-14 bg-slate-100 dark:bg-slate-700 animate-pulse rounded" />
            <div className="h-3 bg-slate-200 dark:bg-slate-600 animate-pulse rounded" style={{ width: w }} />
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Filter Bar ───────────────────────────────────────────────────────────────

const selectBase =
  'rounded-xl border border-cb-secondary/60 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-cb-ink dark:text-slate-200 focus:border-indigo-400 dark:focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-400/30 transition-shadow';

function FilterBar({ filters, setFilters, machines }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      <select
        className={selectBase}
        value={filters.action}
        onChange={e => setFilters(p => ({ ...p, action: e.target.value, page: 1 }))}
      >
        <option value="">การกระทำ: ทั้งหมด</option>
        <option value="SLOT_OPENED">เปิดช่องจ่าย</option>
        <option value="SLOT_UPDATED">แก้ไข Slot</option>
        <option value="MACHINE_STATUS_UPDATED">เปลี่ยนสถานะตู้</option>
        <option value="PRODUCT_CREATED">เพิ่มสินค้า</option>
        <option value="PRODUCT_UPDATED">แก้ไขสินค้า</option>
        <option value="PRODUCT_DELETED">ลบสินค้า</option>
        <option value="PRODUCT_RESTORED">กู้คืนสินค้า</option>
      </select>

      <select
        className={selectBase}
        value={filters.machineId}
        onChange={e => setFilters(p => ({ ...p, machineId: e.target.value, page: 1 }))}
      >
        <option value="">ตู้: ทั้งหมด</option>
        {machines.map(m => (
          <option key={m.machine_uuid} value={m.machine_uuid}>{m.name}</option>
        ))}
      </select>

      {(filters.action || filters.machineId) && (
        <button
          onClick={() => setFilters(p => ({ ...p, action: '', machineId: '', page: 1 }))}
          className="text-sm font-medium text-cb-primary-deep dark:text-indigo-400 hover:opacity-80 px-1 transition-opacity"
        >
          ล้างตัวกรอง
        </button>
      )}
    </div>
  );
}

// ─── Pagination ───────────────────────────────────────────────────────────────

function Pagination({ page, totalPages, total, limit, onChange }) {
  if (totalPages <= 1) return null;

  const from = (page - 1) * limit + 1;
  const to   = Math.min(page * limit, total);

  const pages = Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
    if (totalPages <= 5) return i + 1;
    if (page <= 3) return i + 1;
    if (page >= totalPages - 2) return totalPages - 4 + i;
    return page - 2 + i;
  });

  const btnBase = 'rounded-xl px-2.5 py-1.5 text-sm text-cb-ink-soft dark:text-slate-400 hover:bg-cb-bg-soft dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors';

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pb-20 sm:pb-8 mt-4">
      <p className="text-sm text-cb-ink-soft dark:text-slate-400">
        แสดง <span className="font-medium text-cb-ink dark:text-slate-200">{from}–{to}</span> จาก{' '}
        <span className="font-medium text-cb-ink dark:text-slate-200">{total.toLocaleString()}</span> รายการ
      </p>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => onChange(1)} disabled={page === 1} className={btnBase}>«</button>
        <button type="button" onClick={() => onChange(page - 1)} disabled={page === 1} className={btnBase}>‹</button>

        {pages.map(p => (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            className={`rounded-xl min-w-[34px] px-2.5 py-1.5 text-sm font-medium transition-colors
              ${p === page
                ? 'cb-btn cb-btn-primary'
                : 'text-cb-ink-soft dark:text-slate-400 hover:bg-cb-bg-soft dark:hover:bg-slate-700'}`}
          >{p}</button>
        ))}

        <button type="button" onClick={() => onChange(page + 1)} disabled={page === totalPages} className={btnBase}>›</button>
        <button type="button" onClick={() => onChange(totalPages)} disabled={page === totalPages} className={btnBase}>»</button>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminLogs() {
  const [logs, setLogs]             = useState([]);
  const [machines, setMachines]     = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState(null);
  const [selectedLog, setSelectedLog] = useState(null);

  const [filters, setFilters] = useState({
    action: '', machineId: '', page: 1, limit: 50,
  });

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [filters.page]);

  useEffect(() => {
    fetchMachines().then(setMachines).catch(() => {});
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    fetchAdminLogs({
      page:      filters.page,
      limit:     filters.limit,
      action:    filters.action    || undefined,
      machineId: filters.machineId || undefined,
    })
      .then(data => {
        setLogs(data.logs);
        setPagination(data.pagination);
      })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, [filters]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="min-h-screen cb-page-bg dark:bg-slate-900">
      <Navbar />

      {/* ── Header ── */}
      <header className="border-b border-cb-secondary/60 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md sticky top-0 z-10 px-4 py-4 sm:px-6 sm:py-5">
        <div className="mx-auto max-w-5xl flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-cb-ink dark:text-slate-100 tracking-tight sm:text-2xl">ประวัติการจัดการ</h1>
            <p className="mt-0.5 text-sm text-cb-ink-soft dark:text-slate-400">บันทึกการกระทำของแอดมินทั้งหมด</p>
          </div>
          {!loading && !error && (
            <p className="text-sm text-cb-ink-soft dark:text-slate-400">
              ทั้งหมด <span className="font-semibold text-cb-ink dark:text-slate-200">{pagination.total.toLocaleString()}</span> รายการ
            </p>
          )}
        </div>
      </header>

      {/* ── Filter ── */}
      <div className="border-b border-cb-secondary/60 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm px-4 py-3 sm:px-6">
        <div className="mx-auto max-w-5xl">
          <FilterBar filters={filters} setFilters={setFilters} machines={machines} />
        </div>
      </div>

      {/* ── Main ── */}
      <main className="mx-auto max-w-5xl p-4 sm:p-6 space-y-4">

        {error && (
          <div className="rounded-2xl bg-red-50 dark:bg-red-900/20 px-4 py-3 text-sm text-red-700 dark:text-red-400 ring-1 ring-red-200 dark:ring-red-800 flex items-start gap-3">
            <svg className="h-5 w-5 text-red-500 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span>{error}</span>
          </div>
        )}

        {/* ── Desktop Table ── */}
        {!loading && !error && (
          <section className="hidden sm:block">
            <div className="overflow-hidden rounded-2xl border border-cb-secondary/60 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-[0_1px_4px_rgba(0,0,0,0.06)] dark:shadow-[0_1px_4px_rgba(0,0,0,0.3)]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 bg-cb-bg-soft dark:bg-slate-700/40 text-left text-xs font-semibold uppercase tracking-wide text-cb-ink-soft dark:text-slate-400">
                      <th className="px-4 py-3 whitespace-nowrap">เวลา</th>
                      <th className="px-4 py-3">การกระทำ</th>
                      <th className="px-4 py-3">ตู้</th>
                      <th className="px-4 py-3">ผู้ดำเนินการ</th>
                      <th className="px-4 py-3"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.length === 0
                      ? (
                        <tr>
                          <td colSpan={5} className="py-16 text-center text-sm text-cb-ink-faint dark:text-slate-500">
                            ไม่พบรายการประวัติ
                          </td>
                        </tr>
                      )
                      : logs.map(log => (
                        <tr key={log.id}
                          className="border-b border-cb-secondary/40 dark:border-slate-700/50 transition-colors hover:bg-cb-bg-soft/60 dark:hover:bg-slate-700/30 last:border-0">
                          <td className="px-4 py-3 whitespace-nowrap text-xs text-cb-ink-soft dark:text-slate-400 font-mono tabular-nums">
                            {formatDate(log.created_at)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <ActionBadge action={log.action} />
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {log.machine
                              ? <span className="text-cb-ink dark:text-slate-200 font-medium">{log.machine.name}</span>
                              : <span className="text-cb-ink-faint dark:text-slate-600">—</span>
                            }
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className="text-cb-ink-soft dark:text-slate-400 text-xs">{log.user?.email ?? `#${log.user?.id ?? '—'}`}</span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-right">
                            {hasDetails(log.details) && (
                              <button
                                onClick={() => setSelectedLog(log)}
                                className="inline-flex items-center gap-1 rounded-lg border border-cb-secondary/60 dark:border-slate-600 px-2.5 py-1 text-xs font-medium text-cb-ink-soft dark:text-slate-400 hover:border-indigo-300 dark:hover:border-indigo-700 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 hover:text-cb-primary-deep dark:hover:text-indigo-400 transition-colors"
                              >
                                <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                                รายละเอียด
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    }
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* ── Loading Skeletons ── */}
        {loading && (
          <>
            {/* Desktop */}
            <div className="hidden sm:block overflow-hidden rounded-2xl border border-cb-secondary/60 dark:border-slate-700 bg-white dark:bg-slate-800">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px]">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 bg-cb-bg-soft dark:bg-slate-700/40">
                      {[...Array(5)].map((_, i) => (
                        <th key={i} className="px-4 py-3">
                          <div className="h-3 w-16 bg-cb-secondary/50 dark:bg-slate-600 animate-pulse rounded-lg" />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[...Array(8)].map((_, i) => <SkeletonRow key={i} />)}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile / tablet */}
            <div
              className="sm:hidden"
              style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: '0.75rem' }}
              aria-label="กำลังโหลด"
            >
              {[...Array(6)].map((_, i) => <SkeletonCard key={i} />)}
            </div>
          </>
        )}

        {/* ── Mobile / Tablet Card Grid ── */}
        {!loading && !error && (
          <section
            className="sm:hidden"
            aria-label="รายการประวัติ"
            aria-live="polite"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))',
              gap: '0.75rem',
            }}
          >
            {logs.length === 0
              ? (
                <div className="col-span-full flex flex-col items-center justify-center py-20 gap-3">
                  <div className="h-16 w-16 rounded-2xl bg-cb-bg-soft dark:bg-slate-700 flex items-center justify-center">
                    <svg className="h-8 w-8 text-cb-ink-faint dark:text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                  </div>
                  <p className="text-sm font-medium text-cb-ink-soft dark:text-slate-400">ไม่พบรายการประวัติ</p>
                </div>
              )
              : logs.map(log => (
                <LogCard key={log.id} log={log} onDetail={setSelectedLog} />
              ))
            }
          </section>
        )}

        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          limit={filters.limit}
          onChange={p => setFilters(prev => ({ ...prev, page: p }))}
        />
      </main>

      {selectedLog && (
        <DetailModal log={selectedLog} onClose={() => setSelectedLog(null)} />
      )}
    </div>
  );
}