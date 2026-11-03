import { useState } from 'react';
import { ArrowUpCircle, CheckCircle2, CircleDot, Link2, MessageSquare, RefreshCw, RotateCw, UserCheck, Zap } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { Drawer } from '../components/ui/Overlay';
import { Badge, Button, Callout, KvGrid, SectionTitle, Select, SimBadge } from '../components/ui/primitives';
import { EndpointRow, ServerRow, prioTone } from '../components/rows';
import { cx, duration, fmtDateTime } from '../lib/format';
import type { IncidentState, Priority, TimelineEntry } from '../data/types';
import { simNow } from '../lib/clock';

const STATES: IncidentState[] = ['New', 'Assigned', 'In Progress', 'Contained', 'Resolved'];
const ICON: Record<TimelineEntry['kind'], typeof Zap> = { created: Zap, assigned: UserCheck, note: MessageSquare, state: CircleDot, sync: RefreshCw, escalated: ArrowUpCircle, action: CheckCircle2 };

export function IncidentDrawer({ id, onBack }: { id: string; onBack?: () => void }) {
  const { data, closeAllOverlays, open, updateIncident, addNote, retrySync, operator, openModal } = useStore();
  const inc = data.incidents.find((i) => i.id === id);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  if (!inc) return <Drawer title="Incident not found" onClose={closeAllOverlays}><Callout tone="warning">This incident no longer exists.</Callout></Drawer>;
  const left = inc.slaDue - simNow();
  const breached = left < 0 && inc.state !== 'Resolved';
  const members = data.analysts.filter((a) => a.group === inc.assignmentGroup);
  const vuln = inc.cve ? data.vulns.find((v) => v.cve === inc.cve) : undefined;
  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    await fn();
    setBusy(null);
  };
  const stateIdx = STATES.indexOf(inc.state);

  return (
    <Drawer
      kicker={<><span className="mono">{inc.number}</span><Badge tone={prioTone(inc.priority)}>{inc.priority}</Badge><Badge tone={inc.syncState === 'Synced' ? 'good' : inc.syncState === 'Error' ? 'critical' : 'accent'} dot>{inc.syncState === 'Pending' ? 'Syncing…' : `ServiceNow ${inc.syncState.toLowerCase()}`}</Badge></>}
      title={inc.title}
      subtitle={`${inc.category} · opened ${fmtDateTime(inc.opened)}`}
      onClose={closeAllOverlays}
      onBack={onBack}
      width={820}
      actions={
        <>
          {inc.assignee !== operator && <Button variant="primary" icon={<UserCheck size={14} />} loading={busy === 'me'} onClick={() => run('me', () => updateIncident(inc.id, { assignee: operator, assignmentGroup: data.analysts.find((a) => a.name === operator)!.group }))}>Take ownership</Button>}
          {inc.priority !== 'P1' && inc.state !== 'Resolved' && <Button variant="danger" icon={<ArrowUpCircle size={14} />} loading={busy === 'esc'} onClick={() => run('esc', () => updateIncident(inc.id, { priority: (`P${Number(inc.priority[1]) - 1}`) as Priority, assignmentGroup: inc.priority === 'P2' ? 'SOC Tier 3 / IR' : inc.assignmentGroup }))}>Escalate</Button>}
          {stateIdx < 4 && <Button icon={<CheckCircle2 size={14} />} loading={busy === 'adv'} onClick={() => run('adv', () => updateIncident(inc.id, { state: STATES[stateIdx + 1] }))}>Move to {STATES[stateIdx + 1]}</Button>}
          {inc.state === 'Resolved' && <Button icon={<RotateCw size={14} />} loading={busy === 'reopen'} onClick={() => run('reopen', () => updateIncident(inc.id, { state: 'In Progress' }, { kind: 'state', text: 'Incident reopened.' }))}>Reopen</Button>}
          {inc.syncState === 'Error' && <Button icon={<RefreshCw size={14} />} loading={busy === 'sync'} onClick={() => run('sync', () => retrySync(inc.id))}>Retry sync</Button>}
          <span className="spacer" />
          <Button variant="ghost" size="sm" icon={<Link2 size={13} />} onClick={() => openModal({ kind: 'snLog' })}>Integration log</Button>
          <SimBadge>ServiceNow simulated</SimBadge>
        </>
      }
    >
      {breached && <Callout tone="critical">Resolution SLA breached by {duration(-left)}. Escalate or record a justification in work notes.</Callout>}
      {inc.syncState === 'Error' && <Callout tone="warning">Last synchronisation to ServiceNow failed. Local changes are preserved; retry when the connector is healthy.</Callout>}
      <p style={{ margin: 0, lineHeight: 1.6 }}>{inc.description}</p>

      <div>
        <SectionTitle>Lifecycle</SectionTitle>
        <div className="row" style={{ gap: 4 }}>
          {STATES.map((s, i) => (
            <button
              key={s}
              className={cx('chip', i === stateIdx && 'on')}
              style={{ flex: 1, justifyContent: 'center', opacity: i <= stateIdx ? 1 : 0.6 }}
              disabled={busy !== null}
              onClick={() => s !== inc.state && run('st' + s, () => updateIncident(inc.id, { state: s }))}
            >
              {i < stateIdx ? <CheckCircle2 size={12} className="t-good" /> : null}{s}
            </button>
          ))}
        </div>
      </div>

      <div className="grid g-3 responsive-stack">
        <div className="field">
          <label>Priority</label>
          <Select<Priority> ariaLabel="Priority" value={inc.priority} onChange={(p) => run('prio', () => updateIncident(inc.id, { priority: p }))} options={(['P1', 'P2', 'P3', 'P4'] as Priority[]).map((p) => ({ value: p, label: `${p} · ${{ P1: 'Critical', P2: 'High', P3: 'Moderate', P4: 'Low' }[p]}` }))} />
        </div>
        <div className="field">
          <label>Assignment group</label>
          <Select ariaLabel="Assignment group" value={inc.assignmentGroup} onChange={(g) => run('grp', () => updateIncident(inc.id, { assignmentGroup: g, assignee: null }))} options={data.groups.map((g) => ({ value: g, label: g }))} />
        </div>
        <div className="field">
          <label>Assigned to</label>
          <Select ariaLabel="Assignee" value={inc.assignee ?? ''} onChange={(a) => run('asg', () => updateIncident(inc.id, { assignee: a || null }))} options={[{ value: '', label: 'Unassigned' }, ...members.map((m) => ({ value: m.name, label: `${m.name} · ${m.load} open` })), ...(inc.assignee && !members.some((m) => m.name === inc.assignee) ? [{ value: inc.assignee, label: inc.assignee }] : [])]} />
        </div>
      </div>

      <KvGrid min={150} items={[
        ['SLA', <span className={breached ? 't-critical' : ''}>{inc.state === 'Resolved' ? 'Met / closed' : breached ? `Breached ${duration(-left)}` : `${duration(left)} remaining`}</span>],
        ['Last updated', fmtDateTime(inc.updated)],
        ['ServiceNow sys_id', inc.sysId ? <span className="mono" title={inc.sysId}>{inc.sysId.slice(0, 12)}…</span> : '—'],
        ['Last sync', inc.lastSync ? fmtDateTime(inc.lastSync) : '—'],
        ['Linked CVE', vuln ? <button className="btn xs ghost" style={{ padding: 0 }} onClick={() => open({ kind: 'vuln', idx: data.vulns.indexOf(vuln) })}>{vuln.cve}</button> : '—'],
        ['ATT&CK technique', inc.technique ?? '—']
      ]} />

      <div>
        <SectionTitle>Work notes</SectionTitle>
        <textarea className="textarea" style={{ width: '100%' }} rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a work note (synced to ServiceNow work_notes)…" aria-label="Work note" />
        <div className="row" style={{ marginTop: 8 }}>
          <span className="muted" style={{ fontSize: 11.5 }}>Posting as {operator}</span>
          <span className="spacer" />
          <Button size="sm" variant="primary" icon={<MessageSquare size={13} />} disabled={!note.trim()} loading={busy === 'note'} onClick={() => run('note', async () => { await addNote(inc.id, note.trim()); setNote(''); })}>Add note</Button>
        </div>
      </div>

      {(inc.devices.length > 0 || inc.servers.length > 0) && (
        <div>
          <SectionTitle>Affected assets · {inc.devices.length + inc.servers.length}</SectionTitle>
          <div className="list">
            {inc.servers.map((i) => <ServerRow key={'s' + i} s={data.servers[i]} onClick={() => open({ kind: 'server', idx: i })} />)}
            {inc.devices.slice(0, 30).map((i) => <EndpointRow key={'e' + i} e={data.endpoints[i]} onClick={() => open({ kind: 'endpoint', idx: i })} />)}
          </div>
        </div>
      )}

      <div>
        <SectionTitle>Timeline</SectionTitle>
        <div className="timeline">
          {[...inc.timeline].reverse().map((t, i) => {
            const Icon = ICON[t.kind];
            return (
              <div className="tl-item" key={i}>
                <div className="tl-dot"><Icon size={11} /></div>
                <div>
                  <div style={{ fontSize: 12.5 }}>{t.text}</div>
                  <div className="meta">{t.actor} · {fmtDateTime(t.at)}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Drawer>
  );
}
