// ใช้สำหรับ Admin Dashboard — 1 stream รวมทุกเครื่อง
import { useEffect, useRef } from 'react';
import { subscribe } from '../lib/eventStream';

export function useAdminStream(onMessage) {
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  useEffect(() => subscribe('/api/admin/stream', (event) => onMessageRef.current(event)), []);
}
