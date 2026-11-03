import { X } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { Button } from './primitives';

export function Toasts() {
  const { toasts, dismissToast } = useStore();
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.tone}`} role={t.tone === 'critical' ? 'alert' : 'status'}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <strong>{t.title}</strong>
            {t.body && <span>{t.body}</span>}
          </div>
          <Button variant="ghost" size="xs" iconOnly icon={<X size={12} />} onClick={() => dismissToast(t.id)} aria-label="Dismiss notification" />
        </div>
      ))}
    </div>
  );
}
