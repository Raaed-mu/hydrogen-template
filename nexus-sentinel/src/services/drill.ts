import { OS_BY_KEY, OS_LIFECYCLE, PATCH_ERRORS_BY_CODE, SITES, TACTICS } from '../data/catalog';
import type { Dataset, Endpoint } from '../data/types';
import type { DrillConfig, DrillRow } from '../store/AppStore';
import { fmtDateShort, fmtNum, fmtPct } from '../lib/format';
import { isOsUnsupported, osDaysToEos, riskBand, SEVERITY_ORDER } from './scoring';
import { simNow } from '../lib/clock';

const ep = (list: Endpoint[]): DrillRow[] => list.map((e) => ({ kind: 'endpoint', id: e.idx }));
const byRisk = (a: Endpoint, b: Endpoint) => b.riskScore - a.riskScore;
const toneOf = (s: string) => (s === 'Critical' ? 'critical' : s === 'High' ? 'high' : s === 'Medium' ? 'medium' : 'low');

export function osDisplay(key: string) {
  return OS_BY_KEY[key]?.name.replace('Windows ', 'Win ').replace(' Enterprise', '') ?? key;
}

export function buildDrill(key: string, d: Dataset): DrillConfig {
  const [kind, ...restParts] = key.split(':');
  const arg = restParts.join(':');
  const H = d.history;
  const labels = H.map((h) => h.date);
  const active = d.incidents.filter((i) => i.state !== 'Resolved');

  switch (kind) {
    case 'risk': {
      const bands = SEVERITY_ORDER.map((s) => ({ label: s, value: d.endpoints.filter((e) => riskBand(e.riskScore) === s).length, tone: toneOf(s), drill: `band:${s}` }));
      const last = H[H.length - 1].riskIndex;
      return {
        title: 'Global Risk Index',
        subtitle: 'Mean endpoint risk score (0–100) combining vulnerability exposure, OS support status, compliance and protection posture.',
        headline: { label: 'Current index', value: last.toFixed(1), tone: last > 30 ? 'high' : 'medium' },
        trend: { title: '180-day trend', labels, values: H.map((h) => h.riskIndex) },
        breakdown: { title: 'Endpoints by risk band', items: bands },
        rowsTitle: 'Highest-risk endpoints',
        rows: ep([...d.endpoints].sort(byRisk).slice(0, 60)),
        link: { label: 'Open Asset Intelligence', route: 'assets', params: { sort: 'risk' } }
      };
    }
    case 'band': {
      const list = d.endpoints.filter((e) => riskBand(e.riskScore) === arg).sort(byRisk);
      const bySite = SITES.map((s) => ({ label: s.name, value: list.filter((e) => e.site === s.code).length, drill: `site:${s.code}` })).sort((a, b) => b.value - a.value);
      return {
        title: `${arg} risk endpoints`,
        subtitle: 'Endpoints whose composite risk score falls in this band.',
        headline: { label: 'Endpoints', value: fmtNum(list.length), tone: toneOf(arg) as 'critical' },
        breakdown: { title: 'By site', items: bySite },
        rowsTitle: 'Endpoints',
        rows: ep(list),
        link: { label: 'Filter in Asset Intelligence', route: 'assets', params: { risk: arg } }
      };
    }
    case 'endpoints':
    case 'online': {
      const online = d.endpoints.filter((e) => e.online).length;
      const items = OS_LIFECYCLE.filter((o) => o.family === 'Client').map((o) => ({ label: osDisplay(o.key), value: d.endpoints.filter((e) => e.osKey === o.key).length, drill: `os:${o.key}` }));
      return {
        title: 'Managed endpoints',
        subtitle: 'Co-managed (ConfigMgr + Intune) Windows fleet. Synthetic inventory.',
        headline: { label: 'Online now', value: `${fmtNum(online)} / ${fmtNum(d.endpoints.length)}`, tone: 'accent' },
        breakdown: { title: 'By operating system', items: items.sort((a, b) => b.value - a.value) },
        rowsTitle: 'Offline endpoints (longest first)',
        rows: ep(d.endpoints.filter((e) => !e.online).sort((a, b) => a.lastSeen - b.lastSeen).slice(0, 200)),
        link: { label: 'Open Asset Intelligence', route: 'assets' }
      };
    }
    case 'os': {
      const list = d.endpoints.filter((e) => e.osKey === arg).sort(byRisk);
      const o = OS_BY_KEY[arg];
      const days = osDaysToEos(arg);
      return {
        title: o.name,
        subtitle: `End of servicing ${fmtDateShort(o.eos)}${o.esuEnd ? ` · ESU through ${fmtDateShort(o.esuEnd)}` : ''}`,
        headline: { label: days < 0 ? 'Past end of servicing' : 'Days to end of servicing', value: days < 0 ? `${-days}d ago` : `${days}d`, tone: isOsUnsupported(arg) ? 'critical' : days < 120 ? 'high' : 'good' },
        breakdown: { title: 'Patch state', items: ['Compliant', 'Pending Reboot', 'In Progress', 'Missing Updates', 'Failed', 'Unknown'].map((s) => ({ label: s, value: list.filter((e) => e.patchState === s).length })) },
        rowsTitle: 'Devices',
        rows: ep(list),
        link: { label: 'Filter in Asset Intelligence', route: 'assets', params: { os: arg } }
      };
    }
    case 'exposures':
    case 'kev': {
      const vulns = [...d.vulns].filter((v) => (kind === 'kev' ? v.kev : true)).sort((a, b) => b.riskScore - a.riskScore);
      return {
        title: kind === 'kev' ? 'Known exploited vulnerabilities' : 'Vulnerability exposures',
        subtitle: 'Exposure = one vulnerability present on one asset. Severity uses the Nexus Risk Score.',
        headline: { label: 'Critical exposures', value: fmtNum(H[H.length - 1].criticalOpen), tone: 'critical' },
        trend: { title: 'Critical exposures · 180 days', labels, values: H.map((h) => h.criticalOpen) },
        breakdown: { title: 'Exposures by severity', items: SEVERITY_ORDER.map((s) => ({ label: s, value: d.vulns.filter((v) => v.severity === s).reduce((n, v) => n + v.affected.length + v.affectedServers.length, 0), tone: toneOf(s), drill: `severity:${s}` })) },
        rowsTitle: 'Vulnerabilities',
        rows: vulns.map((v) => ({ kind: 'vuln', id: d.vulns.indexOf(v) })),
        link: { label: 'Open Vulnerability Intelligence', route: 'vulns', params: kind === 'kev' ? { kev: '1' } : {} }
      };
    }
    case 'severity': {
      const vulns = d.vulns.filter((v) => v.severity === arg).sort((a, b) => b.riskScore - a.riskScore);
      return {
        title: `${arg} vulnerabilities`,
        subtitle: `Nexus Risk Score band. Remediation SLA ${vulns[0]?.slaDays ?? '—'} days.`,
        headline: { label: 'CVEs', value: String(vulns.length), tone: toneOf(arg) as 'critical' },
        breakdown: { title: 'Affected assets per CVE', items: vulns.slice(0, 10).map((v) => ({ label: v.cve, value: v.affected.length + v.affectedServers.length, drill: `vuln:${d.vulns.indexOf(v)}` })) },
        rowsTitle: 'Vulnerabilities',
        rows: vulns.map((v) => ({ kind: 'vuln', id: d.vulns.indexOf(v) })),
        link: { label: 'Open Vulnerability Intelligence', route: 'vulns', params: { sev: arg } }
      };
    }
    case 'compliance': {
      const patchable = d.endpoints.filter((e) => !isOsUnsupported(e.osKey));
      const states = ['Compliant', 'Pending Reboot', 'In Progress', 'Missing Updates', 'Failed', 'Unknown'];
      return {
        title: 'Patch compliance',
        subtitle: 'Share of supported endpoints at the October 2026 servicing baseline. Unsupported OS builds are tracked under lifecycle risk.',
        headline: { label: 'Compliant', value: fmtPct(H[H.length - 1].compliance), tone: 'good' },
        trend: { title: 'Compliance · 180 days', labels, values: H.map((h) => h.compliance), unit: '%' },
        breakdown: { title: 'Supported endpoints by patch state', items: states.map((s) => ({ label: s, value: patchable.filter((e) => e.patchState === s).length, drill: `patch:${s}`, tone: s === 'Compliant' ? 'good' : s === 'Failed' ? 'critical' : s === 'Pending Reboot' ? 'medium' : 'high' })) },
        rowsTitle: 'Failed deployments',
        rows: ep(patchable.filter((e) => e.patchState === 'Failed').sort(byRisk)),
        link: { label: 'Open Patch Command Center', route: 'patch' }
      };
    }
    case 'patch': {
      const list = d.endpoints.filter((e) => e.patchState === arg).sort(byRisk);
      return {
        title: `Patch state · ${arg}`,
        headline: { label: 'Endpoints', value: fmtNum(list.length), tone: arg === 'Failed' ? 'critical' : arg === 'Compliant' ? 'good' : 'medium' },
        breakdown: { title: 'By site', items: SITES.map((s) => ({ label: s.name, value: list.filter((e) => e.site === s.code).length, drill: `site:${s.code}` })).sort((a, b) => b.value - a.value) },
        rowsTitle: 'Endpoints',
        rows: ep(list),
        link: { label: 'Filter in Asset Intelligence', route: 'assets', params: { patch: arg } }
      };
    }
    case 'failed':
    case 'error': {
      const list = d.endpoints.filter((e) => e.failure && (kind === 'failed' || e.failure.code === arg)).sort(byRisk);
      const codes = Object.keys(PATCH_ERRORS_BY_CODE).map((c) => ({ label: `${c} · ${PATCH_ERRORS_BY_CODE[c].name}`, value: d.endpoints.filter((e) => e.failure?.code === c).length, drill: `error:${c}` })).sort((a, b) => b.value - a.value);
      const err = kind === 'error' ? PATCH_ERRORS_BY_CODE[arg] : null;
      return {
        title: err ? `${arg} · ${err.name}` : 'Deployment failures',
        subtitle: err ? `${err.meaning} Recommended fix: ${err.fix}` : 'Endpoints whose latest required deployment ended in error.',
        headline: { label: 'Failing endpoints', value: fmtNum(list.length), tone: 'critical' },
        trend: kind === 'failed' ? { title: 'Failed deployments · 180 days', labels, values: H.map((h) => h.failedDeployments) } : undefined,
        breakdown: { title: 'By error code', items: codes },
        rowsTitle: 'Endpoints',
        rows: ep(list),
        link: { label: 'Open Patch Command Center', route: 'patch', params: err ? { code: arg } : {} }
      };
    }
    case 'incidents':
    case 'priority':
    case 'group': {
      const list = active.filter((i) => (kind === 'priority' ? i.priority === arg : kind === 'group' ? i.assignmentGroup === arg : true));
      return {
        title: kind === 'priority' ? `${arg} incidents` : kind === 'group' ? `${arg} queue` : 'Active incidents',
        subtitle: 'Incidents mirrored to ServiceNow through the simulated connector.',
        headline: { label: 'Open', value: String(list.length), tone: list.some((i) => i.priority === 'P1') ? 'critical' : 'high' },
        trend: kind === 'incidents' ? { title: 'Incidents opened per day', labels, values: H.map((h) => h.incidentsOpened) } : undefined,
        breakdown: kind === 'group'
          ? { title: 'By state', items: ['New', 'Assigned', 'In Progress', 'Contained'].map((s) => ({ label: s, value: list.filter((i) => i.state === s).length })) }
          : { title: 'By assignment group', items: d.groups.map((g) => ({ label: g, value: list.filter((i) => i.assignmentGroup === g).length, drill: `group:${g}` })).sort((a, b) => b.value - a.value) },
        rowsTitle: 'Incidents',
        rows: list.map((i) => ({ kind: 'incident', id: i.id })),
        link: { label: 'Open Incident War Room', route: 'warroom', params: kind === 'priority' ? { priority: arg } : {} }
      };
    }
    case 'mttr':
      return {
        title: 'Mean time to resolve',
        subtitle: 'Average hours from incident creation to resolution, 7-day rolling.',
        headline: { label: 'Current MTTR', value: `${H[H.length - 1].mttrHours.toFixed(1)}h`, tone: 'accent' },
        trend: { title: 'MTTR · 180 days', labels, values: H.map((h) => h.mttrHours), unit: 'h' },
        breakdown: { title: 'Open incidents by priority', items: ['P1', 'P2', 'P3', 'P4'].map((p) => ({ label: p, value: active.filter((i) => i.priority === p).length, drill: `priority:${p}` })) },
        link: { label: 'Open Incident War Room', route: 'warroom' }
      };
    case 'eos': {
      const items = OS_LIFECYCLE.map((o) => {
        const n = d.endpoints.filter((e) => e.osKey === o.key).length + d.servers.filter((s) => s.osKey === o.key).length;
        const days = osDaysToEos(o.key);
        return { label: `${osDisplay(o.key)} · ${isOsUnsupported(o.key) ? 'unsupported' : days < 0 ? 'ESU' : `${days}d`}`, value: n, tone: isOsUnsupported(o.key) ? 'critical' : days < 120 ? 'high' : 'good', drill: o.family === 'Client' ? `os:${o.key}` : `srvos:${o.key}` };
      }).filter((x) => x.value > 0 && x.tone !== 'good');
      const srv = d.servers.filter((s) => isOsUnsupported(s.osKey) || osDaysToEos(s.osKey) < 120);
      return {
        title: 'Lifecycle risk',
        subtitle: 'Assets on unsupported Windows releases or within 120 days of end of servicing.',
        headline: { label: 'At-risk assets', value: fmtNum(items.reduce((s, i) => s + i.value, 0)), tone: 'high' },
        breakdown: { title: 'By release', items },
        rowsTitle: 'Servers at lifecycle risk',
        rows: srv.map((s) => ({ kind: 'server', id: s.idx })),
        link: { label: 'Open Infrastructure Health', route: 'infra', params: { view: 'lifecycle' } }
      };
    }
    case 'srvos': {
      const list = d.servers.filter((s) => s.osKey === arg);
      return {
        title: OS_BY_KEY[arg].name,
        subtitle: `End of support ${fmtDateShort(OS_BY_KEY[arg].eos)}${OS_BY_KEY[arg].esuEnd ? ` · ESU through ${fmtDateShort(OS_BY_KEY[arg].esuEnd!)}` : ''}`,
        headline: { label: 'Servers', value: String(list.length), tone: isOsUnsupported(arg) ? 'critical' : 'high' },
        breakdown: { title: 'By role', items: [...new Set(list.map((s) => s.roleGroup))].map((r) => ({ label: r, value: list.filter((s) => s.roleGroup === r).length })) },
        rowsTitle: 'Servers',
        rows: list.map((s) => ({ kind: 'server', id: s.idx })),
        link: { label: 'Open Infrastructure Health', route: 'infra', params: { view: 'lifecycle' } }
      };
    }
    case 'site': {
      const s = SITES.find((x) => x.code === arg)!;
      const list = d.endpoints.filter((e) => e.site === arg).sort(byRisk);
      const srv = d.servers.filter((x) => x.site === arg);
      return {
        title: `${s.name} (${s.code})`,
        subtitle: `${s.region} · ${list.length} endpoints · ${srv.length} servers`,
        headline: { label: 'Mean risk', value: (list.reduce((n, e) => n + e.riskScore, 0) / Math.max(1, list.length)).toFixed(1), tone: 'accent' },
        breakdown: { title: 'Endpoints by risk band', items: SEVERITY_ORDER.map((b) => ({ label: b, value: list.filter((e) => riskBand(e.riskScore) === b).length, tone: toneOf(b) })) },
        rowsTitle: 'Servers & highest-risk endpoints',
        rows: [...srv.map((x) => ({ kind: 'server', id: x.idx }) as DrillRow), ...ep(list.slice(0, 100))],
        link: { label: 'Filter in Asset Intelligence', route: 'assets', params: { site: arg } }
      };
    }
    case 'dp':
    case 'health': {
      const list = d.servers.filter((s) => (kind === 'dp' ? s.roleGroup === 'Distribution Point' : s.health === arg));
      return {
        title: kind === 'dp' ? 'Distribution point health' : `Servers · ${arg}`,
        subtitle: kind === 'dp' ? '80 ConfigMgr distribution points across 12 sites.' : undefined,
        headline: { label: kind === 'dp' ? 'Healthy DPs' : 'Servers', value: kind === 'dp' ? `${list.filter((s) => s.health === 'Healthy').length}/${list.length}` : String(list.length), tone: 'accent' },
        breakdown: { title: 'By health', items: ['Healthy', 'Degraded', 'Critical', 'Offline'].map((h) => ({ label: h, value: list.filter((s) => s.health === h).length, tone: h === 'Healthy' ? 'good' : h === 'Degraded' ? 'medium' : 'critical', drill: kind === 'dp' ? undefined : `health:${h}` })) },
        rowsTitle: 'Servers',
        rows: list.sort((a, b) => ['Offline', 'Critical', 'Degraded', 'Healthy'].indexOf(a.health) - ['Offline', 'Critical', 'Degraded', 'Healthy'].indexOf(b.health)).map((s) => ({ kind: 'server', id: s.idx })),
        link: { label: 'Open Infrastructure Health', route: 'infra', params: kind === 'dp' ? { role: 'Distribution Point' } : { health: arg } }
      };
    }
    case 'threats':
    case 'tactic': {
      const list = d.threats.filter((t) => (kind === 'tactic' ? t.tactic === arg : true));
      return {
        title: kind === 'tactic' ? `Tactic · ${arg}` : 'Threat detections (24h)',
        subtitle: 'Simulated telemetry modelled on Microsoft Defender XDR and Sentinel alert schemas.',
        headline: { label: 'Detections', value: fmtNum(list.length), tone: 'critical' },
        trend: kind === 'threats' ? { title: 'Daily detections · 180 days', labels, values: H.map((h) => h.threats) } : undefined,
        breakdown: kind === 'threats'
          ? { title: 'By tactic', items: TACTICS.map((t) => ({ label: t, value: list.filter((x) => x.tactic === t).length, drill: `tactic:${t}` })).sort((a, b) => b.value - a.value) }
          : { title: 'By technique', items: [...new Set(list.map((t) => `${t.technique} ${t.techniqueName}`))].map((t) => ({ label: t, value: list.filter((x) => `${x.technique} ${x.techniqueName}` === t).length })) },
        rowsTitle: 'Detections',
        rows: list.map((t) => ({ kind: 'threat', id: t.id })),
        link: { label: 'Open Cyber Threat Radar', route: 'threats', params: kind === 'tactic' ? { tactic: arg } : {} }
      };
    }
    case 'day': {
      const h = H.find((x) => x.date === arg) ?? H[H.length - 1];
      return {
        title: `Daily snapshot · ${fmtDateShort(h.date)}`,
        subtitle: 'Historical posture metrics recorded for this day (synthetic history).',
        headline: { label: 'Risk index', value: h.riskIndex.toFixed(1), tone: 'accent' },
        breakdown: { title: 'Metrics', items: [
          { label: 'Critical exposures', value: h.criticalOpen, tone: 'critical' },
          { label: 'High exposures', value: h.highOpen, tone: 'high' },
          { label: 'Threat detections', value: h.threats },
          { label: 'Failed deployments', value: h.failedDeployments, tone: 'medium' },
          { label: 'Incidents opened', value: h.incidentsOpened },
          { label: 'Incidents closed', value: h.incidentsClosed, tone: 'good' }
        ] },
        trend: { title: 'Patch compliance around this date', labels: labels.slice(Math.max(0, labels.indexOf(h.date) - 20), labels.indexOf(h.date) + 21), values: H.slice(Math.max(0, labels.indexOf(h.date) - 20), labels.indexOf(h.date) + 21).map((x) => x.compliance), unit: '%' }
      };
    }
    case 'deployment': {
      const dep = d.deployments.find((x) => x.id === arg)!;
      const failing = d.endpoints.filter((e) => e.failure && e.failure.kb === dep.kb).sort(byRisk);
      return {
        title: dep.name,
        subtitle: `${dep.ring} · ${dep.collection} · available ${fmtDateShort(dep.available)} · deadline ${fmtDateShort(dep.deadline)}`,
        headline: { label: 'Success rate', value: fmtPct((dep.succeeded / Math.max(1, dep.target)) * 100), tone: dep.failed / Math.max(1, dep.target) > 0.04 ? 'high' : 'good' },
        breakdown: { title: 'Deployment status', items: [
          { label: 'Succeeded', value: dep.succeeded, tone: 'good' },
          { label: 'In progress', value: dep.inProgress, tone: 'low' },
          { label: 'Pending reboot', value: dep.pendingReboot, tone: 'medium' },
          { label: 'Failed', value: dep.failed, tone: 'critical', drill: 'failed' },
          { label: 'Not started / unknown', value: dep.notStarted }
        ] },
        rowsTitle: `Devices failing ${dep.kb}`,
        rows: ep(failing),
        link: { label: 'Open Patch Command Center', route: 'patch' }
      };
    }
    case 'unencrypted': {
      const list = d.endpoints.filter((e) => !e.bitlocker).sort(byRisk);
      return { title: 'Unencrypted endpoints', subtitle: 'BitLocker not protecting the OS volume.', headline: { label: 'Endpoints', value: String(list.length), tone: 'high' }, rowsTitle: 'Endpoints', rows: ep(list), link: { label: 'Filter in Asset Intelligence', route: 'assets', params: { flag: 'unencrypted' } } };
    }
    case 'defender': {
      const list = d.endpoints.filter((e) => e.defender !== 'Active').sort(byRisk);
      return {
        title: 'Defender protection gaps',
        headline: { label: 'Endpoints', value: String(list.length), tone: 'high' },
        breakdown: { title: 'By state', items: ['Outdated Signatures', 'Passive', 'Disabled'].map((s) => ({ label: s, value: list.filter((e) => e.defender === s).length })) },
        rowsTitle: 'Endpoints',
        rows: ep(list),
        link: { label: 'Filter in Asset Intelligence', route: 'assets', params: { flag: 'defender' } }
      };
    }
    case 'warranty': {
      const now = simNow();
      const list = d.endpoints.filter((e) => new Date(e.warrantyEnd).getTime() < now);
      return {
        title: 'Out-of-warranty hardware',
        headline: { label: 'Devices', value: fmtNum(list.length), tone: 'medium' },
        breakdown: { title: 'By model', items: [...new Set(list.map((e) => e.model))].map((m) => ({ label: m, value: list.filter((e) => e.model === m).length })).sort((a, b) => b.value - a.value) },
        rowsTitle: 'Devices',
        rows: ep(list.slice(0, 300)),
        link: { label: 'Filter in Asset Intelligence', route: 'assets', params: { flag: 'warranty' } }
      };
    }
    default:
      return { title: 'Drill-down unavailable', subtitle: `No drill-down is registered for "${key}".` };
  }
}
