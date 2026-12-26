// ชุด component กลางของ Admin: รูปแบบอยู่ใน design-system/COMPONENT_GUIDELINES.md
import { useId, useLayoutEffect, useRef, useState } from 'react';
import {
  AlertCircle, AlertTriangle, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Inbox, Info, Loader2, RefreshCw, Search, SlidersHorizontal, X,
} from 'lucide-react';

const cx = (...names) => names.filter(Boolean).join(' ');

export function Button({ variant = 'secondary', size = 'md', loading = false, Icon, children, className, disabled, type = 'button', ...props }) {
  const LeadingIcon = loading ? Loader2 : Icon;
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx('ds-btn', `ds-btn-${variant}`, size !== 'md' && `ds-btn-${size}`, className)}
      {...props}
    >
      {LeadingIcon && <LeadingIcon aria-hidden="true" className={loading ? 'animate-spin' : undefined} />}
      {children}
    </button>
  );
}

/** ปุ่มไอคอนต้องมี label เสมอ: ใช้เป็นทั้งชื่อสำหรับ screen reader และ tooltip */
export function IconButton({ label, Icon, loading = false, className, disabled, ...props }) {
  const Shown = loading ? Loader2 : Icon;
  return (
    <button type="button" aria-label={label} data-tooltip={label} disabled={disabled || loading} className={cx('ds-icon-btn ds-tooltip', className)} {...props}>
      <Shown aria-hidden="true" className={loading ? 'animate-spin' : undefined} />
    </button>
  );
}

function Field({ label, hideLabel = false, hint, error, required, className, children }) {
  const id = useId();
  const described = cx(hint && `${id}-hint`, error && `${id}-error`) || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'ds-label'}>
        {label}{required && <span className="font-normal text-fg-muted"> (จำเป็น)</span>}
      </label>
      {children({ id, required, 'aria-invalid': error ? true : undefined, 'aria-describedby': described })}
      {hint && <p id={`${id}-hint`} className="ds-hint">{hint}</p>}
      {error && <p id={`${id}-error`} className="ds-field-error">{error}</p>}
    </div>
  );
}

export function Input({ label, hint, error, required, className, ...props }) {
  return (
    <Field {...{ label, hint, error, required, className }}>
      {(field) => <input className="ds-input" {...field} {...props} />}
    </Field>
  );
}

export function Textarea({ label, hint, error, required, className, ...props }) {
  return (
    <Field {...{ label, hint, error, required, className }}>
      {(field) => <textarea className="ds-input" {...field} {...props} />}
    </Field>
  );
}

export function Select({ label, hint, error, required, className, children, ...props }) {
  return (
    <Field {...{ label, hint, error, required, className }}>
      {(field) => <select className="ds-input" {...field} {...props}>{children}</select>}
    </Field>
  );
}

export function Checkbox({ label, className, ...props }) {
  return (
    <label className={cx('inline-flex min-h-(--size-control-md) items-center gap-2 text-sm', className)}>
      <input type="checkbox" className="size-5 accent-primary" {...props} />
      {label}
    </label>
  );
}

export function SearchInput({ label, hideLabel, className, ...props }) {
  return (
    <div className={className}>
      <Field label={label} hideLabel={hideLabel}>
        {(field) => (
          <div className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-fg-muted" />
            <input type="search" className="ds-input pl-10" {...field} {...props} />
          </div>
        )}
      </Field>
    </div>
  );
}

/**
 * แถบตัวกรองเหนือรายการ: ช่องค้นหาเห็นตลอด ที่เหลือพับไว้
 * activeCount = จำนวนตัวกรองที่พับอยู่และกำลังมีผล (ไม่นับคำค้นและการเรียงลำดับ)
 */
export function FilterBar({ search, activeCount = 0, onClear, children }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="mb-6 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {search && <div className="min-w-48 flex-1 sm:max-w-md">{search}</div>}
        <Button Icon={SlidersHorizontal} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          ตัวกรอง{activeCount > 0 && ` (${activeCount})`}
          <ChevronDown aria-hidden="true" className={open ? 'rotate-180' : undefined} />
        </Button>
        {activeCount > 0 && <Button variant="ghost" onClick={onClear}>ล้างตัวกรอง</Button>}
      </div>
      <div id={id} hidden={!open}>
        <Card><div className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-4">{children}</div></Card>
      </div>
    </div>
  );
}

export function Card({ as: Tag = 'section', title, description, actions, children, className, flush = false }) {
  return (
    <Tag className={cx('ds-card', className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div>
            <h2 className="text-lg font-semibold">{title}</h2>
            {description && <p className="text-sm text-fg-secondary">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {flush ? children : <div className="p-4">{children}</div>}
    </Tag>
  );
}

export function Badge({ tone = 'neutral', Icon, children }) {
  return (
    <span className={`ds-badge ds-badge-${tone}`}>
      {Icon && <Icon aria-hidden="true" />}
      {children}
    </span>
  );
}

/** แปลงรหัสสถานะเป็นป้าย โดยอ่านคำแปลจาก lib/status.js */
export function StatusBadge({ map, value }) {
  const meta = map[value] ?? { label: value ?? 'ไม่ทราบสถานะ', tone: 'neutral', Icon: CircleHelp };
  return <Badge tone={meta.tone} Icon={meta.Icon}>{meta.label}</Badge>;
}

const ALERT_ICON = { success: CheckCircle2, warning: AlertTriangle, danger: AlertCircle, info: Info };

export function Alert({ tone = 'info', title, children, action, className }) {
  const Icon = ALERT_ICON[tone];
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cx('ds-alert', `ds-alert-${tone}`, className)}>
      <Icon aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="break-words">{children}</div>}
      </div>
      {action}
    </div>
  );
}

export function ErrorState({ title = 'โหลดข้อมูลไม่สำเร็จ', message, onRetry }) {
  return (
    <Alert tone="danger" title={title} action={onRetry && <Button size="sm" Icon={RefreshCw} onClick={onRetry}>ลองอีกครั้ง</Button>}>
      {message}
    </Alert>
  );
}

export function EmptyState({ title, message, action, Icon = Inbox }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
      <Icon aria-hidden="true" className="size-8 text-fg-muted" />
      <p className="font-semibold">{title}</p>
      {message && <p className="max-w-prose text-sm text-fg-secondary">{message}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }) {
  return <div aria-hidden="true" className={cx('ds-skeleton', className)} />;
}

export function SkeletonList({ rows = 5, className = 'h-14' }) {
  return (
    <div role="status" className="space-y-2">
      <span className="sr-only">กำลังโหลดข้อมูล</span>
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className={className} />)}
    </div>
  );
}

/**
 * ใช้ <dialog> ของเบราว์เซอร์: ล็อก focus ในกล่อง ปิดด้วย Esc และคืน focus ให้ปุ่มเดิมเอง
 * busy = กำลังบันทึก จึงยังปิดไม่ได้
 */
export function Dialog({ title, description, onClose, busy = false, wide = false, drawer = false, footer, children }) {
  const ref = useRef(null);
  const id = useId();

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined}
      className={cx('ds-dialog', wide && 'ds-dialog-wide', drawer && 'ds-drawer')}
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
      onClose={(event) => {
        if (event.target !== ref.current || ref.current.open) return;
        if (busy) ref.current.showModal(); else onClose();
      }}
      onMouseDown={(event) => { if (event.target === ref.current && !busy) onClose(); }}
    >
      <div className={cx('flex flex-col', drawer && 'min-h-full')}>
        <header className="flex items-start justify-between gap-4 px-6 pt-6 pb-4">
          <div className="min-w-0">
            <h2 id={`${id}-title`} className="text-xl font-semibold break-words">{title}</h2>
            {description && <p id={`${id}-description`} className="mt-1 text-sm text-fg-secondary">{description}</p>}
          </div>
          <button type="button" aria-label="ปิดหน้าต่าง" disabled={busy} onClick={onClose} className="ds-icon-btn -mt-2 -mr-2">
            <X aria-hidden="true" />
          </button>
        </header>
        <div className="flex-1 px-6 pb-6">{children}</div>
        {footer && <footer className="flex flex-col-reverse gap-2 border-t border-line px-6 py-4 sm:flex-row sm:justify-end">{footer}</footer>}
      </div>
    </dialog>
  );
}

export function ConfirmDialog({ title, children, confirmLabel, tone = 'primary', busy, error, onConfirm, onClose, confirmDisabled }) {
  // busy มีผลหลัง render รอบถัดไป จึงใช้ ref กันการกดซ้ำที่มาก่อนหน้านั้น
  const running = useRef(false);
  const confirm = async () => {
    if (running.current) return;
    running.current = true;
    try { await onConfirm(); } finally { running.current = false; }
  };

  return (
    <Dialog
      title={title}
      busy={busy}
      onClose={onClose}
      footer={(
        <>
          <Button onClick={onClose} disabled={busy}>ยกเลิก</Button>
          <Button variant={tone} loading={busy} disabled={confirmDisabled} onClick={confirm}>{confirmLabel}</Button>
        </>
      )}
    >
      <div className="space-y-4 text-fg-secondary">
        {children}
        {error && <Alert tone="danger">{error}</Alert>}
      </div>
    </Dialog>
  );
}

/** แท็บตามแบบ WAI-ARIA: ลูกศรซ้าย/ขวา Home End เลื่อนแท็บ */
export function Tabs({ label, tabs, value, onChange, children }) {
  const id = useId();
  const refs = useRef({});
  const move = (event) => {
    const index = tabs.findIndex((tab) => tab.value === value);
    const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const target = tabs[(next + tabs.length) % tabs.length].value;
    onChange(target);
    refs.current[target]?.focus();
  };
  return (
    <>
      <div role="tablist" aria-label={label} className="ds-tabs" onKeyDown={move}>
        {tabs.map((tab) => (
          <button
            key={tab.value}
            ref={(node) => { refs.current[tab.value] = node; }}
            type="button"
            role="tab"
            id={`${id}-${tab.value}`}
            aria-selected={tab.value === value}
            aria-controls={`${id}-panel`}
            tabIndex={tab.value === value ? 0 : -1}
            onClick={() => onChange(tab.value)}
            className="ds-tab"
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${value}`} className="pt-6">{children}</div>
    </>
  );
}

export function Pagination({ page, totalPages, total, limit, onChange }) {
  if (!total) return null;
  const from = (page - 1) * limit + 1;
  return (
    <nav aria-label="เปลี่ยนหน้า" className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-fg-secondary">
        แสดง {from.toLocaleString()} ถึง {Math.min(page * limit, total).toLocaleString()} จาก {total.toLocaleString()} รายการ
      </p>
      {totalPages > 1 && (
        <div className="flex items-center gap-2">
          <Button size="sm" Icon={ChevronLeft} disabled={page <= 1} onClick={() => onChange(page - 1)}>ก่อนหน้า</Button>
          <span className="px-2 text-sm tabular-nums">หน้า {page} จาก {totalPages}</span>
          <Button size="sm" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>ถัดไป<ChevronRight aria-hidden="true" /></Button>
        </div>
      )}
    </nav>
  );
}

export function PageHeader({ title, description, actions, badges }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold break-words">{title}</h1>
        {description && <p className="mt-1 text-fg-secondary">{description}</p>}
        {badges && <div className="mt-3 flex flex-wrap gap-2">{badges}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

/** รายการคู่ชื่อ/ค่า */
export function Facts({ items, className }) {
  return (
    <dl className={cx('grid gap-x-6 gap-y-4', className ?? 'sm:grid-cols-2 lg:grid-cols-3')}>
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-sm text-fg-muted">{label}</dt>
          <dd className="font-medium break-words">{value ?? 'ไม่มีข้อมูล'}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ProductImage({ src, className = 'size-12' }) {
  return src
    ? <img src={src} alt="" loading="lazy" className={cx('shrink-0 rounded-md bg-surface-sunken object-cover', className)} />
    : <span aria-hidden="true" className={cx('grid shrink-0 place-items-center rounded-md bg-surface-sunken text-fg-muted', className)}><Inbox className="size-5" /></span>;
}
