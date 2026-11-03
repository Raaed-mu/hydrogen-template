import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, OctagonAlert, Search, X } from 'lucide-react';
import { cx } from '../../lib/format';
import type { Severity } from '../../data/types';

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'primary' | 'ghost' | 'danger' | 'violet';
  size?: 'md' | 'sm' | 'xs';
  icon?: ReactNode;
  iconOnly?: boolean;
  loading?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button(
  { variant = 'default', size = 'md', icon, iconOnly, loading, className, children, disabled, type = 'button', ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx('btn', variant !== 'default' && variant, size !== 'md' && size, iconOnly && 'icon', className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <span className="spin" style={{ display: 'inline-flex' }}><Spinner /></span> : icon}
      {!iconOnly && children}
    </button>
  );
});

export function Spinner({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export const sevTone = (s: Severity | string) => (s === 'Critical' ? 'critical' : s === 'High' ? 'high' : s === 'Medium' ? 'medium' : s === 'Low' ? 'low' : 'neutral');
export const sevColor = (s: Severity | string) => `var(--${sevTone(s) === 'neutral' ? 'ink-3' : sevTone(s)})`;

export function Badge({ tone = 'neutral', children, dot, title, className }: { tone?: string; children: ReactNode; dot?: boolean; title?: string; className?: string }) {
  return (
    <span className={cx('badge', tone, className)} title={title}>
      {dot && <span className="dot" />}
      {children}
    </span>
  );
}

export function SevBadge({ s, label }: { s: Severity; label?: string }) {
  return (
    <span className={cx('badge', sevTone(s))}>
      <span className="sev-glyph" style={{ background: sevColor(s), width: 6, height: 6 }} />
      {label ?? s}
    </span>
  );
}

export function SimBadge({ children = 'Simulated' }: { children?: ReactNode }) {
  return <span className="badge sim" title="This data or integration is simulated for demonstration. No live system is connected.">{children}</span>;
}

export function Panel({
  title, index, subtitle, actions, children, className, bodyClass, onClick, style
}: {
  title?: ReactNode; index?: string; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; bodyClass?: string; onClick?: () => void; style?: React.CSSProperties;
}) {
  return (
    <section className={cx('panel', onClick && 'clickable', className)} onClick={onClick} style={style}>
      {(title || actions) && (
        <header className="panel-head">
          <div className="panel-title">
            {title && <h3>{index && <span className="ix">{index}</span>}{title}</h3>}
            {subtitle && <p>{subtitle}</p>}
          </div>
          {actions && <div className="panel-actions" onClick={(e) => e.stopPropagation()}>{actions}</div>}
        </header>
      )}
      <div className={cx('panel-body', bodyClass)}>{children}</div>
    </section>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} className={cx(value === t.id && 'on')} onClick={() => onChange(t.id)}>
          {t.label}
          {t.count !== undefined && <span className="count">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Seg<T extends string>({ options, value, onChange, ariaLabel }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void; ariaLabel?: string }) {
  return (
    <div className="seg" role="group" aria-label={ariaLabel}>
      {options.map((o) => (
        <button key={o.id} className={cx(value === o.id && 'on')} aria-pressed={value === o.id} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button className={cx('toggle', on && 'on')} role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <span className="track" />
      {label}
    </button>
  );
}

export function SearchInput({ value, onChange, placeholder, width, autoFocus }: { value: string; onChange: (v: string) => void; placeholder?: string; width?: number | string; autoFocus?: boolean }) {
  return (
    <div className="search" style={{ width }}>
      <Search size={14} />
      <input className="input" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoFocus={autoFocus} aria-label={placeholder} />
      {value && (
        <Button className="clear" variant="ghost" size="xs" iconOnly icon={<X size={12} />} onClick={() => onChange('')} aria-label="Clear search" />
      )}
    </div>
  );
}

export function Select<T extends string>({ value, onChange, options, ariaLabel, width }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; ariaLabel: string; width?: number }) {
  return (
    <select className="select" value={value} onChange={(e) => onChange(e.target.value as T)} aria-label={ariaLabel} style={{ width }}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}

export function KvGrid({ items, min }: { items: [string, ReactNode][]; min?: number }) {
  return (
    <dl className="kv-grid" style={min ? { gridTemplateColumns: `repeat(auto-fill, minmax(${min}px, 1fr))` } : undefined}>
      {items.map(([k, v]) => (
        <div className="kv" key={k}>
          <dt>{k}</dt>
          <dd title={typeof v === 'string' ? v : undefined}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Callout({ tone = 'info', children }: { tone?: 'critical' | 'warning' | 'info' | 'good'; children: ReactNode }) {
  const Icon = tone === 'critical' ? OctagonAlert : tone === 'warning' ? AlertTriangle : tone === 'good' ? CheckCircle2 : Info;
  return (
    <div className={cx('callout', tone)}>
      <Icon size={15} className={tone === 'critical' ? 't-critical' : tone === 'warning' ? 't-medium' : tone === 'good' ? 't-good' : 't-low'} />
      <div>{children}</div>
    </div>
  );
}

export function SectionTitle({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="row" style={{ marginBottom: 8 }}>
      <h4 className="section-title" style={{ margin: 0, flex: 1 }}>{children}</h4>
      {actions}
    </div>
  );
}

export function BarList({ items, max, format = (n) => String(n), onClick, color }: {
  items: { label: ReactNode; value: number; color?: string; key?: string; sub?: ReactNode }[];
  max?: number;
  format?: (n: number) => string;
  onClick?: (i: number) => void;
  color?: string;
}) {
  const m = max ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="col" style={{ gap: 2 }}>
      {items.map((it, i) => {
        const Tag = onClick ? 'button' : 'div';
        return (
          <Tag key={it.key ?? i} className={cx('bar-row', onClick && 'clickable')} onClick={onClick ? () => onClick(i) : undefined}>
            <span className="ellipsis" style={{ fontSize: 12.5 }}>{it.label}{it.sub && <span className="muted" style={{ marginLeft: 6, fontSize: 11.5 }}>{it.sub}</span>}</span>
            <span className="num mono" style={{ fontSize: 12, color: 'var(--ink-2)' }}>{format(it.value)}</span>
            <span className="bar-track"><span className="bar-fill" style={{ width: `${(it.value / m) * 100}%`, background: it.color ?? color ?? 'var(--accent)', display: 'block' }} /></span>
          </Tag>
        );
      })}
    </div>
  );
}

export function Meter({ parts, height = 6 }: { parts: { value: number; color: string; label?: string }[]; height?: number }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  return (
    <div className="meter" style={{ height }} role="img" aria-label={parts.map((p) => `${p.label ?? ''} ${p.value}`).join(', ')}>
      {parts.filter((p) => p.value > 0).map((p, i) => (
        <i key={i} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} title={p.label ? `${p.label}: ${p.value}` : undefined} />
      ))}
    </div>
  );
}

export function MiniStat({ label, value, tone, onClick, sub }: { label: string; value: ReactNode; tone?: string; onClick?: () => void; sub?: ReactNode }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className="mini-stat" onClick={onClick}>
      <div className="l">{label}</div>
      <div className={cx('v', tone && `t-${tone}`)}>{value}</div>
      {sub && <div className="muted" style={{ fontSize: 11 }}>{sub}</div>}
    </Tag>
  );
}

export function StatusDot({ tone }: { tone: 'good' | 'critical' | 'medium' | 'high' | 'low' | 'neutral' }) {
  const c = tone === 'neutral' ? 'var(--ink-4)' : `var(--${tone})`;
  return <span style={{ width: 8, height: 8, borderRadius: '50%', background: c, display: 'inline-block', flex: 'none', boxShadow: tone === 'critical' ? `0 0 8px ${c}` : undefined }} />;
}
