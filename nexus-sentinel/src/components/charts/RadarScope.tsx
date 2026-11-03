import { useMemo, useState } from 'react';
import { TACTICS } from '../../data/catalog';
import type { ThreatEvent } from '../../data/types';
import { useSize } from '../../lib/hooks';
import { ago } from '../../lib/format';
import { sevColor } from '../ui/primitives';

const SHORT: Record<string, string> = {
  'Initial Access': 'INIT ACCESS', Execution: 'EXECUTION', Persistence: 'PERSISTENCE', 'Privilege Escalation': 'PRIV ESC',
  'Defense Evasion': 'EVASION', 'Credential Access': 'CRED ACCESS', Discovery: 'DISCOVERY', 'Lateral Movement': 'LATERAL',
  Collection: 'COLLECTION', 'Command and Control': 'C2', Exfiltration: 'EXFIL', Impact: 'IMPACT'
};

export function RadarScope({ threats, onSelect, selectedId, freshIds, labels = true, hostOf, activeTactic, onTactic }: {
  threats: ThreatEvent[];
  onSelect?: (t: ThreatEvent) => void;
  selectedId?: string | null;
  freshIds?: Set<string>;
  labels?: boolean;
  hostOf?: (t: ThreatEvent) => string;
  activeTactic?: string | null;
  onTactic?: (t: string) => void;
}) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<ThreatEvent | null>(null);
  const size = Math.max(0, Math.min(width, height));
  const pad = labels ? 30 : 8;
  const R = size / 2 - pad;
  const c = size / 2;
  const sector = (Math.PI * 2) / TACTICS.length;
  const pos = useMemo(() => {
    const m = new Map<string, { x: number; y: number }>();
    for (const t of threats) {
      const si = Math.max(0, TACTICS.indexOf(t.tactic));
      const within = ((t.angle % 30) / 30) * 0.8 + 0.1;
      const a = -Math.PI / 2 + si * sector + within * sector;
      const r = t.distance * R;
      m.set(t.id, { x: c + r * Math.cos(a), y: c + r * Math.sin(a) });
    }
    return m;
  }, [threats, R, c, sector]);
  const newest = threats.reduce((m, t) => Math.max(m, t.at), 0);
  return (
    <div className="radar-wrap" ref={ref}>
      {size > 40 && (
        <svg width={size} height={size} role="img" aria-label={`Threat radar with ${threats.length} detections`}>
          <defs>
            <radialGradient id="radarBg">
              <stop offset="0%" stopColor="rgba(92,225,230,0.10)" />
              <stop offset="70%" stopColor="rgba(92,225,230,0.02)" />
              <stop offset="100%" stopColor="rgba(92,225,230,0)" />
            </radialGradient>
            <linearGradient id="sweepGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="rgba(92,225,230,0)" />
              <stop offset="100%" stopColor="rgba(92,225,230,0.28)" />
            </linearGradient>
          </defs>
          <circle cx={c} cy={c} r={R} fill="url(#radarBg)" stroke="rgba(92,225,230,0.25)" />
          {activeTactic && (() => {
            const si = TACTICS.indexOf(activeTactic);
            const a0 = -Math.PI / 2 + si * sector;
            const a1 = a0 + sector;
            return <path d={`M${c},${c} L${c + R * Math.cos(a0)},${c + R * Math.sin(a0)} A${R},${R} 0 0 1 ${c + R * Math.cos(a1)},${c + R * Math.sin(a1)} Z`} fill="rgba(143,125,255,0.12)" stroke="rgba(143,125,255,0.4)" />;
          })()}
          {[0.25, 0.5, 0.75].map((f, i) => (
            <circle key={f} cx={c} cy={c} r={R * f} fill="none" stroke="rgba(146,176,214,0.12)" strokeDasharray={i === 0 ? '2 3' : undefined} />
          ))}
          {labels && ['CRIT', 'HIGH', 'MED', 'LOW'].map((l, i) => (
            <text key={l} x={c + 4} y={c - R * (0.12 + i * 0.25) + 3} fill="rgba(146,176,214,0.4)" fontSize={8.5} letterSpacing="0.1em">{l}</text>
          ))}
          {TACTICS.map((t, i) => {
            const a = -Math.PI / 2 + i * sector;
            const la = a + sector / 2;
            const lx = c + (R + 15) * Math.cos(la);
            const ly = c + (R + 15) * Math.sin(la);
            const deg = (la * 180) / Math.PI + 90;
            const flip = deg > 90 && deg < 270;
            return (
              <g key={t}>
                <line x1={c} y1={c} x2={c + R * Math.cos(a)} y2={c + R * Math.sin(a)} stroke="rgba(146,176,214,0.08)" />
                {labels && (
                  <text
                    x={lx}
                    y={ly}
                    fill={activeTactic === t ? 'var(--accent-2)' : 'rgba(169,182,200,0.62)'}
                    fontSize={8.5}
                    fontWeight={600}
                    letterSpacing="0.08em"
                    textAnchor="middle"
                    dominantBaseline="central"
                    transform={`rotate(${flip ? deg + 180 : deg} ${lx} ${ly})`}
                    style={{ cursor: onTactic ? 'pointer' : 'default' }}
                    onClick={() => onTactic?.(t)}
                  >
                    {SHORT[t]}
                  </text>
                )}
              </g>
            );
          })}
          <g className="radar-sweep" style={{ transformOrigin: `${c}px ${c}px` }}>
            <path d={`M${c},${c} L${c + R},${c} A${R},${R} 0 0 0 ${c + R * Math.cos(-0.7)},${c + R * Math.sin(-0.7)} Z`} fill="url(#sweepGrad)" opacity={0.9} />
            <line x1={c} y1={c} x2={c + R} y2={c} stroke="rgba(92,225,230,0.75)" strokeWidth={1.2} />
          </g>
          {threats.map((t) => {
            const p = pos.get(t.id)!;
            const age = (newest - t.at) / 3600000;
            const op = t.status === 'Contained' || t.status === 'Benign' ? 0.28 : Math.max(0.42, 1 - age / 30);
            const col = sevColor(t.severity);
            const sel = t.id === selectedId;
            const fresh = freshIds?.has(t.id);
            const r = t.severity === 'Critical' ? 4.2 : t.severity === 'High' ? 3.5 : 2.8;
            return (
              <g key={t.id} opacity={op} onMouseEnter={() => setHover(t)} onMouseLeave={() => setHover(null)} onClick={() => onSelect?.(t)} style={{ cursor: onSelect ? 'pointer' : 'default' }}>
                {(fresh || (t.severity === 'Critical' && t.status === 'Active')) && <circle className="blip-ring" cx={p.x} cy={p.y} r={r} fill="none" stroke={col} strokeWidth={1} />}
                <circle className="blip" cx={p.x} cy={p.y} r={sel ? r + 2.5 : r} fill={col} stroke={sel ? 'var(--ink-1)' : 'rgba(3,6,11,0.9)'} strokeWidth={sel ? 1.6 : 1} style={{ filter: `drop-shadow(0 0 4px ${col})` }} />
                <circle cx={p.x} cy={p.y} r={9} fill="transparent" />
              </g>
            );
          })}
          <circle cx={c} cy={c} r={3} fill="var(--accent)" />
        </svg>
      )}
      {hover && pos.get(hover.id) && (
        <div className="tip" style={{ left: (width - size) / 2 + pos.get(hover.id)!.x, top: (height - size) / 2 + pos.get(hover.id)!.y }}>
          <div className="tip-title">{hover.technique} · {hover.tactic}</div>
          <div style={{ fontWeight: 600, marginBottom: 3 }}>{hover.techniqueName}</div>
          <div className="tip-row"><span className="sw" style={{ background: sevColor(hover.severity) }} />{hover.severity}<b>{hover.status}</b></div>
          {hostOf && <div className="tip-row">Host<b className="mono">{hostOf(hover)}</b></div>}
          <div className="tip-row">Seen<b>{ago(hover.at)}</b></div>
        </div>
      )}
    </div>
  );
}
