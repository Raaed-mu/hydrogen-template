import { useMemo, useState } from 'react';
import { Download, RefreshCw, Siren, X } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { BarList, Badge, Button, MiniStat, Panel, SearchInput, Select, SevBadge, StatusDot } from '../components/ui/primitives';
import { Donut } from '../components/charts/Radial';
import { VirtualTable, type Column } from '../components/ui/VirtualTable';
import { EmptyState } from '../components/ui/States';
import { patchTone } from '../components/rows';
import { OS_LIFECYCLE, SITES, DEPARTMENTS } from '../data/catalog';
import { isOsUnsupported, riskBand, SEVERITY_ORDER } from '../services/scoring';
import { osDisplay } from '../services/drill';
import type { Endpoint } from '../data/types';
import { ago, downloadText, fmtNum, toCsv } from '../lib/format';
import { useDebounced } from '../lib/hooks';
import { simNow } from '../lib/clock';

type Flag = 'all' | 'unencrypted' | 'defender' | 'warranty' | 'unsupported' | 'noncompliant' | 'offline' | 'isolated';
const TYPES = ['Laptop', 'Desktop', 'Workstation', 'VDI', 'Kiosk'];

export function Assets() {
  const { data, version, params, open, openModal, runDeviceAction, isolated, toast } = useStore();
  const [q, setQ] = useState('');
  const dq = useDebounced(q, 150);
  const [site, setSite] = useState(params.site ?? 'all');
  const [os, setOs] = useState(params.os ?? 'all');
  const [type, setType] = useState('all');
  const [dept, setDept] = useState('all');
  const [risk, setRisk] = useState(params.risk ?? 'all');
  const [patch, setPatch] = useState(params.patch ?? 'all');
  const [flag, setFlag] = useState<Flag>((params.flag as Flag) ?? 'all');
  const [selected, setSelected] = useState<Set<string | number>>(new Set());
  const now = simNow();

  const rows = useMemo(() => {
    const s = dq.trim().toLowerCase();
    return data.endpoints.filter((e) => {
      if (site !== 'all' && e.site !== site) return false;
      if (os !== 'all' && e.osKey !== os) return false;
      if (type !== 'all' && e.type !== type) return false;
      if (dept !== 'all' && e.department !== dept) return false;
      if (risk !== 'all' && riskBand(e.riskScore) !== risk) return false;
      if (patch !== 'all' && e.patchState !== patch) return false;
      if (flag === 'unencrypted' && e.bitlocker) return false;
      if (flag === 'defender' && e.defender === 'Active') return false;
      if (flag === 'warranty' && new Date(e.warrantyEnd).getTime() >= now) return false;
      if (flag === 'unsupported' && !isOsUnsupported(e.osKey)) return false;
      if (flag === 'noncompliant' && e.intuneCompliant) return false;
      if (flag === 'offline' && e.online) return false;
      if (flag === 'isolated' && !isolated.has(e.idx)) return false;
      if (s && !(e.hostname.toLowerCase().includes(s) || e.user.toLowerCase().includes(s) || e.serial.toLowerCase().includes(s) || e.ip.startsWith(s) || e.model.toLowerCase().includes(s) || e.upn.includes(s))) return false;
      return true;
    });
  }, [data.endpoints, version, dq, site, os, type, dept, risk, patch, flag, isolated, now]);

  const columns: Column<Endpoint>[] = [
    { key: 'host', header: 'Hostname', width: 186, sort: (a, b) => a.hostname.localeCompare(b.hostname), render: (e) => <><StatusDot tone={isolated.has(e.idx) ? 'critical' : e.online ? 'good' : 'neutral'} /><span className="mono">{e.hostname}</span></> },
    { key: 'user', header: 'Primary user', width: '1.2fr', sort: (a, b) => a.user.localeCompare(b.user), render: (e) => <span className="ellipsis">{e.user}</span> },
    { key: 'dept', header: 'Department', width: '1fr', sort: (a, b) => a.department.localeCompare(b.department), render: (e) => <span className="ellipsis dim">{e.department}</span> },
    { key: 'site', header: 'Site', width: 56, sort: (a, b) => a.site.localeCompare(b.site), render: (e) => <span className="mono muted">{e.site}</span> },
    { key: 'model', header: 'Model', width: '1.2fr', sort: (a, b) => a.model.localeCompare(b.model), render: (e) => <span className="ellipsis dim">{e.manufacturer} {e.model}</span> },
    { key: 'os', header: 'OS', width: 150, sort: (a, b) => a.osKey.localeCompare(b.osKey), render: (e) => <span className={isOsUnsupported(e.osKey) ? 't-critical ellipsis' : e.osKey === 'w11-23h2' ? 't-high ellipsis' : 'ellipsis dim'}>{osDisplay(e.osKey)}</span> },
    { key: 'patch', header: 'Patch', width: 128, sort: (a, b) => a.patchState.localeCompare(b.patchState), render: (e) => <Badge tone={patchTone(e.patchState)}>{e.patchState}</Badge> },
    { key: 'comp', header: 'Intune', width: 92, sort: (a, b) => Number(a.intuneCompliant) - Number(b.intuneCompliant), render: (e) => (e.intuneCompliant ? <span className="t-good" style={{ fontSize: 12 }}>Compliant</span> : <span className="t-critical" style={{ fontSize: 12 }}>Non-compl.</span>) },
    { key: 'vulns', header: 'Vulns', width: 62, align: 'right', sort: (a, b) => a.vulnIds.length - b.vulnIds.length, render: (e) => <span className="num mono">{e.vulnIds.length}</span> },
    { key: 'risk', header: 'Risk', width: 100, sort: (a, b) => a.riskScore - b.riskScore, render: (e) => <SevBadge s={riskBand(e.riskScore)} label={String(e.riskScore)} /> },
    { key: 'seen', header: 'Last seen', width: 92, sort: (a, b) => a.lastSeen - b.lastSeen, render: (e) => <span className="muted" style={{ fontSize: 12 }}>{e.online ? 'Online' : ago(e.lastSeen)}</span> }
  ];

  const osSeg = OS_LIFECYCLE.filter((o) => o.family === 'Client').map((o, i) => ({ label: osDisplay(o.key), key: o.key, value: rows.filter((e) => e.osKey === o.key).length, color: `var(--s${i + 1})` })).filter((s) => s.value > 0);
  const ageBuckets = [['< 1 yr', 0, 1], ['1–2 yrs', 1, 2], ['2–3 yrs', 2, 3], ['3–4 yrs', 3, 4], ['4+ yrs', 4, 99]] as const;
  const ages = ageBuckets.map(([label, lo, hi]) => ({ label, value: rows.filter((e) => { const y = (now - new Date(e.purchased).getTime()) / (365 * 86400000); return y >= lo && y < hi; }).length }));
  const models = [...new Set(rows.map((e) => `${e.manufacturer} ${e.model}`))].map((m) => ({ label: m, value: rows.filter((e) => `${e.manufacturer} ${e.model}` === m).length })).sort((a, b) => b.value - a.value).slice(0, 6);
  const sel = [...selected].map(Number);
  const reset = () => { setQ(''); setSite('all'); setOs('all'); setType('all'); setDept('all'); setRisk('all'); setPatch('all'); setFlag('all'); };
  const anyFilter = q || site !== 'all' || os !== 'all' || type !== 'all' || dept !== 'all' || risk !== 'all' || patch !== 'all' || flag !== 'all';

  return (
    <div className="page fit">
      <div className="page-head">
        <div className="stats stagger">
          <MiniStat label="Endpoints" value={fmtNum(data.endpoints.length)} onClick={() => open({ kind: 'drill', key: 'endpoints' })} />
          <MiniStat label="Online" value={fmtNum(data.endpoints.filter((e) => e.online).length)} tone="good" onClick={() => setFlag('all')} />
          <MiniStat label="High/critical risk" value={fmtNum(data.endpoints.filter((e) => e.riskScore >= 50).length)} tone="critical" onClick={() => open({ kind: 'drill', key: 'risk' })} />
          <MiniStat label="Non-compliant" value={fmtNum(data.endpoints.filter((e) => !e.intuneCompliant).length)} tone="high" onClick={() => setFlag('noncompliant')} />
          <MiniStat label="Unencrypted" value={fmtNum(data.endpoints.filter((e) => !e.bitlocker).length)} tone="medium" onClick={() => open({ kind: 'drill', key: 'unencrypted' })} />
          <MiniStat label="Defender gaps" value={fmtNum(data.endpoints.filter((e) => e.defender !== 'Active').length)} tone="medium" onClick={() => open({ kind: 'drill', key: 'defender' })} />
          <MiniStat label="Out of warranty" value={fmtNum(data.endpoints.filter((e) => new Date(e.warrantyEnd).getTime() < now).length)} onClick={() => open({ kind: 'drill', key: 'warranty' })} />
        </div>
      </div>
      <div className="filters">
        <SearchInput value={q} onChange={setQ} placeholder="Hostname, user, serial, IP, model…" width={280} />
        <Select ariaLabel="Site" value={site} onChange={setSite} options={[{ value: 'all', label: 'All sites' }, ...SITES.map((s) => ({ value: s.code, label: s.name }))]} />
        <Select ariaLabel="Operating system" value={os} onChange={setOs} options={[{ value: 'all', label: 'All OS releases' }, ...OS_LIFECYCLE.filter((o) => o.family === 'Client').map((o) => ({ value: o.key, label: osDisplay(o.key) }))]} />
        <Select ariaLabel="Device type" value={type} onChange={setType} options={[{ value: 'all', label: 'All types' }, ...TYPES.map((t) => ({ value: t, label: t }))]} />
        <Select ariaLabel="Department" value={dept} onChange={setDept} options={[{ value: 'all', label: 'All departments' }, ...DEPARTMENTS.map((d) => ({ value: d, label: d }))]} />
        <Select ariaLabel="Risk band" value={risk} onChange={setRisk} options={[{ value: 'all', label: 'Any risk' }, ...SEVERITY_ORDER.map((s) => ({ value: s, label: `${s} risk` }))]} />
        <Select ariaLabel="Patch state" value={patch} onChange={setPatch} options={[{ value: 'all', label: 'Any patch state' }, ...['Compliant', 'Pending Reboot', 'In Progress', 'Missing Updates', 'Failed', 'Unknown'].map((p) => ({ value: p, label: p }))]} />
        <Select<Flag> ariaLabel="Posture flag" value={flag} onChange={setFlag} options={[{ value: 'all', label: 'Any posture' }, { value: 'noncompliant', label: 'Intune non-compliant' }, { value: 'unencrypted', label: 'Unencrypted' }, { value: 'defender', label: 'Defender gap' }, { value: 'unsupported', label: 'Unsupported OS' }, { value: 'warranty', label: 'Out of warranty' }, { value: 'offline', label: 'Offline' }, { value: 'isolated', label: 'Isolated' }]} />
        {anyFilter && <Button size="sm" variant="ghost" icon={<X size={13} />} onClick={reset}>Clear</Button>}
      </div>
      <div className="grid responsive-stack" style={{ flex: 1, minHeight: 0, gridTemplateColumns: 'minmax(0,1fr) 320px' }}>
        <Panel
          index="E1"
          title="Endpoint inventory"
          subtitle={`${fmtNum(rows.length)} of ${fmtNum(data.endpoints.length)} endpoints · virtualised · click a row for full device detail`}
          bodyClass="flush"
          actions={
            <>
              {sel.length > 0 && <span className="muted" style={{ fontSize: 12 }}>{sel.length} selected</span>}
              <Button size="sm" icon={<RefreshCw size={13} />} disabled={!sel.length} onClick={() => { sel.slice(0, 50).forEach((i) => runDeviceAction(i, 'sync')); if (sel.length > 50) toast({ tone: 'info', title: 'Policy sync limited to 50 devices per batch' }); setSelected(new Set()); }}>Policy sync</Button>
              <Button size="sm" icon={<Siren size={13} />} disabled={!sel.length} onClick={() => openModal({ kind: 'createIncident', preset: { title: `Investigate ${sel.length} endpoint(s)`, description: sel.slice(0, 20).map((i) => data.endpoints[i].hostname).join(', '), devices: sel.slice(0, 50), priority: 'P3', category: 'Security Incident', assignmentGroup: 'SOC Tier 2' } })}>Incident</Button>
              <Button size="sm" icon={<Download size={13} />} disabled={!rows.length} onClick={() => downloadText('nexus-endpoints.csv', toCsv((sel.length ? sel.map((i) => data.endpoints[i]) : rows).map((e) => ({ hostname: e.hostname, user: e.user, upn: e.upn, department: e.department, site: e.site, type: e.type, manufacturer: e.manufacturer, model: e.model, serial: e.serial, os: e.osName, build: e.build, patch_state: e.patchState, intune_compliant: e.intuneCompliant, bitlocker: e.bitlocker, defender: e.defender, risk: e.riskScore, vulns: e.vulnIds.length, ip: e.ip, last_seen: new Date(e.lastSeen).toISOString() }))), 'text/csv')}>Export {sel.length ? 'selected' : 'view'}</Button>
            </>
          }
        >
          <VirtualTable
            rows={rows}
            columns={columns}
            rowKey={(e) => e.idx}
            rowHeight={38}
            onRowClick={(e) => open({ kind: 'endpoint', idx: e.idx })}
            initialSort={params.sort === 'risk' || risk !== 'all' ? { key: 'risk', dir: -1 } : { key: 'host', dir: 1 }}
            selected={selected}
            onToggle={(k) => setSelected((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; })}
            onToggleAll={(keys, on) => setSelected(on ? new Set(keys) : new Set())}
            empty={<EmptyState title="No endpoints match" message="No devices satisfy every active filter." action={<Button size="sm" onClick={reset}>Clear filters</Button>} />}
          />
        </Panel>
        <div className="col" style={{ minHeight: 0, gap: 12, overflow: 'auto' }}>
          <Panel index="E2" title="OS distribution" subtitle="Click a segment to filter" style={{ flex: 'none' }}>
            <div className="col" style={{ alignItems: 'center' }}>
              {osSeg.length ? <Donut size={156} segments={osSeg} center={{ value: fmtNum(rows.length), label: 'in view' }} onClick={(i) => setOs(osSeg[i].key)} /> : <EmptyState title="No data" />}
              <div className="legend" style={{ justifyContent: 'center' }}>{osSeg.map((s) => <span key={s.key}><i className="sq" style={{ background: s.color }} />{s.label}</span>)}</div>
            </div>
          </Panel>
          <Panel index="E3" title="Hardware age" style={{ flex: 'none' }}>
            <BarList items={ages} format={fmtNum} color="var(--s1)" />
          </Panel>
          <Panel index="E4" title="Top models" style={{ flex: 'none' }}>
            <BarList items={models} format={fmtNum} color="var(--s7)" onClick={(i) => setQ(models[i].label.split(' ').slice(1).join(' '))} />
          </Panel>
        </div>
      </div>
    </div>
  );
}
