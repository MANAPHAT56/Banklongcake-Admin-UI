const dateTime = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
const date = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium' });
const money = new Intl.NumberFormat('th-TH', { style: 'currency', currency: 'THB', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const number = new Intl.NumberFormat('th-TH');

export const formatDateTime = (value) => (value ? dateTime.format(new Date(value)) : 'ไม่มีข้อมูล');
export const formatDate = (value) => (value ? date.format(new Date(value)) : 'ไม่มีข้อมูล');
export const formatMoney = (value) => money.format(Number(value ?? 0));
export const formatNumber = (value) => number.format(Number(value ?? 0));

export function timeAgo(value) {
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 1) return 'เมื่อสักครู่';
  if (minutes < 60) return `${minutes} นาทีที่แล้ว`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} ชั่วโมงที่แล้ว`;
  return `${Math.floor(minutes / 1440)} วันที่แล้ว`;
}

export function formatDuration(seconds) {
  if (seconds == null) return null;
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return [days && `${days} วัน`, hours && `${hours} ชั่วโมง`, `${minutes} นาที`].filter(Boolean).join(' ');
}
