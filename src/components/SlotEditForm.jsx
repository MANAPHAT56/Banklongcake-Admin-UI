import { useEffect, useState } from 'react';
import { fetchAdminProductOptions, updateMachineSlot, uploadFileToS3 } from '../api/adminApi';
import { formatMoney } from '../lib/format';
import ImageUploadField from './ImageUploadField';
import { Alert, Button, Dialog, Input, ProductImage, SearchInput, SkeletonList, Tabs, Textarea } from './ui';

const EMPTY_PRODUCT = { name: '', price: '', description: '', image_url: '' };

function ProductPicker({ selected, onSelect }) {
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const result = await fetchAdminProductOptions(query, 20);
        if (current) { setOptions(result); setError(null); }
      } catch (err) {
        if (current) setError(err.message);
      }
    }, 220);
    return () => { current = false; clearTimeout(timer); };
  }, [query]);

  return (
    <div className="space-y-2">
      <SearchInput label="ค้นหาสินค้า" placeholder="ชื่อสินค้า" value={query} onChange={(event) => setQuery(event.target.value)} />
      {error && <Alert tone="danger">{error}</Alert>}
      {!options && !error && <SkeletonList rows={3} />}
      {options && (
        <ul aria-label="ผลการค้นหา" className="max-h-56 divide-y divide-line overflow-y-auto rounded-md border border-line">
          {options.length === 0 && <li className="p-4 text-sm text-fg-secondary">ไม่พบสินค้า ลองคำอื่นหรือสร้างสินค้าใหม่</li>}
          {options.map((product) => (
            <li key={product.id}>
              <button
                type="button"
                aria-pressed={selected?.id === product.id}
                onClick={() => onSelect(product)}
                className={`flex w-full items-center gap-3 p-2 text-left ${selected?.id === product.id ? 'bg-primary-soft' : 'hover:bg-secondary'}`}
              >
                <ProductImage src={product.image_url} className="size-10" />
                <span className="min-w-0 flex-1 truncate font-medium">{product.name}</span>
                <span className="text-sm text-fg-secondary">{formatMoney(product.price)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function SlotEditForm({ machineUuid, slot, onSaved, onClose }) {
  const [mode, setMode] = useState('existing');
  const [selected, setSelected] = useState(slot.product ?? null);
  const [draft, setDraft] = useState(EMPTY_PRODUCT);
  const [file, setFile] = useState(null);
  const [stock, setStock] = useState(String(slot.stock_quantity ?? 0));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const formId = `slot-form-${slot.slot_number}`;

  const set = (field) => (event) => setDraft((prev) => ({ ...prev, [field]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    if (mode === 'existing' && !selected?.id) {
      setError('เลือกสินค้าจากรายการก่อนบันทึก');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const product = mode === 'existing' ? selected : draft;
      const imageUrl = mode === 'new' && file ? await uploadFileToS3(file) : product.image_url;
      await updateMachineSlot(machineUuid, slot.slot_number, {
        productId: mode === 'existing' ? Number(selected.id) : undefined,
        name: product.name,
        price: Number(product.price),
        description: product.description ?? '',
        image_url: imageUrl || null,
        stock_quantity: Number(stock),
      });
      onSaved();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Dialog
      wide
      title={`สินค้าในช่อง ${slot.slot_number}`}
      busy={saving}
      onClose={onClose}
      footer={(
        <>
          <Button onClick={onClose} disabled={saving}>ยกเลิก</Button>
          <Button type="submit" form={formId} variant="primary" loading={saving}>บันทึกช่อง {slot.slot_number}</Button>
        </>
      )}
    >
      <form id={formId} onSubmit={submit} className="space-y-6">
        <Tabs
          label="ที่มาของสินค้า"
          value={mode}
          onChange={(next) => { setMode(next); setError(null); }}
          tabs={[{ value: 'existing', label: 'สินค้าที่มีอยู่' }, { value: 'new', label: 'สร้างสินค้าใหม่' }]}
        >
          {mode === 'existing' ? (
            <div className="space-y-4">
              <p className="text-sm">
                {selected ? <>สินค้าที่เลือก <strong>{selected.name}</strong> ราคา {formatMoney(selected.price)}</> : 'ยังไม่ได้เลือกสินค้า'}
              </p>
              <ProductPicker selected={selected} onSelect={(product) => { setSelected(product); setError(null); }} />
            </div>
          ) : (
            <div className="space-y-4">
              <Input label="ชื่อสินค้า" required value={draft.name} onChange={set('name')} />
              <Input label="ราคา (บาท)" required type="number" min="0" step="0.01" value={draft.price} onChange={set('price')} />
              <Textarea label="คำอธิบาย" value={draft.description} onChange={set('description')} />
              <ImageUploadField
                url={draft.image_url}
                file={file}
                disabled={saving}
                onFileChange={setFile}
                onUrlChange={(value) => setDraft((prev) => ({ ...prev, image_url: value }))}
              />
            </div>
          )}
        </Tabs>
        <Input label="จำนวนในช่อง (ชิ้น)" required type="number" min="0" step="1" value={stock} onChange={(event) => setStock(event.target.value)} />
        {error && <Alert tone="danger">{error}</Alert>}
      </form>
    </Dialog>
  );
}
