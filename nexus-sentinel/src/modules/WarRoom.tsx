import { useMemo, useState } from 'react';
import { Plus, PlugZap, RefreshCw } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { Badge, Button, MiniStat, Panel, SearchInput, Select, SimBadge, Toggle, StatusDot } from '../components/ui/primitives';
import { EmptyState } from '../components/ui/States';
import { prioTone } from '../components/rows';
import type { Incident, IncidentState, Priority } from '../data/types';
import { cx, duration, fmtTime } from '../lib/format';
import { useDebounced, useInterval } from '../lib/hooks';
import { simNow } from '../lib/clock';

const LANES: IncidentState[] = ['New', 'Assigned', 'In Progress', 'Contained', 'Resolved'];

function Card({ i, onOpen, onDragStart }: { i: Incident; onOpen: () => void; onDragStart: (e: React.DragEvent) => void }) {
  const left = i.slaDue - simNow();
  const breached = left < 0 && i.state !== 'Resolved';
  const pct = Math.max(0, Math.min(1, (simNow() - i.opened) / (i.slaDue - i.opened)));
  return (
    <button className={cx('inc-card', i.priority)} draggable onDragStart={onDragStart} onClick={onOpen} aria-label={`${i.number} ${i.title}`}>
      <div className="row" style={{ gap: 6 }}>
        <Badge tone={prioTone(i.priority)}>{i.priority}</Badge>
        <span className="mono muted" style={{ fontSize: 11 }}>{i.number}</span>
        <span className="spacer" />
        {i.syncState !== 'Synced' && <Badge tone={i.syncState === 'Error' ? 'critical' : 'accent'}>{i.syncState === 'Pending' ? 'Syncing' : 'Sync error'}</Badge>}
      </div>
      <div className="t">{i.title}</div>
      <div className="row" style={{ gap: 6, fontSize: 11 }}>
        <span className="muted ellipsis" style={{ flex: 1 }}>{i.assignmentGroup}</span>
        {i.assignee ? <span className="avatar sm" title={i.assignee}>{i.assignee.split(' ').map((p) => p[0]).join('')}</span> : <Badge tone="medium">Unassigned</Badge>}
      </div>
      {i.state !== 'Resolved' && (
        <div className="col" style={{ gap: 3 }}>
          <div style={{ height: 3, borderRadius: 2, background: 'rgba(146,176,214,0.1)', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${pct * 100}%`, background: breached ? 'var(--critical)' : pct > 0.75 ? 'var(--high)' : 'var(--accent)' }} />
          </div>
          <span className={cx('mono', breached ? 't-critical' : 'muted')} style={{ fontSize: 10.5 }}>{breached ? `SLA breached ${duration(-left)}` : `SLA ${duration(left)} left`}</span>
        </div>
      )}
    </button>
  );
}

export function WarRoom() {
  const { data, version, params, open, openModal, updateIncident, operator, snLog, snConfig } = useStore();
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [prio, setPrio] = useState<Set<Priority>>(new Set(params.priority ? [params.priority as Priority] : ['P1', 'P2', 'P3', 'P4']));
  const [group, setGroup] = useState('all');
  const [assignee, setAssignee] = useState<string | null>(null);
  const [mine, setMine] = useState(false);
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<IncidentState | null>(null);
  const [, tick] = useState(0);
  useInterval(() => tick((n) => n + 1), 30000);

  const list = useMemo(() => {
    const s = dq.trim().toLowerCase();
    return data.incidents.filter((i) => {
      if (!prio.has(i.priority)) return false;
      if (group !== 'all' && i.assignmentGroup !== group) return false;
      if (mine && i.assignee !== operator) return false;
      if (assignee && i.assignee !== assignee) return false;
      if (s && !(i.title.toLowerCase().includes(s) || i.number.toLowerCase().includes(s) || (i.cve ?? '').toLowerCase().includes(s) || (i.assignee ?? '').toLowerCase().includes(s))) return false;
      return true;
    });
  }, [data.incidents, version, dq, prio, group, mine, assignee, operator]);

  const active = data.incidents.filter((i) => i.state !== 'Resolved');
  const breached = active.filter((i) => i.slaDue < simNow());
  const unassigned = active.filter((i) => !i.assignee);
  const errors = data.incidents.filter((i) => i.syncState === 'Error');
  const snOk = snConfig.connected && !snConfig.simulateOutage;
  const sorted = (l: Incident[]) => [...l].sort((a, b) => a.priority.localeCompare(b.priority) || a.slaDue - b.slaDue);

  const drop = (state: IncidentState) => {
    setOver(null);
    if (!drag) return;
    const inc = data.incidents.find((i) => i.id === drag);
    setDrag(null);
    if (inc && inc.state !== state) {
      const needsOwner = state !== 'New' && !inc.assignee;
      updateIncident(inc.id, needsOwner ? { state, assignee: operator } : { state });
    }
  };

  return (
    <div className="page fit">
      <div className="page-head">
        <div className="stats stagger">
          <MiniStat label="Open" value={active.length} onClick={() => open({ kind: 'drill', key: 'incidents' })} />
          <MiniStat label="P1 critical" value={active.filter((i) => i.priority === 'P1').length} tone="critical" onClick={() => open({ kind: 'drill', key: 'priority:P1' })} />
          <MiniStat label="SLA breached" value={breached.length} tone={breached.length ? 'critical' : 'good'} onClick={() => { setPrio(new Set(['P1', 'P2', 'P3', 'P4'])); setQ(''); }} />
          <MiniStat label="Unassigned" value={unassigned.length} tone={unassigned.length ? 'medium' : 'good'} />
          <MiniStat label="MTTR" value={`${data.history[data.history.length - 1].mttrHours.toFixed(1)}h`} onClick={() => open({ kind: 'drill', key: 'mttr' })} />
          <MiniStat label="Sync errors" value={errors.length} tone={errors.length ? 'critical' : 'good'} onClick={() => openModal({ kind: 'snLog' })} />
        </div>
        <span className="spacer" />
        <Button variant="primary" icon={<Plus size={14} />} onClick={() => openModal({ kind: 'createIncident', preset: { category: 'Security Incident', assignmentGroup: 'SOC Tier 2', priority: 'P3' } })}>New incident</Button>
      </div>
      <div className="filters">
        <SearchInput value={q} onChange={setQ} placeholder="Title, INC number, CVE, owner…" width={260} />
        {(['P1', 'P2', 'P3', 'P4'] as Priority[]).map((p) => (
          <button key={p} className={cx('chip', prio.has(p) && 'on')} aria-pressed={prio.has(p)} onClick={() => setPrio((cur) => { const n = new Set(cur); if (n.has(p) && n.size > 1) n.delete(p); else n.add(p); return n; })}>{p}</button>
        ))}
        <Select ariaLabel="Assignment group" value={group} onChange={setGroup} options={[{ value: 'all', label: 'All groups' }, ...data.groups.map((g) => ({ value: g, label: g }))]} />
        <Toggle on={mine} onChange={setMine} label="Assigned to me" />
        {assignee && <button className="chip on" onClick={() => setAssignee(null)}>{assignee} ✕</button>}
        <span className="muted" style={{ fontSize: 11.5 }}>Drag cards between lanes to change state</span>
      </div>
      <div className="grid responsive-stack" style={{ flex: 1, minHeight: 0, gridTemplateColumns: 'minmax(0,1fr) 300px' }}>
        <div style={{ minHeight: 0, overflowX: 'auto' }}>
          {list.length === 0 ? (
            <div className="panel" style={{ height: '100%' }}><EmptyState title="No incidents match" message="Adjust priority, group or search filters." action={<Button size="sm" onClick={() => { setQ(''); setPrio(new Set(['P1', 'P2', 'P3', 'P4'])); setGroup('all'); setMine(false); setAssignee(null); }}>Reset filters</Button>} /></div>
          ) : (
            <div className="kanban">
              {LANES.map((lane) => {
                const items = sorted(list.filter((i) => i.state === lane));
                return (
                  <section key={lane} className={cx('lane', over === lane && 'drop')} onDragOver={(e) => { e.preventDefault(); setOver(lane); }} onDragLeave={() => setOver((o) => (o === lane ? null : o))} onDrop={() => drop(lane)} aria-label={`${lane} lane`}>
                    <header className="lane-head">
                      <StatusDot tone={lane === 'New' ? 'medium' : lane === 'Resolved' ? 'good' : lane === 'Contained' ? 'low' : 'high'} />
                      {lane}
                      <span className="spacer" />
                      <span className="mono muted">{items.length}</span>
                    </header>
                    <div className="lane-body">
                      {items.length === 0 && <div className="muted" style={{ fontSize: 11.5, textAlign: 'center', padding: 16 }}>Drop here</div>}
                      {items.map((i) => <Card key={i.id} i={i} onOpen={() => open({ kind: 'incident', id: i.id })} onDragStart={(e) => { setDrag(i.id); e.dataTransfer.effectAllowed = 'move'; }} />)}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
        <div className="col" style={{ minHeight: 0, gap: 12 }}>
          <Panel index="W1" title="Team workload" subtitle="Open incidents per analyst · click to filter" bodyClass="scroll" style={{ flex: 1.3 }}>
            <div className="list">
              {[...data.analysts].sort((a, b) => b.load - a.load).map((a) => (
                <button key={a.id} className="list-item clickable" onClick={() => setAssignee((cur) => (cur === a.name ? null : a.name))} style={{ background: assignee === a.name ? 'rgba(92,225,230,0.07)' : undefined }}>
                  <span className="avatar sm">{a.initials}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <div className="ellipsis" style={{ fontSize: 12.5 }}>{a.name}{a.name === operator && <span className="t-accent"> · you</span>}</div>
                    <div className="muted ellipsis" style={{ fontSize: 11 }}>{a.title} · {a.group}</div>
                  </span>
                  <span style={{ width: 46 }}><div style={{ height: 4, borderRadius: 2, background: 'rgba(146,176,214,0.1)' }}><div style={{ height: '100%', width: `${Math.min(100, a.load * 20)}%`, borderRadius: 2, background: a.load >= 4 ? 'var(--high)' : 'var(--accent)' }} /></div></span>
                  <span className="mono num" style={{ width: 16, textAlign: 'right' }}>{a.load}</span>
                </button>
              ))}
            </div>
          </Panel>
          <Panel index="W2" title="ServiceNow sync" subtitle={snOk ? 'Mock connector healthy' : 'Mock connector failing'} bodyClass="scroll" style={{ flex: 1 }} actions={<SimBadge />}>
            <div className="row" style={{ marginBottom: 8, gap: 6 }}>
              <StatusDot tone={snOk ? 'good' : 'critical'} />
              <span className="mono" style={{ fontSize: 11.5 }}>{snOk ? 'Connected (simulated)' : snConfig.simulateOutage ? 'Outage simulated · 503' : 'Auth failure · 401'}</span>
              <span className="spacer" />
              <Button size="xs" icon={<PlugZap size={11} />} onClick={() => openModal({ kind: 'snLog' })}>Configure</Button>
            </div>
            {snLog.length === 0 ? <div className="muted" style={{ fontSize: 12 }}>No API traffic yet this session. Changing an incident will sync it.</div> : (
              <div className="list">
                {snLog.slice(0, 8).map((l) => (
                  <button key={l.id} className="list-item clickable" onClick={() => openModal({ kind: 'snLog', entryId: l.id })}>
                    <Badge tone={l.ok ? 'good' : 'critical'}>{l.status}</Badge>
                    <span className="mono ellipsis" style={{ flex: 1, fontSize: 11 }}>{l.method} {l.path}</span>
                    <span className="muted mono" style={{ fontSize: 10.5 }}>{fmtTime(l.at)}</span>
                  </button>
                ))}
              </div>
            )}
            {errors.length > 0 && <Button size="sm" style={{ marginTop: 8 }} icon={<RefreshCw size={12} />} onClick={() => open({ kind: 'incident', id: errors[0].id })}>Review {errors.length} unsynced</Button>}
          </Panel>
        </div>
      </div>
    </div>
  );
}
