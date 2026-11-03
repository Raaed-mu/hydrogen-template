import {
  ANALYSTS_SEED, ASSIGNMENT_GROUPS, CURRENT_CU, CVE_SEEDS, DAY, DEPARTMENTS, DETECTION_SOURCES, FIRST_NAMES, HARDWARE, HOUR,
  LAST_NAMES, MITRE, NOW, ORG, OS_BY_KEY, OS_MIX, PATCH_ERRORS, SITES, SITE_WEIGHTS, THREAT_DESCRIPTIONS
} from './catalog';
import type {
  Analyst, DailyPoint, Dataset, Deployment, DeviceType, Endpoint, Incident, IncidentState, PatchState, Priority, Server,
  ThreatEvent, TimelineEntry, Vulnerability
} from './types';
import { alnum, between, clamp, digits, gaussian, hex, intBetween, mulberry32, pick, weighted, type Rng } from '../lib/rng';
import { SLA_DAYS, bandFromScore, isOsUnsupported, scoreEndpoint, scoreVulnerability } from '../services/scoring';

const TYPE_CODE: Record<DeviceType, string> = { Laptop: 'LT', Desktop: 'DT', VDI: 'VD', Kiosk: 'KS', Workstation: 'WS' };

function sitePicker(r: Rng) {
  return weighted(r, Object.entries(SITE_WEIGHTS) as [string, number][]);
}

function serialFor(r: Rng, mfr: string) {
  if (mfr === 'Dell') return alnum(r, 7);
  if (mfr === 'Lenovo') return 'PF' + alnum(r, 6);
  if (mfr === 'HP') return '5CG' + digits(r, 3) + alnum(r, 4);
  if (mfr === 'Microsoft') return digits(r, 12);
  return 'VMware-' + hex(r, 8);
}

function smoothSeries(r: Rng, n: number, base: number, vol: number, min: number, max: number) {
  const out: number[] = [];
  let v = base;
  for (let i = 0; i < n; i++) {
    v = clamp(v + gaussian(r, (base - v) * 0.15, vol), min, max);
    out.push(+v.toFixed(1));
  }
  return out;
}

function buildServers(r: Rng): Server[] {
  const servers: Server[] = [];
  const dpCount: Record<string, number> = {};
  SITES.forEach((s) => (dpCount[s.code] = 4));
  let remaining = 80 - SITES.length * 4;
  while (remaining > 0) {
    dpCount[sitePicker(r)]++;
    remaining--;
  }
  const push = (partial: Omit<Server, 'idx' | 'id' | 'cpuHistory' | 'memHistory' | 'latencyHistory' | 'vulnIds' | 'alerts' | 'cpu' | 'mem' | 'disk' | 'health' | 'netMbps' | 'uptimeDays' | 'pendingReboot' | 'esuEnrolled'> & { load?: number }) => {
    const idx = servers.length;
    const load = partial.load ?? between(r, 0.2, 0.6);
    const cpuHistory = smoothSeries(r, 48, load * 100, 6, 2, 99);
    const memHistory = smoothSeries(r, 48, clamp(load * 100 + 18, 20, 92), 3, 10, 99);
    const latencyHistory = smoothSeries(r, 48, between(r, 2, 14), 2, 0.5, 120);
    const disk = clamp(gaussian(r, 64, 14), 18, 98);
    const server: Server = {
      ...partial,
      idx,
      id: `SRV-${String(idx + 1).padStart(4, '0')}`,
      cpu: cpuHistory[cpuHistory.length - 1],
      mem: memHistory[memHistory.length - 1],
      disk: +disk.toFixed(1),
      netMbps: Math.round(between(r, 40, 900)),
      health: 'Healthy',
      uptimeDays: intBetween(r, 1, 62),
      pendingReboot: r() < 0.12,
      esuEnrolled: partial.osKey === 'ws2012r2' ? r() < 0.6 : false,
      cpuHistory,
      memHistory,
      latencyHistory,
      vulnIds: [],
      alerts: []
    };
    servers.push(server);
    return server;
  };

  const dpOs: [string, number][] = [['ws2012r2', 6], ['ws2016', 24], ['ws2019', 30], ['ws2022', 18], ['ws2025', 2]];
  for (const site of SITES) {
    for (let i = 1; i <= dpCount[site.code]; i++) {
      const total = intBetween(r, 410, 438);
      const failedN = r() < 0.18 ? intBetween(r, 1, 6) : 0;
      const pending = r() < 0.15 ? intBetween(r, 1, 9) : 0;
      const failedPackages = Array.from({ length: failedN }, () => ({
        id: `${ORG.sccmSite}00${hex(r, 3).toUpperCase()}`,
        name: pick(r, ['2026-10 Windows 11 24H2 CU', 'Microsoft 365 Apps 2409', 'Win11 25H2 Feature Update', 'Adobe Acrobat 25.001', 'Drivers - Dell Latitude 7450', 'Boot Image (x64) 10.0.26100', 'Defender Platform 4.18.25090', 'Teams Machine-Wide Installer']),
        error: pick(r, ['0x80070002 - content source not found', '0x80004005 - hash mismatch', '0x80070070 - insufficient disk space', '0x800706BA - RPC server unavailable', '0x80070005 - access denied on content library'])
      }));
      push({
        name: `${ORG.sccmSite}-DP-${site.code}-${String(i).padStart(2, '0')}`,
        role: i === 1 ? 'Distribution Point (PXE, Pull DP source)' : 'Distribution Point',
        roleGroup: 'Distribution Point',
        site: site.code,
        osKey: weighted(r, dpOs),
        osName: '',
        ip: `10.${10 + SITES.indexOf(site)}.4.${10 + i}`,
        cpuCores: pick(r, [4, 8, 8]),
        memGB: pick(r, [16, 16, 32]),
        diskTotalTB: pick(r, [2, 4, 4, 6]),
        owner: 'Endpoint Engineering',
        load: between(r, 0.12, 0.55),
        dp: {
          packagesTotal: total,
          packagesInstalled: total - failedN - pending,
          packagesFailed: failedN,
          pxe: i === 1,
          boundaryGroup: `BG-${site.code}-${i === 1 ? 'Primary' : 'Floor' + i}`,
          clients: 0,
          lastValidation: NOW - intBetween(r, 1, 9) * DAY - intBetween(r, 0, 23) * HOUR,
          throughputMbps: Math.round(between(r, 120, 940)),
          failedPackages
        }
      });
    }
  }

  const infra: [Server['roleGroup'], string, string, number, string][] = [];
  for (const site of SITES) {
    const dcs = site.code === 'NYC' || site.code === 'LON' ? 3 : site.code === 'DXB' || site.code === 'DEN' ? 1 : 2;
    for (let i = 1; i <= dcs; i++) infra.push(['Domain Controller', `${ORG.sccmSite}-DC-${site.code}-${String(i).padStart(2, '0')}`, 'Active Directory Domain Services, DNS', 0, site.code]);
  }
  infra.push(['ConfigMgr Site', 'AUR-CM-PS01', 'ConfigMgr Primary Site Server', 0, 'NYC']);
  infra.push(['ConfigMgr Site', 'AUR-CM-SUP01', 'Software Update Point (WSUS)', 0, 'NYC']);
  infra.push(['ConfigMgr Site', 'AUR-CM-SUP02', 'Software Update Point (WSUS)', 0, 'LON']);
  infra.push(['ConfigMgr Site', 'AUR-CM-MP01', 'Management Point', 0, 'NYC']);
  infra.push(['ConfigMgr Site', 'AUR-CM-MP02', 'Management Point', 0, 'LON']);
  infra.push(['ConfigMgr Site', 'AUR-CM-CMG01', 'Cloud Management Gateway Connector', 0, 'NYC']);
  ['NYC', 'NYC', 'NYC', 'CHI', 'LON', 'LON', 'FRA', 'SIN'].forEach((s, i) => infra.push(['SQL', `AUR-SQL-${s}-${String(i + 1).padStart(2, '0')}`, i === 0 ? 'SQL Server 2022 (ConfigMgr DB)' : 'SQL Server 2019 Always On node', 0, s]));
  ['NYC', 'NYC', 'CHI', 'DAL', 'ATL', 'LON', 'FRA', 'SIN', 'SYD', 'TOR'].forEach((s, i) => infra.push(['File', `AUR-FS-${s}-${String(i + 1).padStart(2, '0')}`, 'File Services / DFS-R', 0, s]));
  ['ERP App Tier', 'ERP App Tier', 'Treasury Gateway', 'HR Payroll', 'Print Services', 'Print Services', 'PKI Issuing CA', 'PKI Issuing CA', 'Entra Connect Sync', 'AD FS', 'AD FS', 'Legacy Reporting (SSRS)', 'Clinical-Ops Middleware', 'RD Licensing'].forEach((role, i) =>
    infra.push(['Application', `AUR-APP-${String(i + 1).padStart(2, '0')}`, role, 0, pick(r, ['NYC', 'NYC', 'CHI', 'LON', 'FRA', 'SIN'])])
  );
  infra.push(['Messaging', 'AUR-EXH-01', 'Exchange Hybrid Management', 0, 'NYC']);
  infra.push(['Messaging', 'AUR-EXH-02', 'Exchange Hybrid Management', 0, 'LON']);
  ['NYC', 'NYC', 'LON', 'LON', 'SIN', 'DAL'].forEach((s, i) => infra.push(['RDS', `AUR-RDS-${s}-${String(i + 1).padStart(2, '0')}`, 'Remote Desktop Session Host', 0, s]));

  const infraOs = (role: string, name: string): string => {
    if (name === 'AUR-APP-12' || name === 'AUR-APP-13' || name === 'AUR-APP-05') return 'ws2012r2';
    if (role === 'Domain Controller') return weighted(r, [['ws2016', 5], ['ws2019', 6], ['ws2022', 9], ['ws2012r2', 1]]);
    if (role === 'ConfigMgr Site') return weighted(r, [['ws2022', 7], ['ws2019', 3]]);
    return weighted(r, [['ws2012r2', 1.5], ['ws2016', 4], ['ws2019', 5], ['ws2022', 5], ['ws2025', 1]]);
  };
  for (const [group, name, role, , site] of infra) {
    push({
      name, role, roleGroup: group, site, osKey: infraOs(group, name), osName: '',
      ip: `10.${10 + SITES.findIndex((s) => s.code === site)}.2.${intBetween(r, 10, 250)}`,
      cpuCores: group === 'SQL' ? 16 : pick(r, [4, 8, 8, 16]),
      memGB: group === 'SQL' ? 128 : pick(r, [16, 32, 32, 64]),
      diskTotalTB: group === 'File' ? pick(r, [8, 12, 16]) : group === 'SQL' ? 4 : 1,
      owner: group === 'Domain Controller' ? 'Identity & Access' : group === 'ConfigMgr Site' ? 'Endpoint Engineering' : 'Server Operations',
      load: group === 'SQL' ? between(r, 0.45, 0.75) : undefined
    });
  }

  for (const s of servers) {
    s.osName = OS_BY_KEY[s.osKey].name;
    if (r() < 0.06) {
      s.cpuHistory = s.cpuHistory.map((v, i) => (i > 36 ? clamp(v + 40 + r() * 10, 0, 99) : v));
      s.cpu = s.cpuHistory[47];
    }
    if (r() < 0.05) s.disk = +between(r, 91, 98).toFixed(1);
  }
  const offline = servers.filter((s) => s.roleGroup === 'Distribution Point').slice(0).sort(() => r() - 0.5).slice(0, 2);
  offline.forEach((s) => (s.health = 'Offline'));
  return servers;
}

function finalizeServerHealth(servers: Server[]) {
  for (const s of servers) {
    const alerts: string[] = [];
    if (s.health === 'Offline') alerts.push('Heartbeat lost — no response for 47 minutes');
    if (s.cpu > 85) alerts.push(`Sustained CPU ${s.cpu.toFixed(0)}% over 15 minutes`);
    if (s.mem > 90) alerts.push(`Memory pressure ${s.mem.toFixed(0)}%`);
    if (s.disk > 90) alerts.push(`Volume D: ${s.disk.toFixed(0)}% used`);
    if (s.dp && s.dp.packagesFailed > 0) alerts.push(`${s.dp.packagesFailed} package(s) failed distribution`);
    if (isOsUnsupported(s.osKey)) alerts.push(s.esuEnrolled ? 'ESU coverage ended Oct 13, 2026' : 'Operating system out of support');
    if (s.pendingReboot) alerts.push('Pending reboot after servicing');
    s.alerts = alerts;
    if (s.health === 'Offline') continue;
    const crit = s.cpu > 92 || s.disk > 95 || (s.dp?.packagesFailed ?? 0) >= 5;
    const deg = s.cpu > 80 || s.mem > 88 || s.disk > 88 || (s.dp?.packagesFailed ?? 0) > 0 || s.pendingReboot;
    s.health = crit ? 'Critical' : deg ? 'Degraded' : 'Healthy';
  }
}

function buildEndpoints(r: Rng, servers: Server[]): { endpoints: Endpoint[]; lag: number[] } {
  const endpoints: Endpoint[] = [];
  const lag: number[] = [];
  const usedNames = new Set<string>();
  const dpsBySite: Record<string, number[]> = {};
  servers.forEach((s) => {
    if (s.roleGroup === 'Distribution Point') (dpsBySite[s.site] ??= []).push(s.idx);
  });
  const hwWeights = HARDWARE.map((h, i) => [i, h.weight] as [number, number]);

  for (let i = 0; i < 7000; i++) {
    const site = sitePicker(r);
    const siteIdx = SITES.findIndex((s) => s.code === site);
    const hw = HARDWARE[weighted(r, hwWeights)];
    const type: DeviceType = hw.manufacturer === 'VMware' ? 'VDI' : hw.type;
    let osKey = weighted(r, OS_MIX);
    if (type === 'Kiosk') osKey = r() < 0.7 ? 'w10-ltsc21' : 'w11-24h2';
    if (hw.year <= 2020 && osKey.startsWith('w11') && r() < 0.65) osKey = r() < 0.75 ? 'w10-22h2-esu' : 'w10-22h2';
    let name = '';
    do name = `AUR-${site}-${TYPE_CODE[type]}-${digits(r, 5)}`; while (usedNames.has(name));
    usedNames.add(name);
    const first = pick(r, FIRST_NAMES);
    const last = pick(r, LAST_NAMES);
    const dept = pick(r, DEPARTMENTS);
    const crit: Endpoint['criticality'] =
      dept === 'Executive Office' ? 'Executive' : dept === 'IT Operations' || dept === 'Security' ? (r() < 0.6 ? 'Privileged' : 'Standard') : dept === 'Operations' && r() < 0.15 ? 'Clinical-Ops' : 'Standard';
    const online = r() < 0.885;
    const lastSeen = online ? NOW - intBetween(r, 0, 14) * 60000 : NOW - Math.round(Math.pow(r(), 2.2) * 60 * 24 * 26 + 20) * 60000;
    const purchaseYear = hw.year + (r() < 0.5 ? 0 : 1);
    const purchased = new Date(Date.UTC(Math.min(purchaseYear, 2026), intBetween(r, 0, 11), intBetween(r, 1, 28)));
    const warranty = new Date(purchased.getTime() + (hw.type === 'Laptop' ? 3 : 4) * 365 * DAY);
    const l = clamp(Math.pow(r(), 4) + (online ? 0 : 0.14) + (hw.year <= 2020 ? 0.08 : 0), 0, 1);
    lag.push(l);
    const dpList = dpsBySite[site];
    const ram = pick(r, hw.ram);
    const eosNoPatch = isOsUnsupported(osKey);
    const defender = weighted(r, [['Active', 0.93], ['Outdated Signatures', online ? 0.04 : 0.2], ['Passive', 0.02], ['Disabled', 0.006]] as [Endpoint['defender'], number][]);
    const e: Endpoint = {
      idx: i,
      id: `EP-${String(i + 1).padStart(5, '0')}`,
      hostname: name,
      type,
      osKey,
      osName: OS_BY_KEY[osKey].name,
      build: '',
      manufacturer: hw.manufacturer,
      model: hw.model,
      serial: serialFor(r, hw.manufacturer),
      user: type === 'Kiosk' ? `Kiosk ${site}` : `${first} ${last}`,
      upn: type === 'Kiosk' ? `kiosk.${site.toLowerCase()}@${ORG.tenant}` : `${first}.${last}@${ORG.tenant}`.toLowerCase(),
      department: type === 'Kiosk' ? 'Facilities' : dept,
      site,
      ip: `10.${10 + siteIdx}.${intBetween(r, 16, 120)}.${intBetween(r, 2, 254)}`,
      mac: Array.from({ length: 6 }, () => hex(r, 2).toUpperCase()).join(':'),
      online,
      lastSeen,
      mgmt: weighted(r, [['Co-managed', 0.72], ['Intune', 0.2], ['ConfigMgr', 0.08]]),
      intuneCompliant: true,
      bitlocker: r() > (type === 'VDI' ? 1 : 0.028),
      tpm: hw.manufacturer === 'VMware' ? 'vTPM 2.0' : 'TPM 2.0',
      secureBoot: r() > 0.035,
      defender,
      sigAgeDays: defender === 'Outdated Signatures' ? intBetween(r, 4, 30) : intBetween(r, 0, 1),
      cpu: hw.cpu,
      ramGB: ram,
      diskGB: pick(r, hw.type === 'Workstation' ? [1024, 2048] : [256, 512, 512]),
      diskFreePct: +clamp(gaussian(r, 48, 18), 2, 92).toFixed(0),
      purchased: purchased.toISOString().slice(0, 10),
      warrantyEnd: warranty.toISOString().slice(0, 10),
      dpIdx: pick(r, dpList),
      vulnIds: [],
      missingKbs: [],
      patchState: 'Compliant',
      lastPatched: NOW - intBetween(r, 6, 22) * DAY,
      riskScore: 0,
      criticality: crit,
      apps: intBetween(r, 38, 140),
      tags: []
    };
    const cu = CURRENT_CU[osKey];
    const rev = cu ? cu.revision - (l > 0.55 ? intBetween(r, 400, 1200) : 0) : intBetween(r, 4000, 5200);
    e.build = `10.0.${OS_BY_KEY[osKey].build}.${Math.max(1, rev)}`;

    let ps: PatchState = 'Compliant';
    if (eosNoPatch) ps = 'Missing Updates';
    else if (!online && lastSeen < NOW - 14 * DAY) ps = 'Unknown';
    else if (l > 0.55) {
      ps = weighted(r, [['Failed', 0.34], ['Missing Updates', 0.26], ['Pending Reboot', 0.26], ['In Progress', 0.14]] as [PatchState, number][]);
    } else if (l > 0.38 && r() < 0.3) ps = 'Pending Reboot';
    e.patchState = ps;
    if (ps !== 'Compliant') e.lastPatched = NOW - intBetween(r, 34, 120) * DAY;
    if (ps === 'Failed' || ps === 'Missing Updates' || ps === 'In Progress' || ps === 'Unknown') {
      if (cu) e.missingKbs.push(cu.kb);
      if (r() < 0.55) e.missingKbs.push('KB5070302');
      if (r() < 0.35) e.missingKbs.push('KB4052623');
    } else if (ps === 'Pending Reboot' && cu) e.missingKbs.push(cu.kb);
    if (ps === 'Failed') {
      const err = weighted(r, PATCH_ERRORS.map((p, k) => [p, [0.22, 0.14, 0.12, 0.14, 0.1, 0.08, 0.12, 0.08][k]] as [typeof p, number]));
      e.failure = {
        code: err.code,
        kb: err.code === '0x80070643' ? 'KB5070250' : cu?.kb ?? 'KB5070302',
        at: NOW - intBetween(r, 1, 96) * HOUR,
        attempts: intBetween(r, 1, 6)
      };
      if (err.code === '0x80070070') e.diskFreePct = intBetween(r, 1, 4);
    }
    e.intuneCompliant = !(ps === 'Failed' || eosNoPatch || defender !== 'Active' || !e.bitlocker) || r() < 0.15;
    if (eosNoPatch) e.tags.push('Unsupported OS');
    if (osKey === 'w11-23h2') e.tags.push('EoS Nov 10, 2026');
    if (!e.bitlocker) e.tags.push('Unencrypted');
    if (crit !== 'Standard') e.tags.push(crit);
    if (new Date(e.warrantyEnd).getTime() < NOW) e.tags.push('Out of warranty');
    endpoints.push(e);
  }
  return { endpoints, lag };
}

function buildVulns(r: Rng, endpoints: Endpoint[], lag: number[], servers: Server[]): Vulnerability[] {
  const vulns: Vulnerability[] = [];
  CVE_SEEDS.forEach((seed, vi) => {
    const applies = new Set(seed.appliesTo);
    const affected: number[] = [];
    if (seed.prevalence > 0) {
      for (const e of endpoints) {
        if (!applies.has(e.osKey)) continue;
        const unsupported = isOsUnsupported(e.osKey);
        let p = seed.prevalence;
        if (seed.fixType === 'os-cu') {
          p *= e.patchState === 'Compliant' ? 0.012 : e.patchState === 'Pending Reboot' ? 1.2 : 3;
          if (unsupported) p = Math.max(p, 0.36);
        } else if (seed.fixType === 'office' || seed.fixType === 'browser') {
          p *= 0.5 + lag[e.idx] * 3;
        } else if (seed.fixType === 'secureboot') {
          p *= e.secureBoot ? 1 : 0.2;
        }
        if (r() < clamp(p, 0, 0.95)) affected.push(e.idx);
      }
    }
    const affectedServers: number[] = [];
    if (seed.serverPrevalence > 0) {
      for (const s of servers) {
        if (!applies.has(s.osKey)) continue;
        let p = seed.serverPrevalence;
        if (seed.cve === 'CVE-2021-34527' && s.roleGroup === 'Domain Controller') p = 0.35;
        if (seed.cve === 'CVE-2020-1472' && s.roleGroup !== 'Domain Controller') p = 0;
        if (seed.cve === 'CVE-2020-1472' && s.roleGroup === 'Domain Controller') p = 0.6;
        if (seed.cve === 'CVE-2024-38077' && s.role !== 'RD Licensing' && s.roleGroup !== 'RDS') p = 0.01;
        if (seed.cve === 'CVE-2024-38077' && (s.role === 'RD Licensing' || s.roleGroup === 'RDS')) p = 0.7;
        if (seed.cve === 'CVE-2023-44487' && s.roleGroup === 'Distribution Point') p = 0.22;
        if (isOsUnsupported(s.osKey) && seed.fixType === 'os-cu') p = Math.max(p, 0.7);
        if (r() < p) affectedServers.push(s.idx);
      }
    }
    const epss = seed.kev ? between(r, 0.38, 0.97) : seed.exploitPublic ? between(r, 0.05, 0.42) : between(r, 0.004, 0.06);
    const pubTs = new Date(seed.published + 'T00:00:00Z').getTime();
    const firstSeenTs = Math.max(pubTs + intBetween(r, 0, 20) * DAY, NOW - Math.round(Math.pow(r(), 1.7) * 420 + 2) * DAY);
    const ageDays = Math.round((NOW - firstSeenTs) / DAY);
    const privileged = affected.filter((i) => endpoints[i].criticality !== 'Standard').length;
    const sc = scoreVulnerability({ cvss: seed.cvss, epss, kev: seed.kev, exploitPublic: seed.exploitPublic, affected: affected.length, affectedServers: affectedServers.length, privileged, ageDays });
    const sev = bandFromScore(sc.score);
    const v: Vulnerability = {
      id: `VULN-${String(vi + 1).padStart(3, '0')}`,
      cve: seed.cve,
      title: seed.title,
      vendor: seed.vendor,
      product: seed.product,
      cvss: seed.cvss,
      vector: seed.vector,
      epss: +epss.toFixed(3),
      kev: seed.kev,
      exploitPublic: seed.exploitPublic,
      published: seed.published,
      cwe: seed.cwe,
      fixType: seed.fixType,
      fixRef: seed.fixRef,
      fixVersion: seed.fixVersion,
      appliesTo: seed.appliesTo,
      summary: seed.summary,
      mitigation: seed.mitigation,
      severity: sev,
      affected,
      affectedServers,
      riskScore: sc.score,
      riskBreakdown: sc.breakdown,
      firstSeen: new Date(firstSeenTs).toISOString().slice(0, 10),
      slaDays: SLA_DAYS[sev]
    };
    vulns.push(v);
    affected.forEach((i) => endpoints[i].vulnIds.push(vi));
    affectedServers.forEach((i) => servers[i].vulnIds.push(vi));
  });
  return vulns;
}

function buildAnalysts(): Analyst[] {
  return ANALYSTS_SEED.map(([name, title, group], i) => ({
    id: `USR-${100 + i}`,
    name,
    title,
    group,
    initials: name.split(' ').map((p) => p[0]).join(''),
    load: 0
  }));
}

function buildThreats(r: Rng, endpoints: Endpoint[], count: number, startTs: number, endTs: number): ThreatEvent[] {
  const out: ThreatEvent[] = [];
  const mitreW = MITRE.map((m) => [m, m.weight] as [typeof m, number]);
  for (let i = 0; i < count; i++) {
    out.push(makeThreat(r, endpoints, mitreW, startTs + r() * (endTs - startTs), i));
  }
  return out.sort((a, b) => b.at - a.at);
}

export function makeThreat(r: Rng, endpoints: Endpoint[], mitreW: [typeof MITRE[number], number][], at: number, n: number): ThreatEvent {
  const m = weighted(r, mitreW);
  const highImpact = ['Impact', 'Exfiltration', 'Credential Access', 'Lateral Movement', 'Privilege Escalation'].includes(m.tactic);
  const severity = weighted(r, highImpact ? [['Critical', 0.3], ['High', 0.45], ['Medium', 0.2], ['Low', 0.05]] : [['Critical', 0.06], ['High', 0.28], ['Medium', 0.44], ['Low', 0.22]]) as ThreatEvent['severity'];
  const source =
    m.tactic === 'Initial Access' && m.technique.startsWith('T1566') ? 'Defender for Office 365'
      : m.technique === 'T1110.003' || m.technique === 'T1078' ? 'Entra ID Protection'
        : m.technique === 'T1558.003' || m.technique === 'T1087.002' ? 'Defender for Identity'
          : m.technique === 'T1567.002' ? 'Defender for Cloud Apps'
            : r() < 0.15 ? 'Sentinel Analytics' : DETECTION_SOURCES[0];
  const age = NOW - at;
  const status: ThreatEvent['status'] = age < 2 * HOUR ? weighted(r, [['Active', 0.7], ['Investigating', 0.3]]) : weighted(r, [['Active', 0.2], ['Investigating', 0.3], ['Contained', 0.35], ['Benign', 0.15]]);
  const sevDist = { Critical: 0.18, High: 0.4, Medium: 0.66, Low: 0.88 }[severity];
  return {
    id: `TH-${hex(r, 6).toUpperCase()}-${n}`,
    at,
    tactic: m.tactic,
    technique: m.technique,
    techniqueName: m.name,
    severity,
    source,
    deviceIdx: r() < 0.38 ? (Math.floor(r() * 36) * 197 + 41) % endpoints.length : Math.floor(r() * endpoints.length),
    confidence: Math.round(between(r, 55, 99)),
    status,
    description: pick(r, THREAT_DESCRIPTIONS[m.technique] ?? ['Suspicious behavior detected']),
    angle: between(r, 0, 360),
    distance: clamp(sevDist + gaussian(r, 0, 0.06), 0.08, 0.96)
  };
}

function buildIncidents(r: Rng, endpoints: Endpoint[], servers: Server[], vulns: Vulnerability[], analysts: Analyst[], threats: ThreatEvent[]): Incident[] {
  const templates: { title: string; cat: string; group: string; pri: Priority; cve?: string; tech?: string; servers?: boolean; desc: string }[] = [
    { title: 'Ransomware precursor: shadow copy deletion on finance workstation', cat: 'Security Incident', group: 'SOC Tier 3 / IR', pri: 'P1', tech: 'T1490', desc: 'vssadmin.exe executed with delete shadows /all on a finance workstation following an encoded PowerShell chain. Host isolation recommended.' },
    { title: 'CLFS driver exploitation (CVE-2025-29824) chain detected', cat: 'Security Incident', group: 'SOC Tier 3 / IR', pri: 'P1', cve: 'CVE-2025-29824', tech: 'T1068', desc: 'Defender for Endpoint flagged kernel exploitation behavior consistent with CLFS EoP followed by LSASS access.' },
    { title: 'Password spray against Entra ID from anonymizing proxies', cat: 'Security Incident', group: 'Identity & Access', pri: 'P2', tech: 'T1110.003', desc: '412 failed sign-ins across 96 accounts within 20 minutes from TOR exit nodes. Two successful sign-ins require review.' },
    { title: 'Kerberoasting activity targeting SQL service accounts', cat: 'Security Incident', group: 'Identity & Access', pri: 'P2', tech: 'T1558.003', desc: 'Defender for Identity detected anomalous RC4 TGS requests for MSSQLSvc SPNs from a standard workstation.' },
    { title: 'Zerologon exposure: DC without enforced secure channel', cat: 'Vulnerability', group: 'Identity & Access', pri: 'P1', cve: 'CVE-2020-1472', servers: true, desc: 'Domain controllers report FullSecureChannelProtection not enforced. Netlogon events 5829 observed.' },
    { title: 'PrintNightmare: Print Spooler running on domain controllers', cat: 'Vulnerability', group: 'Server Operations', pri: 'P2', cve: 'CVE-2021-34527', servers: true, desc: 'Spooler service is running on domain controllers contrary to tier-0 baseline.' },
    { title: 'October CU deployment failures exceed 4% in Ring 2', cat: 'Patch Management', group: 'Endpoint Engineering', pri: 'P2', desc: 'Deployment failure rate for 2026-10 cumulative update breached the 4% threshold. Top codes 0x80070643 and 0x800f081f.' },
    { title: 'WinRE partition too small blocking BitLocker fix (0x80070643)', cat: 'Patch Management', group: 'Endpoint Engineering', pri: 'P3', cve: 'CVE-2024-20666', desc: 'Safe OS dynamic update fails on devices with WinRE partition < 250 MB.' },
    { title: 'Windows 11 23H2 end of servicing in 7 days', cat: 'Lifecycle', group: 'Endpoint Engineering', pri: 'P2', desc: 'Windows 11 Enterprise 23H2 reaches end of servicing on Nov 10, 2026. Feature update to 24H2 required.' },
    { title: 'Windows Server 2012 R2 ESU coverage ended', cat: 'Lifecycle', group: 'Server Operations', pri: 'P2', servers: true, desc: 'ESU Year 3 ended Oct 13, 2026. Remaining 2012 R2 servers receive no further security updates.' },
    { title: 'Beaconing to newly registered domain from sales laptop', cat: 'Security Incident', group: 'SOC Tier 2', pri: 'P2', tech: 'T1071.001', desc: 'Periodic HTTPS beacons every 60s ±10% jitter to a domain registered 3 days ago.' },
    { title: 'LSASS memory access via comsvcs.dll MiniDump', cat: 'Security Incident', group: 'SOC Tier 3 / IR', pri: 'P1', tech: 'T1003.001', desc: 'rundll32 invoking comsvcs.dll MiniDump against lsass.exe. Credential theft suspected.' },
    { title: 'Malicious .msc (GrimResource) opened by HR user', cat: 'Security Incident', group: 'SOC Tier 2', pri: 'P2', cve: 'CVE-2024-43572', tech: 'T1204.002', desc: 'mmc.exe spawned suspicious child after opening an emailed .msc attachment.' },
    { title: 'Outlook MonikerLink NTLM leak attempt', cat: 'Security Incident', group: 'SOC Tier 2', pri: 'P3', cve: 'CVE-2024-21413', tech: 'T1566.002', desc: 'Inbound mail with file:// moniker links targeting 14 mailboxes. Outbound SMB blocked at perimeter.' },
    { title: 'Defender tamper attempt on engineering workstation', cat: 'Security Incident', group: 'SOC Tier 2', pri: 'P2', tech: 'T1562.001', desc: 'Attempt to disable real-time protection blocked by tamper protection.' },
    { title: 'Distribution point content library failures', cat: 'Infrastructure', group: 'Endpoint Engineering', pri: 'P3', servers: true, desc: 'Multiple distribution points report hash mismatch and content not found errors for October packages.' },
    { title: 'HTTP/2 Rapid Reset exposure on DP IIS', cat: 'Vulnerability', group: 'Server Operations', pri: 'P3', cve: 'CVE-2023-44487', servers: true, desc: 'Distribution points with HTTP/2 enabled are exposed to rapid reset DoS.' },
    { title: 'WinRAR CVE-2023-38831 on finance endpoints', cat: 'Vulnerability', group: 'Vulnerability Management', pri: 'P3', cve: 'CVE-2023-38831', desc: 'Unapproved WinRAR versions detected on finance department devices.' },
    { title: '7-Zip MotW bypass — fleet upgrade to 24.09', cat: 'Vulnerability', group: 'Vulnerability Management', pri: 'P3', cve: 'CVE-2025-0411', desc: 'Legacy 7-Zip builds across the fleet allow MotW bypass from nested archives.' },
    { title: 'Secure Boot DBX revocation staging (BlackLotus)', cat: 'Vulnerability', group: 'Endpoint Engineering', pri: 'P4', cve: 'CVE-2023-24932', desc: 'Stage the Windows UEFI CA 2023 boot manager and DBX revocations per Microsoft enforcement phase.' },
    { title: 'Data staged to personal cloud storage', cat: 'Security Incident', group: 'SOC Tier 3 / IR', pri: 'P2', tech: 'T1567.002', desc: '2.4 GB upload to personal cloud storage from a research workstation outside business hours.' },
    { title: 'Unencrypted laptops reported by Intune compliance', cat: 'Compliance', group: 'Endpoint Engineering', pri: 'P3', desc: 'Laptops without BitLocker protection marked non-compliant by Intune policy.' },
    { title: 'Outdated Defender signatures on offline devices', cat: 'Compliance', group: 'Endpoint Engineering', pri: 'P4', desc: 'Devices offline for more than 7 days report signature age above threshold.' },
    { title: 'SQL Always On node high CPU after CU', cat: 'Infrastructure', group: 'Server Operations', pri: 'P3', servers: true, desc: 'Sustained CPU on SQL node after servicing; query plan regression suspected.' },
    { title: 'Suspicious scheduled task on kiosk devices', cat: 'Security Incident', group: 'SOC Tier 2', pri: 'P3', tech: 'T1053.005', desc: 'Hidden scheduled task executing rundll32 every 15 minutes on lobby kiosks.' },
    { title: 'RDP lateral movement to tier-0 server', cat: 'Security Incident', group: 'SOC Tier 3 / IR', pri: 'P1', tech: 'T1021.001', servers: true, desc: 'RDP session from a standard workstation to a domain controller violates tiering model.' },
    { title: 'Phishing campaign — ISO with LNK payload', cat: 'Security Incident', group: 'SOC Tier 2', pri: 'P3', tech: 'T1566.001', desc: 'Campaign of 37 messages delivered; 3 users opened the attachment.' },
    { title: 'Chrome V8 zero-day — relaunch enforcement', cat: 'Vulnerability', group: 'Vulnerability Management', pri: 'P3', cve: 'CVE-2024-7971', desc: 'Devices remain on vulnerable Chrome builds because the browser has not been relaunched.' },
    { title: 'Windows 10 devices without ESU license', cat: 'Lifecycle', group: 'Endpoint Engineering', pri: 'P2', desc: 'Windows 10 22H2 devices are not enrolled in ESU and no longer receive security updates.' },
    { title: 'PsExec-style service creation over ADMIN$', cat: 'Security Incident', group: 'SOC Tier 2', pri: 'P2', tech: 'T1021.002', desc: 'Remote service installation detected across three hosts within 4 minutes.' },
    { title: 'Mass file rename on DFS share', cat: 'Security Incident', group: 'SOC Tier 3 / IR', pri: 'P1', tech: 'T1486', servers: true, desc: 'Canary file modified and 1,200 files renamed with unknown extension on a departmental share.' },
    { title: 'Management Point latency causing policy delays', cat: 'Infrastructure', group: 'Endpoint Engineering', pri: 'P4', servers: true, desc: 'Clients report policy retrieval delays from MP; IIS queue length elevated.' },
    { title: 'Certutil download of remote payload', cat: 'Security Incident', group: 'SOC Tier 2', pri: 'P3', tech: 'T1105', desc: 'certutil.exe -urlcache used to download an executable from an untrusted host.' },
    { title: 'Windows TCP/IP IPv6 RCE exposure on unpatched servers', cat: 'Vulnerability', group: 'Server Operations', pri: 'P2', cve: 'CVE-2024-38063', servers: true, desc: 'Servers missing cumulative updates remain exposed to IPv6 RCE.' },
    { title: 'LDAPNightmare exposure on domain controllers', cat: 'Vulnerability', group: 'Identity & Access', pri: 'P2', cve: 'CVE-2024-49112', servers: true, desc: 'Domain controllers missing cumulative updates exposed to LDAP RCE.' },
    { title: 'Service account interactive logon outside change window', cat: 'Security Incident', group: 'Identity & Access', pri: 'P3', tech: 'T1078', desc: 'svc-backup used interactively on a workstation at 02:14 UTC.' },
    { title: 'Unsigned binary executed from Downloads', cat: 'Security Incident', group: 'SOC Tier 2', pri: 'P4', tech: 'T1204.002', desc: 'Low-prevalence unsigned binary executed by a marketing user; blocked by ASR.' },
    { title: 'Domain admin group enumeration from workstation', cat: 'Security Incident', group: 'SOC Tier 2', pri: 'P3', tech: 'T1087.002', desc: 'net group "Domain Admins" /domain executed by non-IT user.' },
    { title: 'Process injection into explorer.exe', cat: 'Security Incident', group: 'SOC Tier 2', pri: 'P2', tech: 'T1055', desc: 'Remote thread creation into explorer.exe by an unsigned process.' },
    { title: 'Adobe Reader outdated builds in Legal', cat: 'Vulnerability', group: 'Vulnerability Management', pri: 'P4', cve: 'CVE-2023-21608', desc: 'Legal department devices still on vulnerable Reader DC builds.' }
  ];
  const states: IncidentState[] = ['New', 'Assigned', 'In Progress', 'Contained', 'Resolved'];
  const incidents: Incident[] = [];
  templates.forEach((t, i) => {
    const ageH = { P1: between(r, 0.4, 6.5), P2: between(r, 1.5, 32), P3: between(r, 6, 96), P4: between(r, 12, 220) }[t.pri];
    const opened = NOW - ageH * HOUR;
    let state = weighted(r, [['New', 0.15], ['Assigned', 0.2], ['In Progress', 0.33], ['Contained', 0.14], ['Resolved', 0.18]] as [IncidentState, number][]);
    if (t.pri === 'P1' && state === 'New') state = 'In Progress';
    const groupMembers = analysts.filter((a) => a.group === t.group);
    const assignee = state === 'New' ? null : pick(r, groupMembers.length ? groupMembers : analysts).name;
    const slaHours = { P1: 4, P2: 24, P3: 72, P4: 168 }[t.pri];
    const vuln = t.cve ? vulns.find((v) => v.cve === t.cve) : undefined;
    let devices: number[] = [];
    let srv: number[] = [];
    if (vuln) {
      devices = vuln.affected.slice(0, intBetween(r, 3, 12));
      srv = vuln.affectedServers.slice(0, 6);
    } else if (t.tech) {
      const match = threats.filter((th) => th.technique === t.tech).map((th) => th.deviceIdx);
      devices = match.length ? match.slice(0, 4) : [Math.floor(r() * endpoints.length)];
    } else {
      devices = Array.from({ length: intBetween(r, 2, 8) }, () => Math.floor(r() * endpoints.length));
    }
    if (t.servers && !srv.length) {
      const pool = t.title.includes('DFS') ? servers.filter((s) => s.roleGroup === 'File') : t.title.includes('SQL') ? servers.filter((s) => s.roleGroup === 'SQL') : t.title.includes('Management Point') ? servers.filter((s) => s.role === 'Management Point') : t.title.includes('2012 R2') ? servers.filter((s) => s.osKey === 'ws2012r2') : t.title.includes('tier-0') ? servers.filter((s) => s.roleGroup === 'Domain Controller') : servers.filter((s) => s.roleGroup === 'Distribution Point' && (s.dp?.packagesFailed ?? 0) > 0);
      srv = pool.slice(0, 6).map((s) => s.idx);
    }
    if (t.servers) devices = devices.slice(0, 2);
    const number = `INC00${48210 + i * 7 + intBetween(r, 0, 5)}`;
    const timeline: TimelineEntry[] = [
      { at: opened, actor: t.cat === 'Security Incident' ? 'Microsoft Sentinel' : 'Nexus Sentinel', kind: 'created', text: `Incident created from ${t.cat === 'Security Incident' ? 'analytics rule correlation' : 'policy evaluation'}.` },
      { at: opened + 2 * 60000, actor: 'ServiceNow Connector (simulated)', kind: 'sync', text: `Record ${number} created in ServiceNow.` }
    ];
    const idxState = states.indexOf(state);
    if (idxState >= 1 && assignee) timeline.push({ at: opened + (NOW - opened) * between(r, 0.04, 0.12), actor: 'Assignment Engine', kind: 'assigned', text: `Assigned to ${assignee} (${t.group}).` });
    if (idxState >= 2) timeline.push({ at: opened + (NOW - opened) * between(r, 0.15, 0.3), actor: assignee ?? 'SOC', kind: 'state', text: 'Investigation started. Evidence collection in progress.' });
    if (idxState >= 3) timeline.push({ at: opened + (NOW - opened) * between(r, 0.35, 0.6), actor: assignee ?? 'SOC', kind: 'action', text: t.servers ? 'Containment applied: change freeze and access restriction on affected servers.' : 'Containment applied: affected devices isolated via Defender for Endpoint.' });
    if (idxState >= 4) timeline.push({ at: opened + (NOW - opened) * between(r, 0.65, 0.92), actor: assignee ?? 'SOC', kind: 'state', text: 'Root cause remediated and verified. Resolved.' });
    const updated = Math.min(NOW - 60000, timeline[timeline.length - 1].at);
    incidents.push({
      id: `INC-${i + 1}`,
      number,
      sysId: hex(r, 32),
      title: t.title,
      description: t.desc,
      priority: t.pri,
      state,
      category: t.cat,
      assignmentGroup: t.group,
      assignee,
      opened,
      updated,
      slaDue: opened + slaHours * HOUR,
      devices: Array.from(new Set(devices)),
      servers: srv,
      cve: t.cve,
      technique: t.tech,
      timeline: timeline.map((x) => ({ ...x, at: Math.min(x.at, NOW - 30000) })),
      syncState: r() < 0.06 ? 'Error' : 'Synced',
      lastSync: NOW - intBetween(r, 1, 50) * 60000
    });
  });
  for (const a of analysts) a.load = incidents.filter((x) => x.assignee === a.name && x.state !== 'Resolved').length;
  return incidents.sort((a, b) => b.opened - a.opened);
}

function buildHistory(r: Rng, end: { risk: number; crit: number; high: number; compliance: number; failed: number }): DailyPoint[] {
  const days = 180;
  const out: DailyPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const t = (days - 1 - i) / (days - 1);
    const date = new Date(NOW - i * DAY).toISOString().slice(0, 10);
    const dom = new Date(NOW - i * DAY).getUTCDate();
    const patchTuesdayCycle = ((dom + 22) % 30) / 30;
    const wave = Math.sin(t * Math.PI * 6) * 0.5;
    const riskIndex = end.risk + (1 - t) * 9 + wave * 2 + patchTuesdayCycle * 3 + gaussian(r, 0, 0.5);
    const crit = end.crit + (1 - t) * 26 + patchTuesdayCycle * 9 + gaussian(r, 0, 2);
    const high = end.high + (1 - t) * 60 + patchTuesdayCycle * 24 + gaussian(r, 0, 4);
    const comp = end.compliance - (1 - t) * 7 - patchTuesdayCycle * 5 + gaussian(r, 0, 0.5);
    const weekday = new Date(NOW - i * DAY).getUTCDay();
    const wk = weekday === 0 || weekday === 6 ? 0.55 : 1;
    const opened = Math.max(0, Math.round((4 + gaussian(r, 0, 1.6)) * wk));
    out.push({
      date,
      riskIndex: +clamp(riskIndex, 10, 99).toFixed(1),
      criticalOpen: Math.max(0, Math.round(crit)),
      highOpen: Math.max(0, Math.round(high)),
      compliance: +clamp(comp, 60, 99.5).toFixed(1),
      incidentsOpened: opened,
      incidentsClosed: Math.max(0, Math.round(opened * between(r, 0.7, 1.25))),
      threats: Math.max(0, Math.round((140 + gaussian(r, 0, 22) + Math.sin(t * 20) * 18) * wk)),
      mttrHours: +clamp(26 - t * 9 + gaussian(r, 0, 2.5), 6, 40).toFixed(1),
      failedDeployments: Math.max(0, Math.round(end.failed * (0.6 + patchTuesdayCycle * 0.9) + gaussian(r, 0, 12)))
    });
  }
  const smooth = (k: 'riskIndex' | 'criticalOpen' | 'highOpen' | 'compliance', dec: number) => {
    const src = out.map((o) => o[k]);
    out.forEach((o, i) => {
      const w = src.slice(Math.max(0, i - 3), i + 4);
      o[k] = +(w.reduce((a, b) => a + b, 0) / w.length).toFixed(dec);
    });
  };
  smooth('riskIndex', 1);
  smooth('criticalOpen', 0);
  smooth('highOpen', 0);
  smooth('compliance', 1);
  const last = out[out.length - 1];
  const tail = out.slice(-6, -1);
  tail.forEach((o, i) => {
    const f = (i + 1) / 6;
    o.riskIndex = +(o.riskIndex * (1 - f) + end.risk * f).toFixed(1);
    o.criticalOpen = Math.round(o.criticalOpen * (1 - f) + end.crit * f);
    o.highOpen = Math.round(o.highOpen * (1 - f) + end.high * f);
    o.compliance = +(o.compliance * (1 - f) + end.compliance * f).toFixed(1);
  });
  last.riskIndex = end.risk;
  last.criticalOpen = end.crit;
  last.highOpen = end.high;
  last.compliance = end.compliance;
  last.failedDeployments = end.failed;
  return out;
}

function buildDeployments(r: Rng, endpoints: Endpoint[]): Deployment[] {
  const rings: [string, string, number, string, string][] = [
    ['Ring 0 · Pilot', 'SUM - Pilot (IT)', 0.03, '2026-10-14', '2026-10-16'],
    ['Ring 1 · Early Adopters', 'SUM - Ring 1 Early', 0.12, '2026-10-17', '2026-10-21'],
    ['Ring 2 · Broad', 'SUM - Ring 2 Broad', 0.7, '2026-10-21', '2026-10-28'],
    ['Ring 3 · Critical Ops', 'SUM - Ring 3 Critical', 0.15, '2026-10-28', '2026-11-06']
  ];
  const deployments: Deployment[] = [];
  const patchable = endpoints.filter((e) => !isOsUnsupported(e.osKey));
  const byOs: Record<string, Endpoint[]> = {};
  patchable.forEach((e) => (byOs[e.osKey] ??= []).push(e));
  const groups: [string, string, string[]][] = [
    ['2026-10 Cumulative Update · Windows 11 24H2/25H2', 'KB5070118', ['w11-24h2', 'w11-25h2']],
    ['2026-10 Cumulative Update · Windows 11 23H2', 'KB5070121', ['w11-23h2']],
    ['2026-10 ESU Cumulative Update · Windows 10 22H2', 'KB5070125', ['w10-22h2-esu']],
    ['2026-10 Cumulative Update · Windows 10 LTSC 2021', 'KB5070127', ['w10-ltsc21']]
  ];
  for (const [name, kb, oses] of groups) {
    const pool = oses.flatMap((o) => byOs[o] ?? []);
    let cursor = 0;
    rings.forEach(([ring, coll, share, avail, deadline], ri) => {
      const n = ri === rings.length - 1 ? pool.length - cursor : Math.round(pool.length * share);
      const slice = pool.slice(cursor, cursor + n);
      cursor += n;
      const count = (s: PatchState) => slice.filter((e) => e.patchState === s).length;
      const isLast = ri === 3;
      const failed = count('Failed');
      const pendingReboot = count('Pending Reboot');
      const inProgress = count('In Progress');
      const notStarted = count('Unknown') + count('Missing Updates');
      deployments.push({
        id: `DEP-${deployments.length + 1}`,
        name,
        kb,
        ring,
        collection: coll,
        target: slice.length,
        succeeded: slice.length - failed - pendingReboot - inProgress - notStarted,
        inProgress,
        pendingReboot,
        failed,
        notStarted,
        available: avail,
        deadline,
        status: isLast ? 'Active' : ri === 2 ? 'Active' : 'Completed'
      });
    });
  }
  const m365Total = Math.round(endpoints.length * 0.97);
  deployments.push({ id: `DEP-${deployments.length + 1}`, name: 'Microsoft 365 Apps · Monthly Enterprise Channel 2510', kb: 'M365-2510', ring: 'All Rings', collection: 'SUM - M365 Apps MEC', target: m365Total, succeeded: Math.round(m365Total * 0.912), inProgress: Math.round(m365Total * 0.04), pendingReboot: 0, failed: Math.round(m365Total * 0.011), notStarted: m365Total - Math.round(m365Total * 0.912) - Math.round(m365Total * 0.04) - Math.round(m365Total * 0.011), available: '2026-10-14', deadline: '2026-11-04', status: 'Active' });
  const netTotal = patchable.length;
  deployments.push({ id: `DEP-${deployments.length + 1}`, name: '2026-10 Cumulative Update for .NET Framework 3.5 and 4.8.1', kb: 'KB5070302', ring: 'All Rings', collection: 'SUM - .NET Framework', target: netTotal, succeeded: Math.round(netTotal * 0.94), inProgress: Math.round(netTotal * 0.02), pendingReboot: Math.round(netTotal * 0.018), failed: Math.round(netTotal * 0.008), notStarted: netTotal - Math.round(netTotal * 0.94) - Math.round(netTotal * 0.02) - Math.round(netTotal * 0.018) - Math.round(netTotal * 0.008), available: '2026-10-14', deadline: '2026-10-28', status: 'Active' });
  const fu = byOs['w11-23h2']?.length ?? 0;
  deployments.push({ id: `DEP-${deployments.length + 1}`, name: 'Feature Update to Windows 11 24H2 (23H2 retirement)', kb: 'FU-24H2', ring: 'Ring 2 · Broad', collection: 'FU - 23H2 to 24H2', target: fu, succeeded: Math.round(fu * 0.38), inProgress: Math.round(fu * 0.21), pendingReboot: Math.round(fu * 0.09), failed: Math.round(fu * 0.035), notStarted: fu - Math.round(fu * 0.38) - Math.round(fu * 0.21) - Math.round(fu * 0.09) - Math.round(fu * 0.035), available: '2026-10-01', deadline: '2026-11-09', status: 'Active' });
  void r;
  return deployments;
}

export function generateDataset(seed = 0x5e17_2026): Dataset {
  const r = mulberry32(seed);
  const servers = buildServers(r);
  const { endpoints, lag } = buildEndpoints(r, servers);
  for (const e of endpoints) {
    const dp = servers[e.dpIdx].dp;
    if (dp) dp.clients++;
  }
  const vulns = buildVulns(r, endpoints, lag, servers);
  for (const e of endpoints) {
    e.riskScore = scoreEndpoint(e, vulns);
    if (e.riskScore >= 75) e.intuneCompliant = false;
  }
  finalizeServerHealth(servers);
  const analysts = buildAnalysts();
  const threats = buildThreats(r, endpoints, 160, NOW - 24 * HOUR, NOW - 60000);
  const incidents = buildIncidents(r, endpoints, servers, vulns, analysts, threats);
  const exposures = (sev: string) => vulns.filter((v) => v.severity === sev).reduce((s, v) => s + v.affected.length + v.affectedServers.length, 0);
  const patchable = endpoints.filter((e) => !isOsUnsupported(e.osKey));
  const compliance = +((patchable.filter((e) => e.patchState === 'Compliant').length / patchable.length) * 100).toFixed(1);
  const failed = endpoints.filter((e) => e.patchState === 'Failed').length;
  const risk = +(endpoints.reduce((s, e) => s + e.riskScore, 0) / endpoints.length).toFixed(1);
  const history = buildHistory(r, { risk, crit: exposures('Critical'), high: exposures('High'), compliance, failed });
  const deployments = buildDeployments(r, endpoints);
  return {
    generatedAt: NOW,
    sites: SITES,
    endpoints,
    servers,
    vulns,
    incidents,
    threats,
    history,
    deployments,
    analysts,
    groups: ASSIGNMENT_GROUPS
  };
}
