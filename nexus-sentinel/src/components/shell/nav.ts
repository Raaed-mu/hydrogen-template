import { Activity, Bot, Boxes, LayoutDashboard, PackageCheck, Radar, ShieldAlert, Siren } from 'lucide-react';
import type { RouteId } from '../../store/AppStore';

export const NAV: { id: RouteId; label: string; rail: string; short: string; icon: typeof Radar; subtitle: string }[] = [
  { id: 'overview', label: 'Command Center', rail: 'Command Center', short: 'Command', icon: LayoutDashboard, subtitle: 'Enterprise security posture across endpoints, servers and threat telemetry' },
  { id: 'threats', label: 'Cyber Threat Radar', rail: 'Threat Radar', short: 'Radar', icon: Radar, subtitle: 'Live detections mapped to MITRE ATT&CK tactics · simulated telemetry' },
  { id: 'vulns', label: 'Vulnerability Intelligence', rail: 'Vulnerability Intel', short: 'Vulns', icon: ShieldAlert, subtitle: 'Exposure, exploitability and Nexus Risk Score prioritisation' },
  { id: 'patch', label: 'Patch Management Command Center', rail: 'Patch Command', short: 'Patch', icon: PackageCheck, subtitle: 'October 2026 servicing campaign · rings, failures and remediation' },
  { id: 'ai', label: 'AI Security Analyst', rail: 'AI Security Analyst', short: 'Analyst', icon: Bot, subtitle: 'Simulated analyst · deterministic reasoning over your inventory' },
  { id: 'infra', label: 'Infrastructure Health Monitoring', rail: 'Infrastructure Health', short: 'Infra', icon: Activity, subtitle: 'Server health, distribution points and Windows lifecycle' },
  { id: 'warroom', label: 'Incident War Room', rail: 'Incident War Room', short: 'War Room', icon: Siren, subtitle: 'Triage, ownership and ServiceNow synchronisation (simulated)' },
  { id: 'assets', label: 'Asset Intelligence', rail: 'Asset Intelligence', short: 'Assets', icon: Boxes, subtitle: '7,000 endpoints · hardware, posture and ownership' }
];
