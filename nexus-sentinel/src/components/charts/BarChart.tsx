import { useState } from 'react';
import { useSize } from '../../lib/hooks';

export function StackedBarChart({
  categories, series, yFormat = (n) => String(Math.round(n)), onBarClick, legend = true, maxLabelChars = 10, yMax
}: {
  categories: string[];
  series: { name: string; color: string; values: number[] }[];
  yFormat?: (n: number) => string;
  onBarClick?: (cat: number, s: number) => void;
  legend?: boolean;
  maxLabelChars?: number;
  yMax?: number;
}) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<{ c: number; s: number } | null>(null);
  const legendH = legend ? 22 : 0;
  const m = { l: 40, r: 6, t: 8 + legendH, b: 24 };
  const w = Math.max(0, width - m.l - m.r);
  const h = Math.max(0, height - m.t - m.b);
  const totals = categories.map((_, i) => series.reduce((s, x) => s + x.values[i], 0));
  const max = yMax ?? Math.max(1, ...totals) * 1.08;
  const band = w / Math.max(1, categories.length);
  const bw = Math.min(42, band * 0.56);
  const y = (v: number) => m.t + h - (v / max) * h;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  return (
    <div className="chart" ref={ref}>
      {legend && (
        <div className="legend" style={{ position: 'absolute', top: 0, left: m.l }}>
          {series.map((s) => <span key={s.name}><i className="sq" style={{ background: s.color }} />{s.name}</span>)}
        </div>
      )}
      {width > 0 && height > 0 && (
        <svg width={width} height={height} role="img" aria-label="Stacked bar chart">
          {ticks.map((t, i) => (
            <g key={i}>
              <line className={i === 0 ? 'base-line' : 'grid-line'} x1={m.l} x2={m.l + w} y1={y(t)} y2={y(t)} />
              <text className="axis-label" x={m.l - 8} y={y(t) + 3.5} textAnchor="end">{yFormat(t)}</text>
            </g>
          ))}
          {categories.map((c, ci) => {
            let acc = 0;
            const cx = m.l + band * ci + (band - bw) / 2;
            return (
              <g key={c}>
                {series.map((s, si) => {
                  const v = s.values[ci];
                  if (v <= 0) return null;
                  const y0 = y(acc);
                  acc += v;
                  const y1 = y(acc);
                  const hgt = Math.max(1, y0 - y1 - 2);
                  const on = hover && hover.c === ci && hover.s === si;
                  return (
                    <rect
                      key={s.name}
                      x={cx}
                      y={y1}
                      width={bw}
                      height={hgt}
                      rx={3}
                      fill={s.color}
                      opacity={hover && !on ? 0.55 : 1}
                      style={{ cursor: onBarClick ? 'pointer' : 'default', transition: 'opacity .15s' }}
                      onMouseEnter={() => setHover({ c: ci, s: si })}
                      onMouseLeave={() => setHover(null)}
                      onClick={() => onBarClick?.(ci, si)}
                    />
                  );
                })}
                <text className="axis-label" x={cx + bw / 2} y={height - 7} textAnchor="middle">{c.length > maxLabelChars ? c.slice(0, maxLabelChars - 1) + '…' : c}</text>
              </g>
            );
          })}
        </svg>
      )}
      {hover && width > 0 && (
        <div className="tip" style={{ left: m.l + band * hover.c + band / 2, top: y(series.slice(0, hover.s + 1).reduce((s, x) => s + x.values[hover.c], 0)) }}>
          <div className="tip-title">{categories[hover.c]}</div>
          {series.map((s, si) => (
            <div className="tip-row" key={s.name} style={{ opacity: si === hover.s ? 1 : 0.65 }}>
              <span className="sw" style={{ background: s.color }} />{s.name}<b>{yFormat(s.values[hover.c])}</b>
            </div>
          ))}
          <div className="tip-row" style={{ borderTop: '1px solid var(--line)', marginTop: 4, paddingTop: 4 }}>Total<b>{yFormat(totals[hover.c])}</b></div>
        </div>
      )}
    </div>
  );
}
