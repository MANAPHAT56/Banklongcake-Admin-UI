import { useState } from 'react';
import { LockOpen } from 'lucide-react';
import { openSlotApi, openSlotsApi } from '../api/adminApi';
import { useMachineSlots } from '../hooks/useMachineSlots';
import { useNotif } from '../NotifContext';
import SlotGrid, { SLOT_COUNT } from './slots/SlotGrid';
import { Button, Card, ConfirmDialog, ErrorState, Skeleton } from './ui';

const ALL_SLOTS = Array.from({ length: SLOT_COUNT }, (_, index) => index + 1);

/** เลือกหลายช่องเพื่อปลดล็อกประตูตอนเติมสินค้า */
export default function FillModePanel({ machineUuid }) {
  const { addNotification } = useNotif();
  const { slots, loading, error, reload } = useMachineSlots(machineUuid);
  const [selected, setSelected] = useState([]);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [openError, setOpenError] = useState(null);

  const toggle = (number) => setSelected((prev) => (
    prev.includes(number) ? prev.filter((item) => item !== number) : [...prev, number].sort((a, b) => a - b)
  ));

  async function open() {
    setBusy(true);
    setOpenError(null);
    try {
      if (selected.length === 1) await openSlotApi(machineUuid, selected[0]);
      else await openSlotsApi(machineUuid, selected);
      addNotification({ type: 'success', title: `ส่งคำสั่งปลดล็อก ${selected.length} ช่องแล้ว`, message: 'ตรวจที่ตู้ว่าประตูเปิดจริง' });
      setSelected([]);
      setConfirming(false);
    } catch (err) {
      setOpenError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Skeleton className="h-[36rem]" />;
  if (error && !slots.length) return <ErrorState message={error} onRetry={reload} />;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <SlotGrid slots={slots} isSelected={(number) => selected.includes(number)} onSelect={toggle} disabled={busy} />
      <Card title="ปลดล็อกประตูเพื่อเติมสินค้า">
        <div className="space-y-4">
          <p className="text-fg-secondary">กดเลือกช่องบนแผงตู้ได้หลายช่อง ระบบจะปลดล็อกทีละช่องตามลำดับ</p>
          <p role="status" className="font-semibold">{selected.length ? `เลือกช่อง ${selected.join(', ')}` : 'ยังไม่ได้เลือกช่อง'}</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setSelected(ALL_SLOTS)} disabled={selected.length === SLOT_COUNT}>เลือกทุกช่อง</Button>
            <Button variant="ghost" onClick={() => setSelected([])} disabled={!selected.length}>ล้างที่เลือก</Button>
          </div>
          <Button variant="primary" Icon={LockOpen} disabled={!selected.length} onClick={() => { setOpenError(null); setConfirming(true); }} className="w-full">
            ปลดล็อก {selected.length} ช่อง
          </Button>
          <p className="text-sm text-fg-secondary">เติมเสร็จแล้ว ปรับจำนวนในแท็บช่องสินค้า</p>
        </div>
      </Card>

      {confirming && (
        <ConfirmDialog
          title={`ปลดล็อกประตู ${selected.length} ช่อง`}
          confirmLabel={`ปลดล็อก ${selected.length} ช่อง`}
          busy={busy}
          error={openError}
          onConfirm={open}
          onClose={() => setConfirming(false)}
        >
          <p>ช่อง {selected.join(', ')} จะปลดล็อกที่ตู้จริงทันที ใช้เมื่อมีคนอยู่ที่ตู้เท่านั้น</p>
        </ConfirmDialog>
      )}
    </div>
  );
}
