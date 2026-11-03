export type Severity = 'Critical' | 'High' | 'Medium' | 'Low';
export type HealthState = 'Healthy' | 'Degraded' | 'Critical' | 'Offline';
export type PatchState = 'Compliant' | 'Pending Reboot' | 'Missing Updates' | 'Failed' | 'In Progress' | 'Unknown';
export type DeviceType = 'Laptop' | 'Desktop' | 'VDI' | 'Kiosk' | 'Workstation';
export type MgmtMode = 'Co-managed' | 'Intune' | 'ConfigMgr';
export type DefenderState = 'Active' | 'Outdated Signatures' | 'Passive' | 'Disabled';
export type IncidentState = 'New' | 'Assigned' | 'In Progress' | 'Contained' | 'Resolved';
export type Priority = 'P1' | 'P2' | 'P3' | 'P4';
export type FixType = 'os-cu' | 'office' | 'browser' | 'app' | 'config' | 'secureboot' | 'scan';

export interface Site {
  code: string;
  name: string;
  region: 'Americas' | 'EMEA' | 'APAC';
  tz: string;
  x: number;
  y: number;
}

export interface OsLifecycle {
  key: string;
  name: string;
  family: 'Client' | 'Server';
  build: string;
  eos: string;
  esuEnd?: string;
}

export interface Vulnerability {
  id: string;
  cve: string;
  title: string;
  vendor: string;
  product: string;
  cvss: number;
  vector: string;
  epss: number;
  kev: boolean;
  exploitPublic: boolean;
  published: string;
  cwe: string;
  fixType: FixType;
  fixRef: string;
  fixVersion: string;
  appliesTo: string[];
  summary: string;
  mitigation: string;
  severity: Severity;
  affected: number[];
  affectedServers: number[];
  riskScore: number;
  riskBreakdown: { label: string; value: number }[];
  firstSeen: string;
  slaDays: number;
}

export interface Endpoint {
  idx: number;
  id: string;
  hostname: string;
  type: DeviceType;
  osKey: string;
  osName: string;
  build: string;
  manufacturer: string;
  model: string;
  serial: string;
  user: string;
  upn: string;
  department: string;
  site: string;
  ip: string;
  mac: string;
  online: boolean;
  lastSeen: number;
  mgmt: MgmtMode;
  intuneCompliant: boolean;
  bitlocker: boolean;
  tpm: string;
  secureBoot: boolean;
  defender: DefenderState;
  sigAgeDays: number;
  cpu: string;
  ramGB: number;
  diskGB: number;
  diskFreePct: number;
  purchased: string;
  warrantyEnd: string;
  dpIdx: number;
  vulnIds: number[];
  missingKbs: string[];
  patchState: PatchState;
  lastPatched: number;
  failure?: { code: string; kb: string; at: number; attempts: number };
  riskScore: number;
  criticality: 'Standard' | 'Privileged' | 'Executive' | 'Clinical-Ops';
  apps: number;
  tags: string[];
}

export interface Server {
  idx: number;
  id: string;
  name: string;
  role: string;
  roleGroup: 'Distribution Point' | 'Domain Controller' | 'ConfigMgr Site' | 'SQL' | 'File' | 'Application' | 'Messaging' | 'RDS';
  site: string;
  osKey: string;
  osName: string;
  ip: string;
  cpuCores: number;
  memGB: number;
  cpu: number;
  mem: number;
  disk: number;
  diskTotalTB: number;
  netMbps: number;
  health: HealthState;
  uptimeDays: number;
  pendingReboot: boolean;
  esuEnrolled: boolean;
  owner: string;
  cpuHistory: number[];
  memHistory: number[];
  latencyHistory: number[];
  vulnIds: number[];
  alerts: string[];
  dp?: {
    packagesTotal: number;
    packagesInstalled: number;
    packagesFailed: number;
    pxe: boolean;
    boundaryGroup: string;
    clients: number;
    lastValidation: number;
    throughputMbps: number;
    failedPackages: { id: string; name: string; error: string }[];
  };
}

export interface Analyst {
  id: string;
  name: string;
  title: string;
  group: string;
  initials: string;
  load: number;
}

export interface TimelineEntry {
  at: number;
  actor: string;
  kind: 'created' | 'assigned' | 'note' | 'state' | 'sync' | 'escalated' | 'action';
  text: string;
}

export interface Incident {
  id: string;
  number: string;
  sysId: string;
  title: string;
  description: string;
  priority: Priority;
  state: IncidentState;
  category: string;
  assignmentGroup: string;
  assignee: string | null;
  opened: number;
  updated: number;
  slaDue: number;
  devices: number[];
  servers: number[];
  cve?: string;
  technique?: string;
  timeline: TimelineEntry[];
  syncState: 'Synced' | 'Pending' | 'Error' | 'Local';
  lastSync?: number;
}

export interface ThreatEvent {
  id: string;
  at: number;
  tactic: string;
  technique: string;
  techniqueName: string;
  severity: Severity;
  source: string;
  deviceIdx: number;
  confidence: number;
  status: 'Active' | 'Investigating' | 'Contained' | 'Benign';
  description: string;
  angle: number;
  distance: number;
}

export interface DailyPoint {
  date: string;
  riskIndex: number;
  criticalOpen: number;
  highOpen: number;
  compliance: number;
  incidentsOpened: number;
  incidentsClosed: number;
  threats: number;
  mttrHours: number;
  failedDeployments: number;
}

export interface Deployment {
  id: string;
  name: string;
  kb: string;
  ring: string;
  collection: string;
  target: number;
  succeeded: number;
  inProgress: number;
  pendingReboot: number;
  failed: number;
  notStarted: number;
  deadline: string;
  available: string;
  status: 'Active' | 'Completed' | 'Scheduled';
}

export interface PatchErrorCode {
  code: string;
  name: string;
  meaning: string;
  fix: string;
}

export interface Dataset {
  generatedAt: number;
  sites: Site[];
  endpoints: Endpoint[];
  servers: Server[];
  vulns: Vulnerability[];
  incidents: Incident[];
  threats: ThreatEvent[];
  history: DailyPoint[];
  deployments: Deployment[];
  analysts: Analyst[];
  groups: string[];
}
