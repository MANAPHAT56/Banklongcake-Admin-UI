import { useCallback, useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { downloadStripePayoutReport, fetchStripePayoutsReport, getTransactions } from '../api/adminApi';
import { formatDate, formatDateTime, formatMoney, formatNumber } from '../lib/format';
import { DISPENSE, PAYMENT } from '../lib/status';
import { useNotif } from '../NotifContext';
import { Badge, Button, Card, Dialog, EmptyState, ErrorState, Input, PageHeader, Pagination, ProductImage, Select, SkeletonList, StatusBadge } from './ui';

const LIMIT = 15;
const DEFAULT_FILTERS = { paymentStatus: '', machineUuid: '', startDate: '', endDate: '', minAmount: '', maxAmount: '', slotNumber: '' };
const PAYOUT = {
  paid: { label: 'โอนแล้ว', tone: 'success' },
  pending: { label: 'รอโอน', tone: 'warning' },
  in_transit: { label: 'กำลังโอน', tone: 'info' },
  canceled: { label: 'ยกเลิก', tone: 'neutral' },
  failed: { label: 'โอนไม่สำเร็จ', tone: 'danger' },
};

function PayoutDialog({ payouts, onClose }) {
  const [page, setPage] = useState(1);
  const limit = 10;
  const paid = payouts.reduce((sum, item) => (item.status === 'paid' ? sum + Number(item.amount) : sum), 0);
  return (
    <Dialog wide title="รายงานเงินโอนจาก Stripe" description={`โอนสำเร็จรวม ${formatMoney(paid)}`} onClose={onClose}>
      {payouts.length === 0 ? <EmptyState title="ยังไม่มีเงินโอน" /> : (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-md border border-line">
            <table className="ds-table">
              <thead><tr><th scope="col">วันที่เงินเข้า</th><th scope="col">ยอด</th><th scope="col">สถานะ</th><th scope="col">วิธี</th><th scope="col">รหัส</th></tr></thead>
              <tbody>
                {payouts.slice((page - 1) * limit, page * limit).map((item) => (
                  <tr key={item.stripePayoutId}>
                    <td className="whitespace-nowrap">{formatDate(item.arrivalDate)}</td>
                    <td className="font-semibold tabular-nums">{formatMoney(item.amount)}</td>
                    <td><Badge tone={PAYOUT[item.status]?.tone}>{PAYOUT[item.status]?.label ?? item.status}</Badge></td>
                    <td>{item.method}</td>
                    <td className="text-fg-secondary">{item.stripePayoutId}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={Math.ceil(payouts.length / limit)} total={payouts.length} limit={limit} onChange={setPage} />
        </div>
      )}
    </Dialog>
  );
}

export default function TransactionsPage() {
  const { addNotification } = useNotif();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [sales, setSales] = useState(null);
  const [error, setError] = useState(null);
  const [payouts, setPayouts] = useState(null);
  const [working, setWorking] = useState(null); // view | download

  const load = useCallback(async (isCurrent = () => true) => {
    try {
      // ยอดขายนับเฉพาะรายการที่สำเร็จเสมอ แม้ตัวกรองจะเลือกสถานะอื่นอยู่
      const [list, succeeded] = await Promise.all([
        getTransactions(page, LIMIT, filters),
        getTransactions(1, 1, { ...filters, paymentStatus: 'SUCCEEDED' }),
      ]);
      if (!isCurrent()) return;
      setResult(list);
      setSales(succeeded.summary);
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

  const bind = (field) => ({
    value: filters[field],
    onChange: (event) => { setPage(1); setFilters((prev) => ({ ...prev, [field]: event.target.value })); },
  });

  async function viewReport() {
    setWorking('view');
    try {
      setPayouts((await fetchStripePayoutsReport()).data ?? []);
    } catch (err) {
      addNotification({ type: 'error', title: 'เปิดรายงานไม่สำเร็จ', message: err.message });
    } finally {
      setWorking(null);
    }
  }

  async function downloadReport() {
    setWorking('download');
    try {
      const response = await downloadStripePayoutReport();
      if (!response.ok) throw new Error('ยังไม่มีรายงานให้ดาวน์โหลด หรือเซิร์ฟเวอร์สร้างไฟล์ไม่สำเร็จ');
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = `stripe_payouts_${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}.xlsx`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      addNotification({ type: 'error', title: 'ดาวน์โหลดไม่สำเร็จ', message: err.message });
    } finally {
      setWorking(null);
    }
  }

  const rows = result?.data ?? [];
  const pagination = result?.pagination;
  const filtered = Object.values(filters).some(Boolean);

  return (
    <>
      <PageHeader
        title="การชำระเงิน"
        description="รายการซื้อทั้งหมดและสถานะการชำระ"
        actions={(
          <>
            <Button Icon={FileText} loading={working === 'view'} onClick={viewReport}>รายงานเงินโอน</Button>
            <Button Icon={Download} loading={working === 'download'} onClick={downloadReport}>ดาวน์โหลด Excel</Button>
          </>
        )}
      />

      <Card className="mb-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Select label="สถานะการชำระ" {...bind('paymentStatus')}>
            <option value="">ทั้งหมด</option>
            {Object.entries(PAYMENT).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
          </Select>
          <Input label="รหัสตู้" {...bind('machineUuid')} />
          <Input label="ตั้งแต่วันที่" type="date" {...bind('startDate')} />
          <Input label="ถึงวันที่" type="date" {...bind('endDate')} />
          <Input label="ยอดต่ำสุด (บาท)" type="number" min="0" {...bind('minAmount')} />
          <Input label="ยอดสูงสุด (บาท)" type="number" min="0" {...bind('maxAmount')} />
          <Input label="ช่อง" type="number" min="1" max="12" {...bind('slotNumber')} />
          <Button className="self-end" disabled={!filtered} onClick={() => { setPage(1); setFilters(DEFAULT_FILTERS); }}>ล้างตัวกรอง</Button>
        </div>
      </Card>

      {error && <ErrorState message={error} onRetry={() => load()} />}
      {!result && !error && <SkeletonList rows={8} />}
      {result && !error && (
        <div className="space-y-4">
          <dl className="ds-card grid grid-cols-2 gap-4 p-4 lg:grid-cols-4">
            {[
              ['ยอดขายที่สำเร็จ', formatMoney(sales?.total_amount)],
              ['รายการทั้งหมด', formatNumber(pagination.total_items)],
              ['สำเร็จ', formatNumber(result.summary?.completed_count)],
              ['รอชำระ', formatNumber(result.summary?.pending_count)],
            ].map(([label, value]) => (
              <div key={label}><dt className="text-sm text-fg-secondary">{label}</dt><dd className="text-xl font-bold">{value}</dd></div>
            ))}
          </dl>
          <Card flush>
            {rows.length === 0 ? <EmptyState title="ไม่พบรายการ" message={filtered ? 'ลองเปลี่ยนตัวกรองหรือช่วงวันที่' : 'รายการจะแสดงเมื่อมีลูกค้าเริ่มซื้อ'} /> : (
              <ul className="divide-y divide-line">
                {rows.map((tx) => (
                  <li key={tx.transaction_id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 md:grid-cols-[auto_minmax(0,2fr)_minmax(0,2fr)_auto_7rem]">
                    <ProductImage src={tx.product_image_url} className="size-10" />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{tx.product_name ?? 'ไม่ระบุสินค้า'}</p>
                      <p className="text-sm text-fg-secondary">รายการ {tx.transaction_id}, ช่อง {tx.slot_number ?? 'ไม่ระบุ'}</p>
                    </div>
                    <p className="text-right font-semibold tabular-nums md:order-last">{formatMoney(tx.amount)}</p>
                    <div className="col-span-2 col-start-2 min-w-0 text-sm text-fg-muted md:col-span-1 md:col-start-auto">
                      <p>{formatDateTime(tx.created_at)}</p>
                      <p className="truncate" title={tx.stripe_payment_intent_id ?? undefined}>{tx.stripe_payment_intent_id ?? 'ไม่มีรหัส Stripe'}</p>
                    </div>
                    <div className="col-start-2 flex flex-wrap gap-1 md:col-start-auto">
                      <StatusBadge map={PAYMENT} value={tx.payment_status} />
                      {tx.dispense_status === 'NOT_DISPENSED' && <StatusBadge map={DISPENSE} value="NOT_DISPENSED" />}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Pagination page={page} totalPages={pagination.total_pages} total={pagination.total_items} limit={LIMIT} onChange={setPage} />
        </div>
      )}
      {payouts && <PayoutDialog payouts={payouts} onClose={() => setPayouts(null)} />}
    </>
  );
}
