import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Ban, CheckCircle2, ListChecks, LockOpen, Pencil } from 'lucide-react';
import { openSlotApi, openSlotsApi } from '../../api/adminApi';
import { useMachineSlots } from '../../hooks/useMachineSlots';
import { formatDateTime, formatMoney } from '../../lib/format';
import { SLOT } from '../../lib/status';
import { useNotif } from '../../NotifContext';
import { Alert, Button, Card, ConfirmDialog, ErrorState, Facts, ProductImage, Skeleton, StatusBadge } from '../ui';
import SlotEditForm from '../SlotEditForm';
import SlotGrid, { SLOT_COUNT, SlotLegend } from './SlotGrid';
import SlotStatusDialog from './SlotStatusDialog';

const ALL_SLOTS = Array.from({ length: SLOT_COUNT }, (_, index) => index + 1);

function SlotDetail({ slot, readOnly, onAction, onOpenDoor }) {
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
            <Button Icon={LockOpen} onClick={onOpenDoor}>ปลดล็อกประตูช่อง {slot.slot_number}</Button>
          </div>
        )}
      </div>
    </Card>
  );
}

/** แทนรายละเอียดช่องระหว่างเลือกหลายช่อง */
function MultiSelectPanel({ picked, onChange, onOpen }) {
  return (
    <Card title="ปลดล็อกหลายช่อง">
      <div className="space-y-4">
        <p className="text-fg-secondary">กดเลือกช่องบนแผงตู้ ระบบจะปลดล็อกทีละช่องตามลำดับ</p>
        <p role="status" className="font-semibold">{picked.length ? `เลือกช่อง ${picked.join(', ')}` : 'ยังไม่ได้เลือกช่อง'}</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => onChange(ALL_SLOTS)} disabled={picked.length === SLOT_COUNT}>เลือกทุกช่อง</Button>
          <Button variant="ghost" onClick={() => onChange([])} disabled={!picked.length}>ล้างที่เลือก</Button>
        </div>
        <Button variant="primary" Icon={LockOpen} disabled={!picked.length} onClick={onOpen} className="w-full">
          ปลดล็อก {picked.length} ช่อง
        </Button>
      </div>
    </Card>
  );
}

export default function SlotManager({ machineUuid, connection, readOnly = false }) {
  const { addNotification } = useNotif();
  const { machine, slots, loading, error, reload, patchSlot } = useMachineSlots(machineUuid);
  const [params, setParams] = useSearchParams();
  const [action, setAction] = useState(null); // status | edit
  const [picked, setPicked] = useState(null); // null = ดูทีละช่อง, array = กำลังเลือกหลายช่อง
  const [doors, setDoors] = useState(null); // ช่องที่รอยืนยันปลดล็อก
  const [opening, setOpening] = useState(false);
  const [openError, setOpenError] = useState(null);

  const requested = Number(params.get('slot'));
  const selectedNumber = requested >= 1 && requested <= SLOT_COUNT ? requested : 1;
  const selected = slots.find((slot) => slot.slot_number === selectedNumber);

  const select = (number) => setParams((prev) => { prev.set('slot', number); return prev; }, { replace: true });
  const close = () => setAction(null);
  const toggle = (number) => setPicked((prev) => (
    prev.includes(number) ? prev.filter((item) => item !== number) : [...prev, number].sort((a, b) => a - b)
  ));
  const askOpen = (numbers) => { setOpenError(null); setDoors(numbers); };

  async function openDoors() {
    setOpening(true);
    setOpenError(null);
    try {
      if (doors.length === 1) await openSlotApi(machineUuid, doors[0]);
      else await openSlotsApi(machineUuid, doors);
      addNotification({
        type: 'success',
        title: doors.length === 1 ? `ส่งคำสั่งปลดล็อกช่อง ${doors[0]} แล้ว` : `ส่งคำสั่งปลดล็อก ${doors.length} ช่องแล้ว`,
        message: 'ตรวจที่ตู้ว่าประตูเปิดจริง',
      });
      setPicked((prev) => prev && []);
      setDoors(null);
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <SlotLegend slots={ALL_SLOTS.map((number) => slots.find((slot) => slot.slot_number === number))} />
        {!readOnly && (
          <div className="flex flex-wrap gap-2">
            <Button Icon={ListChecks} onClick={() => setPicked(picked ? null : [])}>{picked ? 'เลิกเลือกหลายช่อง' : 'เลือกหลายช่อง'}</Button>
            <Button Icon={LockOpen} onClick={() => askOpen(ALL_SLOTS)}>ปลดล็อกทุกช่อง</Button>
          </div>
        )}
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <SlotGrid
          slots={slots}
          isSelected={(number) => (picked ? picked.includes(number) : number === selectedNumber)}
          onSelect={picked ? toggle : select}
        />
        {picked && <MultiSelectPanel picked={picked} onChange={setPicked} onOpen={() => askOpen(picked)} />}
        {!picked && selected && (
          <SlotDetail slot={selected} readOnly={readOnly} onAction={setAction} onOpenDoor={() => askOpen([selectedNumber])} />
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
      {doors && (
        <ConfirmDialog
          title={doors.length === 1 ? `ปลดล็อกประตูช่อง ${doors[0]}` : `ปลดล็อกประตู ${doors.length} ช่อง`}
          confirmLabel={doors.length === 1 ? 'ปลดล็อกประตู' : `ปลดล็อก ${doors.length} ช่อง`}
          busy={opening}
          error={openError}
          onConfirm={openDoors}
          onClose={() => setDoors(null)}
        >
          {doors.length > 1 && <p className="font-semibold text-fg">{doors.length === SLOT_COUNT ? 'ทุกช่องในตู้' : `ช่อง ${doors.join(', ')}`}</p>}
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
