import type { FixType, OsLifecycle, PatchErrorCode, Site } from './types';

export const ORG = {
  name: 'Aurelian Holdings',
  tenant: 'aurelian.corp',
  domain: 'AURELIAN',
  snInstance: 'aurelian.service-now.com',
  sccmSite: 'AUR',
  contentShare: '\\\\aur-fs-nyc-01\\Software$'
};

export const NOW = Date.UTC(2026, 10, 3, 14, 30, 0);
export const DAY = 86400000;
export const HOUR = 3600000;

export const SITES: Site[] = [
  { code: 'NYC', name: 'New York HQ', region: 'Americas', tz: 'America/New_York', x: 29.5, y: 37 },
  { code: 'CHI', name: 'Chicago', region: 'Americas', tz: 'America/Chicago', x: 25.8, y: 35 },
  { code: 'DAL', name: 'Dallas', region: 'Americas', tz: 'America/Chicago', x: 23.5, y: 42 },
  { code: 'ATL', name: 'Atlanta', region: 'Americas', tz: 'America/New_York', x: 26.8, y: 41 },
  { code: 'SEA', name: 'Seattle', region: 'Americas', tz: 'America/Los_Angeles', x: 16.2, y: 32 },
  { code: 'DEN', name: 'Denver', region: 'Americas', tz: 'America/Denver', x: 20.5, y: 37 },
  { code: 'TOR', name: 'Toronto', region: 'Americas', tz: 'America/Toronto', x: 27.6, y: 33.5 },
  { code: 'LON', name: 'London', region: 'EMEA', tz: 'Europe/London', x: 49.6, y: 27.5 },
  { code: 'FRA', name: 'Frankfurt', region: 'EMEA', tz: 'Europe/Berlin', x: 52.4, y: 29 },
  { code: 'DXB', name: 'Dubai', region: 'EMEA', tz: 'Asia/Dubai', x: 64.2, y: 44 },
  { code: 'SIN', name: 'Singapore', region: 'APAC', tz: 'Asia/Singapore', x: 77.6, y: 58 },
  { code: 'SYD', name: 'Sydney', region: 'APAC', tz: 'Australia/Sydney', x: 91.5, y: 77 }
];

export const SITE_WEIGHTS: Record<string, number> = {
  NYC: 0.2, CHI: 0.1, DAL: 0.09, ATL: 0.07, SEA: 0.06, DEN: 0.05, TOR: 0.06,
  LON: 0.12, FRA: 0.07, DXB: 0.04, SIN: 0.08, SYD: 0.06
};

export const OS_LIFECYCLE: OsLifecycle[] = [
  { key: 'w11-25h2', name: 'Windows 11 Enterprise 25H2', family: 'Client', build: '26200', eos: '2028-10-10' },
  { key: 'w11-24h2', name: 'Windows 11 Enterprise 24H2', family: 'Client', build: '26100', eos: '2027-10-12' },
  { key: 'w11-23h2', name: 'Windows 11 Enterprise 23H2', family: 'Client', build: '22631', eos: '2026-11-10' },
  { key: 'w11-22h2', name: 'Windows 11 Enterprise 22H2', family: 'Client', build: '22621', eos: '2025-10-14' },
  { key: 'w10-22h2-esu', name: 'Windows 10 Enterprise 22H2 (ESU Y2)', family: 'Client', build: '19045', eos: '2025-10-14', esuEnd: '2027-10-12' },
  { key: 'w10-22h2', name: 'Windows 10 Enterprise 22H2', family: 'Client', build: '19045', eos: '2025-10-14' },
  { key: 'w10-ltsc21', name: 'Windows 10 Enterprise LTSC 2021', family: 'Client', build: '19044', eos: '2027-01-12' },
  { key: 'ws2012r2', name: 'Windows Server 2012 R2', family: 'Server', build: '9600', eos: '2023-10-10', esuEnd: '2026-10-13' },
  { key: 'ws2016', name: 'Windows Server 2016', family: 'Server', build: '14393', eos: '2027-01-12' },
  { key: 'ws2019', name: 'Windows Server 2019', family: 'Server', build: '17763', eos: '2029-01-09' },
  { key: 'ws2022', name: 'Windows Server 2022', family: 'Server', build: '20348', eos: '2031-10-14' },
  { key: 'ws2025', name: 'Windows Server 2025', family: 'Server', build: '26100', eos: '2034-11-14' }
];

export const OS_BY_KEY: Record<string, OsLifecycle> = Object.fromEntries(OS_LIFECYCLE.map((o) => [o.key, o]));

export const CURRENT_CU: Record<string, { kb: string; revision: number; title: string }> = {
  'w11-25h2': { kb: 'KB5070118', revision: 7019, title: '2026-10 Cumulative Update for Windows 11 Version 25H2' },
  'w11-24h2': { kb: 'KB5070118', revision: 7019, title: '2026-10 Cumulative Update for Windows 11 Version 24H2' },
  'w11-23h2': { kb: 'KB5070121', revision: 6188, title: '2026-10 Cumulative Update for Windows 11 Version 23H2' },
  'w10-22h2-esu': { kb: 'KB5070125', revision: 6640, title: '2026-10 ESU Cumulative Update for Windows 10 Version 22H2' },
  'w10-ltsc21': { kb: 'KB5070127', revision: 6640, title: '2026-10 Cumulative Update for Windows 10 LTSC 2021' },
  'ws2012r2': { kb: 'KB5070143', revision: 22790, title: '2026-10 ESU Monthly Rollup for Windows Server 2012 R2' },
  'ws2016': { kb: 'KB5070131', revision: 8540, title: '2026-10 Cumulative Update for Windows Server 2016' },
  'ws2019': { kb: 'KB5070133', revision: 7920, title: '2026-10 Cumulative Update for Windows Server 2019' },
  'ws2022': { kb: 'KB5070136', revision: 4410, title: '2026-10 Cumulative Update for Microsoft server operating system version 21H2' },
  'ws2025': { kb: 'KB5070139', revision: 7019, title: '2026-10 Cumulative Update for Windows Server 2025' }
};

export const OS_MIX: [string, number][] = [
  ['w11-24h2', 0.5], ['w11-25h2', 0.14], ['w11-23h2', 0.15], ['w11-22h2', 0.025],
  ['w10-22h2-esu', 0.115], ['w10-22h2', 0.035], ['w10-ltsc21', 0.035]
];

export const HARDWARE: { manufacturer: string; model: string; type: 'Laptop' | 'Desktop' | 'Workstation' | 'Kiosk'; cpu: string; ram: number[]; weight: number; year: number }[] = [
  { manufacturer: 'Dell', model: 'Latitude 7450', type: 'Laptop', cpu: 'Intel Core Ultra 7 165U', ram: [16, 32], weight: 0.14, year: 2024 },
  { manufacturer: 'Dell', model: 'Latitude 7440', type: 'Laptop', cpu: 'Intel Core i7-1365U', ram: [16, 32], weight: 0.12, year: 2023 },
  { manufacturer: 'Dell', model: 'Latitude 5420', type: 'Laptop', cpu: 'Intel Core i5-1145G7', ram: [8, 16], weight: 0.06, year: 2021 },
  { manufacturer: 'Lenovo', model: 'ThinkPad T14 Gen 5', type: 'Laptop', cpu: 'Intel Core Ultra 5 135U', ram: [16, 32], weight: 0.1, year: 2024 },
  { manufacturer: 'Lenovo', model: 'ThinkPad X1 Carbon Gen 12', type: 'Laptop', cpu: 'Intel Core Ultra 7 155U', ram: [32], weight: 0.05, year: 2024 },
  { manufacturer: 'HP', model: 'EliteBook 840 G10', type: 'Laptop', cpu: 'Intel Core i7-1355U', ram: [16, 32], weight: 0.09, year: 2023 },
  { manufacturer: 'HP', model: 'EliteBook 840 G7', type: 'Laptop', cpu: 'Intel Core i5-10310U', ram: [8, 16], weight: 0.04, year: 2020 },
  { manufacturer: 'Microsoft', model: 'Surface Laptop 6 for Business', type: 'Laptop', cpu: 'Intel Core Ultra 7 165H', ram: [16, 32], weight: 0.05, year: 2024 },
  { manufacturer: 'Dell', model: 'OptiPlex 7010', type: 'Desktop', cpu: 'Intel Core i7-13700', ram: [16, 32], weight: 0.1, year: 2023 },
  { manufacturer: 'Dell', model: 'OptiPlex 7080', type: 'Desktop', cpu: 'Intel Core i7-10700', ram: [16], weight: 0.05, year: 2020 },
  { manufacturer: 'HP', model: 'Elite Mini 800 G9', type: 'Desktop', cpu: 'Intel Core i5-12500T', ram: [16], weight: 0.07, year: 2022 },
  { manufacturer: 'Lenovo', model: 'ThinkStation P360', type: 'Workstation', cpu: 'Intel Core i9-12900K', ram: [64, 128], weight: 0.03, year: 2022 },
  { manufacturer: 'Dell', model: 'Precision 3680', type: 'Workstation', cpu: 'Intel Core i9-14900K', ram: [64, 128], weight: 0.03, year: 2024 },
  { manufacturer: 'HP', model: 'Engage Flex Mini', type: 'Kiosk', cpu: 'Intel Core i3-12100T', ram: [8], weight: 0.02, year: 2022 },
  { manufacturer: 'VMware', model: 'Horizon Instant Clone', type: 'Desktop', cpu: 'Virtual 4 vCPU', ram: [8, 16], weight: 0.04, year: 2025 }
];

export const DEPARTMENTS = [
  'Finance', 'Treasury', 'Legal', 'Human Resources', 'Engineering', 'Research', 'Sales', 'Marketing',
  'Operations', 'Supply Chain', 'Customer Success', 'IT Operations', 'Security', 'Executive Office', 'Procurement', 'Facilities'
];

export const FIRST_NAMES = [
  'Olivia', 'Liam', 'Amara', 'Noah', 'Priya', 'Mateo', 'Sofia', 'Ethan', 'Hana', 'Lucas', 'Aisha', 'James', 'Mei', 'Daniel', 'Zara',
  'Gabriel', 'Ines', 'Samuel', 'Yuki', 'Owen', 'Leila', 'Henry', 'Chloe', 'Arjun', 'Nadia', 'Felix', 'Elena', 'Kofi', 'Isabel', 'Rhys',
  'Fatima', 'Marcus', 'Anya', 'Tomas', 'Grace', 'Ravi', 'Julia', 'Diego', 'Freya', 'Omar', 'Clara', 'Wei', 'Maya', 'Callum', 'Sana',
  'Victor', 'Ingrid', 'Malik', 'Aurora', 'Theo'
];

export const LAST_NAMES = [
  'Hartley', 'Okafor', 'Lindqvist', 'Nakamura', 'Patel', 'Moreau', 'Castillo', 'Whitfield', 'Brennan', 'Kowalski', 'Haddad', 'Fischer',
  'Delgado', 'Osei', 'Tanaka', 'Rasmussen', 'Mbeki', 'Novak', 'Iyer', 'Sullivan', 'Achebe', 'Varga', 'Lambert', 'Choi', 'Ferreira',
  'Ivanova', 'Grant', 'Bauer', 'Mensah', 'Quinn', 'Romero', 'Abernathy', 'Kaur', 'Larsen', 'Petrov', 'Sato', 'Dubois', 'Reyes',
  'Ellison', 'Zhang', 'Holloway', 'Nkemelu', 'Strand', 'Vasquez', 'Mahmoud', 'Fontaine', 'Ward', 'Cho', 'Bergstrom', 'Adeyemi'
];

export const ASSIGNMENT_GROUPS = [
  'SOC Tier 2',
  'SOC Tier 3 / IR',
  'Endpoint Engineering',
  'Vulnerability Management',
  'Server Operations',
  'Identity & Access',
  'Network Security'
];

export const ANALYSTS_SEED: [string, string, string][] = [
  ['Renata Okoye', 'Incident Commander', 'SOC Tier 3 / IR'],
  ['Marcus Lindqvist', 'Senior Threat Analyst', 'SOC Tier 3 / IR'],
  ['Hana Whitfield', 'SOC Analyst II', 'SOC Tier 2'],
  ['Diego Castillo', 'SOC Analyst II', 'SOC Tier 2'],
  ['Priya Raman', 'SOC Analyst I', 'SOC Tier 2'],
  ['Tomas Novak', 'Endpoint Engineer', 'Endpoint Engineering'],
  ['Aisha Haddad', 'Intune Architect', 'Endpoint Engineering'],
  ['Owen Brennan', 'ConfigMgr Engineer', 'Endpoint Engineering'],
  ['Yuki Tanaka', 'Vulnerability Lead', 'Vulnerability Management'],
  ['Kofi Mensah', 'Vulnerability Analyst', 'Vulnerability Management'],
  ['Elena Varga', 'Windows Server Lead', 'Server Operations'],
  ['Callum Grant', 'Systems Engineer', 'Server Operations'],
  ['Nadia Iyer', 'Identity Engineer', 'Identity & Access'],
  ['Felix Bauer', 'Network Security Engineer', 'Network Security']
];

export interface CveSeed {
  cve: string;
  title: string;
  vendor: string;
  product: string;
  cvss: number;
  vector: string;
  kev: boolean;
  exploitPublic: boolean;
  published: string;
  cwe: string;
  fixType: FixType;
  fixRef: string;
  fixVersion: string;
  appliesTo: string[];
  prevalence: number;
  serverPrevalence: number;
  summary: string;
  mitigation: string;
}

const CLIENT_OS = ['w11-25h2', 'w11-24h2', 'w11-23h2', 'w11-22h2', 'w10-22h2-esu', 'w10-22h2', 'w10-ltsc21'];
const ALL_OS = [...CLIENT_OS, 'ws2012r2', 'ws2016', 'ws2019', 'ws2022', 'ws2025'];
const AV_N = 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H';
const AV_L = 'CVSS:3.1/AV:L/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H';
const AV_UI = 'CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:U/C:H/I:H/A:H';

export const CVE_SEEDS: CveSeed[] = [
  { cve: 'CVE-2024-38063', title: 'Windows TCP/IP Remote Code Execution (IPv6)', vendor: 'Microsoft', product: 'Windows', cvss: 9.8, vector: AV_N, kev: false, exploitPublic: true, published: '2024-08-13', cwe: 'CWE-191', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: ALL_OS, prevalence: 0.035, serverPrevalence: 0.06, summary: 'An integer underflow in the Windows TCP/IP stack allows an unauthenticated attacker to send crafted IPv6 packets that can lead to remote code execution in kernel context.', mitigation: 'Disable IPv6 on interfaces where it is not required, or block inbound IPv6 at the host firewall until the cumulative update is applied.' },
  { cve: 'CVE-2024-49112', title: 'Windows LDAP Remote Code Execution', vendor: 'Microsoft', product: 'Windows', cvss: 9.8, vector: AV_N, kev: false, exploitPublic: true, published: '2024-12-10', cwe: 'CWE-190', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: ALL_OS, prevalence: 0.02, serverPrevalence: 0.09, summary: 'An integer overflow in the Windows LDAP client lets a remote attacker achieve code execution in the context of the LDAP service via crafted CLDAP referral responses. Domain controllers are the primary target.', mitigation: 'Restrict inbound RPC and outbound LDAP/CLDAP from domain controllers to untrusted networks until patched.' },
  { cve: 'CVE-2024-38077', title: 'Windows Remote Desktop Licensing Service RCE', vendor: 'Microsoft', product: 'Windows Server', cvss: 9.8, vector: AV_N, kev: false, exploitPublic: true, published: '2024-07-09', cwe: 'CWE-122', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: ['ws2012r2', 'ws2016', 'ws2019', 'ws2022'], prevalence: 0, serverPrevalence: 0.08, summary: 'A heap overflow in the Remote Desktop Licensing service allows unauthenticated remote code execution on servers hosting the RD Licensing role.', mitigation: 'Disable the TermServLicensing service where RD Licensing is not required and restrict TCP/135 to management networks.' },
  { cve: 'CVE-2025-21298', title: 'Windows OLE Remote Code Execution', vendor: 'Microsoft', product: 'Windows', cvss: 9.8, vector: AV_N, kev: false, exploitPublic: true, published: '2025-01-14', cwe: 'CWE-416', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: ALL_OS, prevalence: 0.03, serverPrevalence: 0.03, summary: 'A use-after-free in Windows OLE allows code execution when a user opens or previews a specially crafted RTF message in Outlook.', mitigation: 'Configure Outlook to read all standard mail in plain text until the update is deployed.' },
  { cve: 'CVE-2024-21413', title: 'Microsoft Outlook Remote Code Execution (MonikerLink)', vendor: 'Microsoft', product: 'Microsoft 365 Apps', cvss: 9.8, vector: AV_N, kev: true, exploitPublic: true, published: '2024-02-13', cwe: 'CWE-20', fixType: 'office', fixRef: 'Microsoft 365 Apps', fixVersion: '16.0.17126.20132', appliesTo: CLIENT_OS, prevalence: 0.022, serverPrevalence: 0, summary: 'Crafted "file://" moniker links bypass Outlook Protected View, leaking NTLM credentials and potentially enabling remote code execution through the preview pane.', mitigation: 'Block outbound SMB (TCP/445) at the perimeter and add privileged users to the Protected Users group.' },
  { cve: 'CVE-2023-23397', title: 'Microsoft Outlook Elevation of Privilege (NTLM relay)', vendor: 'Microsoft', product: 'Microsoft 365 Apps', cvss: 9.8, vector: AV_N, kev: true, exploitPublic: true, published: '2023-03-14', cwe: 'CWE-294', fixType: 'office', fixRef: 'Microsoft 365 Apps', fixVersion: '16.0.16130.20306', appliesTo: CLIENT_OS, prevalence: 0.006, serverPrevalence: 0, summary: 'A crafted calendar reminder with an extended MAPI property causes Outlook to authenticate to an attacker-controlled SMB server without user interaction, leaking the Net-NTLMv2 hash.', mitigation: 'Block TCP/445 outbound and enroll high-value accounts in Protected Users.' },
  { cve: 'CVE-2023-36884', title: 'Office and Windows HTML Remote Code Execution', vendor: 'Microsoft', product: 'Windows', cvss: 8.8, vector: AV_UI, kev: true, exploitPublic: true, published: '2023-07-11', cwe: 'CWE-362', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: CLIENT_OS, prevalence: 0.012, serverPrevalence: 0, summary: 'Specially crafted Office documents abuse the Windows Search handler to execute code in the context of the victim user. Exploited by Storm-0978 in targeted phishing.', mitigation: 'Enable the Defender ASR rule "Block all Office applications from creating child processes".' },
  { cve: 'CVE-2024-30088', title: 'Windows Kernel Elevation of Privilege', vendor: 'Microsoft', product: 'Windows', cvss: 7.0, vector: 'CVSS:3.1/AV:L/AC:H/PR:L/UI:N/S:U/C:H/I:H/A:H', kev: true, exploitPublic: true, published: '2024-06-11', cwe: 'CWE-367', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: ALL_OS, prevalence: 0.03, serverPrevalence: 0.05, summary: 'A TOCTOU race condition in the Windows kernel allows a local attacker to gain SYSTEM privileges. Observed in ransomware intrusion chains.', mitigation: 'No workaround. Prioritize patching on privileged-user and shared devices.' },
  { cve: 'CVE-2024-49138', title: 'Windows Common Log File System Driver EoP', vendor: 'Microsoft', product: 'Windows', cvss: 7.8, vector: AV_L, kev: true, exploitPublic: true, published: '2024-12-10', cwe: 'CWE-122', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: ALL_OS, prevalence: 0.04, serverPrevalence: 0.06, summary: 'Heap-based buffer overflow in clfs.sys lets a local attacker escalate to SYSTEM. Actively exploited in the wild.', mitigation: 'No workaround. Monitor for suspicious .blf file creation by non-system processes.' },
  { cve: 'CVE-2025-29824', title: 'Windows Common Log File System Driver EoP', vendor: 'Microsoft', product: 'Windows', cvss: 7.8, vector: AV_L, kev: true, exploitPublic: true, published: '2025-04-08', cwe: 'CWE-416', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: ALL_OS, prevalence: 0.05, serverPrevalence: 0.07, summary: 'Use-after-free in clfs.sys exploited by Storm-2460 to deploy PipeMagic and ransomware payloads after initial access.', mitigation: 'No workaround. Hunt for dllhost.exe injecting into winlogon.exe and certutil downloads.' },
  { cve: 'CVE-2025-21333', title: 'Hyper-V NT Kernel Integration VSP EoP', vendor: 'Microsoft', product: 'Windows', cvss: 7.8, vector: AV_L, kev: true, exploitPublic: true, published: '2025-01-14', cwe: 'CWE-122', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: ['w11-24h2', 'w11-23h2', 'w11-22h2', 'ws2022', 'ws2025'], prevalence: 0.03, serverPrevalence: 0.04, summary: 'Heap overflow in the Hyper-V VSP lets an attacker inside a guest or with local access escalate to SYSTEM on the host.', mitigation: 'No workaround. Restrict local logon on Hyper-V hosts.' },
  { cve: 'CVE-2024-38193', title: 'Windows Ancillary Function Driver for WinSock EoP', vendor: 'Microsoft', product: 'Windows', cvss: 7.8, vector: AV_L, kev: true, exploitPublic: true, published: '2024-08-13', cwe: 'CWE-416', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: ALL_OS, prevalence: 0.025, serverPrevalence: 0.04, summary: 'A use-after-free in afd.sys exploited by Lazarus Group to obtain SYSTEM and deploy the FudModule rootkit.', mitigation: 'No workaround. Enable Microsoft Vulnerable Driver Blocklist and HVCI.' },
  { cve: 'CVE-2024-21338', title: 'Windows Kernel EoP (AppLocker appid.sys)', vendor: 'Microsoft', product: 'Windows', cvss: 7.8, vector: AV_L, kev: true, exploitPublic: true, published: '2024-02-13', cwe: 'CWE-822', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: ALL_OS, prevalence: 0.008, serverPrevalence: 0.03, summary: 'An exposed IOCTL in appid.sys allows admin-to-kernel escalation, used to disable security tooling.', mitigation: 'Enable HVCI (Memory Integrity) to raise exploitation cost.' },
  { cve: 'CVE-2024-26169', title: 'Windows Error Reporting Service EoP', vendor: 'Microsoft', product: 'Windows', cvss: 7.8, vector: AV_L, kev: true, exploitPublic: true, published: '2024-03-12', cwe: 'CWE-269', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: ALL_OS, prevalence: 0.007, serverPrevalence: 0.04, summary: 'Improper privilege management in werkernel.sys exploited by Black Basta affiliates for SYSTEM escalation.', mitigation: 'No workaround.' },
  { cve: 'CVE-2025-24983', title: 'Windows Win32k Elevation of Privilege', vendor: 'Microsoft', product: 'Windows', cvss: 7.0, vector: 'CVSS:3.1/AV:L/AC:H/PR:L/UI:N/S:U/C:H/I:H/A:H', kev: true, exploitPublic: true, published: '2025-03-11', cwe: 'CWE-416', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: ['w10-22h2', 'w10-22h2-esu', 'w10-ltsc21', 'ws2012r2', 'ws2016'], prevalence: 0.06, serverPrevalence: 0.1, summary: 'A use-after-free in Win32k on down-level Windows used with the PipeMagic backdoor to escalate privileges.', mitigation: 'No workaround. Accelerate migration of down-level builds.' },
  { cve: 'CVE-2025-21418', title: 'Windows AFD for WinSock Elevation of Privilege', vendor: 'Microsoft', product: 'Windows', cvss: 7.8, vector: AV_L, kev: true, exploitPublic: true, published: '2025-02-11', cwe: 'CWE-122', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: ALL_OS, prevalence: 0.028, serverPrevalence: 0.04, summary: 'Heap overflow in afd.sys grants SYSTEM privileges to a local attacker.', mitigation: 'No workaround.' },
  { cve: 'CVE-2023-29360', title: 'Windows Streaming Service Proxy EoP (MSKSSRV)', vendor: 'Microsoft', product: 'Windows', cvss: 8.4, vector: 'CVSS:3.1/AV:L/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H', kev: true, exploitPublic: true, published: '2023-06-13', cwe: 'CWE-822', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: CLIENT_OS, prevalence: 0.005, serverPrevalence: 0, summary: 'Untrusted pointer dereference in mskssrv.sys allows local privilege escalation to SYSTEM.', mitigation: 'No workaround.' },
  { cve: 'CVE-2024-30051', title: 'Windows DWM Core Library Elevation of Privilege', vendor: 'Microsoft', product: 'Windows', cvss: 7.8, vector: AV_L, kev: true, exploitPublic: true, published: '2024-05-14', cwe: 'CWE-122', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: CLIENT_OS, prevalence: 0.009, serverPrevalence: 0, summary: 'Heap overflow in dwmcore.dll used to deliver QakBot and other malware with SYSTEM privileges.', mitigation: 'No workaround.' },
  { cve: 'CVE-2024-38112', title: 'Windows MSHTML Platform Spoofing', vendor: 'Microsoft', product: 'Windows', cvss: 7.5, vector: 'CVSS:3.1/AV:N/AC:H/PR:N/UI:R/S:U/C:H/I:H/A:H', kev: true, exploitPublic: true, published: '2024-07-09', cwe: 'CWE-451', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: ALL_OS, prevalence: 0.02, serverPrevalence: 0.02, summary: 'Crafted .url files invoke the retired Internet Explorer engine via "mhtml:" to run HTA payloads (Void Banshee infostealer campaigns).', mitigation: 'Block .url and .hta attachments at the mail gateway.' },
  { cve: 'CVE-2024-43573', title: 'Windows MSHTML Platform Spoofing', vendor: 'Microsoft', product: 'Windows', cvss: 6.5, vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:U/C:H/I:N/A:N', kev: true, exploitPublic: true, published: '2024-10-08', cwe: 'CWE-79', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: ALL_OS, prevalence: 0.018, serverPrevalence: 0.02, summary: 'MSHTML spoofing variant that bypasses the prior fix for CVE-2024-38112.', mitigation: 'Block .url attachments at the mail gateway.' },
  { cve: 'CVE-2024-43572', title: 'Microsoft Management Console Remote Code Execution', vendor: 'Microsoft', product: 'Windows', cvss: 7.8, vector: 'CVSS:3.1/AV:L/AC:L/PR:N/UI:R/S:U/C:H/I:H/A:H', kev: true, exploitPublic: true, published: '2024-10-08', cwe: 'CWE-707', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: ALL_OS, prevalence: 0.016, serverPrevalence: 0.02, summary: 'Malicious .msc files (GrimResource technique) execute arbitrary code when opened in MMC.', mitigation: 'Block .msc file attachments and restrict mmc.exe for standard users via WDAC/AppLocker.' },
  { cve: 'CVE-2024-21412', title: 'Internet Shortcut Files Security Feature Bypass', vendor: 'Microsoft', product: 'Windows', cvss: 8.1, vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:U/C:H/I:H/A:N', kev: true, exploitPublic: true, published: '2024-02-13', cwe: 'CWE-693', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: CLIENT_OS, prevalence: 0.006, serverPrevalence: 0, summary: 'Crafted internet shortcut files bypass Mark-of-the-Web and SmartScreen prompts; used by Water Hydra to deliver DarkMe.', mitigation: 'Block .url files from external sources.' },
  { cve: 'CVE-2024-38213', title: 'Windows Mark of the Web Security Feature Bypass', vendor: 'Microsoft', product: 'Windows', cvss: 6.5, vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:U/C:N/I:H/A:N', kev: true, exploitPublic: true, published: '2024-08-13', cwe: 'CWE-693', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: ALL_OS, prevalence: 0.014, serverPrevalence: 0.02, summary: 'Copy2Pwn technique: files copied from WebDAV shares lose Mark-of-the-Web, evading SmartScreen.', mitigation: 'Disable the WebClient service where WebDAV is not required.' },
  { cve: 'CVE-2025-24054', title: 'NTLM Hash Disclosure Spoofing', vendor: 'Microsoft', product: 'Windows', cvss: 6.5, vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:U/C:H/I:N/A:N', kev: true, exploitPublic: true, published: '2025-03-11', cwe: 'CWE-73', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: ALL_OS, prevalence: 0.045, serverPrevalence: 0.05, summary: 'Minimal interaction with a malicious .library-ms file (select, right-click, or navigate) triggers an outbound NTLM authentication, leaking the hash.', mitigation: 'Block outbound NTLM via "Network security: Restrict NTLM: Outgoing NTLM traffic to remote servers".' },
  { cve: 'CVE-2024-43451', title: 'NTLM Hash Disclosure Spoofing', vendor: 'Microsoft', product: 'Windows', cvss: 6.5, vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:U/C:H/I:N/A:N', kev: true, exploitPublic: true, published: '2024-11-12', cwe: 'CWE-73', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: ALL_OS, prevalence: 0.012, serverPrevalence: 0.02, summary: 'Interacting with a crafted file discloses the user NTLMv2 hash to a remote attacker.', mitigation: 'Restrict outgoing NTLM and enforce SMB signing.' },
  { cve: 'CVE-2023-24932', title: 'Secure Boot Security Feature Bypass (BlackLotus)', vendor: 'Microsoft', product: 'Windows', cvss: 6.7, vector: 'CVSS:3.1/AV:P/AC:H/PR:H/UI:N/S:U/C:H/I:H/A:H', kev: false, exploitPublic: true, published: '2023-05-09', cwe: 'CWE-287', fixType: 'secureboot', fixRef: 'DBX + Windows UEFI CA 2023', fixVersion: 'Boot manager signed by Windows UEFI CA 2023', appliesTo: ALL_OS, prevalence: 0.21, serverPrevalence: 0.3, summary: 'Vulnerable boot managers can be used to bypass Secure Boot and install the BlackLotus UEFI bootkit. Full mitigation requires revoking the PCA 2011 signed boot manager.', mitigation: 'Apply the staged Secure Boot revocation (AvailableUpdates) after validating firmware and recovery media.' },
  { cve: 'CVE-2024-20666', title: 'BitLocker Security Feature Bypass (WinRE)', vendor: 'Microsoft', product: 'Windows', cvss: 6.6, vector: 'CVSS:3.1/AV:P/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H', kev: false, exploitPublic: false, published: '2024-01-09', cwe: 'CWE-284', fixType: 'os-cu', fixRef: 'WinRE Safe OS Dynamic Update', fixVersion: 'WinRE version >= 10.0.22621.3000', appliesTo: CLIENT_OS, prevalence: 0.07, serverPrevalence: 0, summary: 'Physical attacker can bypass BitLocker Device Encryption through the Windows Recovery Environment. Remediation fails (0x80070643) when the WinRE partition is smaller than 250 MB.', mitigation: 'Use TPM+PIN protectors on high-risk mobile devices.' },
  { cve: 'CVE-2020-1472', title: 'Netlogon Elevation of Privilege (Zerologon)', vendor: 'Microsoft', product: 'Windows Server', cvss: 10.0, vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H', kev: true, exploitPublic: true, published: '2020-08-11', cwe: 'CWE-330', fixType: 'config', fixRef: 'FullSecureChannelProtection', fixVersion: 'Enforcement mode', appliesTo: ['ws2012r2', 'ws2016'], prevalence: 0, serverPrevalence: 0.04, summary: 'A cryptographic flaw in Netlogon lets an unauthenticated attacker with network access to a DC reset the DC machine account password and take over the domain.', mitigation: 'Set FullSecureChannelProtection=1 and monitor Event IDs 5827-5829.' },
  { cve: 'CVE-2021-34527', title: 'Windows Print Spooler RCE (PrintNightmare)', vendor: 'Microsoft', product: 'Windows', cvss: 8.8, vector: 'CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H', kev: true, exploitPublic: true, published: '2021-07-01', cwe: 'CWE-269', fixType: 'config', fixRef: 'RestrictDriverInstallationToAdministrators', fixVersion: 'Spooler hardening', appliesTo: ALL_OS, prevalence: 0.004, serverPrevalence: 0.12, summary: 'Print Spooler improperly performs privileged file operations, allowing remote code execution as SYSTEM. Domain controllers running the spooler are high-value targets.', mitigation: 'Disable the Print Spooler service on domain controllers and servers that do not print.' },
  { cve: 'CVE-2022-30190', title: 'MSDT Remote Code Execution (Follina)', vendor: 'Microsoft', product: 'Windows', cvss: 7.8, vector: 'CVSS:3.1/AV:L/AC:L/PR:N/UI:R/S:U/C:H/I:H/A:H', kev: true, exploitPublic: true, published: '2022-05-30', cwe: 'CWE-610', fixType: 'config', fixRef: 'ms-msdt protocol removal', fixVersion: 'Protocol handler removed', appliesTo: ['w10-22h2', 'w10-ltsc21', 'ws2012r2', 'ws2016'], prevalence: 0.012, serverPrevalence: 0.04, summary: 'Office documents can invoke the ms-msdt: URL protocol to run PowerShell via the Support Diagnostic Tool.', mitigation: 'Remove the ms-msdt protocol handler registration.' },
  { cve: 'CVE-2023-4863', title: 'libwebp Heap Buffer Overflow', vendor: 'Google', product: 'Google Chrome', cvss: 8.8, vector: AV_UI, kev: true, exploitPublic: true, published: '2023-09-12', cwe: 'CWE-787', fixType: 'browser', fixRef: 'Google Chrome', fixVersion: '116.0.5845.187', appliesTo: CLIENT_OS, prevalence: 0.004, serverPrevalence: 0.01, summary: 'Heap buffer overflow in libwebp allows remote code execution via a crafted WebP image. Exploited as a zero-day.', mitigation: 'Force browser relaunch via policy RelaunchNotification.' },
  { cve: 'CVE-2024-7971', title: 'Chrome V8 Type Confusion', vendor: 'Google', product: 'Google Chrome', cvss: 8.8, vector: AV_UI, kev: true, exploitPublic: true, published: '2024-08-21', cwe: 'CWE-843', fixType: 'browser', fixRef: 'Google Chrome', fixVersion: '128.0.6613.84', appliesTo: CLIENT_OS, prevalence: 0.011, serverPrevalence: 0.01, summary: 'Type confusion in V8 exploited by Citrine Sleet for remote code execution in the renderer.', mitigation: 'Enforce Chrome auto-update and relaunch deadlines.' },
  { cve: 'CVE-2024-4671', title: 'Chrome Visuals Use-After-Free', vendor: 'Google', product: 'Google Chrome', cvss: 9.6, vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:C/C:H/I:H/A:H', kev: true, exploitPublic: true, published: '2024-05-14', cwe: 'CWE-416', fixType: 'browser', fixRef: 'Google Chrome', fixVersion: '124.0.6367.201', appliesTo: CLIENT_OS, prevalence: 0.007, serverPrevalence: 0, summary: 'A use-after-free in the Visuals component enables sandbox escape via a crafted HTML page.', mitigation: 'Enforce Chrome auto-update and relaunch deadlines.' },
  { cve: 'CVE-2023-38831', title: 'WinRAR Code Execution via Crafted Archive', vendor: 'RARLAB', product: 'WinRAR', cvss: 7.8, vector: 'CVSS:3.1/AV:L/AC:L/PR:N/UI:R/S:U/C:H/I:H/A:H', kev: true, exploitPublic: true, published: '2023-08-23', cwe: 'CWE-351', fixType: 'app', fixRef: 'WinRAR', fixVersion: '6.23', appliesTo: CLIENT_OS, prevalence: 0.018, serverPrevalence: 0, summary: 'Opening a benign-looking file inside a crafted ZIP executes a script in a same-named folder. Widely exploited against finance users.', mitigation: 'Remove WinRAR and standardize on the Windows built-in archive handler.' },
  { cve: 'CVE-2025-0411', title: '7-Zip Mark-of-the-Web Bypass', vendor: 'Igor Pavlov', product: '7-Zip', cvss: 7.0, vector: 'CVSS:3.1/AV:L/AC:L/PR:N/UI:R/S:U/C:H/I:H/A:H', kev: true, exploitPublic: true, published: '2025-01-25', cwe: 'CWE-693', fixType: 'app', fixRef: '7-Zip', fixVersion: '24.09', appliesTo: CLIENT_OS, prevalence: 0.06, serverPrevalence: 0.05, summary: 'Files extracted from nested archives do not inherit Mark-of-the-Web, allowing SmartScreen bypass. Exploited against Ukrainian organizations.', mitigation: 'Upgrade to 7-Zip 24.09 or later.' },
  { cve: 'CVE-2023-21608', title: 'Adobe Acrobat Reader Use-After-Free', vendor: 'Adobe', product: 'Acrobat Reader DC', cvss: 7.8, vector: 'CVSS:3.1/AV:L/AC:L/PR:N/UI:R/S:U/C:H/I:H/A:H', kev: true, exploitPublic: true, published: '2023-01-10', cwe: 'CWE-416', fixType: 'app', fixRef: 'Acrobat Reader DC', fixVersion: '22.003.20310', appliesTo: CLIENT_OS, prevalence: 0.009, serverPrevalence: 0, summary: 'Use-after-free in Acrobat Reader allows code execution when opening a malicious PDF.', mitigation: 'Enable Protected Mode and Protected View for all files.' },
  { cve: 'CVE-2021-44228', title: 'Apache Log4j2 JNDI Remote Code Execution (Log4Shell)', vendor: 'Apache', product: 'Log4j', cvss: 10.0, vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H', kev: true, exploitPublic: true, published: '2021-12-10', cwe: 'CWE-917', fixType: 'scan', fixRef: 'log4j-core', fixVersion: '2.17.1', appliesTo: ['ws2016', 'ws2019', 'ws2012r2'], prevalence: 0, serverPrevalence: 0.03, summary: 'JNDI lookups in log messages allow unauthenticated remote code execution in applications bundling vulnerable log4j-core.', mitigation: 'Remove JndiLookup.class from log4j-core JARs or set LOG4J_FORMAT_MSG_NO_LOOKUPS=true for 2.10+.' },
  { cve: 'CVE-2024-30078', title: 'Windows Wi-Fi Driver Remote Code Execution', vendor: 'Microsoft', product: 'Windows', cvss: 8.8, vector: 'CVSS:3.1/AV:A/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H', kev: false, exploitPublic: false, published: '2024-06-11', cwe: 'CWE-20', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: CLIENT_OS, prevalence: 0.025, serverPrevalence: 0, summary: 'An attacker within Wi-Fi range can send a malicious network packet to achieve code execution on laptops without authentication.', mitigation: 'No workaround. Prioritize mobile and travel devices.' },
  { cve: 'CVE-2024-38202', title: 'Windows Update Stack Elevation of Privilege (Downdate)', vendor: 'Microsoft', product: 'Windows', cvss: 7.3, vector: 'CVSS:3.1/AV:L/AC:L/PR:L/UI:R/S:U/C:H/I:H/A:H', kev: false, exploitPublic: true, published: '2024-08-07', cwe: 'CWE-269', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: CLIENT_OS, prevalence: 0.03, serverPrevalence: 0, summary: 'Windows Update rollback abuse lets an attacker reintroduce previously fixed vulnerabilities and bypass VBS protections.', mitigation: 'Enable the opt-in revocation policy for VBS system files.' },
  { cve: 'CVE-2023-44487', title: 'HTTP/2 Rapid Reset Denial of Service', vendor: 'Microsoft', product: 'IIS / HTTP.sys', cvss: 7.5, vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H', kev: true, exploitPublic: true, published: '2023-10-10', cwe: 'CWE-400', fixType: 'os-cu', fixRef: 'CU', fixVersion: 'Latest cumulative update', appliesTo: ['ws2016', 'ws2019', 'ws2022', 'ws2012r2'], prevalence: 0, serverPrevalence: 0.14, summary: 'Rapid HTTP/2 stream resets exhaust server resources. Affects IIS and HTTP.sys-based services including ConfigMgr distribution points.', mitigation: 'Disable HTTP/2 via EnableHttp2Tls/EnableHttp2Cleartext registry values on exposed servers.' }
];

export const MITRE: { tactic: string; technique: string; name: string; weight: number }[] = [
  { tactic: 'Initial Access', technique: 'T1566.001', name: 'Spearphishing Attachment', weight: 10 },
  { tactic: 'Initial Access', technique: 'T1566.002', name: 'Spearphishing Link', weight: 8 },
  { tactic: 'Initial Access', technique: 'T1078', name: 'Valid Accounts', weight: 4 },
  { tactic: 'Execution', technique: 'T1059.001', name: 'PowerShell', weight: 9 },
  { tactic: 'Execution', technique: 'T1204.002', name: 'User Execution: Malicious File', weight: 8 },
  { tactic: 'Persistence', technique: 'T1547.001', name: 'Registry Run Keys / Startup Folder', weight: 5 },
  { tactic: 'Persistence', technique: 'T1053.005', name: 'Scheduled Task', weight: 5 },
  { tactic: 'Privilege Escalation', technique: 'T1068', name: 'Exploitation for Privilege Escalation', weight: 4 },
  { tactic: 'Privilege Escalation', technique: 'T1055', name: 'Process Injection', weight: 4 },
  { tactic: 'Defense Evasion', technique: 'T1562.001', name: 'Disable or Modify Tools', weight: 5 },
  { tactic: 'Defense Evasion', technique: 'T1553.005', name: 'Mark-of-the-Web Bypass', weight: 4 },
  { tactic: 'Credential Access', technique: 'T1003.001', name: 'LSASS Memory', weight: 4 },
  { tactic: 'Credential Access', technique: 'T1110.003', name: 'Password Spraying', weight: 6 },
  { tactic: 'Credential Access', technique: 'T1558.003', name: 'Kerberoasting', weight: 3 },
  { tactic: 'Discovery', technique: 'T1087.002', name: 'Domain Account Discovery', weight: 4 },
  { tactic: 'Discovery', technique: 'T1018', name: 'Remote System Discovery', weight: 4 },
  { tactic: 'Lateral Movement', technique: 'T1021.001', name: 'Remote Desktop Protocol', weight: 3 },
  { tactic: 'Lateral Movement', technique: 'T1021.002', name: 'SMB/Windows Admin Shares', weight: 3 },
  { tactic: 'Collection', technique: 'T1560.001', name: 'Archive via Utility', weight: 2 },
  { tactic: 'Command and Control', technique: 'T1071.001', name: 'Web Protocols', weight: 5 },
  { tactic: 'Command and Control', technique: 'T1105', name: 'Ingress Tool Transfer', weight: 5 },
  { tactic: 'Exfiltration', technique: 'T1567.002', name: 'Exfiltration to Cloud Storage', weight: 2 },
  { tactic: 'Impact', technique: 'T1486', name: 'Data Encrypted for Impact', weight: 1 },
  { tactic: 'Impact', technique: 'T1490', name: 'Inhibit System Recovery', weight: 1 }
];

export const TACTICS = [
  'Initial Access', 'Execution', 'Persistence', 'Privilege Escalation', 'Defense Evasion', 'Credential Access',
  'Discovery', 'Lateral Movement', 'Collection', 'Command and Control', 'Exfiltration', 'Impact'
];

export const DETECTION_SOURCES = [
  'Defender for Endpoint', 'Defender for Office 365', 'Defender for Identity', 'Entra ID Protection', 'Sentinel Analytics', 'Defender for Cloud Apps'
];

export const THREAT_DESCRIPTIONS: Record<string, string[]> = {
  'T1566.001': ['ISO attachment with embedded LNK delivered to finance mailbox', 'Macro-enabled invoice opened from external sender'],
  'T1566.002': ['User clicked credential-harvesting link mimicking SharePoint sign-in', 'QR-code phishing redirect to adversary-in-the-middle proxy'],
  'T1078': ['Successful sign-in from anonymizing infrastructure using valid credentials', 'Service account used interactively outside change window'],
  'T1059.001': ['Encoded PowerShell command spawned by winword.exe', 'PowerShell download cradle invoking remote script'],
  'T1204.002': ['User executed unsigned binary from Downloads folder', 'Malicious .msc file launched by explorer.exe'],
  'T1547.001': ['New Run key value pointing to %APPDATA% executable', 'Startup folder LNK persisting obfuscated script'],
  'T1053.005': ['Scheduled task created with SYSTEM principal by non-admin process', 'Hidden scheduled task executing rundll32 every 15 minutes'],
  'T1068': ['clfs.sys exploitation pattern followed by SYSTEM token', 'Kernel exploit behavior detected in dllhost.exe'],
  'T1055': ['Process hollowing into svchost.exe', 'Remote thread injection into explorer.exe'],
  'T1562.001': ['Attempt to tamper with Defender real-time protection', 'Security service stopped via sc.exe'],
  'T1553.005': ['Payload extracted from nested archive without Mark-of-the-Web', 'WebDAV copy stripped Zone.Identifier stream'],
  'T1003.001': ['LSASS memory access by comsvcs.dll MiniDump', 'Suspicious handle to lsass.exe from unsigned process'],
  'T1110.003': ['Password spray: 412 failed sign-ins across 96 accounts', 'Legacy authentication spray against Exchange Online'],
  'T1558.003': ['Anomalous RC4 TGS requests for SQL service SPNs', 'Kerberoasting activity from workstation'],
  'T1087.002': ['net group "Domain Admins" /domain executed', 'AdFind enumeration of domain trust objects'],
  'T1018': ['Internal network sweep on TCP/445 from workstation', 'nltest /dclist enumeration'],
  'T1021.001': ['RDP session from workstation to tier-0 server', 'Unusual RDP logon chain across three hosts'],
  'T1021.002': ['PsExec-style service creation via ADMIN$ share', 'Remote service installation over SMB'],
  'T1560.001': ['7-Zip archive with password created in temp directory', 'Large RAR archive staged in user profile'],
  'T1071.001': ['Beaconing to newly registered domain over HTTPS', 'Cobalt Strike malleable C2 profile detected'],
  'T1105': ['certutil.exe used to download remote payload', 'bitsadmin transfer from untrusted host'],
  'T1567.002': ['2.4 GB upload to personal cloud storage', 'rclone execution with cloud remote configuration'],
  'T1486': ['Mass file rename with unknown extension on file share', 'Ransomware canary file modified'],
  'T1490': ['vssadmin delete shadows /all /quiet executed', 'wbadmin delete catalog invoked']
};

export const PATCH_ERRORS: PatchErrorCode[] = [
  { code: '0x80070643', name: 'ERROR_INSTALL_FAILURE', meaning: 'Fatal error during installation. For WinRE/Safe OS updates this almost always means the recovery partition is smaller than required.', fix: 'Resize the WinRE partition by at least 250 MB, re-enable WinRE, then re-run the update scan.' },
  { code: '0x80070070', name: 'ERROR_DISK_FULL', meaning: 'Not enough free space on the system volume to stage the update.', fix: 'Run component store cleanup, purge the ConfigMgr client cache and temp folders, then re-evaluate deployments.' },
  { code: '0x800f081f', name: 'CBS_E_SOURCE_MISSING', meaning: 'Component Based Servicing could not find source files; the component store is likely corrupt.', fix: 'Repair the component store with DISM RestoreHealth and SFC, then retry the deployment.' },
  { code: '0x80240022', name: 'WU_E_ALL_UPDATES_FAILED', meaning: 'All updates in the operation failed; typically a corrupted Windows Update datastore.', fix: 'Reset Windows Update components (SoftwareDistribution and catroot2) and trigger a new scan.' },
  { code: '0x8024402c', name: 'WU_E_PT_WINHTTP_NAME_NOT_RESOLVED', meaning: 'The client could not resolve or reach the software update point (proxy or DNS).', fix: 'Validate WinHTTP proxy and DNS resolution for the SUP, then trigger a scan cycle.' },
  { code: '0x80070005', name: 'E_ACCESSDENIED', meaning: 'Access denied while writing to the update store or registry; often caused by third-party security tooling or broken ACLs.', fix: 'Reset Windows Update component ACLs and services, check for AV exclusions, retry.' },
  { code: '0x87d00664', name: 'CI_E_UPDATES_HANDLER_JOB_TIMEOUT', meaning: 'ConfigMgr updates handler job timed out before completing installation.', fix: 'Restart the SMS Agent Host service, clear stuck jobs, and re-run the Software Updates Deployment Evaluation Cycle.' },
  { code: '0x800f0922', name: 'CBS_E_INSTALLERS_FAILED', meaning: 'Servicing failed, commonly due to an insufficient System Reserved partition or a VPN blocking the servicing connection.', fix: 'Check System Reserved free space and Secure Boot servicing state, disconnect VPN and retry.' }
];

export const PATCH_ERRORS_BY_CODE: Record<string, PatchErrorCode> = Object.fromEntries(PATCH_ERRORS.map((e) => [e.code, e]));

export const APP_CATALOG: Record<string, { displayName: string; regName: string; package: string; exe: string; args: string }> = {
  'WinRAR': { displayName: 'WinRAR', regName: 'WinRAR', package: 'WinRAR\\winrar-x64-701.exe', exe: 'C:\\Program Files\\WinRAR\\WinRAR.exe', args: '/S' },
  '7-Zip': { displayName: '7-Zip', regName: '7-Zip', package: '7-Zip\\7z2409-x64.msi', exe: 'C:\\Program Files\\7-Zip\\7z.exe', args: '/qn /norestart' },
  'Acrobat Reader DC': { displayName: 'Adobe Acrobat', regName: 'Adobe Acrobat', package: 'Adobe\\AcroRdrDCx642500120432_MUI.exe', exe: 'C:\\Program Files\\Adobe\\Acrobat DC\\Acrobat\\Acrobat.exe', args: '/sAll /rs /msi EULA_ACCEPT=YES' }
};
