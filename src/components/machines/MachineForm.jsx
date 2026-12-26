import { useState } from 'react';
import { Save } from 'lucide-react';
import { THAI_PROVINCES } from '../../lib/provinces';
import { SERVICE } from '../../lib/status';
import { Button, Card, Input, Select } from '../ui';

const toNumber = (value) => (value === '' ? null : Number(value));

export default function MachineForm({ initialMachine, submitting, submitLabel, onSubmit }) {
  const [form, setForm] = useState(() => {
    const machine = initialMachine ?? {};
    const telemetry = machine.telemetry ?? {};
    return {
      name: machine.name ?? '',
      location: machine.location ?? '',
      status: machine.service_status ?? 'ACTIVE',
      province: machine.province ?? '',
      latitude: machine.latitude ?? '',
      longitude: machine.longitude ?? '',
      firmware_version: telemetry.firmware_version ?? '',
      carrier: telemetry.carrier ?? '',
      signal_type: telemetry.signal_type ?? '',
    };
  });
  const bind = (field) => ({
    value: form[field],
    onChange: (event) => setForm((prev) => ({ ...prev, [field]: event.target.value })),
  });

  function handleSubmit(event) {
    event.preventDefault();
    const { firmware_version, carrier, signal_type, latitude, longitude, ...rest } = form;
    onSubmit({
      ...rest,
      latitude: toNumber(latitude),
      longitude: toNumber(longitude),
      telemetry: { firmware_version, carrier, signal_type },
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card title="ข้อมูลตู้">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="ชื่อตู้" required {...bind('name')} />
          <Select label="การให้บริการ" {...bind('status')}>
            {Object.entries(SERVICE).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
          </Select>
          <Input label="ที่ตั้ง" required className="sm:col-span-2" {...bind('location')} />
          <Select label="จังหวัด" {...bind('province')}>
            <option value="">เลือกจังหวัด</option>
            {THAI_PROVINCES.map((name) => <option key={name}>{name}</option>)}
          </Select>
          <div className="grid grid-cols-2 gap-4">
            <Input label="ละติจูด" type="number" step="any" {...bind('latitude')} />
            <Input label="ลองจิจูด" type="number" step="any" {...bind('longitude')} />
          </div>
        </div>
      </Card>
      <Card title="อุปกรณ์และเครือข่าย" description="เว้นว่างได้ ตู้จะรายงานค่าเองเมื่อเชื่อมต่อ">
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="เวอร์ชันเฟิร์มแวร์" {...bind('firmware_version')} />
          <Input label="ผู้ให้บริการเครือข่าย" {...bind('carrier')} />
          <Input label="ชนิดสัญญาณ" {...bind('signal_type')} />
        </div>
      </Card>
      <Button type="submit" variant="primary" size="lg" Icon={Save} loading={submitting}>{submitLabel}</Button>
    </form>
  );
}
