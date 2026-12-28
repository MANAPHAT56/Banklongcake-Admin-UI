/** อ่านและเซ็นไฟล์เฟิร์มแวร์ในเบราว์เซอร์ กุญแจลับไม่ถูกส่งออกจากเครื่องของผู้ใช้ */
const ALGORITHM = { name: 'ECDSA', namedCurve: 'P-256' };
const SIGN = { name: 'ECDSA', hash: 'SHA-256' };
export const MAX_FIRMWARE_BYTES = 2 * 1024 * 1024;

const toHex = (buffer) => [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
const fromBase64Url = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0));

/** คืน { content, machineNumber, version } จากไฟล์ .bin ต้องตรงกับ FIRMWARE_INFO ใน .ino */
export async function readFirmwareFile(file) {
  if (file.size > MAX_FIRMWARE_BYTES) throw new Error('ไฟล์ใหญ่เกินไป เลือกไฟล์ที่ลงท้ายด้วย .ino.bin ไม่ใช่ .merged.bin');
  const content = await file.arrayBuffer();
  const match = new Uint8Array(content)[0] === 0xe9
    && new TextDecoder('latin1').decode(content).match(/VENDING-FW\|(\d{1,9})\|([0-9A-Za-z.-]{1,32})\|/);
  if (!match) throw new Error('ไม่ใช่ไฟล์เฟิร์มแวร์ของตู้รุ่น 2.1.0 ขึ้นไป เลือกไฟล์ที่ลงท้ายด้วย .ino.bin');
  return { content, machineNumber: Number(match[1]), version: match[2] };
}

const publicKeyOf = ({ x, y }) => `04${toHex(fromBase64Url(x))}${toHex(fromBase64Url(y))}`;
export const publicKeyLine = (publicKey) => `const char* OTA_PUBLIC_KEY = "${publicKey}";`;

/** สร้างกุญแจใหม่ คืนเนื้อไฟล์กุญแจลับและกุญแจสาธารณะ */
export async function createSigningKey() {
  const { privateKey } = await crypto.subtle.generateKey(ALGORITHM, true, ['sign', 'verify']);
  const jwk = await crypto.subtle.exportKey('jwk', privateKey);
  return { fileText: JSON.stringify(jwk, null, 2), publicKey: publicKeyOf(jwk) };
}

/** คืน { privateKey, publicKey } จากไฟล์กุญแจ */
export async function readKeyFile(file) {
  try {
    if (file.size > 10_000) throw new Error('too large');
    const jwk = JSON.parse(await file.text());
    return { privateKey: await crypto.subtle.importKey('jwk', jwk, ALGORITHM, false, ['sign']), publicKey: publicKeyOf(jwk) };
  } catch {
    throw new Error('อ่านไฟล์กุญแจไม่ได้ เลือกไฟล์ vending-ota-key.json ที่ดาวน์โหลดไว้ตอนสร้างกุญแจ');
  }
}

/** ลายเซ็นครอบคลุมรหัสตู้และรุ่นด้วย ต้องตรงกับ verifyFirmwareSignature() ใน .ino */
export async function signFirmware({ content, machineNumber, version }, privateKey) {
  const fileHash = toHex(await crypto.subtle.digest('SHA-256', content));
  const message = new TextEncoder().encode(`vending-firmware-v1\n${machineNumber}\n${version}\n${fileHash}`);
  return toHex(await crypto.subtle.sign(SIGN, privateKey, message));
}

export const ACTIVE_STATUSES = ['SENT', 'DOWNLOADING', 'RESTARTING'];
export const FIRMWARE_STATUS = {
  SENT: { label: 'ส่งคำสั่งแล้ว รอตู้ตอบ', tone: 'info' },
  DOWNLOADING: { label: 'ตู้กำลังดาวน์โหลด', tone: 'info' },
  RESTARTING: { label: 'ติดตั้งแล้ว กำลังเริ่มใหม่', tone: 'info' },
  SUCCEEDED: { label: 'สำเร็จ', tone: 'success' },
  FAILED: { label: 'ไม่สำเร็จ', tone: 'danger' },
};

const DEVICE_ERRORS = {
  'Firmware signature is not valid': 'ลายเซ็นไม่ถูกต้อง กุญแจที่ใช้เซ็นไม่ตรงกับ OTA_PUBLIC_KEY ในตู้ ตู้ยังใช้รุ่นเดิม',
  'OTA_PUBLIC_KEY is not set on this machine': 'ตู้นี้ยังไม่ได้ใส่ OTA_PUBLIC_KEY ใน secrets.h ต้องใส่แล้วอัปโหลดผ่านสายหรือ LAN ก่อน',
  'New firmware did not work, previous version restored': 'เฟิร์มแวร์ใหม่ต่อระบบไม่ได้ ตู้กลับไปใช้รุ่นเดิมแล้ว',
  'Download was interrupted': 'การดาวน์โหลดขาดช่วง ตู้ยังใช้รุ่นเดิม ลองใหม่ได้',
  'Could not connect to the server securely': 'ตู้เชื่อมต่อเซิร์ฟเวอร์แบบปลอดภัยไม่ได้ ตู้ยังใช้รุ่นเดิม',
  'The machine did not report a result': 'ตู้ไม่แจ้งผลภายใน 20 นาที ตรวจที่ตู้ว่ายังทำงานอยู่',
  'The command was not delivered': 'ส่งคำสั่งไปไม่ถึงตู้',
};
export const describeFirmwareError = (message) => DEVICE_ERRORS[message] ?? message;
