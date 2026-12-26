import { useCallback, useEffect, useRef } from 'react';

/** รวมการเรียกที่เกิดติดกันเป็นครั้งเดียว ฟังก์ชันที่คืนไม่เปลี่ยนตัวตลอดอายุ component */
export function useDebouncedCallback(callback, delay) {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  return useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => callbackRef.current(), delay);
  }, [delay]);
}
