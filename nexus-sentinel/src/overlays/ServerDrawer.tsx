import { useState } from 'react';
import { FileCode2, PackageX, RefreshCw, Siren } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { Drawer } from '../components/ui/Overlay';
import { Badge, Button, Callout, KvGrid, SectionTitle, SimBadge, Tabs, Meter } from '../components/ui/primitives';
import { AreaChart } from '../components/charts/AreaChart';
import { Gauge } from '../components/charts/Radial';
import { EmptyState } from '../components/ui/States';
import { VulnRow, healthTone } from '../components/rows';
import { fmtDate, fmtDateTime, fmtNum } from '../lib/format';
import { OS_BY_KEY, SITES } from '../data/catalog';
import { isOsUnsupported, osDaysToEos } from '../services/scoring';
import { scriptForServer } from '../services/scripts';
import { simNow } from '../lib/clock';

type Tab = 'overview' | 'perf' | 'lifecycle' | 'content' | 'vulns';

export function ServerDrawer({ idx, onBack }: { idx: number; onBack?: () => void }) {
  const { data, closeAllOverlays, open, openModal, toast, bump } = useStore();
  const s = data.servers[idx];
  const [tab, setTab] = useState<Tab>('overview');
  const [redistributing, setRedistributing] = useState(false);
  const os = OS_BY_KEY[s.osKey];
  const days = osDaysToEos(s.osKey);
  const unsupported = isOsUnsupported(s.osKey);
  const vulns = s.vulnIds.map((i) => data.vulns[i]).sort((a, b) => b.riskScore - a.riskScore);
  const labels = s.cpuHistory.map((_, i) => new Date(simNow() - (47 - i) * 1800000).toISOString().slice(11, 16));
  const tone = healthTone(s.health);

  const redistribute = () => {
    if (!s.dp) return;
    setRedistributing(true);
    setTimeout(() => {
      const fixed = s.dp!.failedPackages.filter(() => Math.random() < 0.8);
      s.dp!.failedPackages = s.dp!.failedPackages.filter((p) => !fixed.includes(p));
      s.dp!.packagesFailed = s.dp!.failedPackages.length;
      s.dp!.packagesInstalled += fixed.length;
      s.alerts = s.alerts.filter((a) => !a.includes('failed distribution'));
      if (s.dp!.packagesFailed) s.alerts.push(`${s.dp!.packagesFailed} package(s) failed distribution`);
      if (s.health !== 'Offline') s.health = s.dp!.packagesFailed === 0 && s.cpu < 80 && s.disk < 88 && !s.pendingReboot ? 'Healthy' : 'Degraded';
      setRedistributing(false);
      bump();
      toast({ tone: s.dp!.packagesFailed ? 'warning' : 'good', title: `${s.name}: redistribution complete`, body: `${fixed.length} package(s) redistributed (simulated). ${s.dp!.packagesFailed} remaining failure(s).` });
    }, 2200);
  };

  return (
    <Drawer
      kicker={<><span>Server · {s.roleGroup}</span><Badge tone={tone} dot>{s.health}</Badge></>}
      title={<span className="mono">{s.name}</span>}
      subtitle={`${s.role} · ${SITES.find((x) => x.code === s.site)?.name} · ${s.ip}`}
      onClose={closeAllOverlays}
      onBack={onBack}
      actions={
        <>
          <Button variant="primary" icon={<FileCode2 size={14} />} onClick={() => openModal({ kind: 'script', script: scriptForServer(s) })}>{s.dp ? 'DP repair script' : 'Assessment script'}</Button>
          <Button icon={<Siren size={14} />} onClick={() => openModal({ kind: 'createIncident', preset: { title: `${s.name}: ${s.alerts[0] ?? 'Investigate server health'}`, description: `${s.role} at ${s.site}. Alerts: ${s.alerts.join('; ') || 'none'}.`, servers: [idx], priority: s.health === 'Critical' || s.health === 'Offline' ? 'P2' : 'P3', category: 'Infrastructure', assignmentGroup: s.owner } })}>Create incident</Button>
          {s.dp && s.dp.packagesFailed > 0 && <Button icon={<RefreshCw size={14} />} loading={redistributing} onClick={redistribute}>Redistribute failed content</Button>}
          <span className="spacer" />
          <SimBadge>Telemetry synthetic</SimBadge>
        </>
      }
    >
      {s.alerts.length > 0 && (
        <Callout tone={s.health === 'Critical' || s.health === 'Offline' || unsupported ? 'critical' : 'warning'}>
          <ul style={{ margin: 0, paddingLeft: 16 }}>{s.alerts.map((a) => <li key={a}>{a}</li>)}</ul>
        </Callout>
      )}
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'perf', label: 'Performance' },
          { id: 'lifecycle', label: 'Lifecycle' },
          ...(s.dp ? [{ id: 'content' as Tab, label: 'Content', count: s.dp.packagesFailed }] : []),
          { id: 'vulns', label: 'Vulnerabilities', count: vulns.length }
        ]}
      />
      {tab === 'overview' && (
        <>
          <div className="grid g-3" style={{ alignItems: 'center' }}>
            <div style={{ display: 'grid', placeItems: 'center' }}><Gauge value={s.health === 'Offline' ? 0 : s.cpu} size={170} label="CPU %" color={s.cpu > 85 ? 'var(--critical)' : s.cpu > 70 ? 'var(--high)' : 'var(--accent)'} /></div>
            <div style={{ display: 'grid', placeItems: 'center' }}><Gauge value={s.health === 'Offline' ? 0 : s.mem} size={170} label="Memory %" color={s.mem > 88 ? 'var(--critical)' : s.mem > 75 ? 'var(--high)' : 'var(--accent-2)'} /></div>
            <div style={{ display: 'grid', placeItems: 'center' }}><Gauge value={s.disk} size={170} label="Disk %" color={s.disk > 90 ? 'var(--critical)' : s.disk > 80 ? 'var(--high)' : 'var(--good)'} /></div>
          </div>
          <KvGrid items={[
            ['Role', s.role], ['Owner', s.owner], ['Operating system', os.name], ['Cores / memory', `${s.cpuCores} vCPU · ${s.memGB} GB`],
            ['Storage', `${s.diskTotalTB} TB`], ['Network', `${s.netMbps} Mbps`], ['Uptime', `${s.uptimeDays} days`], ['Pending reboot', s.pendingReboot ? 'Yes' : 'No']
          ]} />
        </>
      )}
      {tab === 'perf' && (
        <>
          <div style={{ height: 230 }}>
            <SectionTitle>CPU & memory · last 24 hours</SectionTitle>
            <div style={{ height: 196 }}>
              <AreaChart labels={labels} series={[{ name: 'CPU %', color: 'var(--s1)', values: s.cpuHistory }, { name: 'Memory %', color: 'var(--s7)', values: s.memHistory, area: false }]} yMin={0} yMax={100} yFormat={(n) => `${Math.round(n)}%`} threshold={{ value: 85, label: 'Alert 85%' }} />
            </div>
          </div>
          <div style={{ height: 190 }}>
            <SectionTitle>Response latency (ms)</SectionTitle>
            <div style={{ height: 156 }}>
              <AreaChart labels={labels} series={[{ name: 'Latency', color: 'var(--accent)', values: s.latencyHistory }]} yMin={0} yFormat={(n) => `${n.toFixed(0)}ms`} />
            </div>
          </div>
        </>
      )}
      {tab === 'lifecycle' && (
        <>
          <KvGrid items={[
            ['Release', os.name], ['Build', os.build], ['End of extended support', fmtDate(os.eos)], ['ESU', os.esuEnd ? `${s.esuEnrolled ? 'Enrolled' : 'Not enrolled'} · ends ${fmtDate(os.esuEnd)}` : 'Not applicable'],
            ['Status', unsupported ? 'Unsupported' : days < 0 ? 'ESU coverage' : `${fmtNum(days)} days remaining`]
          ]} />
          {unsupported ? (
            <Callout tone="critical">No further security updates. Plan an in-place upgrade to Windows Server 2022/2025 or migrate the workload; until then restrict inbound access to management networks.</Callout>
          ) : days < 400 ? (
            <Callout tone="warning">End of support in {days} days. Begin upgrade planning: validate application compatibility, confirm hardware/hypervisor support and schedule a change window.</Callout>
          ) : (
            <Callout tone="good">Release is within its support lifecycle.</Callout>
          )}
        </>
      )}
      {tab === 'content' && s.dp && (
        <>
          <KvGrid items={[
            ['Boundary group', s.dp.boundaryGroup], ['Clients served', fmtNum(s.dp.clients)], ['PXE', s.dp.pxe ? 'Enabled' : 'Disabled'],
            ['Throughput', `${s.dp.throughputMbps} Mbps`], ['Last content validation', fmtDateTime(s.dp.lastValidation)], ['Packages', `${s.dp.packagesInstalled}/${s.dp.packagesTotal} installed`]
          ]} />
          <Meter height={8} parts={[{ value: s.dp.packagesInstalled, color: 'var(--good)', label: 'Installed' }, { value: s.dp.packagesTotal - s.dp.packagesInstalled - s.dp.packagesFailed, color: 'var(--low)', label: 'In progress' }, { value: s.dp.packagesFailed, color: 'var(--critical)', label: 'Failed' }]} />
          <div>
            <SectionTitle>Failed packages</SectionTitle>
            {s.dp.failedPackages.length ? (
              <div className="list">
                {s.dp.failedPackages.map((p) => (
                  <div key={p.id} className="list-item">
                    <PackageX size={15} className="t-critical" />
                    <span className="mono" style={{ width: 90 }}>{p.id}</span>
                    <span style={{ flex: 1 }} className="ellipsis">{p.name}</span>
                    <span className="muted mono" style={{ fontSize: 11 }}>{p.error}</span>
                  </div>
                ))}
              </div>
            ) : <EmptyState title="All content distributed" message="No failed packages on this distribution point." />}
          </div>
        </>
      )}
      {tab === 'vulns' && (vulns.length ? <div className="list">{vulns.map((v) => <VulnRow key={v.id} v={v} onClick={() => open({ kind: 'vuln', idx: data.vulns.indexOf(v) })} />)}</div> : <EmptyState title="No open vulnerabilities" />)}
    </Drawer>
  );
}
