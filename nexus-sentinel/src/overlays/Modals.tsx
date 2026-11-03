import { useState } from 'react';
import { PlugZap, Rocket, Send } from 'lucide-react';
import { useStore, type CreateIncidentPreset } from '../store/AppStore';
import { Modal } from '../components/ui/Overlay';
import { Badge, Button, Callout, Select, SimBadge, Toggle } from '../components/ui/primitives';
import { CodeBlock } from '../components/ui/CodeBlock';
import { EmptyState } from '../components/ui/States';
import type { GeneratedScript } from '../services/scripts';
import type { Priority } from '../data/types';
import { cx, fmtTime } from '../lib/format';
import { SN_BASE } from '../services/servicenow';
import { CommandPalette } from '../components/shell/CommandPalette';

function ScriptModal({ script }: { script: GeneratedScript }) {
  const { closeModal, toast } = useStore();
  const [deploying, setDeploying] = useState(false);
  const [deployed, setDeployed] = useState(false);
  return (
    <Modal
      title={script.title}
      subtitle={<>{script.description} <span className="muted">Target: {script.target}</span></>}
      onClose={closeModal}
      footer={
        <>
          <SimBadge>Deployment simulated</SimBadge>
          <span className="muted" style={{ fontSize: 11.5 }}>Generated from synthetic inventory. Review and test before production use.</span>
          <span className="spacer" />
          <Button onClick={closeModal}>Close</Button>
          <Button variant="primary" icon={<Rocket size={14} />} loading={deploying} disabled={deployed} onClick={() => { setDeploying(true); setTimeout(() => { setDeploying(false); setDeployed(true); toast({ tone: 'good', title: 'Script staged to Pilot ring', body: `${script.filename} published to ConfigMgr Run Scripts (simulated) pending approval.` }); }, 1500); }}>
            {deployed ? 'Staged for approval' : 'Stage via ConfigMgr Run Scripts'}
          </Button>
        </>
      }
    >
      <CodeBlock code={script.code} filename={script.filename} maxHeight="56vh" />
    </Modal>
  );
}

function CreateIncidentModal({ preset }: { preset: CreateIncidentPreset }) {
  const { data, closeModal, createIncident, open } = useStore();
  const [title, setTitle] = useState(preset.title ?? '');
  const [description, setDescription] = useState(preset.description ?? '');
  const [priority, setPriority] = useState<Priority>(preset.priority ?? 'P3');
  const [group, setGroup] = useState(preset.assignmentGroup ?? 'SOC Tier 2');
  const [assignee, setAssignee] = useState<string>('');
  const [category, setCategory] = useState(preset.category ?? 'Security Incident');
  const [saving, setSaving] = useState(false);
  const members = data.analysts.filter((a) => a.group === group).sort((a, b) => a.load - b.load);
  const valid = title.trim().length >= 6;
  const submit = async () => {
    if (!valid) return;
    setSaving(true);
    const inc = await createIncident({ ...preset, title: title.trim(), description, priority, assignmentGroup: group, assignee: assignee || null, category });
    setSaving(false);
    closeModal();
    open({ kind: 'incident', id: inc.id });
  };
  return (
    <Modal
      size="sm"
      title="Create incident"
      subtitle={<>Creates a local record and pushes it to ServiceNow <SimBadge /></>}
      onClose={closeModal}
      footer={
        <>
          <span className="muted" style={{ fontSize: 11.5 }}>{(preset.devices?.length ?? 0) + (preset.servers?.length ?? 0)} asset(s) linked</span>
          <span className="spacer" />
          <Button onClick={closeModal}>Cancel</Button>
          <Button variant="primary" icon={<Send size={14} />} loading={saving} disabled={!valid} onClick={submit}>Create & sync</Button>
        </>
      }
    >
      <div className="field">
        <label htmlFor="inc-title">Short description</label>
        <input id="inc-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Concise summary (min. 6 characters)" autoFocus />
        {!valid && title.length > 0 && <span className="t-high" style={{ fontSize: 11 }}>Title must be at least 6 characters.</span>}
      </div>
      <div className="field">
        <label htmlFor="inc-desc">Description</label>
        <textarea id="inc-desc" className="textarea" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div className="grid g-2">
        <div className="field">
          <label>Priority</label>
          <Select<Priority> ariaLabel="Priority" value={priority} onChange={setPriority} options={(['P1', 'P2', 'P3', 'P4'] as Priority[]).map((p) => ({ value: p, label: `${p} · ${{ P1: 'Critical (4h)', P2: 'High (24h)', P3: 'Moderate (72h)', P4: 'Low (7d)' }[p]}` }))} />
        </div>
        <div className="field">
          <label>Category</label>
          <Select ariaLabel="Category" value={category} onChange={setCategory} options={['Security Incident', 'Vulnerability', 'Patch Management', 'Infrastructure', 'Lifecycle', 'Compliance'].map((c) => ({ value: c, label: c }))} />
        </div>
        <div className="field">
          <label>Assignment group</label>
          <Select ariaLabel="Assignment group" value={group} onChange={(g) => { setGroup(g); setAssignee(''); }} options={data.groups.map((g) => ({ value: g, label: g }))} />
        </div>
        <div className="field">
          <label>Assign to</label>
          <Select ariaLabel="Assignee" value={assignee} onChange={setAssignee} options={[{ value: '', label: 'Leave in queue' }, ...members.map((m) => ({ value: m.name, label: `${m.name} · ${m.load} open` }))]} />
        </div>
      </div>
      {members[0] && !assignee && <Callout tone="info">Suggested owner: <b>{members[0].name}</b> ({members[0].title}) has the lowest open workload in {group}. <button className="btn xs" style={{ marginLeft: 6 }} onClick={() => setAssignee(members[0].name)}>Assign</button></Callout>}
    </Modal>
  );
}

function SnLogModal() {
  const { closeModal, snConfig, setSnConfig, snLog, testSn } = useStore();
  const [sel, setSel] = useState<string | null>(snLog[0]?.id ?? null);
  const [testing, setTesting] = useState(false);
  const entry = snLog.find((l) => l.id === sel);
  return (
    <Modal
      title={<span className="row">ServiceNow integration <SimBadge>Simulated connector</SimBadge></span>}
      subtitle={<>Mock of the Table API at <span className="mono">{SN_BASE}</span>. No network requests are made; responses are generated locally.</>}
      onClose={closeModal}
      footer={<><span className="muted" style={{ fontSize: 11.5 }}>{snLog.length} request(s) this session</span><span className="spacer" /><Button onClick={closeModal}>Close</Button></>}
    >
      <div className="row-wrap" style={{ gap: 18 }}>
        <Toggle on={snConfig.connected} onChange={(v) => setSnConfig({ connected: v })} label="Credentials valid" />
        <Toggle on={snConfig.simulateOutage} onChange={(v) => setSnConfig({ simulateOutage: v })} label="Simulate outage (HTTP 503)" />
        <span className="row" style={{ gap: 6 }}>
          <span className="muted" style={{ fontSize: 12 }}>Random failure rate</span>
          <Select ariaLabel="Failure rate" value={String(snConfig.failureRate)} onChange={(v) => setSnConfig({ failureRate: Number(v) })} options={[{ value: '0', label: '0%' }, { value: '0.04', label: '4%' }, { value: '0.15', label: '15%' }, { value: '0.5', label: '50%' }]} />
        </span>
        <span className="spacer" />
        <Button size="sm" icon={<PlugZap size={13} />} loading={testing} onClick={async () => { setTesting(true); await testSn(); setTesting(false); }}>Test connection</Button>
      </div>
      {snLog.length === 0 ? (
        <EmptyState title="No requests yet" message="Create or update an incident, or submit a change request, to see simulated API traffic here." />
      ) : (
        <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.2fr)', minHeight: 300 }}>
          <div className="list" style={{ maxHeight: 380, overflow: 'auto' }}>
            {snLog.map((l) => (
              <button key={l.id} className={cx('list-item clickable')} style={{ background: l.id === sel ? 'rgba(92,225,230,0.07)' : undefined }} onClick={() => setSel(l.id)}>
                <Badge tone={l.ok ? 'good' : 'critical'}>{l.status}</Badge>
                <span className="mono" style={{ fontSize: 11.5, width: 44 }}>{l.method}</span>
                <span className="mono ellipsis" style={{ flex: 1, fontSize: 11.5 }}>{l.path}</span>
                <span className="muted mono" style={{ fontSize: 10.5 }}>{l.latencyMs}ms · {fmtTime(l.at)}</span>
              </button>
            ))}
          </div>
          <div className="code" style={{ maxHeight: 380 }}>
            <div className="code-head">{entry ? <><span className="mono">{entry.method} {entry.path}</span><span className="spacer" /><Badge tone={entry.ok ? 'good' : 'critical'}>HTTP {entry.status}</Badge></> : 'Select a request'}</div>
            <pre style={{ padding: 12 }}>{entry ? `// request\n${JSON.stringify(entry.request, null, 2)}\n\n// response (simulated)\n${JSON.stringify(entry.response, null, 2)}` : ''}</pre>
          </div>
        </div>
      )}
    </Modal>
  );
}

export function ModalHost() {
  const { modal } = useStore();
  if (!modal) return null;
  if (modal.kind === 'script') return <ScriptModal script={modal.script} />;
  if (modal.kind === 'createIncident') return <CreateIncidentModal preset={modal.preset} />;
  if (modal.kind === 'snLog') return <SnLogModal />;
  return <CommandPalette />;
}
