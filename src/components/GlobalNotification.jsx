import { createPortal } from 'react-dom';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useNotif } from '../NotifContext';

const TONE = {
  success: { tone: 'success', Icon: CheckCircle2 },
  error: { tone: 'danger', Icon: AlertCircle },
  warning: { tone: 'warning', Icon: AlertCircle },
  info: { tone: 'info', Icon: Info },
};

export default function GlobalNotification() {
  const { notifications, removeNotification } = useNotif();
  return createPortal(
    <div aria-live="polite" className="pointer-events-none fixed inset-x-4 top-4 z-(--z-toast) flex flex-col items-end gap-2">
      {notifications.map(({ id, type, title, message }) => {
        const { tone, Icon } = TONE[type] ?? TONE.info;
        return (
          <div key={id} className={`ds-alert ds-alert-${tone} pointer-events-auto w-full max-w-sm shadow-lg`}>
            <Icon aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{title}</p>
              {message && <p>{message}</p>}
            </div>
            <button type="button" aria-label="ปิดข้อความ" onClick={() => removeNotification(id)} className="-m-1 rounded-md p-1">
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>
        );
      })}
    </div>,
    document.getElementById('portal-root'),
  );
}
