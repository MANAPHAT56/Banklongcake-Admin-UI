import { useCallback, useEffect, useState } from 'react';
import { Copy, Download, ExternalLink, Printer } from 'lucide-react';
import { fetchMachineQr } from '../../api/adminApi';
import { useNotif } from '../../NotifContext';
import { Alert, Button, Card, ErrorState, SkeletonList } from '../ui';

const isLocalUrl = (url) => ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname);

/** QR ถาวรสำหรับติดหน้าตู้ ใช้ได้ตลอดจนกว่าจะเปลี่ยนที่อยู่เว็บ */
export default function MachineQr({ machine }) {
  const { addNotification } = useNotif();
  const [qr, setQr] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setQr(await fetchMachineQr(machine.machine_uuid));
    } catch (err) {
      setError(err.message);
    }
  }, [machine.machine_uuid]);
  useEffect(() => { load(); }, [load]);

  if (error) return <ErrorState title="สร้าง QR ไม่สำเร็จ" message={error} onRetry={load} />;
  if (!qr) return <SkeletonList rows={1} className="h-80" />;

  async function copy() {
    try {
      await navigator.clipboard.writeText(qr.url);
      addNotification({ type: 'success', title: 'คัดลอกลิงก์แล้ว' });
    } catch {
      addNotification({ type: 'error', title: 'คัดลอกไม่ได้', message: 'เลือกลิงก์บนหน้าจอแล้วคัดลอกเอง' });
    }
  }

  return (
    <Card title="QR สำหรับติดหน้าตู้">
      <div className="grid gap-6 md:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="print-area text-center">
          <img src={qr.image_png} alt={`QR สั่งซื้อของตู้ ${machine.name}`} className="mx-auto w-full max-w-72 rounded-md border border-line" />
          <p className="mt-3 text-lg font-bold">สแกนเพื่อสั่งซื้อและชำระเงิน</p>
          <p className="text-fg-secondary">{machine.name}</p>
        </div>
        <div className="space-y-4">
          <p>ลูกค้าสแกน QR นี้เพื่อเลือกสินค้าของตู้ {machine.name} และชำระเงินบนมือถือ ใช้ QR เดิมได้ตลอด ไม่ต้องเปลี่ยนเมื่อเปลี่ยนสินค้าหรือราคา</p>
          {isLocalUrl(qr.url) && (
            <Alert tone="warning" title="ลิงก์นี้เปิดได้เฉพาะเครื่องนี้">ตั้งค่า CUSTOMER_WEB_URL ของเซิร์ฟเวอร์เป็นที่อยู่เว็บจริงก่อนพิมพ์ไปติดตู้</Alert>
          )}
          <p className="rounded-md bg-surface-sunken p-3 text-sm break-all">{qr.url}</p>
          <div className="flex flex-wrap gap-2">
            <a href={qr.image_png} download={`qr-${machine.name}.png`} className="ds-btn ds-btn-primary"><Download aria-hidden="true" />ดาวน์โหลด PNG</a>
            <a href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qr.image_svg)}`} download={`qr-${machine.name}.svg`} className="ds-btn ds-btn-secondary"><Download aria-hidden="true" />ดาวน์โหลด SVG</a>
            <Button Icon={Printer} onClick={() => window.print()}>พิมพ์</Button>
            <Button Icon={Copy} onClick={copy}>คัดลอกลิงก์</Button>
            <a href={qr.url} target="_blank" rel="noreferrer" className="ds-btn ds-btn-secondary"><ExternalLink aria-hidden="true" />เปิดหน้าลูกค้า</a>
          </div>
        </div>
      </div>
    </Card>
  );
}
