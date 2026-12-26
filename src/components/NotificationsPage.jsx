import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BellOff, PackageX, WifiOff } from 'lucide-react';
import {
  completeAllNotificationItems, completeNotificationItem, fetchNotifications, markAllNotificationItemsRead,
  markNotificationItemRead, markNotificationRead, resolveNotification,
} from '../api/adminApi';
import { useAdminStream } from '../hooks/useAdminStream';
import { useDebouncedCallback } from '../hooks/useDebouncedCallback';
import { affectsNotifications } from '../lib/eventStream';
import { timeAgo } from '../lib/format';
import { useNotif } from '../NotifContext';
import { Badge, Button, Card, Checkbox, ConfirmDialog, EmptyState, ErrorState, FilterBar, PageHeader, Pagination, SearchInput, Select, SkeletonList, StatusBadge } from './ui';

const LIMIT = 20;
const DEFAULT_FILTERS = { type: 'ALL', unreadOnly: false, includeResolved: false, searchQuery: '' };
const TYPE = {
  OUT_OF_STOCK: { label: 'สินค้าหมด', tone: 'warning', Icon: PackageX },
  ERROR: { label: 'ข้อผิดพลาด', tone: 'danger', Icon: AlertTriangle },
  OFFLINE: { label: 'ขาดการติดต่อ', tone: 'neutral', Icon: WifiOff },
};

const activeItems = (notif) => (notif.items ?? []).filter((item) => item.status === 'ACTIVE');
const isUnread = (notif) => !notif.resolvedAt && (
  notif.type === 'OUT_OF_STOCK' ? activeItems(notif).some((item) => !item.acknowledgedAt) : !notif.isRead
);

/** ข้อความบอกผู้อ่าน สินค้าหมดที่ยังไม่ปิดแสดงชื่อในแต่ละช่องอยู่แล้ว */
function readerText(notif) {
  if (notif.type === 'OUT_OF_STOCK') {
    if (!notif.resolvedAt) return null;
    const emails = [...new Set((notif.items ?? []).filter((item) => item.acknowledgedAt).map((item) => item.acknowledgedBy?.email).filter(Boolean))];
    return emails.length > 0 ? `อ่านแล้วโดย ${emails.join(', ')}` : null;
  }
  if (!notif.readBy) return null;
  return `อ่านแล้วโดย ${notif.readBy.email} ${timeAgo(notif.readAt)}`;
}

function StockItem({ item, busy, onRead, onComplete }) {
  const acknowledged = Boolean(item.acknowledgedAt);
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-3">
      <div>
        <p className="font-medium">ช่อง {item.slotNumber} {item.productName ?? 'ไม่ทราบชื่อสินค้า'}</p>
        <p className="text-sm text-fg-secondary">
          {acknowledged ? `รับทราบแล้ว${item.acknowledgedBy?.email ? ` โดย ${item.acknowledgedBy.email}` : ''}` : 'รับทราบก่อน จึงจะยืนยันว่าเติมแล้วได้'}
        </p>
      </div>
      {acknowledged
        ? <Button size="sm" onClick={onComplete}>ยืนยันว่าเติมแล้ว</Button>
        : <Button size="sm" loading={busy} onClick={onRead}>รับทราบ</Button>}
    </li>
  );
}

function NotificationRow({ notif, busy, run, askRestock }) {
  const items = activeItems(notif);
  const stock = notif.type === 'OUT_OF_STOCK';
  const pending = items.filter((item) => !item.acknowledgedAt).length;
  const unread = isUnread(notif);
  const reader = readerText(notif);

  return (
    <li className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge map={TYPE} value={notif.type} />
          {unread && <Badge tone="primary">ยังไม่อ่าน</Badge>}
          {notif.resolvedAt && <Badge tone="success">ปิดแล้ว</Badge>}
        </div>
        <p className="text-sm text-fg-muted">{timeAgo(notif.updatedAt ?? notif.createdAt)}</p>
      </div>
      <h3 className="mt-2 font-semibold">{notif.title}</h3>
      <p className="text-fg-secondary">{notif.message}</p>
      {notif.machine && (
        <p className="text-sm">
          {notif.machine.machine_uuid
            ? <Link to={`/machines/${notif.machine.machine_uuid}`} className="font-semibold text-primary underline underline-offset-4">{notif.machine.name ?? 'เปิดหน้าตู้'}</Link>
            : notif.machine.name}
          {notif.machine.location && <span className="text-fg-muted"> {notif.machine.location}</span>}
        </p>
      )}

      {reader && <p className="mt-1 text-sm break-words text-fg-secondary">{reader}</p>}

      {!notif.resolvedAt && stock && items.length > 0 && (
        <>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {items.map((item) => (
              <StockItem
                key={item.id}
                item={item}
                busy={busy === `item-${item.id}`}
                onRead={() => run(`item-${item.id}`, notif, () => markNotificationItemRead(notif.id, item.id))}
                onComplete={() => askRestock({ notif, item })}
              />
            ))}
          </ul>
          {items.length > 1 && (
            <div className="mt-3">
              {pending > 0
                ? <Button loading={busy === `all-${notif.id}`} onClick={() => run(`all-${notif.id}`, notif, () => markAllNotificationItemsRead(notif.id))}>รับทราบทุกช่อง</Button>
                : <Button variant="primary" onClick={() => askRestock({ notif })}>ยืนยันว่าเติมครบทุกช่อง</Button>}
            </div>
          )}
        </>
      )}
      {!notif.resolvedAt && !stock && (
        <div className="mt-3">
          {notif.isRead
            ? <Button loading={busy === `one-${notif.id}`} onClick={() => run(`one-${notif.id}`, notif, () => resolveNotification(notif.id))}>ปิดการแจ้งเตือน</Button>
            : <Button loading={busy === `one-${notif.id}`} onClick={() => run(`one-${notif.id}`, notif, () => markNotificationRead(notif.id))}>ทำเครื่องหมายว่าอ่านแล้ว</Button>}
        </div>
      )}
    </li>
  );
}

export default function NotificationsPage() {
  const { addNotification } = useNotif();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [list, setList] = useState(null);
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [restock, setRestock] = useState(null); // { notif, item? } ไม่มี item คือทั้งตู้
  const [restockError, setRestockError] = useState(null);

  // คำตอบที่มาช้ากว่าคำขอล่าสุดต้องไม่ทับข้อมูลใหม่
  const latest = useRef(0);
  const load = useCallback(async () => {
    latest.current += 1;
    const request = latest.current;
    const isCurrent = () => request === latest.current;
    try {
      const res = await fetchNotifications({ ...filters, page, limit: LIMIT });
      if (!isCurrent()) return;
      setList(Array.isArray(res) ? res : res?.data ?? []);
      setMeta(res?.meta ?? null);
      setError(null);
    } catch (err) {
      if (isCurrent()) setError(err.message);
    }
  }, [filters, page]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => { latest.current += 1; clearTimeout(timer); };
  }, [load]);

  // โหลดใหม่จากเซิร์ฟเวอร์แทนการแก้รายการเอง จึงตรงกับตัวกรอง ลำดับ และหน้าที่เปิดอยู่เสมอ
  const refresh = useDebouncedCallback(() => load(), 300);
  useAdminStream((event) => { if (affectsNotifications(event)) refresh(); });

  function apply(updated) {
    setList((prev) => prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)));
    window.dispatchEvent(new Event('notif:changed'));
  }

  async function run(key, notif, request) {
    setBusy(key);
    try {
      apply(await request());
    } catch (err) {
      addNotification({ type: 'error', title: 'บันทึกไม่สำเร็จ', message: err.message });
    } finally {
      setBusy(null);
    }
  }

  async function confirmRestock() {
    const { notif, item } = restock;
    setBusy('restock');
    setRestockError(null);
    try {
      apply(item ? await completeNotificationItem(notif.id, item.id) : await completeAllNotificationItems(notif.id));
      addNotification({ type: 'success', title: 'ยืนยันการเติมสินค้าแล้ว', message: item ? `ช่อง ${item.slotNumber}` : notif.machine?.name });
      setRestock(null);
    } catch (err) {
      setRestockError(err.message);
    } finally {
      setBusy(null);
    }
  }

  const set = (field) => (event) => {
    const { type, checked, value } = event.target;
    setPage(1);
    setFilters((prev) => ({ ...prev, [field]: type === 'checkbox' ? checked : value }));
  };

  return (
    <>
      <PageHeader title="การแจ้งเตือน" description={meta ? `${meta.total} รายการตามตัวกรอง` : 'สินค้าหมด ข้อผิดพลาด และตู้ที่ขาดการติดต่อ'} />
      <FilterBar
        search={<SearchInput hideLabel label="ค้นหาการแจ้งเตือน" placeholder="ค้นหาชื่อตู้หรือข้อความ" value={filters.searchQuery} onChange={set('searchQuery')} />}
        activeCount={[filters.type !== 'ALL', filters.unreadOnly, filters.includeResolved].filter(Boolean).length}
        onClear={() => { setPage(1); setFilters((prev) => ({ ...DEFAULT_FILTERS, searchQuery: prev.searchQuery })); }}
      >
        <Select label="ประเภท" value={filters.type} onChange={set('type')}>
          <option value="ALL">ทั้งหมด</option>
          {Object.entries(TYPE).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
        </Select>
        <Checkbox label="เฉพาะที่ยังไม่อ่าน" checked={filters.unreadOnly} onChange={set('unreadOnly')} />
        <Checkbox label="รวมรายการที่ปิดแล้ว" checked={filters.includeResolved} onChange={set('includeResolved')} />
      </FilterBar>

      {error && <ErrorState message={error} onRetry={() => load()} />}
      {!list && !error && <SkeletonList rows={4} className="h-32" />}
      {list && !error && (
        <div className="space-y-4">
          <Card flush>
            {list.length === 0 ? <EmptyState Icon={BellOff} title="ไม่มีการแจ้งเตือน" message="ลองรวมรายการที่ปิดแล้ว หรือเปลี่ยนตัวกรอง" /> : (
              <ul className="divide-y divide-line">
                {list.map((notif) => (
                  <NotificationRow key={notif.id} notif={notif} busy={busy} run={run} askRestock={(value) => { setRestockError(null); setRestock(value); }} />
                ))}
              </ul>
            )}
          </Card>
          <Pagination page={page} totalPages={meta?.totalPages ?? 1} total={meta?.total ?? list.length} limit={LIMIT} onChange={setPage} />
        </div>
      )}

      {restock && (
        <ConfirmDialog
          title={restock.item ? `ยืนยันว่าเติมช่อง ${restock.item.slotNumber} แล้ว` : 'ยืนยันว่าเติมครบทุกช่องแล้ว'}
          confirmLabel="ยืนยันว่าเติมแล้ว"
          busy={busy === 'restock'}
          error={restockError}
          onConfirm={confirmRestock}
          onClose={() => setRestock(null)}
        >
          <p>ระบบจะปรับจำนวนจาก 0 เป็น 1 {restock.item ? `ให้${restock.item.productName ?? 'สินค้า'}` : 'ให้ทุกช่องในรายการนี้'} และปิดรายการที่เติมแล้ว ถ้าเติมมากกว่าหนึ่งชิ้น ให้แก้จำนวนที่หน้าช่องสินค้า</p>
        </ConfirmDialog>
      )}
    </>
  );
}
