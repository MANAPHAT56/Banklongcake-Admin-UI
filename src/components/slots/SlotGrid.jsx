import { SLOT, slotState } from '../../lib/status';
import { StatusBadge } from '../ui';

export const SLOT_COUNT = 12;
const STATE_ORDER = ['STOCKED', 'EMPTY', 'UNAVAILABLE', 'UNCONFIGURED'];

// ช่องที่ปิดใช้งานมีลายเส้นทแยง จึงแยกออกได้แม้มองไม่เห็นความต่างของสี
const FACE = {
  STOCKED: 'bg-surface',
  EMPTY: 'bg-slot-empty-soft',
  UNAVAILABLE: 'bg-slot-unavailable-soft bg-[repeating-linear-gradient(135deg,transparent_0_10px,rgb(85_74_92/0.14)_10px_12px)]',
  UNCONFIGURED: 'bg-surface-sunken',
};

export function SlotLegend({ slots }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm" aria-label="ความหมายของสถานะช่อง">
      {STATE_ORDER.map((state) => (
        <li key={state} className="flex items-center gap-2">
          <StatusBadge map={SLOT} value={state} />
          <span className="tabular-nums">{slots.filter((slot) => slotState(slot) === state).length} ช่อง</span>
        </li>
      ))}
    </ul>
  );
}

/** หน้าตู้ 12 ช่อง: isSelected เป็นฟังก์ชัน เพราะหน้าเติมสินค้าเลือกได้หลายช่อง */
export default function SlotGrid({ slots, isSelected, onSelect, disabled = false }) {
  return (
    <div role="group" aria-label="ช่องสินค้าในตู้" className="rounded-xl bg-fg p-3 sm:p-4">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {Array.from({ length: SLOT_COUNT }, (_, index) => {
          const number = index + 1;
          const slot = slots.find((item) => item.slot_number === number);
          const state = slotState(slot);
          const selected = isSelected(number);
          return (
            <button
              key={number}
              type="button"
              aria-pressed={selected}
              disabled={disabled}
              onClick={() => onSelect(number)}
              className={`flex min-h-32 flex-col items-start gap-1 rounded-md p-2 text-left outline-offset-0 focus-visible:outline-warning-line disabled:cursor-default sm:p-3 ${FACE[state]} ${
                selected ? 'ring-4 ring-primary-soft ring-offset-2 ring-offset-primary' : 'hover:brightness-95'
              }`}
            >
              <span className="text-lg font-bold"><span className="sr-only">ช่อง </span>{number}</span>
              <span className="line-clamp-2 flex-1 text-sm break-words">{slot?.product?.name ?? 'ไม่มีสินค้า'}</span>
              {slot?.product && <span className="text-sm text-fg-secondary">เหลือ {slot.stock_quantity ?? 0} ชิ้น</span>}
              <span className="max-w-full overflow-hidden"><StatusBadge map={SLOT} value={state} /></span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
