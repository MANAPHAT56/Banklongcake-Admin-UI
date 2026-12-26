import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Ban, CheckCircle2, LockOpen, Pencil } from 'lucide-react';
import { openSlotApi } from '../../api/adminApi';
import { useMachineSlots } from '../../hooks/useMachineSlots';
import { formatDateTime, formatMoney } from '../../lib/format';
import { SLOT } from '../../lib/status';
import { useNotif } from '../../NotifContext';
import { Alert, Button, Card, ConfirmDialog, ErrorState, Facts, ProductImage, Skeleton, StatusBadge } from '../ui';
import SlotEditForm from '../SlotEditForm';
import SlotGrid, { SLOT_COUNT, SlotLegend } from './SlotGrid';
import SlotStatusDialog from './SlotStatusDialog';

function SlotDetail({ slot, readOnly, onAction }) {
  const { product } = slot;
  return (
    <Card title={`ช่อง ${slot.slot_number}`}>
      <div className="space-y-6">
        <div className="flex flex-wrap gap-2">
          {slot.status && <StatusBadge map={SLOT} value={slot.status} />}
          <StatusBadge map={SLOT} value={!product ? 'UNCONFIGURED' : slot.stock_quantity > 0 ? 'STOCKED' : 'EMPTY'} />
        </div>

        {slot.status === 'UNAVAILABLE' && (
          <Alert tone="warning" title="ลูกค้าซื้อสินค้าจากช่องนี้ไม่ได้">
            {slot.status_reason ? `เหตุผล: ${slot.status_reason}` : 'ไม่ได้ระบุเหตุผลไว้'}
          </Alert>
        )}

        {product && (
          <div className="flex items-center gap-4">
            <ProductImage src={product.image_url} className="size-20" />
            <div className="min-w-0">
              <p className="font-semibold break-words">{product.name}</p>
              <p className="text-fg-secondary">{formatMoney(product.price)}</p>
            </div>
          </div>
        )}

        <Facts
          className="grid-cols-2"
          items={[
            ['คงเหลือ', `${slot.stock_quantity ?? 0} ชิ้น`],
            ['เปลี่ยนสถานะล่าสุด', slot.status_updated_at ? formatDateTime(slot.status_updated_at) : 'ยังไม่เคยเปลี่ยน'],
          ]}
        />

        {!readOnly && (
          <div className="grid gap-2">
            {/* ปุ่มเดียวเปลี่ยนคำ เพื่อให้โฟกัสกลับมาที่เดิมหลังปิดกล่องยืนยัน */}
            {slot.status && (
              <Button
                variant={slot.status === 'AVAILABLE' ? 'danger' : 'primary'}
                Icon={slot.status === 'AVAILABLE' ? Ban : CheckCircle2}
                onClick={() => onAction('status')}
              >
                {slot.status === 'AVAILABLE' ? 'เปลี่ยนเป็นใช้งานไม่ได้' : 'เปิดใช้งานช่องนี้'}
              </Button>
            )}
            {!slot.status && <p className="text-sm text-fg-secondary">ช่องนี้ยังไม่ได้ตั้งค่า ใส่สินค้าก่อนจึงจะเปิดหรือปิดใช้งานได้</p>}
            <Button Icon={Pencil} onClick={() => onAction('edit')}>{product ? 'แก้ไขสินค้าและสต็อก' : 'ใส่สินค้าในช่องนี้'}</Button>
            <Button Icon={LockOpen} onClick={() => onAction('open')}>ปลดล็อกประตูช่อง {slot.slot_number}</Button>
          </div>
        )}
      </div>
    </Card>
  );
}

export default function SlotManager({ machineUuid, connection, readOnly = false }) {
  const { addNotification } = useNotif();
  const { machine, slots, loading, error, reload, patchSlot } = useMachineSlots(machineUuid);
  const [params, setParams] = useSearchParams();
  const [action, setAction] = useState(null); // status | edit | open
  const [opening, setOpening] = useState(false);
  const [openError, setOpenError] = useState(null);

  const requested = Number(params.get('slot'));
  const selectedNumber = requested >= 1 && requested <= SLOT_COUNT ? requested : 1;
  const selected = slots.find((slot) => slot.slot_number === selectedNumber);

  const select = (number) => setParams((prev) => { prev.set('slot', number); return prev; }, { replace: true });
  const close = () => setAction(null);

  async function openDoor() {
    setOpening(true);
    setOpenError(null);
    try {
      await openSlotApi(machineUuid, selectedNumber);
      addNotification({ type: 'success', title: `ส่งคำสั่งปลดล็อกช่อง ${selectedNumber} แล้ว`, message: 'ตรวจที่ตู้ว่าประตูเปิดจริง' });
      close();
    } catch (err) {
      setOpenError(err.message);
    } finally {
      setOpening(false);
    }
  }

  if (loading) return <div role="status"><span className="sr-only">กำลังโหลดช่องสินค้า</span><Skeleton className="h-[36rem]" /></div>;
  if (error && !slots.length) return <ErrorState message={error} onRetry={reload} />;

  return (
    <div className="space-y-4">
      {error && <ErrorState title="รีเฟรชช่องสินค้าไม่สำเร็จ" message={error} onRetry={reload} />}
      <SlotLegend slots={Array.from({ length: SLOT_COUNT }, (_, i) => slots.find((slot) => slot.slot_number === i + 1))} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <SlotGrid slots={slots} isSelected={(number) => number === selectedNumber} onSelect={select} />
        {selected && (
          <SlotDetail slot={selected} readOnly={readOnly} onAction={(name) => { setOpenError(null); setAction(name); }} />
        )}
      </div>

      {action === 'status' && (
        <SlotStatusDialog
          machine={machine}
          slot={selected}
          connection={connection}
          onChanged={(changes) => patchSlot(selectedNumber, changes)}
          onStale={reload}
          onClose={close}
        />
      )}
      {action === 'open' && (
        <ConfirmDialog
          title={`ปลดล็อกประตูช่อง ${selectedNumber}`}
          confirmLabel="ปลดล็อกประตู"
          busy={opening}
          error={openError}
          onConfirm={openDoor}
          onClose={close}
        >
          <p>ระบบจะส่งคำสั่งไปที่ตู้ {machine.name} ทันที ใช้เมื่อมีคนอยู่ที่ตู้เท่านั้น การปลดล็อกนี้ไม่ตัดสต็อก และทำได้แม้ช่องปิดใช้งานอยู่</p>
        </ConfirmDialog>
      )}
      {action === 'edit' && (
        <SlotEditForm
          machineUuid={machineUuid}
          slot={selected}
          onClose={close}
          onSaved={() => {
            addNotification({ type: 'success', title: `บันทึกช่อง ${selectedNumber} แล้ว` });
            close();
            reload();
          }}
        />
      )}
    </div>
  );
}
