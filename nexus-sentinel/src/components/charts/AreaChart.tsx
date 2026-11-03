import { useMemo, useState } from 'react';
import { useSize } from '../../lib/hooks';

export interface Series { name: string; color: string; values: number[]; area?: boolean; dashed?: boolean }

export function AreaChart({
  labels, series, yFormat = (n) => String(Math.round(n)), xFormat = (s) => s, yMin, yMax, annotations = [], onIndexClick, legend = true, threshold
}: {
  labels: string[];
  series: Series[];
  yFormat?: (n: number) => string;
  xFormat?: (s: string) => string;
  yMin?: number;
  yMax?: number;
  annotations?: { index: number; label: string }[];
  onIndexClick?: (i: number) => void;
  legend?: boolean;
  threshold?: { value: number; label: string };
}) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const m = { l: 40, r: 10, t: 10, b: 22 };
  const legendH = legend && series.length > 1 ? 22 : 0;
  const w = Math.max(0, width - m.l - m.r);
  const h = Math.max(0, height - m.t - m.b - legendH);
  const all = series.flatMap((s) => s.values);
  const lo = yMin ?? Math.min(...all) * 0.92;
  const hi = yMax ?? Math.max(...all, threshold?.value ?? -Infinity) * 1.06;
  const n = labels.length;
  const x = (i: number) => m.l + (n <= 1 ? 0 : (i / (n - 1)) * w);
  const y = (v: number) => m.t + legendH + h - ((v - lo) / (hi - lo || 1)) * h;
  const ticks = useMemo(() => {
    const step = (hi - lo) / 4;
    return Array.from({ length: 5 }, (_, i) => lo + step * i);
  }, [lo, hi]);
  const xTicks = useMemo(() => {
    const count = Math.max(2, Math.min(7, Math.floor(w / 110)));
    return Array.from({ length: count }, (_, i) => Math.round((i / (count - 1)) * (n - 1)));
  }, [w, n]);
  const paths = series.map((s) => {
    const pts = s.values.map((v, i) => [x(i), y(v)] as const);
    let d = '';
    pts.forEach(([px, py], i) => {
      if (i === 0) d += `M${px},${py}`;
      else {
        const [qx, qy] = pts[i - 1];
        const cx = (qx + px) / 2;
        d += ` C${cx},${qy} ${cx},${py} ${px},${py}`;
      }
    });
    const area = pts.length ? `${d} L${pts[pts.length - 1][0]},${m.t + legendH + h} L${pts[0][0]},${m.t + legendH + h} Z` : '';
    return { d, area };
  });
  const onMove = (e: React.MouseEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const i = Math.round((px / rect.width) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  };
  const gid = useMemo(() => Math.random().toString(36).slice(2, 8), []);
  return (
    <div className="chart" ref={ref}>
      {legend && series.length > 1 && (
        <div className="legend" style={{ position: 'absolute', top: 0, left: m.l }}>
          {series.map((s) => (
            <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>
          ))}
        </div>
      )}
      {width > 0 && height > 0 && (
        <svg width={width} height={height} role="img" aria-label={`Trend chart: ${series.map((s) => s.name).join(', ')}`}>
          <defs>
            {series.map((s, i) => (
              <linearGradient key={i} id={`g${gid}${i}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={0.32} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          {ticks.map((t, i) => (
            <g key={i}>
              <line className={i === 0 ? 'base-line' : 'grid-line'} x1={m.l} x2={m.l + w} y1={y(t)} y2={y(t)} />
              <text className="axis-label" x={m.l - 8} y={y(t) + 3.5} textAnchor="end">{yFormat(t)}</text>
            </g>
          ))}
          {xTicks.map((i) => (
            <text key={i} className="axis-label" x={x(i)} y={height - 6} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}>{xFormat(labels[i])}</text>
          ))}
          {annotations.map((a) => (
            <g key={a.index}>
              <line x1={x(a.index)} x2={x(a.index)} y1={m.t + legendH} y2={m.t + legendH + h} stroke="rgba(143,125,255,0.35)" strokeDasharray="2 4" />
              <text x={x(a.index) + 4} y={m.t + legendH + 10} fill="rgba(194,184,255,0.75)" fontSize={9.5} letterSpacing="0.08em">{a.label}</text>
            </g>
          ))}
          {threshold && (
            <g>
              <line x1={m.l} x2={m.l + w} y1={y(threshold.value)} y2={y(threshold.value)} stroke="var(--medium)" strokeOpacity={0.55} strokeDasharray="5 4" />
              <text x={m.l + w} y={y(threshold.value) - 5} textAnchor="end" fill="var(--medium)" fontSize={10}>{threshold.label}</text>
            </g>
          )}
          {series.map((s, i) => (
            <g key={s.name}>
              {s.area !== false && <path d={paths[i].area} fill={`url(#g${gid}${i})`} />}
              <path d={paths[i].d} fill="none" stroke={s.color} strokeWidth={2} strokeDasharray={s.dashed ? '4 4' : undefined} strokeLinecap="round" style={{ filter: `drop-shadow(0 0 6px ${s.color}55)` }} />
            </g>
          ))}
          {hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={m.t + legendH} y2={m.t + legendH + h} stroke="var(--ink-3)" strokeOpacity={0.5} />
              {series.map((s) => (
                <circle key={s.name} cx={x(hover)} cy={y(s.values[hover])} r={4.5} fill="var(--bg-1)" stroke={s.color} strokeWidth={2} />
              ))}
            </g>
          )}
          <rect x={m.l} y={m.t + legendH} width={w} height={h} fill="transparent" style={{ cursor: onIndexClick ? 'pointer' : 'crosshair' }} onMouseMove={onMove} onMouseLeave={() => setHover(null)} onClick={() => hover !== null && onIndexClick?.(hover)} />
        </svg>
      )}
      {hover !== null && width > 0 && (
        <div className="tip" style={{ left: Math.min(Math.max(x(hover), 80), width - 80), top: Math.min(...series.map((s) => y(s.values[hover]))) }}>
          <div className="tip-title">{labels[hover]}</div>
          {series.map((s) => (
            <div className="tip-row" key={s.name}>
              <span className="sw" style={{ background: s.color }} />
              {s.name}
              <b>{yFormat(s.values[hover])}</b>
            </div>
          ))}
          {onIndexClick && <div className="muted" style={{ fontSize: 10, marginTop: 4 }}>Click to drill down</div>}
        </div>
      )}
    </div>
  );
}
