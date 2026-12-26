import {
  AlertTriangle, Ban, CheckCircle2, CircleDashed, CircleOff, Clock, CreditCard, DoorOpen,
  Loader, PackageX, ShieldCheck, User, Wifi, WifiOff, Wrench, XCircle, Package,
} from 'lucide-react';

// ทุกสถานะมีข้อความ ไอคอน และสี: ห้ามสื่อด้วยสีอย่างเดียว
export const CONNECTION = {
  ONLINE: { label: 'ออนไลน์', tone: 'success', Icon: Wifi },
  STALE: { label: 'สัญญาณขาดช่วง', tone: 'warning', Icon: Clock },
  OFFLINE: { label: 'ออฟไลน์', tone: 'danger', Icon: WifiOff },
};

export const SERVICE = {
  ACTIVE: { label: 'เปิดให้บริการ', tone: 'success', Icon: CheckCircle2 },
  INACTIVE: { label: 'ปิดให้บริการ', tone: 'neutral', Icon: CircleOff },
  MAINTENANCE: { label: 'ซ่อมบำรุง', tone: 'warning', Icon: Wrench },
};

export const OPERATIONAL = {
  IDLE: { label: 'พร้อมทำงาน', tone: 'neutral', Icon: CheckCircle2 },
  PAYMENT_PENDING: { label: 'รอชำระเงิน', tone: 'info', Icon: CreditCard },
  DISPENSING: { label: 'กำลังจ่ายสินค้า', tone: 'slot-dispensing', Icon: Loader },
  ERROR: { label: 'ตู้ขัดข้อง', tone: 'slot-error', Icon: AlertTriangle },
  DOOR_OPEN_ADMIN: { label: 'เปิดประตูโดยผู้ดูแล', tone: 'info', Icon: DoorOpen },
  DOOR_OPEN_CUSTOMER: { label: 'เปิดประตูให้ลูกค้า', tone: 'info', Icon: DoorOpen },
};

export const SLOT = {
  AVAILABLE: { label: 'เปิดใช้งาน', tone: 'slot-available', Icon: CheckCircle2 },
  UNAVAILABLE: { label: 'ปิดใช้งาน', tone: 'slot-unavailable', Icon: Ban },
  STOCKED: { label: 'มีสินค้า', tone: 'slot-stocked', Icon: Package },
  EMPTY: { label: 'สินค้าหมด', tone: 'slot-empty', Icon: PackageX },
  UNCONFIGURED: { label: 'ยังไม่ตั้งค่า', tone: 'neutral', Icon: CircleDashed },
};

export const PAYMENT = {
  SUCCEEDED: { label: 'สำเร็จ', tone: 'success', Icon: CheckCircle2 },
  PENDING: { label: 'รอชำระ', tone: 'warning', Icon: Clock },
  FAILED: { label: 'ล้มเหลว', tone: 'danger', Icon: XCircle },
  EXPIRED: { label: 'หมดอายุ', tone: 'neutral', Icon: Clock },
  CANCELLED: { label: 'ยกเลิก', tone: 'neutral', Icon: Ban },
};

export const ROLE = {
  ADMIN: { label: 'ผู้ดูแลระบบ', tone: 'primary', Icon: ShieldCheck },
  USER: { label: 'ผู้ใช้ทั่วไป', tone: 'neutral', Icon: User },
};

/** แสดงเฉพาะผลที่แอดมินต้องจัดการ */
export const DISPENSE = {
  NOT_DISPENSED: { label: 'ไม่ได้จ่ายสินค้า', tone: 'danger', Icon: AlertTriangle },
};

/** สถานะเดียวที่สำคัญที่สุดของช่อง ใช้บนแผงตู้: การปิดใช้งานมาก่อนเรื่องสต็อกเสมอ */
export function slotState(slot) {
  if (slot?.status === 'UNAVAILABLE') return 'UNAVAILABLE';
  if (!slot?.product) return 'UNCONFIGURED';
  return (slot.stock_quantity ?? 0) > 0 ? 'STOCKED' : 'EMPTY';
}
