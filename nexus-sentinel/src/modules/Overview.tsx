import { useMemo, useState, type ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight, ExternalLink, Radar as RadarIcon } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { BarList, Button, Panel, Seg, Meter, sevColor } from '../components/ui/primitives';
import { RadarScope } from '../components/charts/RadarScope';
import { AreaChart } from '../components/charts/AreaChart';
import { StackedBarChart } from '../components/charts/BarChart';
import { Sparkline } from '../components/charts/Radial';
import { IncidentRow, VulnRow, healthTone } from '../components/rows';
import { useCountUp } from '../lib/hooks';
import { cx, fmtDateShort, fmtNum, fmtPct } from '../lib/format';
import { SITES } from '../data/catalog';
import { isOsUnsupported, osDaysToEos, SEVERITY_ORDER } from '../services/scoring';
import { simNow } from '../lib/clock';

function Kpi({ label, value, decimals = 0, suffix, foot, spark, sparkColor, accent, onClick, delta, deltaGoodWhenDown }: {
  label: string; value: number; decimals?: number; suffix?: string; foot: ReactNode; spark?: number[]; sparkColor?: string; accent?: string; onClick: () => void; delta?: number; deltaGoodWhenDown?: boolean;
}) {
  const v = useCountUp(value);
  const good = delta === undefined ? true : deltaGoodWhenDown ? delta <= 0 : delta >= 0;
  return (
    <button className="kpi" onClick={onClick} style={{ ['--kpi-accent' as string]: accent }} aria-label={`${label}: ${value.toFixed(decimals)}${suffix ?? ''}. Open drill-down`}>
      <span className="kpi-label">{label}</span>
      <span className="kpi-value num">{decimals ? v.toFixed(decimals) : fmtNum(v)}{suffix && <small>{suffix}</small>}</span>
      <span className="kpi-foot">
        {delta !== undefined && (
          <span className={cx('delta', good ? 'good' : 'bad')}>
            {delta >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
            {Math.abs(delta).toFixed(1)}
          </span>
        )}
        <span className="ellipsis">{foot}</span>
      </span>
      {spark && <span className="kpi-spark hide-sm"><Sparkline values={spark} color={sparkColor ?? accent ?? 'var(--accent)'} /></span>}
    </button>
  );
}

type Metric = 'risk' | 'crit' | 'compliance' | 'threats';

function patchTuesdays(dates: string[]) {
  const out: { index: number; label: string }[] = [];
  dates.forEach((d, i) => {
    const dt = new Date(d + 'T00:00:00Z');
    if (dt.getUTCDay() === 2 && dt.getUTCDate() >= 8 && dt.getUTCDate() <= 14) out.push({ index: i, label: 'PATCH TUE' });
  });
  return out;
}

export function Overview() {
  const { data, version, open, navigate, newThreatIds } = useStore();
  const [metric, setMetric] = useState<Metric>('risk');
  const [range, setRange] = useState<'30' | '90' | '180'>('90');
  const H = data.history;
  const last = H[H.length - 1];
  const prev30 = H[H.length - 31];

  const stats = useMemo(() => {
    const online = data.endpoints.filter((e) => e.online).length;
    const kevCves = data.vulns.filter((v) => v.kev && v.affected.length + v.affectedServers.length > 0).length;
    const active = data.incidents.filter((i) => i.state !== 'Resolved');
    const p1 = active.filter((i) => i.priority === 'P1').length;
    const breached = active.filter((i) => i.slaDue < simNow()).length;
    const unsupported = data.endpoints.filter((e) => isOsUnsupported(e.osKey)).length + data.servers.filter((s) => isOsUnsupported(s.osKey)).length;
    const soon = data.endpoints.filter((e) => !isOsUnsupported(e.osKey) && osDaysToEos(e.osKey) >= 0 && osDaysToEos(e.osKey) < 120).length + data.servers.filter((s) => !isOsUnsupported(s.osKey) && osDaysToEos(s.osKey) >= 0 && osDaysToEos(s.osKey) < 120).length;
    const failed = data.endpoints.filter((e) => e.failure).length;
    const risk = +(data.endpoints.reduce((s, e) => s + e.riskScore, 0) / data.endpoints.length).toFixed(1);
    return { online, kevCves, active, p1, breached, unsupported, soon, failed, risk };
  }, [data, version]);

  const slice = H.slice(-Number(range));
  const series = {
    risk: { name: 'Risk index', color: 'var(--accent)', values: slice.map((h) => h.riskIndex), fmt: (n: number) => n.toFixed(1) },
    crit: { name: 'Critical exposures', color: 'var(--critical)', values: slice.map((h) => h.criticalOpen), fmt: (n: number) => fmtNum(n) },
    compliance: { name: 'Patch compliance', color: 'var(--good)', values: slice.map((h) => h.compliance), fmt: (n: number) => `${n.toFixed(0)}%` },
    threats: { name: 'Detections / day', color: 'var(--accent-2)', values: slice.map((h) => h.threats), fmt: (n: number) => n.toFixed(0) }
  }[metric];

  const activeThreats = data.threats.filter((t) => t.at > simNow() - 24 * 3600000);
  const sevCounts = SEVERITY_ORDER.map((s) => ({ s, n: activeThreats.filter((t) => t.severity === s && (t.status === 'Active' || t.status === 'Investigating')).length }));
  const incidents = [...stats.active].sort((a, b) => a.priority.localeCompare(b.priority) || a.slaDue - b.slaDue);
  const topVulns = [...data.vulns].sort((a, b) => b.riskScore - a.riskScore).slice(0, 6);
  const sevExposure = SEVERITY_ORDER.map((s) => ({ s, n: data.vulns.filter((v) => v.severity === s).reduce((n, v) => n + v.affected.length + v.affectedServers.length, 0) }));

  const rings = ['Ring 0 · Pilot', 'Ring 1 · Early Adopters', 'Ring 2 · Broad', 'Ring 3 · Critical Ops'];
  const ringDeps = rings.map((r) => data.deployments.filter((d) => d.ring === r));
  const sum = (k: 'succeeded' | 'pendingReboot' | 'inProgress' | 'failed' | 'notStarted') => ringDeps.map((ds) => {
    const tgt = ds.reduce((s, d) => s + d.target, 0) || 1;
    return +((ds.reduce((s, d) => s + d[k], 0) / tgt) * 100).toFixed(1);
  });
  const dps = data.servers.filter((s) => s.roleGroup === 'Distribution Point');
  const siteRisk = SITES.map((s) => {
    const eps = data.endpoints.filter((e) => e.site === s.code);
    return { label: s.name, key: s.code, value: +((eps.filter((e) => e.riskScore >= 50).length / eps.length) * 100).toFixed(1), sub: `${eps.length} endpoints` };
  }).sort((a, b) => b.value - a.value);

  return (
    <div className="page fit">
      <div className="ov">
        <div className="kpi-strip stagger">
          <Kpi label="Global risk index" value={stats.risk} decimals={1} suffix="/100" accent="var(--accent)" spark={H.slice(-60).map((h) => h.riskIndex)} delta={stats.risk - prev30.riskIndex} deltaGoodWhenDown foot="vs 30 days ago" onClick={() => open({ kind: 'drill', key: 'risk' })} />
          <Kpi label="Managed endpoints" value={data.endpoints.length} accent="var(--s1)" foot={<>{fmtNum(stats.online)} online · {dps.length} DPs · {data.servers.length} servers</>} onClick={() => open({ kind: 'drill', key: 'endpoints' })} />
          <Kpi label="Critical exposures" value={last.criticalOpen} accent="var(--critical)" spark={H.slice(-60).map((h) => h.criticalOpen)} delta={last.criticalOpen - prev30.criticalOpen} deltaGoodWhenDown foot={<>{stats.kevCves} known-exploited CVEs present</>} onClick={() => open({ kind: 'drill', key: 'exposures' })} />
          <Kpi label="Patch compliance" value={last.compliance} decimals={1} suffix="%" accent="var(--good)" spark={H.slice(-60).map((h) => h.compliance)} delta={last.compliance - prev30.compliance} foot={<>{fmtNum(stats.failed)} failed deployments</>} onClick={() => open({ kind: 'drill', key: 'compliance' })} />
          <Kpi label="Active incidents" value={stats.active.length} accent="var(--high)" foot={<><span className={stats.p1 ? 't-critical' : ''}>{stats.p1} P1</span> · {stats.breached} SLA breached · MTTR {last.mttrHours.toFixed(1)}h</>} onClick={() => open({ kind: 'drill', key: 'incidents' })} />
          <Kpi label="Lifecycle risk" value={stats.unsupported} accent="var(--medium)" foot={<>unsupported · {fmtNum(stats.soon)} more within 120 days</>} onClick={() => open({ kind: 'drill', key: 'eos' })} />
        </div>

        <div className="ov-mid stagger">
          <Panel
            index="01"
            title="Cyber threat radar"
            subtitle={`${activeThreats.length} detections · 24h · MITRE ATT&CK sectors`}
            actions={<Button size="sm" variant="ghost" icon={<RadarIcon size={13} />} onClick={() => navigate('threats')}>Open radar</Button>}
            bodyClass="flush"
          >
            <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
              <div style={{ flex: 1, minHeight: 0 }}>
                <RadarScope threats={activeThreats} freshIds={newThreatIds} onSelect={(t) => open({ kind: 'threat', id: t.id })} hostOf={(t) => data.endpoints[t.deviceIdx].hostname} onTactic={(t) => open({ kind: 'drill', key: `tactic:${t}` })} />
              </div>
              <div className="row" style={{ padding: '6px 12px 12px', justifyContent: 'center', gap: 6 }}>
                {sevCounts.map(({ s, n }) => (
                  <button key={s} className="chip" onClick={() => navigate('threats', { sev: s })}>
                    <span className="sev-glyph" style={{ background: sevColor(s), width: 7, height: 7 }} />{s} <b className="num">{n}</b>
                  </button>
                ))}
              </div>
            </div>
          </Panel>

          <Panel
            index="02"
            title="Posture trend"
            subtitle="Daily posture metrics · click any day to drill down"
            actions={
              <>
                <Seg<Metric> ariaLabel="Metric" value={metric} onChange={setMetric} options={[{ id: 'risk', label: 'Risk' }, { id: 'crit', label: 'Critical' }, { id: 'compliance', label: 'Compliance' }, { id: 'threats', label: 'Detections' }]} />
                <Seg ariaLabel="Range" value={range} onChange={setRange} options={[{ id: '30', label: '30d' }, { id: '90', label: '90d' }, { id: '180', label: '180d' }]} />
              </>
            }
          >
            <div className="col" style={{ height: '100%', gap: 4 }}>
              <div className="row" style={{ alignItems: 'baseline', gap: 10 }}>
                <span className="display num" style={{ fontSize: 26, fontWeight: 600 }}>{series.fmt(series.values[series.values.length - 1])}</span>
                <span className="muted">{series.name} today</span>
                <span className="spacer" />
                <span className="muted" style={{ fontSize: 11.5 }}>Range low {series.fmt(Math.min(...series.values))} · high {series.fmt(Math.max(...series.values))}</span>
              </div>
              <div style={{ flex: 1, minHeight: 0 }}>
                <AreaChart labels={slice.map((h) => h.date)} series={[{ name: series.name, color: series.color, values: series.values }]} xFormat={fmtDateShort} yFormat={series.fmt} annotations={patchTuesdays(slice.map((h) => h.date))} onIndexClick={(i) => open({ kind: 'drill', key: `day:${slice[i].date}` })} threshold={metric === 'compliance' ? { value: 95, label: 'Target 95%' } : undefined} yMax={metric === 'compliance' ? 100 : undefined} />
              </div>
            </div>
          </Panel>

          <Panel index="03" title="Incident pulse" subtitle={`${stats.active.length} open · ServiceNow mirrored (simulated)`} actions={<Button size="sm" variant="ghost" icon={<ExternalLink size={13} />} onClick={() => navigate('warroom')}>War room</Button>} bodyClass="scroll">
            <div className="row" style={{ gap: 6, marginBottom: 6 }}>
              {(['P1', 'P2', 'P3', 'P4'] as const).map((p) => (
                <button key={p} className="chip" style={{ flex: 1, justifyContent: 'center' }} onClick={() => open({ kind: 'drill', key: `priority:${p}` })}>
                  {p} <b className="num">{stats.active.filter((i) => i.priority === p).length}</b>
                </button>
              ))}
            </div>
            <div className="list">{incidents.slice(0, 9).map((i) => <IncidentRow key={i.id} i={i} onClick={() => open({ kind: 'incident', id: i.id })} />)}</div>
          </Panel>
        </div>

        <div className="ov-low stagger">
          <Panel index="04" title="Priority vulnerabilities" subtitle="Ranked by Nexus Risk Score" actions={<Button size="sm" variant="ghost" onClick={() => navigate('vulns')}>All {data.vulns.length}</Button>} bodyClass="scroll">
            <button className="bar-row clickable" style={{ padding: '2px 0 8px' }} onClick={() => open({ kind: 'drill', key: 'exposures' })} aria-label="Exposure by severity">
              <span className="row" style={{ gap: 10, fontSize: 11.5 }}>
                {sevExposure.map(({ s, n }) => <span key={s} className="row" style={{ gap: 5 }}><span className="sev-glyph" style={{ background: sevColor(s), width: 7, height: 7 }} /><span className="muted">{s}</span><b className="num">{fmtNum(n)}</b></span>)}
              </span>
              <span />
              <span style={{ gridColumn: '1 / -1' }}><Meter parts={sevExposure.map(({ s, n }) => ({ value: n, color: sevColor(s), label: s }))} /></span>
            </button>
            <div className="list">{topVulns.map((v) => <VulnRow key={v.id} v={v} compact onClick={() => open({ kind: 'vuln', idx: data.vulns.indexOf(v) })} />)}</div>
          </Panel>

          <Panel index="05" title="Servicing rings · 2026-10" subtitle="% of ring target · click a ring to drill down" actions={<Button size="sm" variant="ghost" onClick={() => navigate('patch')}>Patch center</Button>}>
            <StackedBarChart
              categories={['Pilot', 'Early', 'Broad', 'Critical']}
              series={[
                { name: 'Done', color: 'var(--good)', values: sum('succeeded') },
                { name: 'Reboot', color: 'var(--medium)', values: sum('pendingReboot') },
                { name: 'Active', color: 'var(--low)', values: sum('inProgress') },
                { name: 'Failed', color: 'var(--critical)', values: sum('failed') },
                { name: 'Queued', color: 'rgba(146,176,214,0.3)', values: sum('notStarted') }
              ]}
              yMax={100}
              yFormat={(n) => `${n.toFixed(n >= 10 || n === 0 ? 0 : 1)}%`}
              onBarClick={(c) => open({ kind: 'drill', key: `deployment:${ringDeps[c][0].id}` })}
            />
          </Panel>

          <Panel index="06" title="Distribution points" subtitle={`${dps.filter((d) => d.health === 'Healthy').length}/${dps.length} healthy · 12 sites`} actions={<Button size="sm" variant="ghost" onClick={() => open({ kind: 'drill', key: 'dp' })}>Details</Button>}>
            <div className="col" style={{ height: '100%', gap: 10 }}>
              <div className="dp-grid">
                {dps.map((s) => (
                  <button key={s.idx} className="dp-cell" title={`${s.name} · ${s.health}${s.alerts[0] ? ' · ' + s.alerts[0] : ''}`} aria-label={`${s.name} ${s.health}`} onClick={() => open({ kind: 'server', idx: s.idx })}
                    style={{ background: healthTone(s.health) === 'neutral' ? 'rgba(146,176,214,0.12)' : `color-mix(in srgb, var(--${healthTone(s.health)}) ${s.health === 'Healthy' ? 38 : 75}%, transparent)`, boxShadow: s.health === 'Critical' || s.health === 'Offline' ? `0 0 10px var(--critical)` : undefined, outline: s.health === 'Offline' ? '1px dashed var(--critical)' : undefined }} />
                ))}
              </div>
              <div className="legend" style={{ marginTop: 'auto' }}>
                {(['Healthy', 'Degraded', 'Critical', 'Offline'] as const).map((h) => (
                  <button key={h} className="chip" onClick={() => open({ kind: 'drill', key: `health:${h}` })} style={{ height: 22 }}>
                    <i className="sq" style={{ background: h === 'Offline' ? 'rgba(146,176,214,0.3)' : `var(--${healthTone(h)})`, width: 8, height: 8, borderRadius: 2, display: 'inline-block' }} />{h} {dps.filter((d) => d.health === h).length}
                  </button>
                ))}
              </div>
            </div>
          </Panel>

          <Panel index="07" title="Site exposure" subtitle="% endpoints at high or critical risk" bodyClass="scroll">
            <BarList items={siteRisk.map((s) => ({ label: s.label, value: s.value, key: s.key, sub: s.sub, color: s.value >= 16 ? 'var(--high)' : s.value >= 13 ? 'var(--medium)' : 'var(--accent)' }))} format={(n) => `${n.toFixed(1)}%`} max={Math.max(...siteRisk.map((s) => s.value)) * 1.1} onClick={(i) => open({ kind: 'drill', key: `site:${siteRisk[i].key}` })} />
            <div className="muted" style={{ fontSize: 11, marginTop: 6 }}>Compliance {fmtPct(last.compliance)} fleet-wide</div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
