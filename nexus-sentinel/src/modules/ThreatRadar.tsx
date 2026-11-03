import { useMemo, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { BarList, Button, Panel, Seg, SearchInput, Select, SimBadge, sevColor } from '../components/ui/primitives';
import { RadarScope } from '../components/charts/RadarScope';
import { Heatmap } from '../components/charts/Heatmap';
import { Donut } from '../components/charts/Radial';
import { ThreatRow } from '../components/rows';
import { EmptyState } from '../components/ui/States';
import { DETECTION_SOURCES, TACTICS } from '../data/catalog';
import { SEVERITY_ORDER } from '../services/scoring';
import { cx, fmtNum } from '../lib/format';
import { useDebounced } from '../lib/hooks';
import { simNow } from '../lib/clock';
import type { Severity } from '../data/types';

type StatusF = 'open' | 'all' | 'closed';

export function ThreatRadar() {
  const { data, version, params, open, newThreatIds, live, setLive } = useStore();
  const [sev, setSev] = useState<Set<Severity>>(new Set(params.sev ? [params.sev as Severity] : SEVERITY_ORDER));
  const [tactic, setTactic] = useState<string | null>(params.tactic ?? null);
  const [status, setStatus] = useState<StatusF>('open');
  const [source, setSource] = useState('all');
  const [q, setQ] = useState('');
  const dq = useDebounced(q);

  const filtered = useMemo(() => {
    const s = dq.trim().toLowerCase();
    return data.threats.filter((t) => {
      if (!sev.has(t.severity)) return false;
      if (tactic && t.tactic !== tactic) return false;
      if (status === 'open' && !(t.status === 'Active' || t.status === 'Investigating')) return false;
      if (status === 'closed' && !(t.status === 'Contained' || t.status === 'Benign')) return false;
      if (source !== 'all' && t.source !== source) return false;
      if (s) {
        const host = data.endpoints[t.deviceIdx].hostname.toLowerCase();
        if (!(host.includes(s) || t.technique.toLowerCase().includes(s) || t.techniqueName.toLowerCase().includes(s) || t.description.toLowerCase().includes(s))) return false;
      }
      return true;
    });
  }, [data, version, sev, tactic, status, source, dq]);

  const now = simNow();
  const hours = Array.from({ length: 24 }, (_, i) => 23 - i);
  const matrix = TACTICS.map((tac) => hours.map((h) => filtered.filter((t) => t.tactic === tac && Math.floor((now - t.at) / 3600000) === h).length));
  const bySource = DETECTION_SOURCES.map((s, i) => ({ label: s, value: filtered.filter((t) => t.source === s).length, color: `var(--s${i + 1})` })).filter((x) => x.value > 0);
  const hostCounts = new Map<number, number>();
  filtered.forEach((t) => hostCounts.set(t.deviceIdx, (hostCounts.get(t.deviceIdx) ?? 0) + 1));
  const topHosts = [...hostCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const toggleSev = (s: Severity) => setSev((cur) => {
    const n = new Set(cur);
    if (n.has(s) && n.size > 1) n.delete(s);
    else n.add(s);
    return n;
  });
  const reset = () => { setSev(new Set(SEVERITY_ORDER)); setTactic(null); setStatus('open'); setSource('all'); setQ(''); };

  return (
    <div className="page fit">
      <div className="filters">
        {SEVERITY_ORDER.map((s) => (
          <button key={s} className={cx('chip', sev.has(s) && 'on')} onClick={() => toggleSev(s)} aria-pressed={sev.has(s)}>
            <span className="sev-glyph" style={{ background: sevColor(s), width: 7, height: 7 }} />{s} <b className="num">{data.threats.filter((t) => t.severity === s).length}</b>
          </button>
        ))}
        <Seg<StatusF> ariaLabel="Status" value={status} onChange={setStatus} options={[{ id: 'open', label: 'Open' }, { id: 'closed', label: 'Closed' }, { id: 'all', label: 'All' }]} />
        <Select ariaLabel="Detection source" value={source} onChange={setSource} options={[{ value: 'all', label: 'All sources' }, ...DETECTION_SOURCES.map((s) => ({ value: s, label: s }))]} />
        <Select ariaLabel="Tactic" value={tactic ?? ''} onChange={(v) => setTactic(v || null)} options={[{ value: '', label: 'All tactics' }, ...TACTICS.map((t) => ({ value: t, label: t }))]} />
        <SearchInput value={q} onChange={setQ} placeholder="Host, technique, behaviour…" width={260} />
        <Button size="sm" variant="ghost" onClick={reset}>Reset</Button>
        <span className="spacer" />
        <SimBadge>Simulated telemetry</SimBadge>
        <Button size="sm" icon={live ? <Pause size={13} /> : <Play size={13} />} onClick={() => setLive(!live)}>{live ? 'Pause stream' : 'Resume stream'}</Button>
      </div>
      <div className="grid stagger responsive-stack" style={{ flex: 1, minHeight: 0, gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 1fr)', gridTemplateRows: 'minmax(0, 1.3fr) minmax(0, 1fr)' }}>
        <Panel index="R1" title="Threat radar" subtitle={`${filtered.length} detections · distance = severity · sector = ATT&CK tactic · click a sector label to focus`} bodyClass="flush" actions={tactic && <Button size="sm" variant="ghost" onClick={() => setTactic(null)}>Clear {tactic}</Button>}>
          {filtered.length ? (
            <RadarScope threats={filtered} freshIds={newThreatIds} onSelect={(t) => open({ kind: 'threat', id: t.id })} hostOf={(t) => data.endpoints[t.deviceIdx].hostname} activeTactic={tactic} onTactic={(t) => setTactic((cur) => (cur === t ? null : t))} />
          ) : <EmptyState title="No detections match" message="Widen the severity, status or tactic filters." action={<Button size="sm" onClick={reset}>Reset filters</Button>} />}
        </Panel>
        <Panel index="R2" title="Detection stream" subtitle={live ? 'Streaming · new simulated event every ~6.5s' : 'Stream paused'} bodyClass="scroll" actions={<span className={cx('pulse', live && 'on')} />}>
          {filtered.length ? filtered.slice(0, 120).map((t) => (
            <ThreatRow key={t.id} t={t} host={data.endpoints[t.deviceIdx].hostname} fresh={newThreatIds.has(t.id)} onClick={() => open({ kind: 'threat', id: t.id })} />
          )) : <EmptyState title="Stream is quiet" message="No detections match the current filters." />}
        </Panel>
        <Panel index="R3" title="ATT&CK activity · last 24 hours" subtitle="Detections per tactic per hour · click a cell to drill down">
          <Heatmap rows={TACTICS} cols={hours.map((h) => (h === 0 ? 'now' : `-${h}h`))} values={matrix} labelWidth={140} onCell={(r) => open({ kind: 'drill', key: `tactic:${TACTICS[r]}` })} />
        </Panel>
        <div className="grid g-2 responsive-stack" style={{ minHeight: 0 }}>
          <Panel index="R4" title="Detection sources">
            <div className="col" style={{ alignItems: 'center', height: '100%', justifyContent: 'center' }}>
              {bySource.length ? (
                <>
                  <Donut size={150} segments={bySource} center={{ value: fmtNum(filtered.length), label: 'detections' }} onClick={(i) => setSource(bySource[i].label)} />
                  <div className="legend" style={{ justifyContent: 'center' }}>{bySource.map((s) => <span key={s.label}><i className="sq" style={{ background: s.color }} />{s.label.replace('Defender for ', 'MDE ').replace('MDE Endpoint', 'MDE').replace('MDE Office 365', 'MDO').replace('MDE Identity', 'MDI').replace('MDE Cloud Apps', 'MDA')}</span>)}</div>
                </>
              ) : <EmptyState title="No data" />}
            </div>
          </Panel>
          <Panel index="R5" title="Most targeted hosts" bodyClass="scroll">
            {topHosts.length ? (
              <BarList items={topHosts.map(([idx, n]) => ({ label: <span className="mono">{data.endpoints[idx].hostname}</span>, value: n, key: String(idx), color: 'var(--critical)' }))} onClick={(i) => open({ kind: 'endpoint', idx: topHosts[i][0] })} />
            ) : <EmptyState title="No hosts" />}
          </Panel>
        </div>
      </div>
    </div>
  );
}
