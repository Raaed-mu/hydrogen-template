import { useMemo, useState } from 'react';
import { Bot, Download, FileCode2 } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { Badge, BarList, Button, MiniStat, Panel, SearchInput, Select, Seg, Toggle, sevColor } from '../components/ui/primitives';
import { Donut, ScoreRing } from '../components/charts/Radial';
import { StackedBarChart } from '../components/charts/BarChart';
import { VirtualTable, type Column } from '../components/ui/VirtualTable';
import { EmptyState } from '../components/ui/States';
import { cvssRating, SEVERITY_ORDER } from '../services/scoring';
import { scriptForVulnerability } from '../services/scripts';
import { DAY } from '../data/catalog';
import type { FixType, Severity, Vulnerability } from '../data/types';
import { cx, downloadText, fmtNum, toCsv } from '../lib/format';
import { useDebounced, useSize } from '../lib/hooks';
import { simNow } from '../lib/clock';

const FIX_LABEL: Record<FixType, string> = { 'os-cu': 'OS cumulative update', office: 'Microsoft 365 Apps', browser: 'Browser', app: 'Third-party app', config: 'Configuration', secureboot: 'Secure Boot', scan: 'Library scan' };

function RiskMatrix({ vulns, onPick }: { vulns: Vulnerability[]; onPick: (v: Vulnerability) => void }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<Vulnerability | null>(null);
  const m = { l: 36, r: 12, t: 10, b: 26 };
  const w = Math.max(0, width - m.l - m.r);
  const h = Math.max(0, height - m.t - m.b);
  const x = (epss: number) => m.l + epss * w;
  const y = (cvss: number) => m.t + h - ((cvss - 5) / 5.2) * h;
  const maxA = Math.max(1, ...vulns.map((v) => v.affected.length + v.affectedServers.length * 8));
  return (
    <div className="chart" ref={ref}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="Risk matrix: EPSS versus CVSS">
          <rect x={x(0.5)} y={m.t} width={w / 2} height={y(8) - m.t} fill="rgba(240,71,90,0.06)" />
          <text x={m.l + w - 6} y={m.t + 14} textAnchor="end" fill="rgba(255,133,146,0.7)" fontSize={10} letterSpacing="0.1em">ACT NOW</text>
          {[5, 6, 7, 8, 9, 10].map((c) => (
            <g key={c}><line className="grid-line" x1={m.l} x2={m.l + w} y1={y(c)} y2={y(c)} /><text className="axis-label" x={m.l - 6} y={y(c) + 3.5} textAnchor="end">{c}</text></g>
          ))}
          {[0, 0.25, 0.5, 0.75, 1].map((e) => <text key={e} className="axis-label" x={x(e)} y={height - 8} textAnchor={e === 0 ? 'start' : e === 1 ? 'end' : 'middle'}>{e * 100}%</text>)}
          <text className="axis-label" x={m.l + w / 2} y={height + 4} textAnchor="middle" style={{ fontSize: 9.5 }}>EPSS →</text>
          {vulns.map((v) => {
            const r = 3 + Math.sqrt((v.affected.length + v.affectedServers.length * 8) / maxA) * 13;
            return (
              <circle key={v.id} cx={x(v.epss)} cy={y(v.cvss)} r={r} fill={sevColor(v.severity)} fillOpacity={hover && hover.id !== v.id ? 0.25 : 0.55} stroke={sevColor(v.severity)} strokeWidth={1.4} style={{ cursor: 'pointer' }} onMouseEnter={() => setHover(v)} onMouseLeave={() => setHover(null)} onClick={() => onPick(v)} />
            );
          })}
        </svg>
      )}
      {hover && (
        <div className="tip" style={{ left: x(hover.epss), top: y(hover.cvss) }}>
          <div className="tip-title">{hover.cve}</div>
          <div style={{ fontWeight: 600, marginBottom: 3, maxWidth: 260, whiteSpace: 'normal' }}>{hover.title}</div>
          <div className="tip-row">CVSS<b>{hover.cvss}</b></div>
          <div className="tip-row">EPSS<b>{(hover.epss * 100).toFixed(1)}%</b></div>
          <div className="tip-row">Assets<b>{hover.affected.length + hover.affectedServers.length}</b></div>
          <div className="tip-row">NRS<b>{hover.riskScore}</b></div>
        </div>
      )}
    </div>
  );
}

export function Vulnerabilities() {
  const { data, params, open, openModal, navigate, setAiVuln } = useStore();
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [sev, setSev] = useState<Set<Severity>>(new Set(params.sev ? [params.sev as Severity] : SEVERITY_ORDER));
  const [kevOnly, setKevOnly] = useState(params.kev === '1');
  const [fix, setFix] = useState<'all' | FixType>('all');
  const [scope, setScope] = useState<'all' | 'endpoints' | 'servers'>('all');
  const [vendor, setVendor] = useState('all');
  const now = simNow();
  const due = (v: Vulnerability) => new Date(v.firstSeen + 'T00:00:00Z').getTime() + v.slaDays * DAY;

  const rows = useMemo(() => {
    const s = dq.trim().toLowerCase();
    return data.vulns.filter((v) => {
      if (!sev.has(v.severity)) return false;
      if (kevOnly && !v.kev) return false;
      if (fix !== 'all' && v.fixType !== fix) return false;
      if (vendor !== 'all' && v.vendor !== vendor) return false;
      if (scope === 'endpoints' && v.affected.length === 0) return false;
      if (scope === 'servers' && v.affectedServers.length === 0) return false;
      if (s && !(v.cve.toLowerCase().includes(s) || v.title.toLowerCase().includes(s) || v.product.toLowerCase().includes(s) || v.cwe.toLowerCase().includes(s))) return false;
      return true;
    });
  }, [data.vulns, dq, sev, kevOnly, fix, vendor, scope]);

  const exposures = rows.reduce((n, v) => n + v.affected.length + v.affectedServers.length, 0);
  const overdue = rows.filter((v) => due(v) < now && v.affected.length + v.affectedServers.length > 0);
  const sevSeg = SEVERITY_ORDER.map((s) => ({ label: s, value: rows.filter((v) => v.severity === s).reduce((n, v) => n + v.affected.length + v.affectedServers.length, 0), color: sevColor(s) }));
  const buckets = [['0–30d', 0, 30], ['31–90d', 31, 90], ['91–180d', 91, 180], ['181–365d', 181, 365], ['>1 yr', 366, 99999]] as const;
  const aging = buckets.map(([, lo, hi]) => rows.filter((v) => { const a = (now - new Date(v.firstSeen + 'T00:00:00Z').getTime()) / DAY; return a >= lo && a <= hi; }));
  const products = [...new Set(rows.map((v) => v.product))].map((p) => ({ label: p, value: rows.filter((v) => v.product === p).reduce((n, v) => n + v.affected.length + v.affectedServers.length, 0) })).sort((a, b) => b.value - a.value).slice(0, 7);

  const columns: Column<Vulnerability>[] = [
    { key: 'cve', header: 'CVE', width: 170, sort: (a, b) => a.cve.localeCompare(b.cve), render: (v) => <><span className="sev-glyph" style={{ background: sevColor(v.severity) }} /><span className="mono">{v.cve}</span></> },
    { key: 'title', header: 'Vulnerability', width: '3fr', render: (v) => <span className="ellipsis" title={v.title}>{v.title} <span className="muted">· {v.product}</span></span> },
    { key: 'nrs', header: 'NRS', width: 64, sort: (a, b) => a.riskScore - b.riskScore, render: (v) => <ScoreRing value={v.riskScore} size={28} stroke={3} /> },
    { key: 'sev', header: 'Severity', width: 92, sort: (a, b) => a.riskScore - b.riskScore, render: (v) => <Badge tone={v.severity.toLowerCase()}>{v.severity}</Badge> },
    { key: 'cvss', header: 'CVSS', width: 70, align: 'right', sort: (a, b) => a.cvss - b.cvss, render: (v) => <span className="num mono" title={cvssRating(v.cvss)}>{v.cvss.toFixed(1)}</span> },
    { key: 'epss', header: 'EPSS', width: 74, align: 'right', sort: (a, b) => a.epss - b.epss, render: (v) => <span className="num mono">{(v.epss * 100).toFixed(1)}%</span> },
    { key: 'kev', header: 'Exploit', width: 92, sort: (a, b) => Number(a.kev) * 2 + Number(a.exploitPublic) - (Number(b.kev) * 2 + Number(b.exploitPublic)), render: (v) => (v.kev ? <Badge tone="critical">KEV</Badge> : v.exploitPublic ? <Badge tone="high">Public</Badge> : <Badge>None</Badge>) },
    { key: 'ep', header: 'Endpoints', width: 92, align: 'right', sort: (a, b) => a.affected.length - b.affected.length, render: (v) => <span className="num mono">{fmtNum(v.affected.length)}</span> },
    { key: 'srv', header: 'Servers', width: 78, align: 'right', sort: (a, b) => a.affectedServers.length - b.affectedServers.length, render: (v) => <span className="num mono">{v.affectedServers.length}</span> },
    { key: 'sla', header: 'SLA', width: 96, sort: (a, b) => due(a) - due(b), render: (v) => { const d = Math.round((due(v) - now) / DAY); return v.affected.length + v.affectedServers.length === 0 ? <span className="muted">—</span> : <span className={cx('mono', d < 0 ? 't-critical' : d < 3 ? 't-high' : 'muted')} style={{ fontSize: 11.5 }}>{d < 0 ? `${-d}d over` : `${d}d left`}</span>; } },
    { key: 'act', header: '', width: 84, render: (v) => (
      <span className="row" style={{ gap: 4 }} onClick={(e) => e.stopPropagation()}>
        <Button size="xs" variant="violet" iconOnly icon={<Bot size={12} />} title="Analyse with AI" aria-label={`Analyse ${v.cve} with AI`} onClick={() => { setAiVuln(data.vulns.indexOf(v)); navigate('ai'); }} />
        <Button size="xs" iconOnly icon={<FileCode2 size={12} />} title="PowerShell remediation" aria-label={`Generate script for ${v.cve}`} onClick={() => openModal({ kind: 'script', script: scriptForVulnerability(v) })} />
      </span>
    ) }
  ];

  const toggleSev = (s: Severity) => setSev((cur) => { const n = new Set(cur); if (n.has(s) && n.size > 1) n.delete(s); else n.add(s); return n; });
  const reset = () => { setQ(''); setSev(new Set(SEVERITY_ORDER)); setKevOnly(false); setFix('all'); setScope('all'); setVendor('all'); };

  return (
    <div className="page">
      <div className="page-head">
        <div className="stats stagger">
          <MiniStat label="CVEs in view" value={rows.length} onClick={() => open({ kind: 'drill', key: 'exposures' })} />
          <MiniStat label="Critical" value={rows.filter((v) => v.severity === 'Critical').length} tone="critical" onClick={() => open({ kind: 'drill', key: 'severity:Critical' })} />
          <MiniStat label="Known exploited" value={rows.filter((v) => v.kev).length} tone="high" onClick={() => open({ kind: 'drill', key: 'kev' })} />
          <MiniStat label="Exposures" value={fmtNum(exposures)} sub="CVE × asset pairs" />
          <MiniStat label="SLA overdue" value={overdue.length} tone={overdue.length ? 'critical' : 'good'} sub="CVEs past remediation SLA" />
          <MiniStat label="Mean EPSS" value={`${((rows.reduce((n, v) => n + v.epss, 0) / Math.max(1, rows.length)) * 100).toFixed(1)}%`} />
        </div>
      </div>
      <div className="grid g-4 stagger" style={{ gridTemplateColumns: 'minmax(0,0.9fr) minmax(0,1.3fr) minmax(0,1fr) minmax(0,1fr)' }}>
        <Panel index="V1" title="Exposure by severity" style={{ height: 290 }}>
          <div className="col" style={{ alignItems: 'center', justifyContent: 'center', height: '100%' }}>
            <Donut size={168} segments={sevSeg} center={{ value: fmtNum(exposures), label: 'exposures' }} onClick={(i) => open({ kind: 'drill', key: `severity:${SEVERITY_ORDER[i]}` })} />
            <div className="legend" style={{ justifyContent: 'center' }}>{sevSeg.map((s) => <span key={s.label}><i className="sq" style={{ background: s.color }} />{s.label} {fmtNum(s.value)}</span>)}</div>
          </div>
        </Panel>
        <Panel index="V2" title="Risk matrix" subtitle="CVSS × EPSS · bubble = exposure · click to open" style={{ height: 290 }}>
          <RiskMatrix vulns={rows} onPick={(v) => open({ kind: 'vuln', idx: data.vulns.indexOf(v) })} />
        </Panel>
        <Panel index="V3" title="Exposure aging" subtitle="CVEs by days since first seen" style={{ height: 290 }}>
          <StackedBarChart legend={false} categories={buckets.map((b) => b[0])} series={SEVERITY_ORDER.map((s) => ({ name: s, color: sevColor(s), values: aging.map((list) => list.filter((v) => v.severity === s).length) }))} onBarClick={(c, si) => { const v = aging[c].find((x) => x.severity === SEVERITY_ORDER[si]); if (v) open({ kind: 'vuln', idx: data.vulns.indexOf(v) }); }} />
        </Panel>
        <Panel index="V4" title="Most exposed products" style={{ height: 290 }} bodyClass="scroll">
          <BarList items={products} format={fmtNum} color="var(--accent-2)" onClick={(i) => setQ(products[i].label)} />
        </Panel>
      </div>
      <Panel
        index="V5"
        title="Vulnerability register"
        subtitle="Click a row for exposure, scoring breakdown and remediation"
        style={{ height: 620, flex: 'none' }}
        bodyClass="flush"
        actions={<Button size="sm" icon={<Download size={13} />} onClick={() => downloadText('nexus-vulnerabilities.csv', toCsv(rows.map((v) => ({ cve: v.cve, title: v.title, product: v.product, severity: v.severity, nrs: v.riskScore, cvss: v.cvss, epss: v.epss, kev: v.kev, endpoints: v.affected.length, servers: v.affectedServers.length, first_seen: v.firstSeen }))), 'text/csv')}>Export</Button>}
      >
        <div className="filters" style={{ padding: '0 14px 10px' }}>
          <SearchInput value={q} onChange={setQ} placeholder="CVE, title, product, CWE…" width={260} />
          {SEVERITY_ORDER.map((s) => (
            <button key={s} className={cx('chip', sev.has(s) && 'on')} onClick={() => toggleSev(s)} aria-pressed={sev.has(s)}><span className="sev-glyph" style={{ background: sevColor(s), width: 7, height: 7 }} />{s}</button>
          ))}
          <Toggle on={kevOnly} onChange={setKevOnly} label="KEV only" />
          <Select ariaLabel="Fix type" value={fix} onChange={setFix} options={[{ value: 'all', label: 'All fix types' }, ...(Object.keys(FIX_LABEL) as FixType[]).map((k) => ({ value: k, label: FIX_LABEL[k] }))]} />
          <Select ariaLabel="Vendor" value={vendor} onChange={setVendor} options={[{ value: 'all', label: 'All vendors' }, ...[...new Set(data.vulns.map((v) => v.vendor))].map((v) => ({ value: v, label: v }))]} />
          <Seg ariaLabel="Scope" value={scope} onChange={setScope} options={[{ id: 'all', label: 'All assets' }, { id: 'endpoints', label: 'Endpoints' }, { id: 'servers', label: 'Servers' }]} />
          <Button size="sm" variant="ghost" onClick={reset}>Reset</Button>
        </div>
        <div style={{ height: 'calc(100% - 46px)' }}>
          <VirtualTable
            rows={rows}
            columns={columns}
            rowKey={(v) => v.id}
            rowHeight={44}
            initialSort={{ key: 'nrs', dir: -1 }}
            onRowClick={(v) => open({ kind: 'vuln', idx: data.vulns.indexOf(v) })}
            empty={<EmptyState title="No vulnerabilities match" message="Try clearing the search or widening severity filters." action={<Button size="sm" onClick={reset}>Reset filters</Button>} />}
            footer={<>Showing {rows.length} of {data.vulns.length} CVEs · Severity = Nexus Risk Score band (CVSS, exploitation, EPSS, exposure, asset criticality, age)</>}
          />
        </div>
      </Panel>
    </div>
  );
}
