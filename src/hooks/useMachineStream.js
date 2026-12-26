// ใช้สำหรับหน้า detail เครื่องเดียว
import { useEffect, useRef } from 'react';
import { subscribe } from '../lib/eventStream';

export function useMachineStream(machineUuid, onMessage) {
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  useEffect(() => {
    if (!machineUuid) return undefined;
    return subscribe(`/api/admin/machines/${encodeURIComponent(machineUuid)}/stream`, (event) => onMessageRef.current(event));
  }, [machineUuid]);
}
