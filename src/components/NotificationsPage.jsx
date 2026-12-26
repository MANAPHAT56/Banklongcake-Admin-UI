import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BellOff, PackageX, WifiOff } from 'lucide-react';
import {
  completeAllNotificationItems, completeNotificationItem, fetchNotifications, markAllNotificationItemsRead,
  markNotificationItemRead, markNotificationRead, resolveNotification,
} from '../api/adminApi';
import { useAdminStream } from '../hooks/useAdminStream';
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
            ? <Button loading={busy === `one-${notif.id}`} onClick={() => run(`one-${notif.id}`, notif, () => resolveNotification(notif.id), { isRead: true, resolvedAt: new Date().toISOString() })}>ปิดการแจ้งเตือน</Button>
            : <Button loading={busy === `one-${notif.id}`} onClick={() => run(`one-${notif.id}`, notif, () => markNotificationRead(notif.id), { isRead: true })}>ทำเครื่องหมายว่าอ่านแล้ว</Button>}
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

  const load = useCallback(async (isCurrent = () => true) => {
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
    let current = true;
    const timer = setTimeout(() => load(() => current), 250);
    return () => { current = false; clearTimeout(timer); };
  }, [load]);

  useAdminStream((event) => {
    if (event.type === 'notification.updated') {
      setList((prev) => prev && (prev.some((item) => item.id === event.notification.id)
        ? prev.map((item) => (item.id === event.notification.id ? { ...item, ...event.notification } : item))
        : [event.notification, ...prev]));
    }
    if (event.type === 'notification.resolved') {
      setList((prev) => prev && prev.map((item) => (item.id === event.notificationId ? { ...item, resolvedAt: new Date().toISOString() } : item)));
    }
  });

  /** ใช้ข้อมูลที่ API ส่งกลับ ถ้า endpoint ไม่ส่งรายการกลับมาจึงใช้ patch */
  function apply(before, response, patch) {
    const updated = response?.data ?? response;
    const next = patch ? { ...before, ...patch } : { ...before, ...updated };
    setList((prev) => prev.map((item) => (item.id === before.id ? next : item)));
    if (isUnread(before) && !isUnread(next)) window.dispatchEvent(new CustomEvent('notif:read', { detail: { count: 1 } }));
  }

  async function run(key, notif, request, patch) {
    setBusy(key);
    try {
      apply(notif, await request(), patch);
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
      apply(notif, item ? await completeNotificationItem(notif.id, item.id) : await completeAllNotificationItems(notif.id));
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
