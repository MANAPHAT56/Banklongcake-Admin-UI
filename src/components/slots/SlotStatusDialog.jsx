import { useState } from 'react';
import { updateSlotStatus } from '../../api/adminApi';
import { useNotif } from '../../NotifContext';
import { ConfirmDialog, Textarea } from '../ui';

const ERROR_TEXT = {
  SLOT_STATUS_CONFLICT: 'ผู้ดูแลคนอื่นเพิ่งเปลี่ยนสถานะช่องนี้ ปิดหน้าต่างนี้เพื่อดูสถานะล่าสุดก่อนตัดสินใจใหม่',
  MACHINE_ERROR_STATE: 'ตู้ยังรายงานว่าขัดข้อง จึงเปิดใช้งานช่องไม่ได้ แก้ไขที่ตู้ให้กลับมาพร้อมทำงานก่อน',
};

/** สถานะบนหน้าจอเปลี่ยนจากคำตอบของ API เท่านั้น ถ้าบันทึกไม่สำเร็จสถานะเดิมยังอยู่ */
export default function SlotStatusDialog({ machine, slot, connection, onChanged, onStale, onClose }) {
  const { addNotification } = useNotif();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [stale, setStale] = useState(false);
  // ตรึงคำสั่งไว้ตอนเปิดกล่อง: ถ้าสถานะเปลี่ยนระหว่างนี้ ปุ่มต้องไม่กลายเป็นคำสั่งตรงข้าม
  const [disabling] = useState(slot.status === 'AVAILABLE');
  const online = connection === 'ONLINE';

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const result = await updateSlotStatus(machine.machine_uuid, slot.slot_number, {
        status: disabling ? 'UNAVAILABLE' : 'AVAILABLE',
        reason: disabling ? reason.trim() : undefined,
        expectedUpdatedAt: slot.status_updated_at,
      });
      const { id, slot_number, ...changes } = result.slot;
      onChanged(changes);
      const confirmed = result.machine.connection_status === 'ONLINE';
      addNotification({
        type: confirmed ? 'success' : 'warning',
        title: disabling ? `ปิดใช้งานช่อง ${slot.slot_number} แล้ว` : `เปิดใช้งานช่อง ${slot.slot_number} แล้ว`,
        message: confirmed ? machine.name : `บันทึกในระบบแล้ว แต่ ${machine.name} ไม่ได้ออนไลน์ จึงยังยืนยันไม่ได้ว่าหน้าจอตู้เปลี่ยนตาม`,
      });
      onClose();
    } catch (err) {
      setError(ERROR_TEXT[err.code] ?? `${err.message} สถานะช่องยังเป็นแบบเดิม`);
      if (err.code === 'SLOT_STATUS_CONFLICT') { setStale(true); onStale(); }
      setBusy(false);
    }
  }

  return (
    <ConfirmDialog
      title={disabling ? `ปิดใช้งานช่อง ${slot.slot_number}` : `เปิดใช้งานช่อง ${slot.slot_number}`}
      confirmLabel={disabling ? 'เปลี่ยนเป็นใช้งานไม่ได้' : 'เปิดใช้งานช่องนี้'}
      tone={disabling ? 'danger' : 'primary'}
      busy={busy}
      confirmDisabled={stale}
      error={error}
      onConfirm={save}
      onClose={onClose}
    >
      <p>
        ตู้ <strong className="text-fg">{machine.name}</strong> ช่อง <strong className="text-fg">{slot.slot_number}</strong>
        {slot.product && <> สินค้า <strong className="text-fg">{slot.product.name}</strong></>}
      </p>
      <p>
        {disabling
          ? 'ลูกค้าจะซื้อสินค้าจากช่องนี้ไม่ได้ทันที และรายการที่ยังไม่ชำระของช่องนี้จะถูกยกเลิก สต็อกไม่เปลี่ยน'
          : 'ลูกค้าจะซื้อสินค้าจากช่องนี้ได้ทันทีถ้ายังมีสต็อก ตรวจให้แน่ใจว่าช่องพร้อมจ่ายสินค้าแล้ว'}
      </p>
      {!online && <p>ตู้ไม่ได้ออนไลน์อยู่ ระบบจะกันการขายตามสถานะใหม่ แต่หน้าจอตู้จะเปลี่ยนเมื่อกลับมาเชื่อมต่อ</p>}
      {disabling && (
        <Textarea
          label="เหตุผล"
          hint="ไม่บังคับ เห็นเฉพาะผู้ดูแล ลูกค้าไม่เห็นข้อความนี้"
          maxLength={255}
          value={reason}
          disabled={busy}
          onChange={(event) => setReason(event.target.value)}
        />
      )}
    </ConfirmDialog>
  );
}
