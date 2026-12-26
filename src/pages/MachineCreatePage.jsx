import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createMachine } from '../api/adminApi';
import MachineForm from '../components/machines/MachineForm';
import { Alert, PageHeader } from '../components/ui';

export default function MachineCreatePage() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(payload) {
    setSubmitting(true);
    setError(null);
    try {
      const machine = await createMachine(payload);
      navigate(`/machines/${machine.machine_uuid}`);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-3xl">
      <PageHeader title="เพิ่มตู้" description="กรอกข้อมูลตู้ แล้วจัดสินค้าลงช่องในขั้นถัดไป" actions={<Link to="/machines" className="ds-btn ds-btn-secondary">กลับไปรายการตู้</Link>} />
      {error && <Alert tone="danger" title="เพิ่มตู้ไม่สำเร็จ" className="mb-6">{error}</Alert>}
      <MachineForm submitting={submitting} submitLabel="เพิ่มตู้" onSubmit={handleSubmit} />
    </div>
  );
}
