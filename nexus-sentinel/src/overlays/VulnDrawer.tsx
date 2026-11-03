import { useMemo, useState } from 'react';
import { Bot, ClipboardCheck, FileCode2, GitPullRequestArrow, Siren } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { Drawer } from '../components/ui/Overlay';
import { Badge, BarList, Button, Callout, KvGrid, SectionTitle, SevBadge, SimBadge, Tabs } from '../components/ui/primitives';
import { ScoreRing } from '../components/charts/Radial';
import { EmptyState } from '../components/ui/States';
import { EndpointRow, ServerRow } from '../components/rows';
import { fmtDate, fmtNum } from '../lib/format';
import { SITES } from '../data/catalog';
import { cvssRating } from '../services/scoring';
import { scriptForVulnerability, verificationScript } from '../services/scripts';
import { DAY } from '../data/catalog';
import { simNow } from '../lib/clock';

type Tab = 'endpoints' | 'servers';

export function VulnDrawer({ idx, onBack }: { idx: number; onBack?: () => void }) {
  const { data, closeAllOverlays, open, openModal, navigate, setAiVuln, createChange } = useStore();
  const v = data.vulns[idx];
  const [tab, setTab] = useState<Tab>(v.affected.length ? 'endpoints' : 'servers');
  const [limit, setLimit] = useState(40);
  const [submitting, setSubmitting] = useState(false);
  const [chg, setChg] = useState<string | null>(null);
  const eps = useMemo(() => v.affected.map((i) => data.endpoints[i]).sort((a, b) => b.riskScore - a.riskScore), [v, data.endpoints]);
  const srv = v.affectedServers.map((i) => data.servers[i]);
  const bySite = SITES.map((s) => ({ label: s.name, value: eps.filter((e) => e.site === s.code).length + srv.filter((x) => x.site === s.code).length, key: s.code })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value).slice(0, 6);
  const due = new Date(v.firstSeen + 'T00:00:00Z').getTime() + v.slaDays * DAY;
  const overdue = due < simNow();
  const maxBreak = Math.max(...v.riskBreakdown.map((b) => b.value), 1);
  const fixText =
    v.fixType === 'os-cu' ? 'Install the October 2026 cumulative update for each affected build (superseding the original security fix).'
      : v.fixType === 'office' ? `Update Microsoft 365 Apps to ${v.fixVersion} or later.`
        : v.fixType === 'browser' ? `Update Google Chrome to ${v.fixVersion} or later and enforce relaunch.`
          : v.fixType === 'app' ? `Upgrade ${v.product} to ${v.fixVersion} or later.`
            : v.fixType === 'secureboot' ? 'Stage the Windows UEFI CA 2023 DB update and new boot manager, then apply DBX revocation.'
              : v.fixType === 'scan' ? 'Locate log4j-core < 2.17.1 and upgrade the owning application or remove JndiLookup.class.'
                : `Apply configuration hardening (${v.fixRef}).`;

  const submitChange = async () => {
    setSubmitting(true);
    const n = await createChange({
      short_description: `Remediate ${v.cve} – ${v.title}`,
      type: v.severity === 'Critical' && v.kev ? 'emergency' : 'normal',
      risk: v.severity === 'Critical' ? 'high' : 'moderate',
      assignment_group: srv.length && !eps.length ? 'Server Operations' : 'Endpoint Engineering',
      description: `${v.summary}\n\nAffected: ${eps.length} endpoints, ${srv.length} servers. Nexus Risk Score ${v.riskScore}.`,
      implementation_plan: fixText,
      backout_plan: 'Uninstall update / revert configuration via ConfigMgr; restore server snapshots.'
    });
    setSubmitting(false);
    if (n) setChg(n);
  };

  return (
    <Drawer
      kicker={<><span>Vulnerability · {v.vendor}</span>{v.kev && <Badge tone="critical">CISA KEV</Badge>}{v.exploitPublic && !v.kev && <Badge tone="high">Public exploit</Badge>}</>}
      title={<><span className="mono">{v.cve}</span></>}
      subtitle={v.title}
      onClose={closeAllOverlays}
      onBack={onBack}
      width={800}
      headerRight={<div className="col" style={{ alignItems: 'center', gap: 2 }}><ScoreRing value={v.riskScore} size={52} /><span className="muted" style={{ fontSize: 10 }}>NRS</span></div>}
      actions={
        <>
          <Button variant="primary" icon={<FileCode2 size={14} />} onClick={() => openModal({ kind: 'script', script: scriptForVulnerability(v) })}>PowerShell remediation</Button>
          <Button icon={<ClipboardCheck size={14} />} onClick={() => openModal({ kind: 'script', script: verificationScript(v) })}>Verification script</Button>
          <Button variant="violet" icon={<Bot size={14} />} onClick={() => { setAiVuln(idx); navigate('ai'); }}>Analyse with AI</Button>
          <Button icon={<GitPullRequestArrow size={14} />} loading={submitting} disabled={!!chg} onClick={submitChange}>{chg ? `${chg} created` : 'Create change'}</Button>
          <Button icon={<Siren size={14} />} onClick={() => openModal({ kind: 'createIncident', preset: { title: `${v.cve}: ${v.title}`, description: `${v.summary} Affected: ${eps.length} endpoints, ${srv.length} servers.`, cve: v.cve, devices: v.affected.slice(0, 25), servers: v.affectedServers.slice(0, 10), priority: v.severity === 'Critical' ? 'P2' : 'P3', category: 'Vulnerability', assignmentGroup: 'Vulnerability Management' } })}>Create incident</Button>
          <span className="spacer" />
          <SimBadge>ServiceNow simulated</SimBadge>
        </>
      }
    >
      <p style={{ margin: 0, lineHeight: 1.6 }}>{v.summary}</p>
      <KvGrid min={140} items={[
        ['Nexus severity', <SevBadge s={v.severity} />],
        ['CVSS v3.1', `${v.cvss.toFixed(1)} · ${cvssRating(v.cvss)}`],
        ['EPSS (30d)', `${(v.epss * 100).toFixed(1)}%`],
        ['Weakness', v.cwe],
        ['Published', fmtDate(v.published)],
        ['First seen here', fmtDate(v.firstSeen)],
        ['SLA due', <span className={overdue ? 't-critical' : ''}>{fmtDate(due)}{overdue ? ' · overdue' : ''}</span>],
        ['Product', v.product]
      ]} />
      <div className="mono muted" style={{ fontSize: 11 }}>{v.vector}</div>
      <div className="grid g-2 responsive-stack">
        <div>
          <SectionTitle>Nexus Risk Score composition</SectionTitle>
          <BarList items={v.riskBreakdown.map((b) => ({ label: b.label, value: b.value, color: b.label.startsWith('Known') ? 'var(--critical)' : 'var(--accent)' }))} max={maxBreak} format={(n) => `+${n}`} />
        </div>
        <div>
          <SectionTitle>Exposure by site</SectionTitle>
          {bySite.length ? <BarList items={bySite} color="var(--accent-2)" format={fmtNum} onClick={(i) => open({ kind: 'drill', key: `site:${bySite[i].key}` })} /> : <div className="muted">No affected assets.</div>}
        </div>
      </div>
      <div>
        <SectionTitle>Remediation recommendation</SectionTitle>
        <Callout tone={v.kev ? 'critical' : 'info'}>
          <b>Fix:</b> {fixText}<br />
          <b>Until fixed:</b> {v.mitigation}<br />
          <b>Target:</b> {v.severity} severity → remediate within {v.slaDays} days. Roll out Pilot → Privileged → Broad → Servers.
        </Callout>
      </div>
      <div>
        <Tabs<Tab> value={tab} onChange={(t) => { setTab(t); setLimit(40); }} tabs={[{ id: 'endpoints', label: 'Affected endpoints', count: eps.length }, { id: 'servers', label: 'Affected servers', count: srv.length }]} />
        <div style={{ marginTop: 6 }}>
          {tab === 'endpoints' && (eps.length ? (
            <>
              <div className="list">{eps.slice(0, limit).map((e) => <EndpointRow key={e.idx} e={e} onClick={() => open({ kind: 'endpoint', idx: e.idx })} />)}</div>
              {limit < eps.length && <Button size="sm" variant="ghost" onClick={() => setLimit((l) => l + 60)} style={{ marginTop: 8 }}>Show more ({fmtNum(eps.length - limit)} remaining)</Button>}
            </>
          ) : <EmptyState title="No endpoints affected" />)}
          {tab === 'servers' && (srv.length ? <div className="list">{srv.map((s) => <ServerRow key={s.idx} s={s} onClick={() => open({ kind: 'server', idx: s.idx })} />)}</div> : <EmptyState title="No servers affected" />)}
        </div>
      </div>
    </Drawer>
  );
}
