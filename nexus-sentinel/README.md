# Nexus Sentinel

Enterprise cybersecurity command platform: threat radar, vulnerability intelligence, patch command center, simulated AI analyst, infrastructure health, incident war room and asset intelligence over a synthetic 7,000-endpoint Windows estate.

![Command Center at 1920×1080](docs/command-center-1920x1080.png)

> **All data is synthetic. All integrations (ServiceNow, ConfigMgr, Defender XDR, AI analyst) are simulated in the browser.** No network calls are made to external systems. Every simulated surface is labelled in the UI.

## Run

```powershell
cd nexus-sentinel
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production bundle in dist/
npm run preview    # serve dist/ on http://localhost:4173
```

Requirements: Node.js 18+.

### End-to-end tests

```powershell
npm run dev                      # in one terminal
npm run test:e2e                 # in another (requires the Playwright package and Chromium)
```

`scripts/e2e.cjs` exercises every module workflow (drill-downs, device actions, retries, incident lifecycle, ServiceNow outage handling, AI analyst intents, script generation), fuzz-clicks every visible button on every module while asserting no runtime errors, verifies the Command Center fits 1920×1080 without scrolling, and checks 390 px mobile layouts for horizontal overflow. Override the target with `BASE_URL`.

## Modules

| Route | Module | Highlights |
|---|---|---|
| `#/overview` | Command Center | 6 KPI drill-downs, animated ATT&CK threat radar, 30/90/180-day posture trend with Patch Tuesday markers and per-day drill-down, incident pulse, priority CVEs, servicing rings, 80-DP health matrix, site exposure. Fits 1920×1080 with no vertical scroll. |
| `#/threats` | Cyber Threat Radar | Severity/status/source/tactic filters, live simulated detection stream (pausable), tactic × hour heatmap, source donut, most-targeted hosts, detection drawer with isolate / triage / incident creation. |
| `#/vulns` | Vulnerability Intelligence | 40 real CVEs scored by the Nexus Risk Score, risk matrix (CVSS × EPSS × exposure), aging, product exposure, sortable register, per-CVE remediation, PowerShell + verification scripts, simulated change request. |
| `#/patch` | Patch Command Center | October 2026 servicing campaign by ring, compliance and failure trends, failure-code analytics, multi-select remediation workbench with simulated retries, per-error-code PowerShell playbooks. |
| `#/ai` | AI Security Analyst | Deterministic, clearly labelled **simulated** analyst: risk briefing, exposure mapping, ring-based remediation plan, verification steps with evidence script, PowerShell generation, change draft, fleet prioritisation, free-text intent routing, streamed responses. |
| `#/infra` | Infrastructure Health | 150 servers incl. 80 distribution points, health by role, resource pressure, DP content library status and simulated redistribution, Windows lifecycle timeline (Server 2012 R2 post-ESU, Server 2016 Jan 12 2027, Win 11 23H2 Nov 10 2026). |
| `#/warroom` | Incident War Room | Kanban with drag-and-drop state changes, ownership/assignment-group workflows, escalation, SLA timers, work notes, team workload, ServiceNow sync log with configurable outage / auth / rate-limit failures and retry. |
| `#/assets` | Asset Intelligence | Virtualised 7,000-row inventory, 8 filter dimensions, bulk policy sync / incident / CSV export, OS / hardware-age / model analytics, full device drawer with response actions and consolidated remediation script. |

Global: `Ctrl+K` command palette across endpoints, servers, CVEs, incidents and modules; stacked drill-down drawers with back navigation; toasts; error boundary per module; `?fail=1` injects a load failure to demonstrate the error/retry state.

## Architecture

```
src/
  data/        types, reference catalog (sites, OS lifecycle, CVEs, ATT&CK, error codes), seeded generator, async loader
  services/    scoring (Nexus Risk Score), PowerShell generators, ServiceNow simulator, AI analyst engine, drill-down builder
  store/       AppStore context: routing, overlays, modals, toasts, simulated live feed, device actions, incident workflows
  components/  ui primitives (Panel, Button, Badge, Tabs, VirtualTable, CodeBlock, Drawer, Modal, states), SVG charts, shell
  overlays/    Endpoint, Server, Vulnerability, Incident, Threat and Drill-down drawers; script / incident / integration modals
  modules/     one file per module
```

- Data is generated once from a fixed seed (`mulberry32`) so every session is reproducible; the simulated clock is anchored to 2026-11-03 14:30 UTC.
- Charts are dependency-free SVG components with hover tooltips and click-through drill-downs.
- Generated PowerShell targets Windows PowerShell 5.1, is idempotent, supports `-WhatIf`, logs to `%ProgramData%\NexusSentinel\Logs`, and returns 0 / 1 / 2 / 3010 exit codes for ConfigMgr and Intune. Review and pilot before production use.

## Nexus Risk Score

`(CVSS − 4) × 9` + exploitation (KEV +20, public exploit +9) + `EPSS × 14` (max 12) + environmental exposure (log-scaled affected assets, max 8) + asset criticality (servers / privileged users, max 5) + exposure age (max 3), clamped to 0–100. Bands: Critical ≥ 80 (7-day SLA), High ≥ 65 (14), Medium ≥ 45 (30), Low (90).
