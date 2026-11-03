import { CheckCircle2, ShieldOff, Siren, XCircle } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { Drawer } from '../components/ui/Overlay';
import { Badge, Button, Callout, KvGrid, SectionTitle, SevBadge, SimBadge, sevTone } from '../components/ui/primitives';
import { EndpointRow } from '../components/rows';
import { fmtDateTime, ago } from '../lib/format';
import type { Priority } from '../data/types';

export function ThreatDrawer({ id, onBack }: { id: string; onBack?: () => void }) {
  const { data, closeAllOverlays, open, openModal, runDeviceAction, isolated, deviceActions, bump, toast } = useStore();
  const t = data.threats.find((x) => x.id === id);
  if (!t) return <Drawer title="Detection not found" onClose={closeAllOverlays}><Callout tone="warning">This detection has aged out of the 24-hour window.</Callout></Drawer>;
  const e = data.endpoints[t.deviceIdx];
  const related = data.threats.filter((x) => x.deviceIdx === t.deviceIdx && x.id !== t.id);
  const iso = isolated.has(e.idx);
  const isolating = (deviceActions[e.idx] ?? []).some((a) => a.kind === 'isolate' && a.state === 'running');
  const setStatus = (s: typeof t.status) => {
    t.status = s;
    bump();
    toast({ tone: 'good', title: `Detection marked ${s.toLowerCase()}`, body: `${t.technique} on ${e.hostname}` });
  };
  const prio: Priority = t.severity === 'Critical' ? 'P1' : t.severity === 'High' ? 'P2' : 'P3';
  return (
    <Drawer
      kicker={<><span>Detection · {t.source}</span><SevBadge s={t.severity} /><Badge tone={t.status === 'Active' ? 'critical' : t.status === 'Investigating' ? 'accent' : 'neutral'}>{t.status}</Badge></>}
      title={t.techniqueName}
      subtitle={`${t.technique} · ${t.tactic} · ${ago(t.at)}`}
      onClose={closeAllOverlays}
      onBack={onBack}
      actions={
        <>
          <Button variant="primary" icon={<Siren size={14} />} onClick={() => openModal({ kind: 'createIncident', preset: { title: `${t.techniqueName} on ${e.hostname}`, description: `${t.description}. Detected by ${t.source} with ${t.confidence}% confidence. MITRE ${t.technique} (${t.tactic}).`, priority: prio, technique: t.technique, devices: [e.idx], category: 'Security Incident', assignmentGroup: prio === 'P1' ? 'SOC Tier 3 / IR' : 'SOC Tier 2' } })}>Open incident</Button>
          {!iso && <Button variant="danger" icon={<ShieldOff size={14} />} loading={isolating} onClick={() => runDeviceAction(e.idx, 'isolate')}>Isolate host</Button>}
          {t.status !== 'Investigating' && <Button onClick={() => setStatus('Investigating')}>Investigating</Button>}
          {t.status !== 'Contained' && <Button icon={<CheckCircle2 size={14} />} onClick={() => setStatus('Contained')}>Contained</Button>}
          {t.status !== 'Benign' && <Button variant="ghost" icon={<XCircle size={14} />} onClick={() => setStatus('Benign')}>Benign</Button>}
          <span className="spacer" />
          <SimBadge>Simulated telemetry</SimBadge>
        </>
      }
    >
      <Callout tone={sevTone(t.severity) === 'critical' ? 'critical' : sevTone(t.severity) === 'high' ? 'warning' : 'info'}>{t.description}.</Callout>
      <KvGrid items={[
        ['Detected', fmtDateTime(t.at)], ['Source', t.source], ['Confidence', `${t.confidence}%`], ['Tactic', t.tactic],
        ['Technique', `${t.technique} ${t.techniqueName}`], ['Alert ID', t.id], ['Host isolated', iso ? 'Yes' : 'No'], ['User', e.user]
      ]} />
      <div>
        <SectionTitle>Affected host</SectionTitle>
        <EndpointRow e={e} onClick={() => open({ kind: 'endpoint', idx: e.idx })} />
      </div>
      <div>
        <SectionTitle>Recommended response</SectionTitle>
        <ol style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
          <li>Validate the alert in Defender XDR: process tree, parent/child lineage and network connections.</li>
          <li>{t.severity === 'Critical' || t.severity === 'High' ? 'Isolate the host and collect an investigation package.' : 'Monitor for follow-on activity for 24 hours.'}</li>
          <li>{t.tactic === 'Credential Access' || t.tactic === 'Lateral Movement' ? `Reset credentials for ${e.user} and revoke Entra ID refresh tokens.` : 'Check for persistence (Run keys, scheduled tasks, services).'}</li>
          <li>Hunt across the fleet for {t.technique} with the same indicators in the past 7 days.</li>
        </ol>
      </div>
      {related.length > 0 && (
        <div>
          <SectionTitle>Other detections on this host</SectionTitle>
          <div className="list">
            {related.map((r) => (
              <button key={r.id} className="list-item clickable" onClick={() => open({ kind: 'threat', id: r.id })}>
                <SevBadge s={r.severity} />
                <span style={{ flex: 1 }} className="ellipsis">{r.techniqueName} <span className="muted mono">{r.technique}</span></span>
                <span className="muted" style={{ fontSize: 11.5 }}>{ago(r.at)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </Drawer>
  );
}
