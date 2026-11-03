import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { loadDataset, type LoadStage } from '../data/index';
import type { Dataset, Incident, IncidentState, Priority, ThreatEvent, TimelineEntry } from '../data/types';
import { HOUR, MITRE } from '../data/catalog';
import { simNow } from '../lib/clock';
import { makeThreat } from '../data/generate';
import { mulberry32 } from '../lib/rng';
import * as sn from '../services/servicenow';
import type { GeneratedScript } from '../services/scripts';
import { scoreEndpoint } from '../services/scoring';

export type RouteId = 'overview' | 'threats' | 'vulns' | 'patch' | 'ai' | 'infra' | 'warroom' | 'assets';

export interface DrillRow { kind: 'endpoint' | 'server' | 'vuln' | 'incident' | 'threat'; id: number | string }

export interface DrillConfig {
  title: string;
  subtitle?: string;
  headline?: { label: string; value: string; tone?: 'critical' | 'high' | 'medium' | 'good' | 'accent' };
  breakdown?: { title: string; items: { label: string; value: number; tone?: string; drill?: string }[]; format?: 'pct' | 'num' };
  trend?: { title: string; labels: string[]; values: number[]; unit?: string };
  rows?: DrillRow[];
  rowsTitle?: string;
  link?: { label: string; route: RouteId; params?: Record<string, string> };
}

export type Overlay =
  | { kind: 'endpoint'; idx: number }
  | { kind: 'server'; idx: number }
  | { kind: 'vuln'; idx: number }
  | { kind: 'incident'; id: string }
  | { kind: 'threat'; id: string }
  | { kind: 'drill'; key: string };

export interface CreateIncidentPreset {
  title?: string;
  description?: string;
  priority?: Priority;
  category?: string;
  assignmentGroup?: string;
  devices?: number[];
  servers?: number[];
  cve?: string;
  technique?: string;
}

export type Modal =
  | { kind: 'script'; script: GeneratedScript }
  | { kind: 'createIncident'; preset: CreateIncidentPreset }
  | { kind: 'palette' }
  | { kind: 'snLog'; entryId?: string };

export interface Toast { id: number; tone: 'good' | 'critical' | 'warning' | 'info'; title: string; body?: string }

export type DeviceActionKind = 'isolate' | 'release' | 'scan' | 'sync' | 'restart' | 'retry';
export interface DeviceAction { id: string; kind: DeviceActionKind; state: 'running' | 'succeeded' | 'failed'; at: number; detail: string }

export interface SimClock { now: number }

interface Store {
  status: 'loading' | 'ready' | 'error';
  stage: LoadStage;
  error: string | null;
  reload: () => void;
  data: Dataset;
  version: number;
  bump: () => void;
  route: RouteId;
  params: Record<string, string>;
  navigate: (r: RouteId, params?: Record<string, string>) => void;
  overlays: Overlay[];
  open: (o: Overlay) => void;
  closeOverlay: () => void;
  closeAllOverlays: () => void;
  modal: Modal | null;
  openModal: (m: Modal) => void;
  closeModal: () => void;
  toasts: Toast[];
  toast: (t: Omit<Toast, 'id'>) => void;
  dismissToast: (id: number) => void;
  live: boolean;
  setLive: (v: boolean) => void;
  newThreatIds: Set<string>;
  snConfig: sn.SnConfig;
  setSnConfig: (c: Partial<sn.SnConfig>) => void;
  snLog: sn.SnLogEntry[];
  createIncident: (p: Required<Pick<CreateIncidentPreset, 'title' | 'priority' | 'assignmentGroup'>> & CreateIncidentPreset & { assignee: string | null }) => Promise<Incident>;
  updateIncident: (id: string, patch: Partial<Pick<Incident, 'state' | 'assignee' | 'assignmentGroup' | 'priority'>>, note?: { kind: TimelineEntry['kind']; text: string }) => Promise<void>;
  addNote: (id: string, text: string) => Promise<void>;
  retrySync: (id: string) => Promise<void>;
  createChange: (fields: Record<string, string>) => Promise<string | null>;
  testSn: () => Promise<void>;
  deviceActions: Record<number, DeviceAction[]>;
  runDeviceAction: (idx: number, kind: DeviceActionKind) => void;
  isolated: Set<number>;
  retryDeployments: (idxs: number[]) => void;
  retrying: Record<number, 'running' | 'succeeded' | 'failed'>;
  aiVuln: number | null;
  setAiVuln: (i: number | null) => void;
  operator: string;
}

const Ctx = createContext<Store | null>(null);

const ROUTES: RouteId[] = ['overview', 'threats', 'vulns', 'patch', 'ai', 'infra', 'warroom', 'assets'];

function parseHash(): { route: RouteId; params: Record<string, string> } {
  const h = window.location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  const route = (ROUTES.includes(path as RouteId) ? path : 'overview') as RouteId;
  const params: Record<string, string> = {};
  new URLSearchParams(qs ?? '').forEach((v, k) => (params[k] = v));
  return { route, params };
}

const OPERATOR = 'Renata Okoye';

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Store['status']>('loading');
  const [stage, setStage] = useState<LoadStage>({ label: 'Initialising', progress: 0 });
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<Dataset | null>(null);
  const [version, setVersion] = useState(0);
  const [{ route, params }, setRoute] = useState(parseHash);
  const [overlays, setOverlays] = useState<Overlay[]>([]);
  const [modal, setModal] = useState<Modal | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [live, setLive] = useState(true);
  const [newThreatIds, setNewThreatIds] = useState<Set<string>>(new Set());
  const [snConfig, setSnConfigState] = useState<sn.SnConfig>({ connected: true, simulateOutage: false, failureRate: 0.04 });
  const [snLog, setSnLog] = useState<sn.SnLogEntry[]>([]);
  const [deviceActions, setDeviceActions] = useState<Record<number, DeviceAction[]>>({});
  const [isolated, setIsolated] = useState<Set<number>>(new Set());
  const [retrying, setRetrying] = useState<Record<number, 'running' | 'succeeded' | 'failed'>>({});
  const [aiVuln, setAiVuln] = useState<number | null>(null);
  const toastId = useRef(1);
  const snRef = useRef(snConfig);
  snRef.current = snConfig;
  const dataRef = useRef<Dataset | null>(null);
  dataRef.current = data;
  const rngRef = useRef(mulberry32(0xa11ce));
  const loadAttempt = useRef(0);

  const bump = useCallback(() => setVersion((v) => v + 1), []);

  const failConsumed = useRef(false);
  const load = useCallback(() => {
    setStatus('loading');
    setError(null);
    const attempt = ++loadAttempt.current;
    const fail = new URLSearchParams(window.location.search).has('fail') && !failConsumed.current;
    loadDataset((s) => attempt === loadAttempt.current && setStage(s), { fail })
      .then((d) => {
        if (attempt !== loadAttempt.current) return;
        setData(d);
        setStatus('ready');
      })
      .catch((e: Error) => {
        if (attempt !== loadAttempt.current) return;
        failConsumed.current = true;
        setError(e.message);
        setStatus('error');
      });
  }, []);

  useEffect(() => {
    load();
    return () => {
      loadAttempt.current++;
    };
  }, [load]);

  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = useCallback((r: RouteId, p: Record<string, string> = {}) => {
    const qs = new URLSearchParams(p).toString();
    const next = `#/${r}${qs ? '?' + qs : ''}`;
    if (window.location.hash === next) setRoute({ route: r, params: p });
    else window.location.hash = next;
    setOverlays([]);
  }, []);

  const toast = useCallback((t: Omit<Toast, 'id'>) => {
    const id = toastId.current++;
    setToasts((ts) => [...ts.slice(-4), { ...t, id }]);
    setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), t.tone === 'critical' ? 7000 : 4500);
  }, []);
  const dismissToast = useCallback((id: number) => setToasts((ts) => ts.filter((x) => x.id !== id)), []);

  const open = useCallback((o: Overlay) => setOverlays((s) => [...s.filter((x) => JSON.stringify(x) !== JSON.stringify(o)), o].slice(-4)), []);
  const closeOverlay = useCallback(() => setOverlays((s) => s.slice(0, -1)), []);
  const closeAllOverlays = useCallback(() => setOverlays([]), []);
  const openModal = useCallback((m: Modal) => setModal(m), []);
  const closeModal = useCallback(() => setModal(null), []);

  const logSn = useCallback((e: sn.SnLogEntry) => setSnLog((l) => [e, ...l].slice(0, 200)), []);

  const withSn = useCallback(
    async <T,>(fn: () => Promise<T & { entry: sn.SnLogEntry }>): Promise<T | null> => {
      try {
        const res = await fn();
        logSn(res.entry);
        return res;
      } catch (e) {
        if (e instanceof sn.ServiceNowError) {
          logSn(e.entry);
          return null;
        }
        throw e;
      }
    },
    [logSn]
  );

  const setSnConfig = useCallback((c: Partial<sn.SnConfig>) => setSnConfigState((s) => ({ ...s, ...c })), []);

  const createIncident: Store['createIncident'] = useCallback(
    async (p) => {
      const d = dataRef.current!;
      const now = simNow();
      const slaHours = { P1: 4, P2: 24, P3: 72, P4: 168 }[p.priority];
      const inc: Incident = {
        id: `INC-L${Date.now().toString(36)}`,
        number: 'Pending…',
        sysId: '',
        title: p.title,
        description: p.description ?? '',
        priority: p.priority,
        state: p.assignee ? 'Assigned' : 'New',
        category: p.category ?? 'Security Incident',
        assignmentGroup: p.assignmentGroup,
        assignee: p.assignee,
        opened: now,
        updated: now,
        slaDue: now + slaHours * HOUR,
        devices: p.devices ?? [],
        servers: p.servers ?? [],
        cve: p.cve,
        technique: p.technique,
        timeline: [{ at: now, actor: OPERATOR, kind: 'created', text: 'Incident created in Nexus Sentinel.' }],
        syncState: 'Pending'
      };
      if (p.assignee) inc.timeline.push({ at: now, actor: OPERATOR, kind: 'assigned', text: `Assigned to ${p.assignee} (${p.assignmentGroup}).` });
      d.incidents.unshift(inc);
      bump();
      const res = await withSn(() => sn.createIncident(snRef.current, sn.incidentPayload(inc)));
      if (res) {
        inc.number = res.number;
        inc.sysId = res.sysId;
        inc.syncState = 'Synced';
        inc.lastSync = simNow();
        inc.timeline.push({ at: now + 1000, actor: 'ServiceNow Connector (simulated)', kind: 'sync', text: `Record ${res.number} created (HTTP 201).` });
        toast({ tone: 'good', title: `${res.number} created`, body: 'Simulated ServiceNow record created and linked.' });
      } else {
        inc.number = 'LOCAL-' + inc.id.slice(-5).toUpperCase();
        inc.syncState = 'Error';
        inc.timeline.push({ at: now + 1000, actor: 'ServiceNow Connector (simulated)', kind: 'sync', text: 'Create failed. Incident retained locally; retry from the incident panel.' });
        toast({ tone: 'critical', title: 'ServiceNow sync failed', body: 'Incident saved locally. Open the integration log for details.' });
      }
      bump();
      return inc;
    },
    [bump, toast, withSn]
  );

  const syncIncident = useCallback(
    async (inc: Incident, fields: Record<string, string>, label: string) => {
      inc.syncState = 'Pending';
      bump();
      if (!inc.sysId) {
        const res = await withSn(() => sn.createIncident(snRef.current, sn.incidentPayload(inc)));
        if (res) {
          inc.number = res.number;
          inc.sysId = res.sysId;
        }
      }
      const res = inc.sysId ? await withSn(() => sn.updateIncident(snRef.current, inc.sysId, fields)) : null;
      if (res) {
        inc.syncState = 'Synced';
        inc.lastSync = simNow();
        inc.timeline.push({ at: simNow(), actor: 'ServiceNow Connector (simulated)', kind: 'sync', text: `${label} synced to ${inc.number} (HTTP 200).` });
      } else {
        inc.syncState = 'Error';
        toast({ tone: 'warning', title: `${inc.number}: sync failed`, body: 'Change saved locally. Retry when the connector is healthy.' });
      }
      bump();
    },
    [bump, toast, withSn]
  );

  const updateIncident: Store['updateIncident'] = useCallback(
    async (id, patch, note) => {
      const d = dataRef.current!;
      const inc = d.incidents.find((i) => i.id === id);
      if (!inc) return;
      const fields: Record<string, string> = {};
      const parts: string[] = [];
      const now = simNow();
      if (patch.assignee !== undefined && patch.assignee !== inc.assignee) {
        inc.assignee = patch.assignee;
        fields.assigned_to = patch.assignee ?? '';
        if (patch.assignee && inc.state === 'New') {
          inc.state = 'Assigned';
          fields.state = sn.SN_STATE.Assigned;
        }
        inc.timeline.push({ at: now, actor: OPERATOR, kind: 'assigned', text: patch.assignee ? `Ownership transferred to ${patch.assignee}.` : 'Unassigned.' });
        parts.push('assignment');
      }
      if (patch.assignmentGroup && patch.assignmentGroup !== inc.assignmentGroup) {
        inc.timeline.push({ at: now, actor: OPERATOR, kind: 'assigned', text: `Reassigned from ${inc.assignmentGroup} to ${patch.assignmentGroup}.` });
        inc.assignmentGroup = patch.assignmentGroup;
        fields.assignment_group = patch.assignmentGroup;
        parts.push('group');
      }
      if (patch.priority && patch.priority !== inc.priority) {
        const escal = patch.priority < inc.priority;
        inc.timeline.push({ at: now, actor: OPERATOR, kind: escal ? 'escalated' : 'state', text: `Priority ${escal ? 'escalated' : 'lowered'} ${inc.priority} → ${patch.priority}.` });
        inc.priority = patch.priority;
        fields.impact = String(sn.URGENCY[patch.priority].impact);
        fields.urgency = String(sn.URGENCY[patch.priority].urgency);
        inc.slaDue = inc.opened + { P1: 4, P2: 24, P3: 72, P4: 168 }[patch.priority] * HOUR;
        parts.push('priority');
      }
      if (patch.state && patch.state !== inc.state) {
        inc.timeline.push({ at: now, actor: OPERATOR, kind: 'state', text: `State changed ${inc.state} → ${patch.state}.` });
        inc.state = patch.state as IncidentState;
        fields.state = sn.SN_STATE[patch.state];
        if (patch.state === 'Resolved') fields.close_code = 'Solved (Permanently)';
        parts.push('state');
      }
      if (note) {
        inc.timeline.push({ at: now, actor: OPERATOR, kind: note.kind, text: note.text });
        fields.work_notes = note.text;
        parts.push('work note');
      }
      inc.updated = now;
      for (const a of d.analysts) a.load = d.incidents.filter((x) => x.assignee === a.name && x.state !== 'Resolved').length;
      bump();
      if (Object.keys(fields).length) await syncIncident(inc, fields, parts.join(', '));
    },
    [bump, syncIncident]
  );

  const addNote = useCallback((id: string, text: string) => updateIncident(id, {}, { kind: 'note', text }), [updateIncident]);

  const retrySync = useCallback(
    async (id: string) => {
      const inc = dataRef.current!.incidents.find((i) => i.id === id);
      if (!inc) return;
      await syncIncident(inc, { state: sn.SN_STATE[inc.state], assigned_to: inc.assignee ?? '', assignment_group: inc.assignmentGroup }, 'Full record');
    },
    [syncIncident]
  );

  const createChange = useCallback(
    async (fields: Record<string, string>) => {
      const res = await withSn(() => sn.createChange(snRef.current, fields));
      if (res) {
        toast({ tone: 'good', title: `${res.number} submitted`, body: 'Simulated change request created for CAB review.' });
        return res.number;
      }
      toast({ tone: 'critical', title: 'Change request failed', body: 'The simulated ServiceNow connector rejected the request.' });
      return null;
    },
    [toast, withSn]
  );

  const testSn = useCallback(async () => {
    const res = await withSn(() => sn.testConnection(snRef.current));
    toast(res ? { tone: 'good', title: 'Connection healthy', body: 'Simulated GET /sys_user returned 200.' } : { tone: 'critical', title: 'Connection test failed', body: 'See integration log.' });
  }, [toast, withSn]);

  const runDeviceAction = useCallback(
    (idx: number, kind: DeviceActionKind) => {
      const d = dataRef.current!;
      const e = d.endpoints[idx];
      const id = Math.random().toString(36).slice(2, 9);
      const labels: Record<DeviceActionKind, string> = {
        isolate: 'Network isolation (Defender for Endpoint)',
        release: 'Release from isolation',
        scan: 'Full antivirus scan',
        sync: 'Intune & ConfigMgr policy sync',
        restart: 'Restart with 15 min user notice',
        retry: 'Retry failed deployment'
      };
      const action: DeviceAction = { id, kind, state: 'running', at: simNow(), detail: `${labels[kind]} requested (simulated).` };
      setDeviceActions((m) => ({ ...m, [idx]: [action, ...(m[idx] ?? [])] }));
      const offline = !e.online;
      setTimeout(() => {
        const ok = !offline || kind === 'isolate' || kind === 'release';
        setDeviceActions((m) => ({
          ...m,
          [idx]: (m[idx] ?? []).map((a) => (a.id === id ? { ...a, state: ok ? 'succeeded' : 'failed', detail: ok ? `${labels[kind]} completed (simulated).` : `${labels[kind]} queued — device offline since last check-in.` } : a))
        }));
        if (ok && kind === 'isolate') setIsolated((s) => new Set(s).add(idx));
        if (ok && kind === 'release') setIsolated((s) => { const n = new Set(s); n.delete(idx); return n; });
        if (ok && kind === 'scan' && e.defender === 'Outdated Signatures') {
          e.defender = 'Active';
          e.sigAgeDays = 0;
          e.riskScore = scoreEndpoint(e, d.vulns);
          bump();
        }
        toast({ tone: ok ? 'good' : 'warning', title: `${e.hostname}`, body: ok ? `${labels[kind]} completed (simulated).` : 'Device offline — action queued for next check-in (simulated).' });
      }, 1400 + Math.random() * 1600);
    },
    [bump, toast]
  );

  const retryDeployments = useCallback(
    (idxs: number[]) => {
      const d = dataRef.current!;
      const targets = idxs.filter((i) => d.endpoints[i].failure);
      if (!targets.length) return;
      setRetrying((r) => {
        const n = { ...r };
        targets.forEach((i) => (n[i] = 'running'));
        return n;
      });
      toast({ tone: 'info', title: `Retry queued for ${targets.length} device(s)`, body: 'Simulated ConfigMgr client actions: Scan Cycle → Deployment Evaluation.' });
      let done = 0;
      let ok = 0;
      targets.forEach((i) => {
        setTimeout(() => {
          const e = d.endpoints[i];
          const persistent = e.failure && ['0x80070643', '0x800f081f', '0x80070070'].includes(e.failure.code);
          const success = e.online && Math.random() < (persistent ? 0.35 : 0.82);
          if (success) {
            e.patchState = 'Pending Reboot';
            e.failure = undefined;
            ok++;
          } else if (e.failure) {
            e.failure = { ...e.failure, attempts: e.failure.attempts + 1, at: simNow() };
          }
          e.riskScore = scoreEndpoint(e, d.vulns);
          setRetrying((r) => ({ ...r, [i]: success ? 'succeeded' : 'failed' }));
          done++;
          if (done === targets.length) {
            bump();
            toast({ tone: ok === targets.length ? 'good' : ok ? 'warning' : 'critical', title: 'Deployment retry finished', body: `${ok}/${targets.length} succeeded (pending reboot). ${targets.length - ok} still failing — apply error-code remediation.` });
          }
        }, 900 + Math.random() * Math.min(5000, 600 + targets.length * 40));
      });
    },
    [bump, toast]
  );

  useEffect(() => {
    if (status !== 'ready' || !live) return;
    const mitreW = MITRE.map((m) => [m, m.weight] as [typeof m, number]);
    let n = 0;
    const tick = () => {
      const d = dataRef.current;
      if (!d) return;
      const t: ThreatEvent = makeThreat(rngRef.current, d.endpoints, mitreW, simNow(), 10000 + n++);
      t.status = 'Active';
      d.threats.unshift(t);
      if (d.threats.length > 400) d.threats.length = 400;
      setNewThreatIds((s) => new Set([...s, t.id].slice(-12)));
      bump();
      if (t.severity === 'Critical') toast({ tone: 'critical', title: `Critical detection · ${t.technique}`, body: `${t.techniqueName} on ${d.endpoints[t.deviceIdx].hostname} (simulated telemetry)` });
    };
    const id = window.setInterval(tick, 6500);
    return () => window.clearInterval(id);
  }, [status, live, bump, toast]);

  const value = useMemo<Store>(
    () => ({
      status, stage, error, reload: load, data: data as Dataset, version, bump, route, params, navigate, overlays, open, closeOverlay, closeAllOverlays,
      modal, openModal, closeModal, toasts, toast, dismissToast, live, setLive, newThreatIds, snConfig, setSnConfig, snLog, createIncident, updateIncident,
      addNote, retrySync, createChange, testSn, deviceActions, runDeviceAction, isolated, retryDeployments, retrying, aiVuln, setAiVuln, operator: OPERATOR
    }),
    [status, stage, error, load, data, version, bump, route, params, navigate, overlays, open, closeOverlay, closeAllOverlays, modal, openModal, closeModal, toasts, toast, dismissToast, live, newThreatIds, snConfig, setSnConfig, snLog, createIncident, updateIncident, addNote, retrySync, createChange, testSn, deviceActions, runDeviceAction, isolated, retryDeployments, retrying, aiVuln]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}


export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside AppStoreProvider');
  return s;
}
