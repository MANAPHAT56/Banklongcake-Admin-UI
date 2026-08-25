import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { fetchMachine, updateMachine } from '../api/adminApi';
import Navbar from '../components/Navbar';
import MachineForm from '../components/machines/MachineForm';

export default function MachineEditPage() {
  const { machineUuid } = useParams();
  const navigate = useNavigate();
  const [machine, setMachine] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      setMachine(await fetchMachine(machineUuid, { includeDeleted: true }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [machineUuid]);

  useEffect(() => { load(); }, [load]);

  async function handleSubmit(payload) {
    try {
      setSubmitting(true);
      setError(null);
      const updated = await updateMachine(machineUuid, payload);
      navigate(`/machines/${updated.machineUuid ?? updated.machine_uuid}`);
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
        <button type="button" onClick={() => navigate(`/machines/${machineUuid}`)} className="cb-btn cb-btn-ghost mb-4 !px-4 !py-2 text-sm">กลับไปหน้ารายละเอียด</button>
        <div className="mb-5">
          <h1 className="text-2xl font-bold text-cb-ink">แก้ไขข้อมูลตู้</h1>
          <p className="mt-1 text-sm text-cb-ink-soft">อัปเดตข้อมูลการให้บริการและตำแหน่งติดตั้ง</p>
        </div>
        {loading && <div className="cb-panel h-72 animate-pulse bg-cb-secondary/40" />}
        {error && <div className="cb-alert cb-alert-error mb-4">{error}</div>}
        {!loading && machine && <MachineForm initialMachine={machine} submitting={submitting} submitLabel="บันทึกการแก้ไข" onSubmit={handleSubmit} />}
      </main>
    </div>
  );
}
