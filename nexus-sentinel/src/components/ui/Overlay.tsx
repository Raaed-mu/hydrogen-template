import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X, ArrowLeft } from 'lucide-react';
import { Button } from './primitives';
import { cx } from '../../lib/format';

function useEscape(onClose: () => void, active = true) {
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    if (!active) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        ref.current();
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [active]);
}

export function Drawer({
  kicker, title, subtitle, onClose, onBack, children, actions, headerRight, width, stacked, top = true
}: {
  kicker?: ReactNode; title: ReactNode; subtitle?: ReactNode; onClose: () => void; onBack?: () => void; children: ReactNode; actions?: ReactNode; headerRight?: ReactNode; width?: number; stacked?: boolean; top?: boolean;
}) {
  useEscape(onClose, top);
  return createPortal(
    <>
      {top && <div className="scrim" onClick={onClose} />}
      <aside className={cx('drawer', stacked && 'stacked')} style={width ? { width: `min(${width}px, 100vw)` } : undefined} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}>
        <header className="drawer-head">
          {onBack && <Button variant="ghost" size="sm" iconOnly icon={<ArrowLeft size={15} />} onClick={onBack} aria-label="Back" />}
          <div style={{ flex: 1, minWidth: 0 }}>
            {kicker && <div className="drawer-kicker">{kicker}</div>}
            <h2>{title}</h2>
            {subtitle && <div className="sub">{subtitle}</div>}
          </div>
          {headerRight}
          <Button variant="ghost" size="sm" iconOnly icon={<X size={16} />} onClick={onClose} aria-label="Close panel" />
        </header>
        <div className="drawer-body">{children}</div>
        {actions && <footer className="drawer-actions">{actions}</footer>}
      </aside>
    </>,
    document.body
  );
}

export function Modal({ title, subtitle, onClose, children, footer, size, className, bare }: { title?: ReactNode; subtitle?: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md'; className?: string; bare?: boolean }) {
  useEscape(onClose);
  return createPortal(
    <>
      <div className="scrim" style={{ zIndex: 59 }} onClick={onClose} />
      <div className="modal-wrap" onClick={onClose}>
        <div className={cx('modal', size === 'sm' && 'sm', className)} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
          {!bare && (
            <header className="modal-head">
              <div style={{ flex: 1, minWidth: 0 }}>
                <h2>{title}</h2>
                {subtitle && <div className="muted" style={{ fontSize: 12, marginTop: 3 }}>{subtitle}</div>}
              </div>
              <Button variant="ghost" size="sm" iconOnly icon={<X size={16} />} onClick={onClose} aria-label="Close dialog" />
            </header>
          )}
          {bare ? children : <div className="modal-body">{children}</div>}
          {footer && <footer className="modal-foot">{footer}</footer>}
        </div>
      </div>
    </>,
    document.body
  );
}
