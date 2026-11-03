import { ChevronRight } from 'lucide-react';
import type { Endpoint, Incident, Server, ThreatEvent, Vulnerability } from '../data/types';
import { ago, cx, duration } from '../lib/format';
import { riskBand } from '../services/scoring';
import { Badge, SevBadge, StatusDot, sevColor } from './ui/primitives';
import { simNow } from '../lib/clock';
import { osDisplay } from '../services/drill';

export const healthTone = (h: string) => (h === 'Healthy' ? 'good' : h === 'Degraded' ? 'medium' : h === 'Critical' ? 'critical' : 'neutral');
export const prioTone = (p: string) => (p === 'P1' ? 'critical' : p === 'P2' ? 'high' : p === 'P3' ? 'medium' : 'low');
export const patchTone = (s: string) => (s === 'Compliant' ? 'good' : s === 'Failed' ? 'critical' : s === 'Pending Reboot' ? 'medium' : s === 'Unknown' ? 'neutral' : 'high');

export function EndpointRow({ e, onClick }: { e: Endpoint; onClick: () => void }) {
  return (
    <button className="list-item clickable" onClick={onClick}>
      <StatusDot tone={e.online ? 'good' : 'neutral'} />
      <span style={{ minWidth: 0, flex: 1 }}>
        <div className="mono ellipsis" style={{ fontSize: 12.5 }}>{e.hostname}</div>
        <div className="muted ellipsis" style={{ fontSize: 11.5 }}>{e.user} · {e.department} · {osDisplay(e.osKey)}</div>
      </span>
      <Badge tone={patchTone(e.patchState)}>{e.patchState}</Badge>
      <SevBadge s={riskBand(e.riskScore)} label={String(e.riskScore)} />
      <ChevronRight size={14} className="muted" />
    </button>
  );
}

export function ServerRow({ s, onClick }: { s: Server; onClick: () => void }) {
  return (
    <button className="list-item clickable" onClick={onClick}>
      <StatusDot tone={healthTone(s.health) as 'good'} />
      <span style={{ minWidth: 0, flex: 1 }}>
        <div className="mono ellipsis" style={{ fontSize: 12.5 }}>{s.name}</div>
        <div className="muted ellipsis" style={{ fontSize: 11.5 }}>{s.role} · {osDisplay(s.osKey)}</div>
      </span>
      <Badge tone={healthTone(s.health)}>{s.health}</Badge>
      <ChevronRight size={14} className="muted" />
    </button>
  );
}

export function VulnRow({ v, onClick, compact }: { v: Vulnerability; onClick: () => void; compact?: boolean }) {
  return (
    <button className="list-item clickable" onClick={onClick}>
      <span className="sev-glyph" style={{ background: sevColor(v.severity) }} />
      <span style={{ minWidth: 0, flex: 1 }}>
        <div className="ellipsis" style={{ fontSize: 12.5 }}><span className="mono">{v.cve}</span>{!compact && <span className="muted"> · {v.product}</span>}</div>
        <div className="muted ellipsis" style={{ fontSize: 11.5 }}>{v.title}</div>
      </span>
      {v.kev && <Badge tone="critical">KEV</Badge>}
      <span className="mono num" style={{ fontSize: 12, width: 28, textAlign: 'right', color: sevColor(v.severity) }}>{v.riskScore}</span>
      <ChevronRight size={14} className="muted" />
    </button>
  );
}

export function IncidentRow({ i, onClick }: { i: Incident; onClick: () => void }) {
  const left = i.slaDue - simNow();
  const breached = left < 0 && i.state !== 'Resolved';
  return (
    <button className="list-item clickable" onClick={onClick}>
      <Badge tone={prioTone(i.priority)}>{i.priority}</Badge>
      <span style={{ minWidth: 0, flex: 1 }}>
        <div className="ellipsis" style={{ fontSize: 12.5 }}>{i.title}</div>
        <div className="muted ellipsis" style={{ fontSize: 11.5 }}><span className="mono">{i.number}</span> · {i.state} · {i.assignee ?? 'Unassigned'}</div>
      </span>
      {i.state !== 'Resolved' && <span className={cx('mono', breached ? 't-critical' : 'muted')} style={{ fontSize: 11 }}>{breached ? 'SLA ' + duration(left) : duration(left)}</span>}
      <ChevronRight size={14} className="muted" />
    </button>
  );
}

export function ThreatRow({ t, host, onClick, fresh }: { t: ThreatEvent; host: string; onClick: () => void; fresh?: boolean }) {
  return (
    <button className={cx('feed-item', fresh && 'fresh')} onClick={onClick}>
      <span className="sev-glyph" style={{ background: sevColor(t.severity) }} />
      <span style={{ minWidth: 0 }}>
        <div className="ellipsis" style={{ fontSize: 12.5 }}>{t.techniqueName} <span className="muted mono" style={{ fontSize: 11 }}>{t.technique}</span></div>
        <div className="muted ellipsis" style={{ fontSize: 11.5 }}><span className="mono">{host}</span> · {t.source}</div>
      </span>
      <span className="muted mono" style={{ fontSize: 10.5, textAlign: 'right' }}>{ago(t.at)}<br />{t.status}</span>
    </button>
  );
}
