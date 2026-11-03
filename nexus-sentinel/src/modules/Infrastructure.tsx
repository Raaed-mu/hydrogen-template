import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { Badge, Button, Meter, MiniStat, Panel, SearchInput, Select, Seg, SimBadge } from '../components/ui/primitives';
import { StackedBarChart } from '../components/charts/BarChart';
import { Sparkline } from '../components/charts/Radial';
import { VirtualTable, type Column } from '../components/ui/VirtualTable';
import { EmptyState } from '../components/ui/States';
import { healthTone } from '../components/rows';
import { OS_LIFECYCLE, SITES, DAY } from '../data/catalog';
import { isOsUnsupported, osDaysToEos } from '../services/scoring';
import { osDisplay } from '../services/drill';
import type { HealthState, Server } from '../data/types';
import { cx, downloadText, fmtDate, fmtNum, toCsv } from '../lib/format';
import { useDebounced, useSize } from '../lib/hooks';
import { simNow } from '../lib/clock';

type View = 'fleet' | 'dp' | 'lifecycle';
const ROLES: Server['roleGroup'][] = ['Distribution Point', 'Domain Controller', 'ConfigMgr Site', 'SQL', 'File', 'Application', 'Messaging', 'RDS'];
const HEALTH: HealthState[] = ['Healthy', 'Degraded', 'Critical', 'Offline'];

function LifecycleTimeline({ onPick }: { onPick: (key: string, family: string) => void }) {
  const { data } = useStore();
  const [ref, { width }] = useSize<HTMLDivElement>();
  const now = simNow();
  const start = Date.UTC(2023, 0, 1);
  const end = Date.UTC(2032, 0, 1);
  const labelW = 250;
  const w = Math.max(0, width - labelW - 70);
  const x = (t: number) => labelW + ((t - start) / (end - start)) * w;
  const rows = OS_LIFECYCLE.map((o) => ({
    o,
    n: o.family === 'Client' ? data.endpoints.filter((e) => e.osKey === o.key).length : data.servers.filter((s) => s.osKey === o.key).length,
    eos: new Date(o.eos + 'T00:00:00Z').getTime(),
    esu: o.esuEnd ? new Date(o.esuEnd + 'T00:00:00Z').getTime() : null
  })).filter((r) => r.n > 0);
  const rowH = 34;
  const top = 26;
  const years = Array.from({ length: 10 }, (_, i) => 2023 + i);
  return (
    <div ref={ref} style={{ width: '100%' }}>
      {width > 0 && (
        <svg width={width} height={top + rows.length * rowH + 8} role="img" aria-label="Windows lifecycle timeline">
          {years.map((y) => (
            <g key={y}>
              <line className="grid-line" x1={x(Date.UTC(y, 0, 1))} x2={x(Date.UTC(y, 0, 1))} y1={top - 6} y2={top + rows.length * rowH} />
              <text className="axis-label" x={x(Date.UTC(y, 0, 1)) + 4} y={14}>{y}</text>
            </g>
          ))}
          <line x1={x(now)} x2={x(now)} y1={top - 10} y2={top + rows.length * rowH} stroke="var(--accent)" strokeWidth={1.5} />
          <text x={x(now) + 4} y={top - 2} fill="var(--accent)" fontSize={10} fontWeight={600}>TODAY</text>
          {rows.map((r, i) => {
            const y = top + i * rowH;
            const unsupported = isOsUnsupported(r.o.key);
            const days = Math.round((r.eos - now) / DAY);
            const col = unsupported ? 'var(--critical)' : days < 0 ? 'var(--high)' : days < 120 ? 'var(--high)' : days < 400 ? 'var(--medium)' : 'var(--good)';
            return (
              <g key={r.o.key} style={{ cursor: 'pointer' }} onClick={() => onPick(r.o.key, r.o.family)}>
                <rect x={0} y={y} width={width} height={rowH - 2} fill="transparent" />
                <text x={0} y={y + rowH / 2 + 3} fill="var(--ink-1)" fontSize={12}>{r.o.name.replace(' Enterprise', '')}</text>
                <text x={labelW - 10} y={y + rowH / 2 + 3} fill="var(--ink-3)" fontSize={11} textAnchor="end" fontFamily="var(--font-mono)">{fmtNum(r.n)}</text>
                <rect x={x(start)} y={y + 9} width={Math.max(0, x(Math.min(r.eos, end)) - x(start))} height={rowH - 20} rx={4} fill={col} opacity={0.75} />
                {r.esu && <rect x={x(r.eos)} y={y + 9} width={Math.max(0, x(Math.min(r.esu, end)) - x(r.eos))} height={rowH - 20} rx={4} fill={col} opacity={0.3} stroke={col} strokeDasharray="3 3" />}
                <text x={x(Math.min(r.esu ?? r.eos, end)) + 6} y={y + rowH / 2 + 3} fill={col} fontSize={10.5} fontFamily="var(--font-mono)">{unsupported ? 'UNSUPPORTED' : days < 0 ? `ESU → ${r.esu ? fmtDate(r.esu) : ''}` : `${days}d`}</text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

export function Infrastructure() {
  const { data, version, params, open, openModal } = useStore();
  const [view, setView] = useState<View>((params.view as View) ?? (params.role === 'Distribution Point' ? 'dp' : 'fleet'));
  const [role, setRole] = useState<string>(params.role && params.role !== 'Distribution Point' ? params.role : 'all');
  const [health, setHealth] = useState<string>(params.health ?? 'all');
  const [site, setSite] = useState('all');
  const [os, setOs] = useState('all');
  const [q, setQ] = useState('');
  const dq = useDebounced(q);

  const servers = data.servers;
  const filtered = useMemo(() => {
    const s = dq.trim().toLowerCase();
    return servers.filter((x) => {
      if (view === 'dp' && x.roleGroup !== 'Distribution Point') return false;
      if (view === 'fleet' && role !== 'all' && x.roleGroup !== role) return false;
      if (health !== 'all' && x.health !== health) return false;
      if (site !== 'all' && x.site !== site) return false;
      if (os !== 'all' && x.osKey !== os) return false;
      if (s && !(x.name.toLowerCase().includes(s) || x.role.toLowerCase().includes(s) || x.ip.includes(s))) return false;
      return true;
    });
  }, [servers, version, view, role, health, site, os, dq]);

  const unsupported = servers.filter((s) => isOsUnsupported(s.osKey));
  const ws2016 = servers.filter((s) => s.osKey === 'ws2016');
  const dps = servers.filter((s) => s.roleGroup === 'Distribution Point');
  const hc = (h: HealthState) => servers.filter((s) => s.health === h).length;

  const fleetCols: Column<Server>[] = [
    { key: 'name', header: 'Server', width: '1.4fr', sort: (a, b) => a.name.localeCompare(b.name), render: (s) => <span className="ellipsis"><span className="mono">{s.name}</span></span> },
    { key: 'role', header: 'Role', width: '1.4fr', sort: (a, b) => a.role.localeCompare(b.role), render: (s) => <span className="ellipsis dim">{s.role}</span> },
    { key: 'site', header: 'Site', width: 56, sort: (a, b) => a.site.localeCompare(b.site), render: (s) => <span className="mono muted">{s.site}</span> },
    { key: 'os', header: 'OS', width: 150, sort: (a, b) => osDaysToEos(a.osKey) - osDaysToEos(b.osKey), render: (s) => <span className={cx('ellipsis', isOsUnsupported(s.osKey) ? 't-critical' : osDaysToEos(s.osKey) < 120 ? 't-high' : 'dim')}>{osDisplay(s.osKey)}</span> },
    { key: 'health', header: 'Health', width: 96, sort: (a, b) => HEALTH.indexOf(a.health) - HEALTH.indexOf(b.health), render: (s) => <Badge tone={healthTone(s.health)} dot>{s.health}</Badge> },
    { key: 'cpu', header: 'CPU · 24h', width: 150, sort: (a, b) => a.cpu - b.cpu, render: (s) => <span className="row" style={{ gap: 8 }}><Sparkline values={s.cpuHistory} width={80} height={22} color={s.cpu > 85 ? 'var(--critical)' : 'var(--s1)'} area={false} /><span className="num mono" style={{ fontSize: 11.5 }}>{s.health === 'Offline' ? '—' : `${s.cpu.toFixed(0)}%`}</span></span> },
    { key: 'mem', header: 'Mem', width: 62, align: 'right', sort: (a, b) => a.mem - b.mem, render: (s) => <span className={cx('num mono', s.mem > 88 && 't-high')}>{s.health === 'Offline' ? '—' : `${s.mem.toFixed(0)}%`}</span> },
    { key: 'disk', header: 'Disk', width: 62, align: 'right', sort: (a, b) => a.disk - b.disk, render: (s) => <span className={cx('num mono', s.disk > 90 && 't-critical')}>{s.disk.toFixed(0)}%</span> },
    { key: 'up', header: 'Uptime', width: 70, align: 'right', sort: (a, b) => a.uptimeDays - b.uptimeDays, render: (s) => <span className="num mono muted">{s.uptimeDays}d</span> },
    { key: 'alerts', header: 'Alerts', width: '1.6fr', sort: (a, b) => a.alerts.length - b.alerts.length, render: (s) => <span className="ellipsis muted" title={s.alerts.join('; ')}>{s.alerts[0] ?? '—'}{s.alerts.length > 1 && <span className="t-accent"> +{s.alerts.length - 1}</span>}</span> }
  ];

  const dpCols: Column<Server>[] = [
    { key: 'name', header: 'Distribution point', width: '1.3fr', sort: (a, b) => a.name.localeCompare(b.name), render: (s) => <span className="mono">{s.name}</span> },
    { key: 'bg', header: 'Boundary group', width: 150, render: (s) => <span className="muted ellipsis">{s.dp!.boundaryGroup}</span> },
    { key: 'health', header: 'Health', width: 96, sort: (a, b) => HEALTH.indexOf(a.health) - HEALTH.indexOf(b.health), render: (s) => <Badge tone={healthTone(s.health)} dot>{s.health}</Badge> },
    { key: 'content', header: 'Content library', width: '1.3fr', sort: (a, b) => a.dp!.packagesInstalled / a.dp!.packagesTotal - b.dp!.packagesInstalled / b.dp!.packagesTotal, render: (s) => <span style={{ width: '100%' }} className="col"><Meter parts={[{ value: s.dp!.packagesInstalled, color: 'var(--good)', label: 'Installed' }, { value: s.dp!.packagesTotal - s.dp!.packagesInstalled - s.dp!.packagesFailed, color: 'var(--low)', label: 'In progress' }, { value: s.dp!.packagesFailed, color: 'var(--critical)', label: 'Failed' }]} /></span> },
    { key: 'pk', header: 'Packages', width: 90, align: 'right', render: (s) => <span className="num mono">{s.dp!.packagesInstalled}/{s.dp!.packagesTotal}</span> },
    { key: 'failed', header: 'Failed', width: 70, align: 'right', sort: (a, b) => a.dp!.packagesFailed - b.dp!.packagesFailed, render: (s) => <span className={cx('num mono', s.dp!.packagesFailed > 0 && 't-critical')}>{s.dp!.packagesFailed}</span> },
    { key: 'clients', header: 'Clients', width: 76, align: 'right', sort: (a, b) => a.dp!.clients - b.dp!.clients, render: (s) => <span className="num mono">{s.dp!.clients}</span> },
    { key: 'tp', header: 'Throughput', width: 96, align: 'right', sort: (a, b) => a.dp!.throughputMbps - b.dp!.throughputMbps, render: (s) => <span className="num mono muted">{s.dp!.throughputMbps} Mbps</span> },
    { key: 'pxe', header: 'PXE', width: 56, render: (s) => (s.dp!.pxe ? <Badge tone="accent">PXE</Badge> : <span className="muted">—</span>) },
    { key: 'os', header: 'OS', width: 140, render: (s) => <span className={cx('ellipsis', isOsUnsupported(s.osKey) ? 't-critical' : 'dim')}>{osDisplay(s.osKey)}</span> }
  ];

  const roleHealth = ROLES.map((r) => servers.filter((s) => s.roleGroup === r));
  const siteDp = SITES.map((s) => dps.filter((d) => d.site === s.code));

  return (
    <div className="page">
      <div className="page-head">
        <div className="stats stagger">
          <MiniStat label="Servers" value={servers.length} onClick={() => { setView('fleet'); setHealth('all'); }} />
          {HEALTH.map((h) => <MiniStat key={h} label={h} value={hc(h)} tone={h === 'Healthy' ? 'good' : h === 'Degraded' ? 'medium' : 'critical'} onClick={() => open({ kind: 'drill', key: `health:${h}` })} />)}
          <MiniStat label="DPs healthy" value={`${dps.filter((d) => d.health === 'Healthy').length}/${dps.length}`} onClick={() => open({ kind: 'drill', key: 'dp' })} />
          <MiniStat label="Unsupported OS" value={unsupported.length} tone="critical" onClick={() => open({ kind: 'drill', key: 'srvos:ws2012r2' })} sub="Server 2012 R2 · ESU ended" />
          <MiniStat label="Server 2016 EoS" value={`${osDaysToEos('ws2016')}d`} tone="high" onClick={() => open({ kind: 'drill', key: 'srvos:ws2016' })} sub={`${ws2016.length} servers · Jan 12, 2027`} />
        </div>
        <span className="spacer" />
        <Seg<View> ariaLabel="View" value={view} onChange={setView} options={[{ id: 'fleet', label: 'Server fleet' }, { id: 'dp', label: 'Distribution points' }, { id: 'lifecycle', label: 'Windows lifecycle' }]} />
      </div>

      {view === 'lifecycle' ? (
        <>
          <Panel index="I1" title="Windows end-of-support timeline" subtitle="Solid = supported · dashed = Extended Security Updates · click a release to drill down" actions={<SimBadge>Synthetic inventory</SimBadge>}>
            <LifecycleTimeline onPick={(k, fam) => open({ kind: 'drill', key: fam === 'Client' ? `os:${k}` : `srvos:${k}` })} />
          </Panel>
          <div className="grid g-3 stagger">
            {[
              { title: 'Windows 11 23H2 · Nov 10, 2026', key: 'os:w11-23h2', n: data.endpoints.filter((e) => e.osKey === 'w11-23h2').length, body: 'Enterprise servicing ends in days. Feature update to 24H2 is deploying via "FU - 23H2 to 24H2"; devices that miss the deadline lose security updates.', tone: 'high' },
              { title: 'Windows Server 2016 · Jan 12, 2027', key: 'srvos:ws2016', n: ws2016.length, body: 'Extended support ends in ~70 days. Prioritise domain controllers and DPs for in-place upgrade to 2022/2025, or budget ESU.', tone: 'high' },
              { title: 'Windows Server 2012 R2 · ESU ended', key: 'srvos:ws2012r2', n: unsupported.length, body: 'ESU Year 3 ended Oct 13, 2026. No further updates. Isolate, migrate workloads and decommission.', tone: 'critical' }
            ].map((c) => (
              <Panel key={c.key} title={c.title} onClick={() => open({ kind: 'drill', key: c.key })} style={{ minHeight: 170 }}>
                <div className="display" style={{ fontSize: 34, fontWeight: 600, color: `var(--${c.tone})` }}>{fmtNum(c.n)} <span className="muted" style={{ fontSize: 13, fontFamily: 'var(--font-ui)' }}>assets</span></div>
                <p className="dim" style={{ margin: '6px 0 0', fontSize: 12.5 }}>{c.body}</p>
              </Panel>
            ))}
          </div>
          <Panel index="I2" title="Servers at lifecycle risk" subtitle="Unsupported or within 400 days of end of support" style={{ height: 460, flex: 'none' }} bodyClass="flush">
            <VirtualTable rows={servers.filter((s) => isOsUnsupported(s.osKey) || osDaysToEos(s.osKey) < 400)} columns={fleetCols.filter((c) => ['name', 'role', 'site', 'os', 'health', 'alerts'].includes(c.key)).concat([{ key: 'eos', header: 'Days to EoS', width: 110, align: 'right', sort: (a, b) => osDaysToEos(a.osKey) - osDaysToEos(b.osKey), render: (s) => <span className={cx('num mono', osDaysToEos(s.osKey) < 0 ? 't-critical' : 't-high')}>{osDaysToEos(s.osKey) < 0 ? `${-osDaysToEos(s.osKey)}d past` : `${osDaysToEos(s.osKey)}d`}</span> }, { key: 'esu', header: 'ESU', width: 90, render: (s) => (s.osKey === 'ws2012r2' ? <Badge tone={s.esuEnrolled ? 'medium' : 'critical'}>{s.esuEnrolled ? 'Expired' : 'None'}</Badge> : <span className="muted">n/a</span>) }])} rowKey={(s) => s.idx} onRowClick={(s) => open({ kind: 'server', idx: s.idx })} initialSort={{ key: 'eos', dir: 1 }} />
          </Panel>
        </>
      ) : (
        <>
          <div className="grid g-2 stagger" style={{ gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr)' }}>
            {view === 'fleet' ? (
              <Panel index="I1" title="Health by role" subtitle="Click a segment to filter" style={{ height: 280 }}>
                <StackedBarChart categories={ROLES.map((r) => r.replace('Distribution Point', 'DP').replace('Domain Controller', 'DC').replace('ConfigMgr Site', 'ConfigMgr').replace('Application', 'App').replace('Messaging', 'Exchange'))} series={HEALTH.map((h) => ({ name: h, color: h === 'Offline' ? 'rgba(146,176,214,0.35)' : `var(--${healthTone(h)})`, values: roleHealth.map((l) => l.filter((s) => s.health === h).length) }))} onBarClick={(c, si) => { setRole(ROLES[c]); setHealth(HEALTH[si]); }} />
              </Panel>
            ) : (
              <Panel index="I1" title="Distribution points by site" subtitle="Each tile is one DP · click to open" style={{ height: 280 }} bodyClass="scroll">
                <div className="col" style={{ gap: 6 }}>
                  {SITES.map((s, i) => (
                    <div key={s.code} className="row" style={{ gap: 10 }}>
                      <span className="mono muted" style={{ width: 36 }}>{s.code}</span>
                      <div className="row" style={{ gap: 4, flex: 1, flexWrap: 'wrap' }}>
                        {siteDp[i].map((d) => (
                          <button key={d.idx} className="dp-cell" style={{ width: 30, aspectRatio: '1.35', background: d.health === 'Offline' ? 'rgba(146,176,214,0.12)' : `color-mix(in srgb, var(--${healthTone(d.health)}) ${d.health === 'Healthy' ? 38 : 75}%, transparent)` }} title={`${d.name} · ${d.health}`} aria-label={`${d.name} ${d.health}`} onClick={() => open({ kind: 'server', idx: d.idx })} />
                        ))}
                      </div>
                      <span className="muted" style={{ fontSize: 11.5 }}>{siteDp[i].reduce((n, d) => n + d.dp!.clients, 0)} clients</span>
                    </div>
                  ))}
                </div>
              </Panel>
            )}
            <Panel index="I2" title="Top resource pressure" subtitle="Highest CPU / disk utilisation" style={{ height: 280 }} bodyClass="scroll">
              <div className="list">
                {[...filtered].filter((s) => s.health !== 'Offline').sort((a, b) => Math.max(b.cpu, b.disk) - Math.max(a.cpu, a.disk)).slice(0, 8).map((s) => (
                  <button key={s.idx} className="list-item clickable" onClick={() => open({ kind: 'server', idx: s.idx })}>
                    <span className="mono ellipsis" style={{ flex: 1 }}>{s.name}</span>
                    <span className="muted" style={{ fontSize: 11 }}>CPU</span><span className={cx('num mono', s.cpu > 85 && 't-critical')} style={{ width: 38, textAlign: 'right' }}>{s.cpu.toFixed(0)}%</span>
                    <span className="muted" style={{ fontSize: 11 }}>Disk</span><span className={cx('num mono', s.disk > 90 && 't-critical')} style={{ width: 38, textAlign: 'right' }}>{s.disk.toFixed(0)}%</span>
                  </button>
                ))}
                {filtered.length === 0 && <EmptyState title="No servers in view" />}
              </div>
            </Panel>
          </div>
          <Panel
            index="I3"
            title={view === 'dp' ? 'Distribution point inventory' : 'Server inventory'}
            subtitle={`${filtered.length} of ${view === 'dp' ? dps.length : servers.length} · telemetry is synthetic`}
            style={{ height: 640, flex: 'none' }}
            bodyClass="flush"
            actions={<Button size="sm" icon={<Download size={13} />} onClick={() => downloadText('nexus-servers.csv', toCsv(filtered.map((s) => ({ name: s.name, role: s.role, site: s.site, os: s.osName, health: s.health, cpu: s.cpu, mem: s.mem, disk: s.disk, alerts: s.alerts.join('; ') }))), 'text/csv')}>Export</Button>}
          >
            <div className="filters" style={{ padding: '0 14px 10px' }}>
              <SearchInput value={q} onChange={setQ} placeholder="Name, role or IP…" width={230} />
              {view === 'fleet' && <Select ariaLabel="Role" value={role} onChange={setRole} options={[{ value: 'all', label: 'All roles' }, ...ROLES.map((r) => ({ value: r, label: r }))]} />}
              <Select ariaLabel="Health" value={health} onChange={setHealth} options={[{ value: 'all', label: 'All health states' }, ...HEALTH.map((h) => ({ value: h, label: h }))]} />
              <Select ariaLabel="Site" value={site} onChange={setSite} options={[{ value: 'all', label: 'All sites' }, ...SITES.map((s) => ({ value: s.code, label: s.name }))]} />
              <Select ariaLabel="Operating system" value={os} onChange={setOs} options={[{ value: 'all', label: 'All OS' }, ...OS_LIFECYCLE.filter((o) => o.family === 'Server').map((o) => ({ value: o.key, label: o.name }))]} />
              <Button size="sm" variant="ghost" onClick={() => { setRole('all'); setHealth('all'); setSite('all'); setOs('all'); setQ(''); }}>Reset</Button>
              {view === 'dp' && <Button size="sm" onClick={() => { const bad = dps.find((d) => d.dp!.packagesFailed > 0); if (bad) open({ kind: 'server', idx: bad.idx }); }}>Next DP with failures</Button>}
              <Button size="sm" variant="ghost" onClick={() => { const s = filtered[0]; if (s) openModal({ kind: 'createIncident', preset: { title: `Server health review: ${filtered.filter((x) => x.health !== 'Healthy').length} unhealthy server(s)`, description: filtered.filter((x) => x.health !== 'Healthy').slice(0, 15).map((x) => `${x.name}: ${x.alerts[0] ?? x.health}`).join('\n'), servers: filtered.filter((x) => x.health !== 'Healthy').slice(0, 15).map((x) => x.idx), priority: 'P3', category: 'Infrastructure', assignmentGroup: 'Server Operations' } }); }}>Raise incident for unhealthy</Button>
            </div>
            <div style={{ height: 'calc(100% - 46px)' }}>
              <VirtualTable
                rows={filtered}
                columns={view === 'dp' ? dpCols : fleetCols}
                rowKey={(s) => s.idx}
                rowHeight={42}
                onRowClick={(s) => open({ kind: 'server', idx: s.idx })}
                initialSort={{ key: 'health', dir: -1 }}
                empty={<EmptyState title="No servers match" message="Clear filters to see the full inventory." />}
              />
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
