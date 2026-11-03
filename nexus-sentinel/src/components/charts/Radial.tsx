import { useState } from 'react';
import { useCountUp } from '../../lib/hooks';

const polar = (cx: number, cy: number, r: number, a: number) => [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;

function arc(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number) {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const [x0, y0] = polar(cx, cy, r1, a0);
  const [x1, y1] = polar(cx, cy, r1, a1);
  const [x2, y2] = polar(cx, cy, r0, a1);
  const [x3, y3] = polar(cx, cy, r0, a0);
  return `M${x0},${y0} A${r1},${r1} 0 ${large} 1 ${x1},${y1} L${x2},${y2} A${r0},${r0} 0 ${large} 0 ${x3},${y3} Z`;
}

export function Donut({ segments, size = 160, thickness = 18, center, onClick }: {
  segments: { label: string; value: number; color: string }[];
  size?: number;
  thickness?: number;
  center?: { value: string; label: string };
  onClick?: (i: number) => void;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  const c = size / 2;
  const r1 = c - 2;
  const r0 = r1 - thickness;
  const gap = 0.025;
  let a = -Math.PI / 2;
  const h = hover !== null ? segments[hover] : null;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={segments.map((s) => `${s.label} ${s.value}`).join(', ')} style={{ flex: 'none' }}>
      <circle cx={c} cy={c} r={(r0 + r1) / 2} fill="none" stroke="rgba(146,176,214,0.06)" strokeWidth={thickness} />
      {segments.map((s, i) => {
        const span = (s.value / total) * Math.PI * 2;
        const a0 = a + (span > gap * 2 ? gap / 2 : 0);
        const a1 = a + span - (span > gap * 2 ? gap / 2 : 0);
        a += span;
        if (s.value <= 0) return null;
        const grow = hover === i ? 3 : 0;
        return (
          <path
            key={s.label}
            d={arc(c, c, r0 - grow / 2, r1 + grow / 2 - 2, a0, Math.max(a0 + 0.001, a1))}
            fill={s.color}
            opacity={hover !== null && hover !== i ? 0.45 : 1}
            style={{ cursor: onClick ? 'pointer' : 'default', transition: 'opacity .15s' }}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            onClick={() => onClick?.(i)}
          >
            <title>{`${s.label}: ${s.value.toLocaleString()} (${((s.value / total) * 100).toFixed(1)}%)`}</title>
          </path>
        );
      })}
      <text x={c} y={c - 1} textAnchor="middle" fill="var(--ink-1)" fontFamily="var(--font-display)" fontSize={size * 0.15} fontWeight={600}>
        {h ? h.value.toLocaleString() : center?.value}
      </text>
      <text x={c} y={c + size * 0.1} textAnchor="middle" fill="var(--ink-3)" fontSize={Math.max(9.5, size * 0.065)}>
        {h ? h.label : center?.label}
      </text>
    </svg>
  );
}

export function Gauge({ value, max = 100, size = 200, label, sub, color }: { value: number; max?: number; size?: number; label: string; sub?: string; color?: string }) {
  const v = useCountUp(value);
  const c = size / 2;
  const r = c - 12;
  const a0 = Math.PI * 0.8;
  const a1 = Math.PI * 2.2;
  const p = Math.min(1, v / max);
  const ticks = Array.from({ length: 41 }, (_, i) => a0 + ((a1 - a0) * i) / 40);
  const col = color ?? (value >= 75 ? 'var(--critical)' : value >= 50 ? 'var(--high)' : value >= 25 ? 'var(--medium)' : 'var(--good)');
  return (
    <svg width={size} height={size * 0.82} viewBox={`0 0 ${size} ${size * 0.82}`} role="img" aria-label={`${label} ${value.toFixed(1)} of ${max}`}>
      {ticks.map((a, i) => {
        const on = (a - a0) / (a1 - a0) <= p;
        const [x0, y0] = polar(c, c, r - 2, a);
        const [x1, y1] = polar(c, c, r - (i % 5 === 0 ? 14 : 9), a);
        return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} stroke={on ? col : 'rgba(146,176,214,0.16)'} strokeWidth={i % 5 === 0 ? 2 : 1.4} strokeLinecap="round" style={on ? { filter: `drop-shadow(0 0 4px ${col})` } : undefined} />;
      })}
      <text x={c} y={c + 2} textAnchor="middle" fill="var(--ink-1)" fontFamily="var(--font-display)" fontSize={size * 0.2} fontWeight={600}>{v.toFixed(1)}</text>
      <text x={c} y={c + size * 0.13} textAnchor="middle" fill="var(--ink-3)" fontSize={10.5} letterSpacing="0.14em">{label.toUpperCase()}</text>
      {sub && <text x={c} y={c + size * 0.22} textAnchor="middle" fill={col} fontSize={11}>{sub}</text>}
    </svg>
  );
}

export function ScoreRing({ value, size = 44, stroke = 4, color }: { value: number; size?: number; stroke?: number; color?: string }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const col = color ?? (value >= 75 ? 'var(--critical)' : value >= 50 ? 'var(--high)' : value >= 25 ? 'var(--medium)' : 'var(--good)');
  return (
    <svg width={size} height={size} className="score-ring" role="img" aria-label={`Score ${value}`} style={{ flex: 'none' }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(146,176,214,0.12)" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={col} strokeWidth={stroke} strokeDasharray={`${(value / 100) * circ} ${circ}`} strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: 'stroke-dasharray .9s cubic-bezier(.22,1,.36,1)' }} />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fill="var(--ink-1)" fontSize={size * 0.32} fontWeight={600}>{Math.round(value)}</text>
    </svg>
  );
}

export function Sparkline({ values, color = 'var(--accent)', width = 92, height = 34, area = true }: { values: number[]; color?: string; width?: number; height?: number; area?: boolean }) {
  if (values.length < 2) return null;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const x = (i: number) => (i / (values.length - 1)) * width;
  const y = (v: number) => height - 2 - ((v - lo) / (hi - lo || 1)) * (height - 4);
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const id = `sp${Math.abs(values.reduce((s, v, i) => s + v * (i + 1), 0)).toFixed(0)}${values.length}`;
  return (
    <svg width={width} height={height} aria-hidden style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.28} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      {area && <path d={`${d} L${width},${height} L0,${height} Z`} fill={`url(#${id})`} />}
      <path d={d} fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r={2.4} fill={color} />
    </svg>
  );
}
