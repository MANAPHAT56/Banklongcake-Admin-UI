import { useCallback, useEffect, useState } from 'react';
import { Package, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { createProduct, deleteProduct, fetchProducts, restoreProduct, updateProduct, uploadFileToS3 } from '../api/adminApi';
import { formatMoney, formatNumber } from '../lib/format';
import { useNotif } from '../NotifContext';
import ImageUploadField from './ImageUploadField';
import {
  Alert, Badge, Button, Card, Checkbox, ConfirmDialog, Dialog, EmptyState, ErrorState, Facts, IconButton, Input, FilterBar, PageHeader, Pagination, ProductImage, SearchInput, Select, SkeletonList, Textarea,
} from './ui';

const LIMIT = 12;
const SORTS = [
  ['created_at:desc', 'เพิ่มล่าสุด'],
  ['sales_count:desc', 'ขายดีที่สุด'],
  ['total_revenue:desc', 'รายได้สูงสุด'],
  ['price:asc', 'ราคาต่ำไปสูง'],
  ['price:desc', 'ราคาสูงไปต่ำ'],
  ['name:asc', 'ชื่อ'],
];

function ProductDialog({ product, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: product?.name ?? '', price: product?.price ?? '', description: product?.description ?? '', image_url: product?.image_url ?? '',
  });
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const set = (field) => (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    if (!form.name.trim()) { setError('ใส่ชื่อสินค้าก่อนบันทึก'); return; }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        name: form.name.trim(),
        price: Number(form.price),
        description: form.description.trim(),
        image_url: file ? await uploadFileToS3(file) : form.image_url,
      };
      if (product) await updateProduct(product.id, payload);
      else await createProduct(payload);
      onSaved(payload.name);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Dialog
      wide
      title={product ? 'แก้ไขสินค้า' : 'เพิ่มสินค้า'}
      busy={saving}
      onClose={onClose}
      footer={(
        <>
          <Button onClick={onClose} disabled={saving}>ยกเลิก</Button>
          <Button type="submit" form="product-form" variant="primary" loading={saving}>{product ? 'บันทึกสินค้า' : 'เพิ่มสินค้า'}</Button>
        </>
      )}
    >
      <form id="product-form" onSubmit={submit} className="space-y-4">
        <Input label="ชื่อสินค้า" required value={form.name} onChange={set('name')} />
        <Input label="ราคา (บาท)" required type="number" min="0" step="0.01" value={form.price} onChange={set('price')} />
        <Textarea label="คำอธิบาย" value={form.description} onChange={set('description')} />
        <ImageUploadField url={form.image_url} file={file} disabled={saving} onFileChange={setFile} onUrlChange={(value) => setForm((prev) => ({ ...prev, image_url: value }))} />
        {product && <Facts className="grid-cols-2 border-t border-line pt-4" items={[['ขายแล้ว', `${formatNumber(product.sales_count)} ชิ้น`], ['รายได้รวม', formatMoney(product.total_revenue)]]} />}
        {error && <Alert tone="danger">{error}</Alert>}
      </form>
    </Dialog>
  );
}

export default function ProductDashboard() {
  const { addNotification } = useNotif();
  const [filters, setFilters] = useState({ search: '', sort: SORTS[0][0], showDeleted: false });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(null); // { product } โดย product ว่างคือเพิ่มใหม่
  const [pending, setPending] = useState(null); // { action, product }
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);

  const load = useCallback(async (isCurrent = () => true) => {
    try {
      const [sortBy, sortOrder] = filters.sort.split(':');
      const data = await fetchProducts(page, LIMIT, filters.search, filters.showDeleted, { sortBy, sortOrder });
      if (!isCurrent()) return;
      setResult(data);
      setError(null);
    } catch (err) {
      if (isCurrent()) setError(err.message);
    }
  }, [filters, page]);

  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => load(() => current), 250);
    return () => { current = false; clearTimeout(timer); };
  }, [load]);

  const set = (field) => (event) => {
    const { type, checked, value } = event.target;
    setPage(1);
    setFilters((prev) => ({ ...prev, [field]: type === 'checkbox' ? checked : value }));
  };

  async function confirm() {
    const { action, product } = pending;
    setBusy(true);
    setActionError(null);
    try {
      await (action === 'delete' ? deleteProduct : restoreProduct)(product.id);
      addNotification({ type: 'success', title: action === 'delete' ? 'ลบสินค้าแล้ว' : 'กู้คืนสินค้าแล้ว', message: product.name });
      setPending(null);
      load();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const ask = (action, product) => { setActionError(null); setPending({ action, product }); };
  const products = result?.data ?? [];
  const total = result?.meta?.total ?? products.length;

  return (
    <>
      <PageHeader
        title="สินค้า"
        description={result ? `${formatNumber(total)} รายการ` : 'รายการสินค้าที่ใส่ในตู้ได้'}
        actions={<Button variant="primary" Icon={Plus} onClick={() => setEditing({ product: null })}>เพิ่มสินค้า</Button>}
      />
      <FilterBar
        search={<SearchInput hideLabel label="ค้นหาสินค้า" placeholder="ค้นหาชื่อสินค้า" value={filters.search} onChange={set('search')} />}
        activeCount={filters.showDeleted ? 1 : 0}
        onClear={() => { setPage(1); setFilters((prev) => ({ ...prev, showDeleted: false })); }}
      >
        <Select label="เรียงตาม" value={filters.sort} onChange={set('sort')}>{SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
        <Checkbox label="แสดงสินค้าที่ลบแล้ว" checked={filters.showDeleted} onChange={set('showDeleted')} />
      </FilterBar>

      {error && <ErrorState message={error} onRetry={() => load()} />}
      {!result && !error && <SkeletonList rows={6} className="h-20" />}
      {result && !error && (
        <div className="space-y-4">
          <Card flush>
            {products.length === 0 ? (
              <EmptyState Icon={Package} title={filters.search ? 'ไม่พบสินค้าที่ค้นหา' : 'ยังไม่มีสินค้า'} message={filters.search ? 'ลองค้นหาด้วยคำอื่น' : 'เพิ่มสินค้าก่อน แล้วนำไปใส่ช่องในตู้'} />
            ) : (
              <ul className="divide-y divide-line">
                {products.map((product) => (
                  <li key={product.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 px-4 py-3 md:grid-cols-[auto_minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.5fr)_auto]">
                    <ProductImage src={product.image_url} className="size-14" />
                    <div className="min-w-0">
                      <p className="font-semibold">{product.name} {product.is_deleted && <Badge tone="danger" Icon={Trash2}>ลบแล้ว</Badge>}</p>
                      <p className="truncate text-sm text-fg-secondary">{product.description || 'ไม่มีคำอธิบาย'}</p>
                      <p className="font-medium md:hidden">{formatMoney(product.price)}</p>
                    </div>
                    <p className="hidden font-medium md:block">{formatMoney(product.price)}</p>
                    <p className="hidden text-sm text-fg-secondary md:block">ขาย {formatNumber(product.sales_count)} ชิ้น รายได้ {formatMoney(product.total_revenue)}</p>
                    <div className="flex">
                      {product.is_deleted ? <IconButton label="กู้คืนสินค้า" Icon={RotateCcw} onClick={() => ask('restore', product)} /> : (
                        <>
                          <IconButton label="แก้ไขสินค้า" Icon={Pencil} onClick={() => setEditing({ product })} />
                          <IconButton label="ลบสินค้า" Icon={Trash2} onClick={() => ask('delete', product)} />
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Pagination page={page} totalPages={result.meta?.totalPages ?? 1} total={total} limit={LIMIT} onChange={setPage} />
        </div>
      )}

      {editing && (
        <ProductDialog
          product={editing.product}
          onClose={() => setEditing(null)}
          onSaved={(name) => {
            addNotification({ type: 'success', title: editing.product ? 'บันทึกสินค้าแล้ว' : 'เพิ่มสินค้าแล้ว', message: name });
            setEditing(null);
            load();
          }}
        />
      )}
      {pending && (
        <ConfirmDialog
          title={`${pending.action === 'delete' ? 'ลบ' : 'กู้คืน'} ${pending.product.name}`}
          confirmLabel={pending.action === 'delete' ? 'ลบสินค้า' : 'กู้คืนสินค้า'}
          tone={pending.action === 'delete' ? 'danger' : 'primary'}
          busy={busy}
          error={actionError}
          onConfirm={confirm}
          onClose={() => setPending(null)}
        >
          <p>{pending.action === 'delete' ? 'สินค้าจะเลือกใส่ช่องใหม่ไม่ได้ ประวัติการขายยังอยู่ และกู้คืนได้ภายหลัง' : 'สินค้าจะกลับมาเลือกใส่ช่องได้อีกครั้ง'}</p>
        </ConfirmDialog>
      )}
    </>
  );
}
