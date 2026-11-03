import { useState } from 'react';
import { useSize } from '../../lib/hooks';

export function Heatmap({ rows, cols, values, onCell, colorFor, format = (n) => String(n), labelWidth = 128 }: {
  rows: string[];
  cols: string[];
  values: number[][];
  onCell?: (r: number, c: number) => void;
  colorFor?: (v: number, max: number) => string;
  format?: (n: number) => string;
  labelWidth?: number;
}) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<{ r: number; c: number } | null>(null);
  const max = Math.max(1, ...values.flat());
  const top = 18;
  const cw = Math.max(0, (width - labelWidth) / cols.length);
  const ch = Math.max(0, (height - top) / rows.length);
  const color = colorFor ?? ((v: number, m: number) => {
    if (v === 0) return 'rgba(146,176,214,0.05)';
    const t = Math.pow(v / m, 0.6);
    return `rgba(92, 225, 230, ${0.12 + t * 0.78})`;
  });
  return (
    <div className="chart" ref={ref}>
      {width > 0 && height > 0 && (
        <svg width={width} height={height} role="img" aria-label="Heatmap">
          {cols.map((c, i) => (
            (cols.length <= 12 || i % Math.ceil(cols.length / 12) === 0) && <text key={c} className="axis-label" x={labelWidth + i * cw + cw / 2} y={11} textAnchor="middle">{c}</text>
          ))}
          {rows.map((r, ri) => (
            <g key={r}>
              <text className="axis-label" x={labelWidth - 8} y={top + ri * ch + ch / 2 + 3.5} textAnchor="end" style={{ fill: hover?.r === ri ? 'var(--ink-1)' : undefined }}>{r}</text>
              {cols.map((_, ci) => (
                <rect
                  key={ci}
                  className="heat-cell"
                  x={labelWidth + ci * cw + 1}
                  y={top + ri * ch + 1}
                  width={Math.max(0, cw - 2)}
                  height={Math.max(0, ch - 2)}
                  rx={3}
                  fill={color(values[ri][ci], max)}
                  onMouseEnter={() => setHover({ r: ri, c: ci })}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => onCell?.(ri, ci)}
                />
              ))}
            </g>
          ))}
        </svg>
      )}
      {hover && (
        <div className="tip" style={{ left: labelWidth + hover.c * cw + cw / 2, top: top + hover.r * ch }}>
          <div className="tip-title">{rows[hover.r]} · {cols[hover.c]}</div>
          <div className="tip-row">Count<b>{format(values[hover.r][hover.c])}</b></div>
        </div>
      )}
    </div>
  );
}
