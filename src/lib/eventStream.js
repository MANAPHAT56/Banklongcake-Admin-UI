import { refreshSession } from '../api/adminApi';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';
const MAX_RETRY_MS = 30_000;
/** เซิร์ฟเวอร์ส่ง ping ทุก 30 วินาที เงียบนานกว่านี้คือสายตายโดยไม่มีใครแจ้ง เช่น proxy ค้าง หรือเครื่องเพิ่งตื่นจากพักหน้าจอ */
const SILENT_MS = 70_000;

/** หนึ่ง connection ต่อ path ใช้ร่วมกันทั้งแท็บ เพราะเบราว์เซอร์จำกัดจำนวน connection ที่ค้างไว้ */
const streams = new Map();

function openStream(path) {
  const stream = { listeners: new Set(), close: null };
  let source;
  let timer;
  let failures = 0;
  let lastHeard;

  const emit = (event) => stream.listeners.forEach((listener) => listener(event));

  function connect() {
    lastHeard = Date.now();
    source = new EventSource(`${API_BASE}${path}`, { withCredentials: true });
    source.onopen = () => {
      failures = 0;
      lastHeard = Date.now();
      // เหตุการณ์ก่อนเชื่อมต่อหรือระหว่างที่หลุดไม่ถูกส่งซ้ำ ผู้ฟังต้องโหลดข้อมูลล่าสุดเอง
      emit({ type: 'stream.open' });
    };
    source.addEventListener('ping', () => { lastHeard = Date.now(); });
    source.onmessage = (message) => {
      lastHeard = Date.now();
      let event;
      try { event = JSON.parse(message.data); } catch { return; }
      emit(event);
    };
    source.onerror = () => {
      // หลุดธรรมดาเบราว์เซอร์ต่อใหม่เอง แต่ถ้าเซิร์ฟเวอร์ตอบ error (เช่น 401 เพราะ token อายุ 15 นาทีหมด) จะเลิกถาวร
      if (source.readyState !== EventSource.CLOSED) return;
      const delay = Math.min(1000 * 2 ** failures, MAX_RETRY_MS);
      failures += 1;
      timer = setTimeout(async () => {
        await refreshSession();
        if (stream.listeners.size > 0) connect();
      }, failures === 1 ? 0 : delay);
    };
  }

  const watchdog = setInterval(() => {
    if (source.readyState === EventSource.CLOSED || Date.now() - lastHeard < SILENT_MS) return;
    source.close();
    connect();
  }, 10_000);

  stream.close = () => { clearInterval(watchdog); clearTimeout(timer); source.close(); };
  connect();
  return stream;
}

/** @returns {() => void} เลิกฟัง และปิด connection เมื่อไม่มีใครฟังแล้ว */
export function subscribe(path, listener) {
  if (!streams.has(path)) streams.set(path, openStream(path));
  const stream = streams.get(path);
  stream.listeners.add(listener);
  return () => {
    stream.listeners.delete(listener);
    if (stream.listeners.size > 0) return;
    stream.close();
    streams.delete(path);
  };
}

/** เหตุการณ์ที่ทำให้รายการหรือจำนวนแจ้งเตือนที่แสดงอยู่อาจไม่ตรงกับเซิร์ฟเวอร์ */
export const affectsNotifications = ({ type }) => type === 'stream.open' || type.startsWith('notification.');
