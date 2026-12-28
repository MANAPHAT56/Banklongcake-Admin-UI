import { useCallback, useEffect, useState } from 'react';
import { Copy, KeyRound, Upload } from 'lucide-react';
import { fetchFirmwareUpdates, sendFirmware } from '../../api/adminApi';
import {
  ACTIVE_STATUSES, FIRMWARE_STATUS, createSigningKey, describeFirmwareError, publicKeyLine, readFirmwareFile, readKeyFile, signFirmware,
} from '../../lib/firmware';
import { formatDateTime } from '../../lib/format';
import { useNotif } from '../../NotifContext';
import { Alert, Button, Card, ConfirmDialog, EmptyState, ErrorState, Facts, Input, SkeletonList, StatusBadge } from '../ui';

const POLL_MS = 3000;

function download(name, text) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function PublicKey({ value }) {
  const { addNotification } = useNotif();
  const line = publicKeyLine(value);
  async function copy() {
    try {
      await navigator.clipboard.writeText(line);
      addNotification({ type: 'success', title: 'คัดลอกแล้ว' });
    } catch {
      addNotification({ type: 'error', title: 'คัดลอกไม่ได้', message: 'เลือกข้อความบนหน้าจอแล้วคัดลอกเอง' });
    }
  }
  return (
    <div className="space-y-2">
      <p>วางบรรทัดนี้แทนบรรทัด OTA_PUBLIC_KEY ใน secrets.h ของทุกตู้ แล้วอัปโหลดผ่านสายหรือ LAN หนึ่งครั้ง</p>
      <p className="rounded-md bg-surface-sunken p-3 font-mono text-sm break-all">{line}</p>
      <Button size="sm" Icon={Copy} onClick={copy}>คัดลอกบรรทัดนี้</Button>
    </div>
  );
}

function SigningKeyCard() {
  const [publicKey, setPublicKey] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState(null);

  async function create() {
    try {
      const key = await createSigningKey();
      download('vending-ota-key.json', key.fileText);
      setPublicKey(key.publicKey);
      setConfirming(false);
    } catch {
      setError('เบราว์เซอร์นี้สร้างกุญแจไม่ได้ เปิดหน้านี้ผ่าน https ด้วย Chrome หรือ Edge รุ่นล่าสุด');
    }
  }

  return (
    <Card title="กุญแจเซ็นไฟล์" description="ทำครั้งเดียว ใช้ร่วมกันได้ทุกตู้" actions={<Button Icon={KeyRound} onClick={() => setConfirming(true)}>สร้างกุญแจใหม่</Button>}>
      {publicKey ? (
        <div className="space-y-4">
          <Alert tone="warning" title="เก็บไฟล์ vending-ota-key.json ไว้ให้ดี">ผู้ที่มีไฟล์นี้เซ็นเฟิร์มแวร์ให้ตู้ได้ อย่าส่งให้ใครหรือใส่ใน GitHub ถ้าหายต้องสร้างใหม่และอัปโหลดทุกตู้ผ่านสายหรือ LAN อีกครั้ง</Alert>
          <PublicKey value={publicKey} />
        </div>
      ) : <p className="text-fg-secondary">ตู้จะติดตั้งเฉพาะไฟล์ที่เซ็นด้วยกุญแจของคุณ กุญแจลับอยู่ในเครื่องคุณเท่านั้น ไม่ถูกส่งขึ้นเซิร์ฟเวอร์</p>}
      {confirming && (
        <ConfirmDialog title="สร้างกุญแจใหม่" confirmLabel="สร้างและดาวน์โหลด" error={error} onConfirm={create} onClose={() => setConfirming(false)}>
          <p>ถ้าเคยสร้างไว้แล้ว ให้ใช้ไฟล์เดิม กุญแจใหม่จะใช้กับตู้ไม่ได้จนกว่าจะเปลี่ยน OTA_PUBLIC_KEY ในตู้นั้น</p>
        </ConfirmDialog>
      )}
    </Card>
  );
}

export default function MachineFirmware({ machine }) {
  const { addNotification } = useNotif();
  const uuid = machine.machine_uuid;
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [firmware, setFirmware] = useState(null);
  const [key, setKey] = useState(null);
  const [fileErrors, setFileErrors] = useState({});
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState(null);

  const load = useCallback(async () => {
    try {
      setData(await fetchFirmwareUpdates(uuid));
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }, [uuid]);
  // โหลดใหม่เมื่อตู้รายงานรุ่นใหม่
  useEffect(() => { load(); }, [load, machine.telemetry?.firmware_version]);

  const running = ACTIVE_STATUSES.includes(data?.updates[0]?.status);
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(load, POLL_MS);
    return () => clearInterval(timer);
  }, [running, load]);

  if (!data) return error ? <ErrorState message={error} onRetry={load} /> : <SkeletonList rows={3} className="h-24" />;

  const online = machine.connection_status === 'ONLINE';
  const wrongMachine = firmware && firmware.machineNumber !== data.machine_number;

  const choose = (name, read, set) => async (event) => {
    const [file] = event.target.files;
    set(null);
    setFileErrors((prev) => ({ ...prev, [name]: null }));
    if (!file) return;
    try {
      set(await read(file));
    } catch (err) {
      setFileErrors((prev) => ({ ...prev, [name]: err.message }));
    }
  };

  async function send() {
    setBusy(true);
    setSendError(null);
    try {
      await sendFirmware(uuid, firmware.content, await signFirmware(firmware, key.privateKey));
      addNotification({ type: 'success', title: 'ส่งคำสั่งอัปเดตแล้ว', message: `${machine.name}: รุ่น ${firmware.version}` });
      setConfirming(false);
    } catch (err) {
      setSendError(err.message);
    } finally {
      setBusy(false);
      load();
    }
  }

  return (
    <div className="space-y-6">
      {error && <ErrorState message={error} onRetry={load} />}
      <Card title="อัปเดตเฟิร์มแวร์">
        <div className="space-y-4">
          <Facts items={[['รุ่นที่ตู้ใช้อยู่', data.current_version], ['หมายเลขตู้ (MACHINE_ID)', data.machine_number]]} />
          {!data.remote_update_supported ? (
            <Alert tone="warning" title="ตู้นี้ยังอัปเดตจากหน้านี้ไม่ได้">อัปโหลดเฟิร์มแวร์ 2.1.0 ขึ้นไปผ่านสายหรือ LAN หนึ่งครั้งก่อน พร้อมใส่ OTA_PUBLIC_KEY จากด้านล่าง</Alert>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <Input
                  type="file" accept=".bin" label="ไฟล์เฟิร์มแวร์" disabled={running}
                  hint="Arduino IDE: Sketch > Export Compiled Binary แล้วเลือกไฟล์ .ino.bin"
                  error={fileErrors.firmware ?? (wrongMachine ? `ไฟล์นี้ตั้ง MACHINE_ID เป็น ${firmware.machineNumber} แต่ตู้นี้คือ ${data.machine_number}` : null)}
                  onChange={choose('firmware', readFirmwareFile, setFirmware)}
                />
                <Input
                  type="file" accept=".json" label="ไฟล์กุญแจ" disabled={running}
                  hint="vending-ota-key.json ใช้ในเครื่องนี้เท่านั้น ไม่ถูกอัปโหลด"
                  error={fileErrors.key}
                  onChange={choose('key', readKeyFile, setKey)}
                />
              </div>
              {key && <details><summary className="cursor-pointer text-sm">ดูกุญแจสาธารณะของไฟล์นี้</summary><div className="mt-2"><PublicKey value={key.publicKey} /></div></details>}
              {!online && <p className="text-sm text-fg-secondary">ต้องรอให้ตู้ออนไลน์ก่อนจึงจะอัปเดตได้</p>}
              <Button variant="primary" Icon={Upload} disabled={!firmware || !key || wrongMachine || !online} loading={running} onClick={() => { setSendError(null); setConfirming(true); }}>
                {running ? 'กำลังอัปเดต' : 'อัปเดตตู้นี้'}
              </Button>
            </>
          )}
        </div>
      </Card>

      <SigningKeyCard />

      <Card title="ประวัติการอัปเดต" flush>
        {data.updates.length === 0 ? <EmptyState title="ยังไม่เคยอัปเดตจากหน้านี้" /> : (
          <ul className="divide-y divide-line">
            {data.updates.map((update) => (
              <li key={update.created_at} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 py-3">
                <div className="min-w-0">
                  <p className="font-medium">รุ่น {update.version}</p>
                  <p className="text-sm text-fg-muted">{formatDateTime(update.created_at)}</p>
                  {update.error_message && <p className="text-sm text-fg-secondary">{describeFirmwareError(update.error_message)}</p>}
                </div>
                <StatusBadge map={FIRMWARE_STATUS} value={update.status} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      {confirming && (
        <ConfirmDialog title={`อัปเดต ${machine.name} เป็นรุ่น ${firmware.version}`} confirmLabel="อัปเดต" busy={busy} error={sendError} onConfirm={send} onClose={() => setConfirming(false)}>
          <p>ระหว่างอัปเดตราว 1 ถึง 2 นาที ตู้จะไม่รับคำสั่งซื้อใหม่ และจะเริ่มทำงานใหม่หนึ่งครั้ง</p>
          <p>ถ้ารุ่นใหม่ต่อระบบไม่ได้ภายใน 5 นาที ตู้จะกลับไปใช้รุ่นเดิมเอง</p>
        </ConfirmDialog>
      )}
    </div>
  );
}
