import { ROLE, SERVICE, SLOT } from './status';
import { formatMoney } from './format';

export const ACTIONS = {
  SLOT_OPENED: { label: 'ปลดล็อกประตูช่อง', tone: 'warning' },
  SLOT_UPDATED: { label: 'แก้ไขช่อง', tone: 'primary' },
  MACHINE_STATUS_UPDATED: { label: 'เปลี่ยนการให้บริการ', tone: 'info' },
  FIRMWARE_UPDATE_STARTED: { label: 'สั่งอัปเดตเฟิร์มแวร์', tone: 'info' },
  PRODUCT_CREATED: { label: 'เพิ่มสินค้า', tone: 'success' },
  PRODUCT_UPDATED: { label: 'แก้ไขสินค้า', tone: 'primary' },
  PRODUCT_DELETED: { label: 'ลบสินค้า', tone: 'danger' },
  PRODUCT_RESTORED: { label: 'กู้คืนสินค้า', tone: 'success' },
  USER_ROLE_UPDATED: { label: 'เปลี่ยนสิทธิ์ผู้ใช้', tone: 'warning' },
  NOTIFICATION_ITEM_ACKNOWLEDGED: { label: 'รับทราบสินค้าหมด', tone: 'warning' },
  NOTIFICATION_ITEMS_ACKNOWLEDGED: { label: 'รับทราบสินค้าหมดทั้งตู้', tone: 'warning' },
  NOTIFICATION_ITEM_COMPLETED: { label: 'ยืนยันเติมสินค้า', tone: 'success' },
  NOTIFICATION_ITEMS_COMPLETED: { label: 'ยืนยันเติมสินค้าทั้งตู้', tone: 'success' },
  NOTIFICATION_FORCE_RESOLVED: { label: 'ปิดการแจ้งเตือน', tone: 'neutral' },
};

/** การเปิด/ปิดช่องบันทึกเป็น SLOT_UPDATED เหมือนการแก้สินค้า จึงแยกชื่อจากรายละเอียด */
export function actionLabel({ action, details }) {
  const slotStatus = action === 'SLOT_UPDATED' && details?.changes?.status?.to;
  if (slotStatus) return `${slotStatus === 'UNAVAILABLE' ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}ช่อง ${details.slotNumber}`;
  const label = ACTIONS[action]?.label ?? action;
  return details?.slotNumber ? `${label} ${details.slotNumber}` : label;
}

const NONE = 'ไม่มี';
const CHANGE_FIELDS = {
  status: ['สถานะ', (value) => SLOT[value]?.label ?? SERVICE[value]?.label ?? value],
  role: ['สิทธิ์', (value) => ROLE[value]?.label ?? value],
  productName: ['สินค้า'],
  name: ['ชื่อสินค้า'],
  stockQuantity: ['จำนวน', (value) => `${value} ชิ้น`],
  price: ['ราคา', formatMoney],
  description: ['คำอธิบาย'],
  imageUrl: ['รูปสินค้า'],
};

/** รายการที่เปลี่ยน: [{ label, from, to }] */
export function describeChanges(details) {
  const changes = { ...details?.changes };
  if (details?.stockChange) changes.stockQuantity = details.stockChange;
  return Object.entries(changes)
    .filter(([, change]) => change && change.from !== change.to)
    .map(([key, change]) => {
      const [label, format = String] = CHANGE_FIELDS[key] ?? [key];
      const show = (value) => (value == null || value === '' ? NONE : format(value));
      return { key, label, from: show(change.from), to: show(change.to) };
    });
}

const REASONS = { ADMIN_FORCE_RESOLVE: 'ผู้ดูแลปิดเอง' };
const TYPES = { OUT_OF_STOCK: 'สินค้าหมด', ERROR: 'ตู้ขัดข้อง', OFFLINE: 'ขาดการติดต่อ' };

/** ข้อมูลประกอบอื่นของรายการ: [[ชื่อ, ค่า]] */
export function describeFacts(details) {
  if (!details) return [];
  const items = details.items ?? details.unresolvedItems;
  return [
    ['บัญชี', details.email],
    ['ช่อง', details.slotNumber],
    ['เหตุผล', REASONS[details.reason] ?? details.reason],
    ['รุ่นเฟิร์มแวร์', details.version],
    ['รหัสคำสั่ง', details.commandId],
    ['รหัสสินค้า', details.productId],
    ['สินค้า', details.productName ?? details.name],
    ['ราคา', details.price == null ? null : formatMoney(details.price)],
    ['คำอธิบาย', details.description],
    ['ประเภท', TYPES[details.type] ?? details.type],
    ['รหัสการแจ้งเตือน', details.notificationId],
    ['รายการ', items?.length ? items.map((item) => `ช่อง ${item.slotNumber}${item.productName ? ` ${item.productName}` : ''}`).join(', ') : null],
  ].filter(([, value]) => value != null && value !== '');
}
