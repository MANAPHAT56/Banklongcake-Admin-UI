import { useCallback, useEffect, useState } from 'react';
import { fetchMachineSlots } from '../api/adminApi';
import { useMachineStream } from './useMachineStream';

/** ช่องทั้งหมดของตู้ พร้อมรับสต็อกและสถานะที่เปลี่ยนจากที่อื่นแบบสด */
export function useMachineSlots(machineUuid) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    try {
      setData(await fetchMachineSlots(machineUuid));
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }, [machineUuid]);

  const patchSlot = useCallback((slotNumber, patch) => {
    setData((prev) => prev && {
      ...prev,
      slots: prev.slots.map((slot) => (slot.slot_number === slotNumber ? { ...slot, ...patch } : slot)),
    });
  }, []);

  useEffect(() => { reload(); }, [reload]);

  useMachineStream(machineUuid, (event) => {
    if (event.type === 'stock_update') patchSlot(event.slotNumber, { stock_quantity: event.stock });
    if (event.type === 'slot_status_update') {
      patchSlot(event.slotNumber, {
        status: event.status,
        status_reason: event.status_reason,
        status_updated_at: event.status_updated_at,
        stock_quantity: event.stock_quantity,
      });
    }
  });

  return { machine: data?.machine, slots: data?.slots ?? [], loading: !data && !error, error, reload, patchSlot };
}
