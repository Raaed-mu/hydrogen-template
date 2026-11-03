import type { ReactNode } from 'react';
import { AlertOctagon, Inbox, RotateCcw } from 'lucide-react';
import { Button } from './primitives';

export function EmptyState({ title = 'Nothing to show', message, action, icon }: { title?: string; message?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="state" role="status">
      <div className="icon">{icon ?? <Inbox size={20} />}</div>
      <h4>{title}</h4>
      {message && <p>{message}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', message, onRetry }: { title?: string; message?: ReactNode; onRetry?: () => void }) {
  return (
    <div className="state error" role="alert">
      <div className="icon"><AlertOctagon size={20} /></div>
      <h4>{title}</h4>
      {message && <p>{message}</p>}
      {onRetry && <Button size="sm" icon={<RotateCcw size={13} />} onClick={onRetry}>Retry</Button>}
    </div>
  );
}

export function LoadingRows({ rows = 6, height = 34 }: { rows?: number; height?: number }) {
  return (
    <div className="col" style={{ gap: 8, padding: 8 }} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton" style={{ height, opacity: 1 - i * 0.1 }} />
      ))}
    </div>
  );
}
