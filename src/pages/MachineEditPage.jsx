import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { fetchMachine, updateMachine } from '../api/adminApi';
import MachineForm from '../components/machines/MachineForm';
import { Alert, ErrorState, PageHeader, SkeletonList } from '../components/ui';

export default function MachineEditPage() {
  const { machineUuid } = useParams();
  const navigate = useNavigate();
  const [machine, setMachine] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      setMachine(await fetchMachine(machineUuid, { includeDeleted: true }));
    } catch (err) {
      setLoadError(err.message);
    }
  }, [machineUuid]);

  useEffect(() => { load(); }, [load]);

  async function handleSubmit(payload) {
    setSubmitting(true);
    setError(null);
    try {
      await updateMachine(machineUuid, payload);
      navigate(`/machines/${machineUuid}`);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-3xl">
      <PageHeader title="แก้ไขข้อมูลตู้" description={machine?.name} actions={<Link to={`/machines/${machineUuid}`} className="ds-btn ds-btn-secondary">กลับไปหน้าตู้</Link>} />
      {error && <Alert tone="danger" title="บันทึกไม่สำเร็จ" className="mb-6">{error}</Alert>}
      {loadError && <ErrorState message={loadError} onRetry={load} />}
      {!machine && !loadError && <SkeletonList rows={4} className="h-20" />}
      {machine && <MachineForm initialMachine={machine} submitting={submitting} submitLabel="บันทึกข้อมูลตู้" onSubmit={handleSubmit} />}
    </div>
  );
}
