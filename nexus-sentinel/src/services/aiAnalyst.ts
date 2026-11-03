import { CURRENT_CU, NOW, DAY, ORG, SITES } from '../data/catalog';
import type { Dataset, Vulnerability } from '../data/types';
import { fmtDate, fmtNum } from '../lib/format';
import { simNow } from '../lib/clock';
import { cvssRating, isOsUnsupported } from './scoring';
import { scriptForVulnerability, verificationScript } from './scripts';

export type AiIntent = 'explain' | 'remediate' | 'verify' | 'script' | 'exposure' | 'change' | 'prioritize' | 'unknown';

export type AiBlock =
  | { type: 'p'; text: string }
  | { type: 'h'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'steps'; items: { title: string; detail: string }[] }
  | { type: 'kv'; items: [string, string][] }
  | { type: 'code'; filename: string; code: string }
  | { type: 'callout'; tone: 'critical' | 'warning' | 'info' | 'good'; text: string };

export interface AiResponse {
  id: string;
  intent: AiIntent;
  title: string;
  blocks: AiBlock[];
  confidence: number;
  basis: string[];
  at: number;
}

export const QUICK_ACTIONS: { intent: AiIntent; label: string; prompt: string }[] = [
  { intent: 'explain', label: 'Explain the risk', prompt: 'Explain the risk this vulnerability poses to our environment.' },
  { intent: 'exposure', label: 'Map our exposure', prompt: 'Where are we exposed and which assets matter most?' },
  { intent: 'remediate', label: 'Recommend remediation', prompt: 'Recommend a remediation plan with rollout rings.' },
  { intent: 'verify', label: 'Verification steps', prompt: 'Generate verification steps to prove remediation.' },
  { intent: 'script', label: 'PowerShell remediation', prompt: 'Generate a PowerShell 5.1 remediation script.' },
  { intent: 'change', label: 'Draft change request', prompt: 'Draft a ServiceNow change request for this remediation.' }
];

export function detectIntent(text: string): AiIntent {
  const t = text.toLowerCase();
  if (/(verif|validate|prove|evidence|confirm|check)/.test(t)) return 'verify';
  if (/(script|powershell|ps1|automate|code)/.test(t)) return 'script';
  if (/(change request|chg|cab|change ticket|servicenow)/.test(t)) return 'change';
  if (/(expos|where|which (devices|assets|servers)|blast|scope|affected|site)/.test(t)) return 'exposure';
  if (/(fix|remediat|patch|mitigat|plan|rollout|deploy)/.test(t)) return 'remediate';
  if (/(priorit|rank|top|first|which vuln|most important|focus)/.test(t)) return 'prioritize';
  if (/(explain|risk|why|impact|danger|what is|tell me|summar)/.test(t)) return 'explain';
  return 'unknown';
}

function exposureContext(v: Vulnerability, d: Dataset) {
  const eps = v.affected.map((i) => d.endpoints[i]);
  const srv = v.affectedServers.map((i) => d.servers[i]);
  const bySite = new Map<string, number>();
  eps.forEach((e) => bySite.set(e.site, (bySite.get(e.site) ?? 0) + 1));
  srv.forEach((s) => bySite.set(s.site, (bySite.get(s.site) ?? 0) + 1));
  const topSites = [...bySite.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const byOs = new Map<string, number>();
  eps.forEach((e) => byOs.set(e.osName, (byOs.get(e.osName) ?? 0) + 1));
  const topOs = [...byOs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const privileged = eps.filter((e) => e.criticality !== 'Standard');
  const unsupported = eps.filter((e) => isOsUnsupported(e.osKey)).length + srv.filter((s) => isOsUnsupported(s.osKey)).length;
  const offline = eps.filter((e) => !e.online).length;
  const failing = eps.filter((e) => e.patchState === 'Failed').length;
  const roles = new Map<string, number>();
  srv.forEach((s) => roles.set(s.roleGroup, (roles.get(s.roleGroup) ?? 0) + 1));
  const relatedThreats = d.threats.filter((t) => v.affected.includes(t.deviceIdx));
  const relatedIncidents = d.incidents.filter((i) => i.cve === v.cve);
  const ageDays = Math.round((NOW - new Date(v.firstSeen + 'T00:00:00Z').getTime()) / DAY);
  const slaBreach = ageDays > v.slaDays;
  return { eps, srv, topSites, topOs, privileged, unsupported, offline, failing, roles, relatedThreats, relatedIncidents, ageDays, slaBreach };
}

const siteName = (code: string) => SITES.find((s) => s.code === code)?.name ?? code;

function explain(v: Vulnerability, d: Dataset): AiBlock[] {
  const c = exposureContext(v, d);
  const blocks: AiBlock[] = [
    { type: 'p', text: `${v.cve} is a ${cvssRating(v.cvss).toLowerCase()}-rated (CVSS ${v.cvss.toFixed(1)}) ${v.cwe} weakness in ${v.product.startsWith(v.vendor) ? v.product : `${v.vendor} ${v.product}`}. ${v.summary}` },
    {
      type: 'callout',
      tone: v.kev ? 'critical' : v.exploitPublic ? 'warning' : 'info',
      text: v.kev
        ? `Listed in the CISA Known Exploited Vulnerabilities catalog. Exploitation in the wild is confirmed; EPSS estimates a ${(v.epss * 100).toFixed(1)}% probability of exploitation activity in the next 30 days.`
        : v.exploitPublic
          ? `Public exploit code exists. EPSS ${(v.epss * 100).toFixed(1)}%. Treat as weaponisable.`
          : `No public exploit is known. EPSS ${(v.epss * 100).toFixed(1)}%. Risk is driven by exposure rather than active exploitation.`
    },
    { type: 'h', text: 'Why it matters here' },
    {
      type: 'list',
      items: [
        `${fmtNum(c.eps.length)} endpoint(s) and ${c.srv.length} server(s) are affected in ${ORG.name}.`,
        c.privileged.length ? `${c.privileged.length} affected endpoint(s) belong to privileged, executive or clinical-ops users — compromise there shortens the path to tier-0.` : 'No privileged-user endpoints are affected.',
        c.srv.length ? `Server roles in scope: ${[...c.roles.entries()].map(([r, n]) => `${r} (${n})`).join(', ')}.` : 'No servers are affected.',
        c.unsupported ? `${c.unsupported} affected asset(s) run an out-of-support OS and cannot be fixed by patching alone.` : 'All affected assets run a supported OS build.',
        c.relatedThreats.length ? `${c.relatedThreats.length} threat detection(s) in the last 24h involve affected devices — correlate before closing.` : 'No current threat detections intersect the affected devices.'
      ]
    },
    { type: 'h', text: 'Nexus Risk Score composition' },
    { type: 'kv', items: v.riskBreakdown.map((b) => [b.label, `+${b.value}`] as [string, string]).concat([['Total (0–100)', `${v.riskScore} · ${v.severity}`]]) },
    {
      type: 'p',
      text: `Business impact: ${v.vector.includes('AV:N') ? 'network-reachable exploitation means a single foothold can be leveraged laterally' : v.vector.includes('AV:L') ? 'local privilege escalation is typically chained after phishing to obtain SYSTEM and disable defences' : 'the attack requires adjacency or physical access, limiting scale but not severity for mobile devices'}. ${c.slaBreach ? `This finding has been open ${c.ageDays} days, beyond the ${v.slaDays}-day SLA for ${v.severity} severity.` : `It is within its ${v.slaDays}-day SLA (open ${c.ageDays} days).`}`
    }
  ];
  return blocks;
}

function exposure(v: Vulnerability, d: Dataset): AiBlock[] {
  const c = exposureContext(v, d);
  const highest = [...c.eps].sort((a, b) => b.riskScore - a.riskScore).slice(0, 5);
  return [
    { type: 'p', text: `Exposure for ${v.cve} spans ${fmtNum(c.eps.length + c.srv.length)} assets across ${new Set([...c.eps.map((e) => e.site), ...c.srv.map((s) => s.site)]).size} sites.` },
    { type: 'kv', items: [
      ['Top sites', c.topSites.map(([s, n]) => `${siteName(s)} ${n}`).join(' · ') || '—'],
      ['Top OS builds', c.topOs.map(([o, n]) => `${o.replace('Windows ', 'Win ').replace(' Enterprise', '')} ${n}`).join(' · ') || '—'],
      ['Offline (cannot receive fix)', `${c.offline}`],
      ['Already failing deployments', `${c.failing}`],
      ['Out-of-support assets', `${c.unsupported}`],
      ['Open incidents linked', `${c.relatedIncidents.length}`]
    ] },
    { type: 'h', text: 'Highest-risk affected endpoints' },
    { type: 'list', items: highest.map((e) => `${e.hostname} — ${e.user}, ${e.department}, risk ${e.riskScore}, ${e.patchState}${e.criticality !== 'Standard' ? `, ${e.criticality}` : ''}`) },
    ...(c.srv.length ? [{ type: 'h', text: 'Affected servers' } as AiBlock, { type: 'list', items: c.srv.slice(0, 6).map((s) => `${s.name} — ${s.role}, ${s.osName}, health ${s.health}`) } as AiBlock] : [])
  ];
}

function remediate(v: Vulnerability, d: Dataset): AiBlock[] {
  const c = exposureContext(v, d);
  const fix =
    v.fixType === 'os-cu' ? `Deploy the October 2026 cumulative updates (${[...new Set(Object.values(CURRENT_CU).map((x) => x.kb))].slice(0, 4).join(', ')} …) through the existing ConfigMgr software update groups.`
      : v.fixType === 'office' ? `Move Microsoft 365 Apps to build ${v.fixVersion} or later on Monthly Enterprise Channel and enforce a deadline.`
        : v.fixType === 'browser' ? `Ensure Google Chrome ${v.fixVersion}+ and enforce relaunch via the RelaunchNotification policy.`
          : v.fixType === 'app' ? `Upgrade ${v.product} to ${v.fixVersion}+ from the content library (${ORG.contentShare}) as a required ConfigMgr application with supersedence.`
            : v.fixType === 'secureboot' ? 'Stage the Windows UEFI CA 2023 DB update and 2023-signed boot manager, then apply DBX revocation after recovery media is refreshed.'
              : v.fixType === 'scan' ? 'Inventory log4j-core JARs, upgrade owning applications to log4j 2.17.1+, and strip JndiLookup.class where vendors have not shipped a fix.'
                : `Apply configuration hardening: ${v.fixRef}.`;
  return [
    { type: 'p', text: fix },
    { type: 'h', text: 'Phased rollout' },
    { type: 'steps', items: [
      { title: 'Ring 0 · Pilot (IT, 24h)', detail: `Target ${Math.max(5, Math.round(c.eps.length * 0.03))} IT-owned devices. Exit criteria: zero boot/app regressions, ${v.fixType === 'os-cu' ? 'UBR at baseline' : 'version at fix level'}.` },
      { title: 'Ring 1 · Privileged & exposed (48h)', detail: `${c.privileged.length} privileged endpoints plus internet-facing servers first — they carry the highest blast radius.` },
      { title: 'Ring 2 · Broad (5 days)', detail: `Remaining ${fmtNum(Math.max(0, c.eps.length - c.privileged.length))} endpoints with a ${v.severity === 'Critical' ? '72-hour' : '5-day'} deadline and maintenance window override.` },
      { title: 'Ring 3 · Critical Ops & servers', detail: `${c.srv.length} server(s) under approved change; cluster-aware updating for SQL/DFS nodes.` }
    ] },
    { type: 'h', text: 'Compensating controls until fixed' },
    { type: 'list', items: [v.mitigation, 'Raise Defender for Endpoint alert severity for techniques mapped to this CVE.', c.offline ? `Flag ${c.offline} offline device(s) for remediation on next check-in via Intune proactive remediation.` : 'All affected devices are online — no catch-up policy required.'] },
    ...(c.unsupported ? [{ type: 'callout', tone: 'warning', text: `${c.unsupported} asset(s) are on unsupported operating systems. Patching is not possible; isolate to restricted VLANs and schedule upgrade or ESU enrolment.` } as AiBlock] : []),
    ...(c.failing ? [{ type: 'callout', tone: 'info', text: `${c.failing} affected device(s) already show deployment failures. Resolve their error codes in Patch Command Center first or this campaign will stall at ~${(100 - (c.failing / Math.max(1, c.eps.length)) * 100).toFixed(0)}% success.` } as AiBlock] : [])
  ];
}

function verify(v: Vulnerability): AiBlock[] {
  const s = verificationScript(v);
  const checks: { title: string; detail: string }[] =
    v.fixType === 'os-cu' ? [
      { title: 'Build revision', detail: 'HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion UBR ≥ baseline revision for the build.' },
      { title: 'No pending reboot', detail: 'CBS RebootPending and WU RebootRequired keys absent.' },
      { title: 'ConfigMgr compliance', detail: 'Software update group compliance state = Compliant in the deployment status report.' },
      { title: 'Defender TVM', detail: `${v.cve} no longer listed for the device in Defender Vulnerability Management after next scan (≤ 24h).` }
    ] : v.fixType === 'config' ? [
      { title: 'Configuration value', detail: `${v.fixRef} set as required on every in-scope host.` },
      { title: 'Event log', detail: 'No new events indicating vulnerable connections or blocked operations post-change.' },
      { title: 'Policy enforcement', detail: 'Setting delivered by GPO/Intune so it persists through rebuilds.' }
    ] : [
      { title: 'Installed version', detail: `${v.product} version ≥ ${v.fixVersion} in both registry and binary metadata.` },
      { title: 'Running processes', detail: 'No running process still loaded from the vulnerable binary.' },
      { title: 'Defender TVM', detail: `${v.cve} cleared from software inventory after next scan.` }
    ];
  return [
    { type: 'p', text: 'Verification must be independent of the deployment tool. Use the read-only script below and attach the JSON evidence to the ServiceNow change before closure.' },
    { type: 'steps', items: checks },
    { type: 'code', filename: s.filename, code: s.code },
    { type: 'callout', tone: 'good', text: 'Exit code 0 = verified. Exit code 1 = finding still present. Collect results via ConfigMgr Run Scripts or Intune remediations output.' }
  ];
}

function script(v: Vulnerability): AiBlock[] {
  const s = scriptForVulnerability(v);
  return [
    { type: 'p', text: `${s.description} The script is idempotent, logs to %ProgramData%\\NexusSentinel\\Logs, supports -WhatIf, and returns 0 (compliant), 1 (failed), 2 (unsupported) or 3010 (restart required).` },
    { type: 'code', filename: s.filename, code: s.code },
    { type: 'callout', tone: 'warning', text: 'Review before execution. Deploy through ConfigMgr Run Scripts or an Intune remediation with SYSTEM context; test in Ring 0 first.' }
  ];
}

function change(v: Vulnerability, d: Dataset): AiBlock[] {
  const c = exposureContext(v, d);
  const start = new Date(NOW + 2 * DAY);
  return [
    { type: 'p', text: 'Draft normal change for CAB review. Values map 1:1 to ServiceNow change_request fields.' },
    { type: 'kv', items: [
      ['short_description', `Remediate ${v.cve} – ${v.title}`],
      ['type', v.severity === 'Critical' && v.kev ? 'emergency' : 'normal'],
      ['risk', v.severity === 'Critical' ? 'High' : v.severity === 'High' ? 'Moderate' : 'Low'],
      ['assignment_group', v.affectedServers.length && !v.affected.length ? 'Server Operations' : 'Endpoint Engineering'],
      ['cmdb_ci', `${fmtNum(c.eps.length)} endpoints, ${c.srv.length} servers`],
      ['start_date', fmtDate(start.getTime())],
      ['end_date', fmtDate(start.getTime() + 7 * DAY)],
      ['implementation_plan', 'Ring 0 → Ring 1 → Ring 2 → Ring 3 per Nexus Sentinel plan'],
      ['backout_plan', v.fixType === 'os-cu' ? 'wusa /uninstall /kb:<KB> /quiet /norestart via ConfigMgr; restore from snapshot for servers' : 'Revert configuration from exported backup / redeploy prior package version'],
      ['test_plan', `Verify-${v.cve}.ps1 evidence attached per device`]
    ] },
    { type: 'p', text: 'Use "Create change in ServiceNow" in the vulnerability panel to submit this draft through the simulated connector.' }
  ];
}

function prioritize(d: Dataset): AiBlock[] {
  const top = [...d.vulns].sort((a, b) => b.riskScore - a.riskScore).slice(0, 5);
  return [
    { type: 'p', text: 'Fleet-wide prioritisation by Nexus Risk Score (CVSS × exploitation × exposure × asset criticality):' },
    { type: 'steps', items: top.map((v) => ({ title: `${v.cve} · ${v.riskScore}`, detail: `${v.title}. ${v.affected.length} endpoints, ${v.affectedServers.length} servers${v.kev ? ', KEV' : ''}.` })) },
    { type: 'callout', tone: 'info', text: 'OS cumulative-update findings collapse into a single campaign: resolving deployment failures lifts compliance for most of the list at once.' }
  ];
}

export function analyze(intent: AiIntent, v: Vulnerability | null, d: Dataset, question?: string): AiResponse {
  const id = Math.random().toString(36).slice(2, 10);
  const basis = v ? [`${v.cve} catalog record`, 'Endpoint & server inventory (synthetic)', 'Threat detections (24h, simulated)', 'Nexus Risk Score model'] : ['Vulnerability catalog', 'Nexus Risk Score model'];
  if (!v || intent === 'prioritize') {
    return { id, intent: 'prioritize', title: 'Fleet prioritisation', blocks: prioritize(d), confidence: 0.86, basis, at: simNow() };
  }
  switch (intent) {
    case 'explain': return { id, intent, title: `Risk briefing · ${v.cve}`, blocks: explain(v, d), confidence: 0.91, basis, at: simNow() };
    case 'exposure': return { id, intent, title: `Exposure map · ${v.cve}`, blocks: exposure(v, d), confidence: 0.94, basis, at: simNow() };
    case 'remediate': return { id, intent, title: `Remediation plan · ${v.cve}`, blocks: remediate(v, d), confidence: 0.88, basis, at: simNow() };
    case 'verify': return { id, intent, title: `Verification · ${v.cve}`, blocks: verify(v), confidence: 0.9, basis, at: simNow() };
    case 'script': return { id, intent, title: `PowerShell remediation · ${v.cve}`, blocks: script(v), confidence: 0.87, basis, at: simNow() };
    case 'change': return { id, intent, title: `Change request draft · ${v.cve}`, blocks: change(v, d), confidence: 0.85, basis, at: simNow() };
    default:
      return {
        id,
        intent: 'unknown',
        title: 'Clarification',
        blocks: [
          { type: 'p', text: `I could not map "${(question ?? '').slice(0, 120)}" to a supported analysis. This simulated analyst handles: risk explanation, exposure mapping, remediation planning, verification steps, PowerShell generation, change drafts and fleet prioritisation.` },
          { type: 'list', items: ['"Why is this dangerous for us?"', '"Which servers are exposed?"', '"Give me a rollout plan"', '"How do I verify the fix?"', '"Write the PowerShell"'] }
        ],
        confidence: 0.4,
        basis,
        at: simNow()
      };
  }
}
