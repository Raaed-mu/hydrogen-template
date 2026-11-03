import { useMemo, useState } from 'react';
import { CheckCircle2, FileCode2, Loader2, RotateCcw, Siren, Wrench, XCircle } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { Badge, BarList, Button, Meter, MiniStat, Panel, SearchInput, Select, SimBadge } from '../components/ui/primitives';
import { AreaChart } from '../components/charts/AreaChart';
import { VirtualTable, type Column } from '../components/ui/VirtualTable';
import { EmptyState } from '../components/ui/States';
import { PATCH_ERRORS, PATCH_ERRORS_BY_CODE, SITES, OS_LIFECYCLE } from '../data/catalog';
import { isOsUnsupported } from '../services/scoring';
import { scriptForPatchFailure } from '../services/scripts';
import { osDisplay } from '../services/drill';
import type { Deployment, Endpoint } from '../data/types';
import { ago, cx, fmtDateShort, fmtNum, fmtPct } from '../lib/format';
import { useDebounced } from '../lib/hooks';
import { simNow } from '../lib/clock';

export function Patching() {
  const { data, version, params, open, openModal, retryDeployments, retrying } = useStore();
  const [code, setCode] = useState(params.code ?? 'all');
  const [site, setSite] = useState('all');
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [selected, setSelected] = useState<Set<string | number>>(new Set());
  const H = data.history;

  const patchable = useMemo(() => data.endpoints.filter((e) => !isOsUnsupported(e.osKey)), [data, version]);
  const count = (s: string) => patchable.filter((e) => e.patchState === s).length;
  const compliance = (count('Compliant') / patchable.length) * 100;
  const failedAll = useMemo(() => data.endpoints.filter((e) => e.failure || retrying[e.idx] === 'succeeded'), [data, version, retrying]);
  const failures = useMemo(() => {
    const s = dq.trim().toLowerCase();
    return failedAll.filter((e) => {
      if (code !== 'all' && e.failure?.code !== code) return false;
      if (site !== 'all' && e.site !== site) return false;
      if (s && !(e.hostname.toLowerCase().includes(s) || e.user.toLowerCase().includes(s))) return false;
      return true;
    });
  }, [failedAll, code, site, dq]);
  const codeCounts = PATCH_ERRORS.map((p) => ({ ...p, n: data.endpoints.filter((e) => e.failure?.code === p.code).length })).sort((a, b) => b.n - a.n);
  const byOs = OS_LIFECYCLE.filter((o) => o.family === 'Client').map((o) => {
    const list = data.endpoints.filter((e) => e.osKey === o.key);
    const ok = list.filter((e) => e.patchState === 'Compliant').length;
    return { label: osDisplay(o.key), key: o.key, value: list.length ? +((ok / list.length) * 100).toFixed(1) : 0, unsupported: isOsUnsupported(o.key), n: list.length };
  });
  const deadline = new Date('2026-11-06T00:00:00Z').getTime();
  const daysLeft = Math.ceil((deadline - simNow()) / 86400000);

  const depCols: Column<Deployment>[] = [
    { key: 'name', header: 'Deployment', width: '2.4fr', render: (d) => <span className="ellipsis">{d.name}<span className="muted mono" style={{ marginLeft: 6, fontSize: 11 }}>{d.kb}</span></span> },
    { key: 'ring', header: 'Ring', width: 168, sort: (a, b) => a.ring.localeCompare(b.ring), render: (d) => <span className="ellipsis dim">{d.ring}</span> },
    { key: 'target', header: 'Target', width: 80, align: 'right', sort: (a, b) => a.target - b.target, render: (d) => <span className="num mono">{fmtNum(d.target)}</span> },
    { key: 'progress', header: 'Status', width: '1.6fr', render: (d) => <span style={{ width: '100%' }}><Meter parts={[{ value: d.succeeded, color: 'var(--good)', label: 'Succeeded' }, { value: d.pendingReboot, color: 'var(--medium)', label: 'Pending reboot' }, { value: d.inProgress, color: 'var(--low)', label: 'In progress' }, { value: d.failed, color: 'var(--critical)', label: 'Failed' }, { value: d.notStarted, color: 'rgba(146,176,214,0.25)', label: 'Not started' }]} /></span> },
    { key: 'rate', header: 'Success', width: 84, align: 'right', sort: (a, b) => a.succeeded / a.target - b.succeeded / b.target, render: (d) => <span className="num mono">{fmtPct((d.succeeded / Math.max(1, d.target)) * 100)}</span> },
    { key: 'failed', header: 'Failed', width: 74, align: 'right', sort: (a, b) => a.failed - b.failed, render: (d) => <span className={cx('num mono', d.failed / Math.max(1, d.target) > 0.04 && 't-critical')}>{fmtNum(d.failed)}</span> },
    { key: 'deadline', header: 'Deadline', width: 90, sort: (a, b) => a.deadline.localeCompare(b.deadline), render: (d) => <span className="muted">{fmtDateShort(d.deadline)}</span> },
    { key: 'status', header: 'State', width: 96, render: (d) => <Badge tone={d.status === 'Active' ? 'accent' : 'neutral'}>{d.status}</Badge> }
  ];

  const failCols: Column<Endpoint>[] = [
    { key: 'host', header: 'Device', width: '1.5fr', sort: (a, b) => a.hostname.localeCompare(b.hostname), render: (e) => <span className="ellipsis"><span className="mono">{e.hostname}</span><span className="muted"> · {e.user}</span></span> },
    { key: 'site', header: 'Site', width: 60, sort: (a, b) => a.site.localeCompare(b.site), render: (e) => <span className="mono muted">{e.site}</span> },
    { key: 'os', header: 'OS', width: 150, render: (e) => <span className="ellipsis dim">{osDisplay(e.osKey)}</span> },
    { key: 'kb', header: 'Update', width: 96, render: (e) => <span className="mono">{e.failure?.kb ?? '—'}</span> },
    { key: 'code', header: 'Error', width: 210, sort: (a, b) => (a.failure?.code ?? '').localeCompare(b.failure?.code ?? ''), render: (e) => e.failure ? <span className="ellipsis"><span className="mono t-critical">{e.failure.code}</span> <span className="muted">{PATCH_ERRORS_BY_CODE[e.failure.code].name}</span></span> : <span className="t-good">Resolved</span> },
    { key: 'att', header: 'Tries', width: 56, align: 'right', sort: (a, b) => (a.failure?.attempts ?? 0) - (b.failure?.attempts ?? 0), render: (e) => <span className="num mono">{e.failure?.attempts ?? '—'}</span> },
    { key: 'last', header: 'Last attempt', width: 96, sort: (a, b) => (a.failure?.at ?? 0) - (b.failure?.at ?? 0), render: (e) => <span className="muted">{e.failure ? ago(e.failure.at) : '—'}</span> },
    { key: 'retry', header: 'Retry', width: 104, render: (e) => {
      const r = retrying[e.idx];
      if (r === 'running') return <span className="row t-accent" style={{ gap: 4, fontSize: 11.5 }}><Loader2 size={12} className="spin" />Running</span>;
      if (r === 'succeeded') return <span className="row t-good" style={{ gap: 4, fontSize: 11.5 }}><CheckCircle2 size={12} />Reboot</span>;
      if (r === 'failed') return <span className="row t-high" style={{ gap: 4, fontSize: 11.5 }}><XCircle size={12} />Failed</span>;
      return <span className="muted">{e.online ? 'Ready' : 'Offline'}</span>;
    } },
    { key: 'act', header: '', width: 76, render: (e) => e.failure ? (
      <span className="row" style={{ gap: 4 }} onClick={(ev) => ev.stopPropagation()}>
        <Button size="xs" iconOnly icon={<Wrench size={12} />} title="Fix script" aria-label={`Fix script for ${e.hostname}`} onClick={() => openModal({ kind: 'script', script: scriptForPatchFailure(e.failure!.code, e) })} />
        <Button size="xs" iconOnly icon={<RotateCcw size={12} />} title="Retry" aria-label={`Retry ${e.hostname}`} disabled={retrying[e.idx] === 'running'} onClick={() => retryDeployments([e.idx])} />
      </span>
    ) : null }
  ];

  const selIdx = [...selected].map(Number).filter((i) => data.endpoints[i].failure);
  const selCodes = new Set(selIdx.map((i) => data.endpoints[i].failure!.code));

  return (
    <div className="page">
      <div className="page-head">
        <div className="stats stagger">
          <MiniStat label="Compliance" value={fmtPct(compliance)} tone={compliance >= 95 ? 'good' : 'medium'} onClick={() => open({ kind: 'drill', key: 'compliance' })} sub="target 95%" />
          <MiniStat label="Failed" value={fmtNum(count('Failed'))} tone="critical" onClick={() => open({ kind: 'drill', key: 'failed' })} />
          <MiniStat label="Pending reboot" value={fmtNum(count('Pending Reboot'))} tone="medium" onClick={() => open({ kind: 'drill', key: 'patch:Pending Reboot' })} />
          <MiniStat label="In progress" value={fmtNum(count('In Progress'))} onClick={() => open({ kind: 'drill', key: 'patch:In Progress' })} />
          <MiniStat label="Missing / unknown" value={fmtNum(count('Missing Updates') + count('Unknown'))} tone="high" onClick={() => open({ kind: 'drill', key: 'patch:Missing Updates' })} />
          <MiniStat label="Ring 3 deadline" value={`${daysLeft}d`} sub="Nov 6, 2026" tone={daysLeft <= 3 ? 'high' : undefined} />
          <MiniStat label="Excluded · unsupported OS" value={fmtNum(data.endpoints.length - patchable.length)} tone="critical" onClick={() => open({ kind: 'drill', key: 'eos' })} />
        </div>
        <span className="spacer" />
        <SimBadge>ConfigMgr actions simulated</SimBadge>
      </div>

      <div className="grid g-3 stagger" style={{ gridTemplateColumns: 'minmax(0,1.5fr) minmax(0,1fr) minmax(0,1fr)' }}>
        <Panel index="P1" title="Compliance & failures · 180 days" subtitle="Click a day to drill down" style={{ height: 300 }}>
          <div className="col" style={{ height: '100%', gap: 4 }}>
            <div style={{ flex: 1.3, minHeight: 0 }}>
              <AreaChart labels={H.map((h) => h.date)} series={[{ name: 'Compliance %', color: 'var(--good)', values: H.map((h) => h.compliance) }]} xFormat={fmtDateShort} yFormat={(n) => `${n.toFixed(0)}%`} yMax={100} threshold={{ value: 95, label: 'Target 95%' }} onIndexClick={(i) => open({ kind: 'drill', key: `day:${H[i].date}` })} />
            </div>
            <div style={{ flex: 1, minHeight: 0 }}>
              <AreaChart labels={H.map((h) => h.date)} series={[{ name: 'Failed deployments', color: 'var(--critical)', values: H.map((h) => h.failedDeployments) }]} xFormat={fmtDateShort} yFormat={(n) => fmtNum(n)} yMin={0} onIndexClick={() => open({ kind: 'drill', key: 'failed' })} />
            </div>
          </div>
        </Panel>
        <Panel index="P2" title="Failure codes" subtitle="Click to filter the workbench" style={{ height: 300 }} bodyClass="scroll">
          <BarList items={codeCounts.map((c) => ({ label: <span><span className="mono">{c.code}</span> <span className="muted">{c.name}</span></span>, value: c.n, key: c.code, color: code === c.code ? 'var(--accent)' : 'var(--critical)' }))} format={fmtNum} onClick={(i) => setCode((cur) => (cur === codeCounts[i].code ? 'all' : codeCounts[i].code))} />
        </Panel>
        <Panel index="P3" title="Compliance by release" subtitle="% of devices at baseline" style={{ height: 300 }} bodyClass="scroll">
          <BarList items={byOs.map((o) => ({ label: o.label, value: o.value, key: o.key, sub: o.unsupported ? 'unsupported' : `${fmtNum(o.n)}`, color: o.unsupported ? 'var(--critical)' : o.value >= 90 ? 'var(--good)' : o.value >= 75 ? 'var(--medium)' : 'var(--high)' }))} max={100} format={(n) => `${n.toFixed(1)}%`} onClick={(i) => open({ kind: 'drill', key: `os:${byOs[i].key}` })} />
        </Panel>
      </div>

      <Panel index="P4" title="Active deployments · 2026-10 servicing" subtitle="Click a deployment for device-level status" style={{ height: 400, flex: 'none' }} bodyClass="flush"
        actions={<div className="legend"><span><i className="sq" style={{ background: 'var(--good)' }} />Succeeded</span><span><i className="sq" style={{ background: 'var(--medium)' }} />Reboot</span><span><i className="sq" style={{ background: 'var(--low)' }} />In progress</span><span><i className="sq" style={{ background: 'var(--critical)' }} />Failed</span><span><i className="sq" style={{ background: 'rgba(146,176,214,0.25)' }} />Not started</span></div>}>
        <VirtualTable rows={data.deployments} columns={depCols} rowKey={(d) => d.id} rowHeight={40} onRowClick={(d) => open({ kind: 'drill', key: `deployment:${d.id}` })} />
      </Panel>

      <Panel
        index="P5"
        title="Failure remediation workbench"
        subtitle={`${failures.length} device(s) · select devices to retry or generate remediation`}
        style={{ height: 600, flex: 'none' }}
        bodyClass="flush"
        actions={
          <>
            <Button size="sm" icon={<RotateCcw size={13} />} disabled={!selIdx.length} onClick={() => { retryDeployments(selIdx); setSelected(new Set()); }}>Retry {selIdx.length || ''}</Button>
            <Button size="sm" icon={<FileCode2 size={13} />} disabled={selCodes.size !== 1 && code === 'all'} title={selCodes.size > 1 ? 'Select devices with a single error code' : undefined} onClick={() => openModal({ kind: 'script', script: scriptForPatchFailure(selCodes.size === 1 ? [...selCodes][0] : code, null) })}>Fix script</Button>
            <Button size="sm" icon={<Siren size={13} />} disabled={!selIdx.length} onClick={() => openModal({ kind: 'createIncident', preset: { title: `Deployment failures: ${selIdx.length} device(s)${selCodes.size === 1 ? ` with ${[...selCodes][0]}` : ''}`, description: `Devices failing the October 2026 servicing deployment. Codes: ${[...selCodes].join(', ')}.`, devices: selIdx.slice(0, 50), priority: 'P3', category: 'Patch Management', assignmentGroup: 'Endpoint Engineering' } })}>Incident</Button>
          </>
        }
      >
        <div className="filters" style={{ padding: '0 14px 10px' }}>
          <SearchInput value={q} onChange={setQ} placeholder="Hostname or user…" width={230} />
          <Select ariaLabel="Error code" value={code} onChange={setCode} options={[{ value: 'all', label: 'All error codes' }, ...PATCH_ERRORS.map((p) => ({ value: p.code, label: `${p.code} · ${p.name}` }))]} />
          <Select ariaLabel="Site" value={site} onChange={setSite} options={[{ value: 'all', label: 'All sites' }, ...SITES.map((s) => ({ value: s.code, label: s.name }))]} />
          {selected.size > 0 && <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Clear selection ({selected.size})</Button>}
          {code !== 'all' && <span className="muted" style={{ fontSize: 12 }}><b className="dim">Fix:</b> {PATCH_ERRORS_BY_CODE[code].fix}</span>}
        </div>
        <div style={{ height: 'calc(100% - 46px)' }}>
          <VirtualTable
            rows={failures}
            columns={failCols}
            rowKey={(e) => e.idx}
            rowHeight={40}
            onRowClick={(e) => open({ kind: 'endpoint', idx: e.idx })}
            selected={selected}
            onToggle={(k) => setSelected((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; })}
            onToggleAll={(keys, on) => setSelected(on ? new Set(keys) : new Set())}
            initialSort={{ key: 'att', dir: -1 }}
            empty={<EmptyState title="No failing devices" message={code !== 'all' || site !== 'all' || q ? 'No devices match these filters.' : 'All deployment failures have been remediated.'} icon={<CheckCircle2 size={20} />} />}
            footer={<>Retries trigger simulated ConfigMgr client actions (Scan Cycle → Deployment Evaluation). Persistent codes (0x80070643, 0x800f081f, 0x80070070) usually require the fix script first.</>}
          />
        </div>
      </Panel>

      <div>
        <h4 className="section-title">Remediation playbooks</h4>
        <div className="grid g-4 stagger">
          {codeCounts.map((c) => (
            <Panel key={c.code} title={<span className="mono" style={{ textTransform: 'none', letterSpacing: 0 }}>{c.code}</span>} subtitle={c.name} actions={<Badge tone={c.n ? 'critical' : 'good'}>{c.n} devices</Badge>} style={{ minHeight: 210 }}>
              <div className="col" style={{ height: '100%' }}>
                <p className="dim" style={{ margin: 0, fontSize: 12 }}>{c.meaning}</p>
                <p style={{ margin: 0, fontSize: 12 }}><b>Fix:</b> {c.fix}</p>
                <div className="row" style={{ marginTop: 'auto' }}>
                  <Button size="sm" variant="primary" icon={<FileCode2 size={13} />} onClick={() => openModal({ kind: 'script', script: scriptForPatchFailure(c.code, null) })}>Script</Button>
                  <Button size="sm" disabled={!c.n} onClick={() => { setCode(c.code); setSelected(new Set(data.endpoints.filter((e) => e.failure?.code === c.code).map((e) => e.idx))); document.getElementById('main')?.scrollTo({ top: 980, behavior: 'smooth' }); }}>Select devices</Button>
                </div>
              </div>
            </Panel>
          ))}
        </div>
      </div>
    </div>
  );
}
