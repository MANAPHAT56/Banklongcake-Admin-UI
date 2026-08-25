import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createMachine } from '../api/adminApi';
import Navbar from '../components/Navbar';
import MachineForm from '../components/machines/MachineForm';

export default function MachineCreatePage() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(payload) {
    try {
      setSubmitting(true);
      setError(null);
      const machine = await createMachine(payload);
      navigate(`/machines/${machine.machineUuid ?? machine.machine_uuid}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen cb-page-bg">
      <Navbar />
      <main className="mx-auto max-w-3xl p-4 pb-24 sm:p-6 sm:pb-24">
        <button type="button" onClick={() => navigate('/machines')} className="cb-btn cb-btn-ghost mb-4 !px-4 !py-2 text-sm">กลับไปหน้าตู้</button>
        <div className="mb-5">
          <h1 className="text-2xl font-bold text-cb-ink">เพิ่มตู้ใหม่</h1>
          <p className="mt-1 text-sm text-cb-ink-soft">ตั้งค่าข้อมูลพื้นฐานและข้อมูลเครือข่ายของตู้</p>
        </div>
        {error && <div className="cb-alert cb-alert-error mb-4">{error}</div>}
        <MachineForm submitting={submitting} submitLabel="สร้างตู้" onSubmit={handleSubmit} />
      </main>
    </div>
  );
}
