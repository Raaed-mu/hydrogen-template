import { NOW, DAY, OS_BY_KEY } from '../data/catalog';
import type { Endpoint, Severity, Vulnerability } from '../data/types';

export const SEVERITY_ORDER: Severity[] = ['Critical', 'High', 'Medium', 'Low'];
export const SLA_DAYS: Record<Severity, number> = { Critical: 7, High: 14, Medium: 30, Low: 90 };

export function cvssRating(cvss: number): Severity | 'None' {
  if (cvss >= 9) return 'Critical';
  if (cvss >= 7) return 'High';
  if (cvss >= 4) return 'Medium';
  if (cvss > 0) return 'Low';
  return 'None';
}

export function bandFromScore(score: number): Severity {
  if (score >= 80) return 'Critical';
  if (score >= 65) return 'High';
  if (score >= 45) return 'Medium';
  return 'Low';
}

export interface VulnScoreInput {
  cvss: number;
  epss: number;
  kev: boolean;
  exploitPublic: boolean;
  affected: number;
  affectedServers: number;
  privileged: number;
  ageDays: number;
}

export function scoreVulnerability(i: VulnScoreInput) {
  const base = Math.max(0, (i.cvss - 4) * 9);
  const exploit = i.kev ? 20 : i.exploitPublic ? 9 : 0;
  const epss = Math.min(12, i.epss * 14);
  const exposure = Math.min(8, Math.log10(i.affected + i.affectedServers * 8 + 1) * 2.8);
  const crit = Math.min(5, (i.affectedServers > 0 ? 2.5 : 0) + (i.privileged > 0 ? 2.5 : 0));
  const age = Math.min(3, i.ageDays / 150);
  const raw = base + exploit + epss + exposure + crit + age;
  const score = Math.round(Math.min(100, Math.max(0, raw)));
  return {
    score,
    breakdown: [
      { label: 'CVSS base ((CVSS−4)×9)', value: +base.toFixed(1) },
      { label: i.kev ? 'Known exploited (CISA KEV)' : i.exploitPublic ? 'Public exploit available' : 'No known exploit', value: exploit },
      { label: 'EPSS probability', value: +epss.toFixed(1) },
      { label: 'Environmental exposure', value: +exposure.toFixed(1) },
      { label: 'Asset criticality', value: crit },
      { label: 'Exposure age', value: +age.toFixed(1) }
    ]
  };
}

export function isOsUnsupported(osKey: string, now = NOW) {
  const os = OS_BY_KEY[osKey];
  if (!os) return false;
  const end = new Date((os.esuEnd ?? os.eos) + 'T00:00:00Z').getTime();
  return end < now;
}

export function osDaysToEos(osKey: string, now = NOW) {
  const os = OS_BY_KEY[osKey];
  return Math.round((new Date(os.eos + 'T00:00:00Z').getTime() - now) / DAY);
}

export function scoreEndpoint(e: Endpoint, vulns: Vulnerability[]) {
  let raw = 0;
  for (const id of e.vulnIds) {
    const v = vulns[id];
    raw += Math.pow(v.riskScore / 100, 2.2) * 14;
  }
  if (isOsUnsupported(e.osKey)) raw += 22;
  if (!e.intuneCompliant) raw += 7;
  if (e.defender === 'Outdated Signatures') raw += 9;
  if (e.defender === 'Disabled') raw += 24;
  if (e.defender === 'Passive') raw += 6;
  if (!e.bitlocker) raw += 10;
  if (!e.secureBoot) raw += 5;
  if (e.failure) raw += 4;
  if (e.criticality === 'Privileged' || e.criticality === 'Executive') raw *= 1.18;
  return Math.round(100 * (1 - Math.exp(-raw / 38)));
}

export function riskBand(score: number): Severity {
  if (score >= 75) return 'Critical';
  if (score >= 50) return 'High';
  if (score >= 25) return 'Medium';
  return 'Low';
}
