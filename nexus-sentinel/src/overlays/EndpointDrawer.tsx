import { useState } from 'react';
import { Bot, FileCode2, Power, RefreshCw, RotateCcw, ScanLine, ShieldOff, ShieldCheck, Siren, Wrench } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { Drawer } from '../components/ui/Overlay';
import { Badge, Button, Callout, KvGrid, SectionTitle, SevBadge, SimBadge, Tabs } from '../components/ui/primitives';
import { ScoreRing } from '../components/charts/Radial';
import { EmptyState } from '../components/ui/States';
import { VulnRow, IncidentRow, ThreatRow, patchTone } from '../components/rows';
import { ago, fmtDate, fmtDateTime, cx } from '../lib/format';
import { OS_BY_KEY, PATCH_ERRORS_BY_CODE, CURRENT_CU, SITES } from '../data/catalog';
import { isOsUnsupported, riskBand } from '../services/scoring';
import { scriptForDevice, scriptForPatchFailure } from '../services/scripts';
import { simNow } from '../lib/clock';

type Tab = 'overview' | 'vulns' | 'patch' | 'activity';

export function EndpointDrawer({ idx, onBack }: { idx: number; onBack?: () => void }) {
  const { data, closeAllOverlays, open, openModal, runDeviceAction, deviceActions, isolated, retryDeployments, retrying, navigate, setAiVuln } = useStore();
  const e = data.endpoints[idx];
  const [tab, setTab] = useState<Tab>('overview');
  const vulns = e.vulnIds.map((i) => data.vulns[i]).sort((a, b) => b.riskScore - a.riskScore);
  const actions = deviceActions[idx] ?? [];
  const threats = data.threats.filter((t) => t.deviceIdx === idx);
  const incidents = data.incidents.filter((i) => i.devices.includes(idx));
  const iso = isolated.has(idx);
  const running = (k: string) => actions.some((a) => a.kind === k && a.state === 'running');
  const unsupported = isOsUnsupported(e.osKey);
  const os = OS_BY_KEY[e.osKey];
  const dp = data.servers[e.dpIdx];
  const err = e.failure ? PATCH_ERRORS_BY_CODE[e.failure.code] : null;
  const retryState = retrying[idx];

  return (
    <Drawer
      kicker={<><span>Endpoint · {e.id}</span>{iso && <Badge tone="critical" dot>Isolated</Badge>}</>}
      title={<span className="mono">{e.hostname}</span>}
      subtitle={`${e.user} · ${e.department} · ${SITES.find((s) => s.code === e.site)?.name} · ${e.criticality}`}
      onClose={closeAllOverlays}
      onBack={onBack}
      headerRight={<div className="col" style={{ alignItems: 'center', gap: 2 }}><ScoreRing value={e.riskScore} size={50} /><span className="muted" style={{ fontSize: 10 }}>RISK</span></div>}
      actions={
        <>
          <Button variant="primary" icon={<FileCode2 size={14} />} onClick={() => openModal({ kind: 'script', script: scriptForDevice(e, data.vulns) })}>Remediation script</Button>
          <Button icon={<Siren size={14} />} onClick={() => openModal({ kind: 'createIncident', preset: { title: `Investigate ${e.hostname}`, description: `Endpoint ${e.hostname} (${e.user}) risk ${e.riskScore}. ${vulns.length} vulnerabilities, patch state ${e.patchState}.`, devices: [idx], priority: e.riskScore >= 75 ? 'P2' : 'P3', category: 'Security Incident', assignmentGroup: 'SOC Tier 2' } })}>Create incident</Button>
          {iso ? (
            <Button icon={<ShieldCheck size={14} />} loading={running('release')} onClick={() => runDeviceAction(idx, 'release')}>Release isolation</Button>
          ) : (
            <Button variant="danger" icon={<ShieldOff size={14} />} loading={running('isolate')} onClick={() => runDeviceAction(idx, 'isolate')}>Isolate device</Button>
          )}
          <Button icon={<ScanLine size={14} />} loading={running('scan')} onClick={() => runDeviceAction(idx, 'scan')}>AV scan</Button>
          <Button icon={<RefreshCw size={14} />} loading={running('sync')} onClick={() => runDeviceAction(idx, 'sync')}>Policy sync</Button>
          <Button icon={<Power size={14} />} loading={running('restart')} onClick={() => runDeviceAction(idx, 'restart')}>Restart</Button>
          <span className="spacer" />
          <SimBadge>Actions simulated</SimBadge>
        </>
      }
    >
      {unsupported && <Callout tone="critical"><b>{os.name}</b> is past end of servicing ({fmtDate(os.esuEnd ?? os.eos)}). No security updates are available — upgrade to Windows 11 24H2 or enrol in ESU.</Callout>}
      {iso && <Callout tone="warning">Device is network-isolated via Defender for Endpoint (simulated). Only the Defender cloud channel is permitted.</Callout>}
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'vulns', label: 'Vulnerabilities', count: vulns.length },
          { id: 'patch', label: 'Patching' },
          { id: 'activity', label: 'Activity', count: actions.length + threats.length + incidents.length }
        ]}
      />
      {tab === 'overview' && (
        <>
          <div className="row-wrap">
            <Badge tone={e.online ? 'good' : 'neutral'} dot>{e.online ? 'Online' : `Offline · ${ago(e.lastSeen)}`}</Badge>
            <Badge tone={e.intuneCompliant ? 'good' : 'critical'}>{e.intuneCompliant ? 'Intune compliant' : 'Intune non-compliant'}</Badge>
            <Badge tone={patchTone(e.patchState)}>{e.patchState}</Badge>
            <SevBadge s={riskBand(e.riskScore)} label={`${riskBand(e.riskScore)} risk`} />
            {e.tags.map((t) => <Badge key={t} tone="neutral">{t}</Badge>)}
          </div>
          <div>
            <SectionTitle>Identity & ownership</SectionTitle>
            <KvGrid items={[
              ['Primary user', e.user], ['UPN', e.upn], ['Department', e.department], ['Criticality', e.criticality],
              ['Site', SITES.find((s) => s.code === e.site)?.name ?? e.site], ['Management', e.mgmt]
            ]} />
          </div>
          <div>
            <SectionTitle>Platform</SectionTitle>
            <KvGrid items={[
              ['Operating system', os.name], ['Build', e.build], ['End of servicing', fmtDate(os.eos)], ['Model', `${e.manufacturer} ${e.model}`],
              ['Serial', e.serial], ['Processor', e.cpu], ['Memory', `${e.ramGB} GB`], ['System disk', `${e.diskGB} GB · ${e.diskFreePct}% free`],
              ['IP address', e.ip], ['MAC', e.mac], ['Purchased', fmtDate(e.purchased)], ['Warranty', fmtDate(e.warrantyEnd)]
            ]} />
          </div>
          <div>
            <SectionTitle>Protection posture</SectionTitle>
            <KvGrid items={[
              ['Defender AV', <span className={cx(e.defender === 'Active' ? 't-good' : 't-high')}>{e.defender}</span>],
              ['Signature age', `${e.sigAgeDays} day(s)`],
              ['BitLocker', <span className={e.bitlocker ? 't-good' : 't-critical'}>{e.bitlocker ? 'Protected (XTS-AES 256)' : 'Not encrypted'}</span>],
              ['TPM', e.tpm], ['Secure Boot', e.secureBoot ? 'Enabled' : 'Disabled'], ['Installed apps', String(e.apps)]
            ]} />
          </div>
        </>
      )}
      {tab === 'vulns' && (
        vulns.length ? (
          <div>
            <SectionTitle actions={<Button size="sm" variant="violet" icon={<Bot size={13} />} onClick={() => { setAiVuln([...e.vulnIds].sort((a, b) => data.vulns[b].riskScore - data.vulns[a].riskScore)[0]); navigate('ai', { device: String(idx) }); }}>Analyse top finding</Button>}>{vulns.length} findings · sorted by Nexus Risk Score</SectionTitle>
            <div className="list">{vulns.map((v) => <VulnRow key={v.id} v={v} onClick={() => open({ kind: 'vuln', idx: data.vulns.indexOf(v) })} />)}</div>
          </div>
        ) : <EmptyState title="No open vulnerabilities" message="This endpoint has no findings in the current vulnerability catalog." icon={<ShieldCheck size={20} />} />
      )}
      {tab === 'patch' && (
        <>
          <KvGrid items={[
            ['Patch state', <span className={`t-${patchTone(e.patchState) === 'neutral' ? 'accent' : patchTone(e.patchState)}`}>{e.patchState}</span>],
            ['Last successful patch', fmtDate(e.lastPatched)],
            ['Servicing baseline', CURRENT_CU[e.osKey] ? `${CURRENT_CU[e.osKey].kb} (UBR ${CURRENT_CU[e.osKey].revision})` : 'None — unsupported'],
            ['Distribution point', dp.name],
            ['Missing updates', e.missingKbs.length ? e.missingKbs.join(', ') : 'None']
          ]} />
          {e.failure && err && (
            <div className="panel" style={{ padding: 14 }}>
              <div className="row" style={{ marginBottom: 8 }}>
                <Badge tone="critical">Deployment failed</Badge>
                <span className="mono">{e.failure.code}</span>
                <span className="muted">{err.name}</span>
                <span className="spacer" />
                <span className="muted" style={{ fontSize: 11.5 }}>{e.failure.attempts} attempt(s) · last {fmtDateTime(e.failure.at)}</span>
              </div>
              <p style={{ margin: '0 0 6px' }}>{err.meaning}</p>
              <p className="dim" style={{ margin: '0 0 12px' }}><b>Recommended fix:</b> {err.fix}</p>
              <div className="row-wrap">
                <Button variant="primary" size="sm" icon={<Wrench size={13} />} onClick={() => openModal({ kind: 'script', script: scriptForPatchFailure(e.failure!.code, e) })}>Generate fix script</Button>
                <Button size="sm" icon={<RotateCcw size={13} />} loading={retryState === 'running'} onClick={() => retryDeployments([idx])}>Retry deployment</Button>
                <Button size="sm" variant="ghost" onClick={() => open({ kind: 'drill', key: `error:${e.failure!.code}` })}>All devices with {e.failure.code}</Button>
              </div>
            </div>
          )}
          {retryState === 'succeeded' && <Callout tone="good">Retry succeeded (simulated). Update installed; device is pending reboot.</Callout>}
          {retryState === 'failed' && <Callout tone="warning">Retry failed again (simulated). Apply the error-code remediation script before retrying.</Callout>}
          {!e.failure && retryState !== 'succeeded' && e.patchState === 'Compliant' && <Callout tone="good">Device meets the October 2026 servicing baseline.</Callout>}
        </>
      )}
      {tab === 'activity' && (
        <>
          <div>
            <SectionTitle>Response actions</SectionTitle>
            {actions.length ? (
              <div className="list">
                {actions.map((a) => (
                  <div key={a.id} className="list-item">
                    <Badge tone={a.state === 'succeeded' ? 'good' : a.state === 'failed' ? 'medium' : 'accent'}>{a.state}</Badge>
                    <span style={{ flex: 1 }}>{a.detail}</span>
                    <span className="muted mono" style={{ fontSize: 11 }}>{fmtDateTime(a.at)}</span>
                  </div>
                ))}
              </div>
            ) : <div className="muted" style={{ fontSize: 12.5 }}>No response actions taken in this session.</div>}
          </div>
          <div>
            <SectionTitle>Threat detections</SectionTitle>
            {threats.length ? threats.map((t) => <ThreatRow key={t.id} t={t} host={e.hostname} onClick={() => open({ kind: 'threat', id: t.id })} />) : <div className="muted" style={{ fontSize: 12.5 }}>No detections in the last 24 hours.</div>}
          </div>
          <div>
            <SectionTitle>Linked incidents</SectionTitle>
            {incidents.length ? incidents.map((i) => <IncidentRow key={i.id} i={i} onClick={() => open({ kind: 'incident', id: i.id })} />) : <div className="muted" style={{ fontSize: 12.5 }}>Not linked to any incident.</div>}
          </div>
          <div className="muted" style={{ fontSize: 11 }}>Last inventory: {fmtDateTime(Math.min(e.lastSeen, simNow()))}</div>
        </>
      )}
    </Drawer>
  );
}
