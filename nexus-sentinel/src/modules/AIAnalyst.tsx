import { useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Copy, ExternalLink, FileCode2, Send, Sparkles, Trash2, User } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { Badge, Button, Callout, KvGrid, Panel, SearchInput, SevBadge, SimBadge, sevColor } from '../components/ui/primitives';
import { CodeBlock } from '../components/ui/CodeBlock';
import { ScoreRing } from '../components/charts/Radial';
import { EmptyState } from '../components/ui/States';
import { analyze, detectIntent, QUICK_ACTIONS, type AiBlock, type AiIntent, type AiResponse } from '../services/aiAnalyst';
import { scriptForVulnerability } from '../services/scripts';
import { copyText, cx, fmtNum, fmtTime } from '../lib/format';
import { useDebounced } from '../lib/hooks';
import type { Dataset } from '../data/types';

type Msg = { id: string; role: 'user'; text: string } | { id: string; role: 'ai'; resp: AiResponse };
const transcripts = new Map<string, Msg[]>();
const keyFor = (v: number | null) => (v === null ? 'fleet' : `v${v}`);

function blocksToText(blocks: AiBlock[]) {
  return blocks.map((b) => {
    if (b.type === 'p' || b.type === 'h') return b.text;
    if (b.type === 'callout') return `[${b.tone.toUpperCase()}] ${b.text}`;
    if (b.type === 'list') return b.items.map((i) => `- ${i}`).join('\n');
    if (b.type === 'steps') return b.items.map((i, n) => `${n + 1}. ${i.title}: ${i.detail}`).join('\n');
    if (b.type === 'kv') return b.items.map(([k, v]) => `${k}: ${v}`).join('\n');
    return `${b.filename}\n${b.code}`;
  }).join('\n\n');
}

function Block({ b, partial }: { b: AiBlock; partial?: number }) {
  const cut = (t: string) => (partial === undefined ? t : t.slice(0, partial));
  switch (b.type) {
    case 'p': return <p>{cut(b.text)}{partial !== undefined && <span className="caret" />}</p>;
    case 'h': return <h5>{b.text}</h5>;
    case 'list': return <ul>{b.items.map((i, n) => <li key={n}>{i}</li>)}</ul>;
    case 'steps': return <div className="steps">{b.items.map((s, n) => <div className="step" key={n}><span className="n">{n + 1}</span><span><b>{s.title}</b><span>{s.detail}</span></span></div>)}</div>;
    case 'kv': return <div style={{ marginBottom: 8 }}><KvGrid min={200} items={b.items} /></div>;
    case 'callout': return <div style={{ marginBottom: 8 }}><Callout tone={b.tone}>{b.text}</Callout></div>;
    case 'code': return <div style={{ marginBottom: 8 }}><CodeBlock code={b.code} filename={b.filename} maxHeight={300} /></div>;
  }
}

function AiMessage({ resp, stream, onDone }: { resp: AiResponse; stream: boolean; onDone: () => void }) {
  const [shown, setShown] = useState(stream ? 0 : resp.blocks.length);
  const [chars, setChars] = useState(0);
  const [thinking, setThinking] = useState(stream);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    if (!stream) return;
    const t = setTimeout(() => setThinking(false), 700);
    return () => clearTimeout(t);
  }, [stream]);
  useEffect(() => {
    if (thinking || shown >= resp.blocks.length) {
      if (!thinking && shown >= resp.blocks.length && stream) doneRef.current();
      return;
    }
    const b = resp.blocks[shown];
    if (b.type === 'p' && chars < b.text.length) {
      const id = setTimeout(() => setChars((c) => c + 7), 12);
      return () => clearTimeout(id);
    }
    const id = setTimeout(() => { setShown((s) => s + 1); setChars(0); }, b.type === 'code' ? 260 : 140);
    return () => clearTimeout(id);
  }, [thinking, shown, chars, resp, stream]);
  const [copied, setCopied] = useState(false);
  return (
    <div className="msg ai">
      <div className="ai-mark"><Bot size={16} /></div>
      <div className="bubble">
        <div className="row" style={{ marginBottom: 8, flexWrap: 'wrap' }}>
          <b style={{ fontSize: 13 }}>{resp.title}</b>
          <SimBadge>Simulated AI response</SimBadge>
          <span className="spacer" />
          <span className="muted mono" style={{ fontSize: 10.5 }}>{fmtTime(resp.at)} UTC · confidence {(resp.confidence * 100).toFixed(0)}%</span>
        </div>
        {thinking ? (
          <div className="row muted" style={{ fontSize: 12 }}><span className="typing"><i /><i /><i /></span>Correlating inventory, exposure and threat context…</div>
        ) : (
          <>
            {resp.blocks.slice(0, shown).map((b, i) => <Block key={i} b={b} />)}
            {shown < resp.blocks.length && <Block b={resp.blocks[shown]} partial={resp.blocks[shown].type === 'p' ? chars : undefined} />}
            {shown >= resp.blocks.length && (
              <div className="row" style={{ marginTop: 6, flexWrap: 'wrap', gap: 6 }}>
                <span className="muted" style={{ fontSize: 11 }}>Basis: {resp.basis.join(' · ')}</span>
                <span className="spacer" />
                <Button size="xs" variant="ghost" icon={<Copy size={11} />} onClick={async () => { setCopied(await copyText(`${resp.title}\n(SIMULATED AI RESPONSE)\n\n${blocksToText(resp.blocks)}`)); setTimeout(() => setCopied(false), 1500); }}>{copied ? 'Copied' : 'Copy'}</Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Welcome({ data, onPick }: { data: Dataset; onPick: (i: number) => void }) {
  const top = [...data.vulns].sort((a, b) => b.riskScore - a.riskScore).slice(0, 4);
  return (
    <div className="col" style={{ alignItems: 'center', textAlign: 'center', padding: '28px 12px', gap: 12 }}>
      <div className="ai-mark" style={{ width: 52, height: 52, borderRadius: 14 }}><Sparkles size={24} /></div>
      <h3 className="display" style={{ margin: 0, fontSize: 20 }}>Nexus Security Analyst</h3>
      <p className="muted" style={{ maxWidth: 520, margin: 0 }}>Select a vulnerability on the left, or start with one of today’s highest-risk findings. Responses are produced by a deterministic rules engine over the synthetic inventory — they are clearly labelled as simulated and no external AI service is called.</p>
      <div className="row-wrap" style={{ justifyContent: 'center' }}>
        {top.map((v) => <button key={v.id} className="chip" onClick={() => onPick(data.vulns.indexOf(v))}><span className="sev-glyph" style={{ background: sevColor(v.severity), width: 7, height: 7 }} /><span className="mono">{v.cve}</span> · {v.riskScore}</button>)}
      </div>
    </div>
  );
}

export function AIAnalyst() {
  const { data, aiVuln, setAiVuln, open, openModal } = useStore();
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [, force] = useState(0);
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const k = keyFor(aiVuln);
  const msgs = transcripts.get(k) ?? [];
  const v = aiVuln !== null ? data.vulns[aiVuln] : null;

  const list = useMemo(() => {
    const s = dq.trim().toLowerCase();
    return [...data.vulns].filter((x) => !s || x.cve.toLowerCase().includes(s) || x.title.toLowerCase().includes(s) || x.product.toLowerCase().includes(s)).sort((a, b) => b.riskScore - a.riskScore);
  }, [data.vulns, dq]);

  const push = (m: Msg) => {
    transcripts.set(k, [...(transcripts.get(k) ?? []), m]);
    force((n) => n + 1);
  };

  const busyRef = useRef(false);
  const setBusyBoth = (b: boolean) => { busyRef.current = b; setBusy(b); };
  const ask = (intent: AiIntent, text: string) => {
    if (busyRef.current) return;
    push({ id: Math.random().toString(36).slice(2), role: 'user', text });
    setBusyBoth(true);
    const resp = analyze(intent, v, data, text);
    const id = Math.random().toString(36).slice(2);
    setTimeout(() => {
      push({ id, role: 'ai', resp });
      setStreamingId(id);
    }, 250);
  };

  useEffect(() => {
    setBusyBoth(false);
    setStreamingId(null);
    if (v && (transcripts.get(k) ?? []).length === 0) ask('explain', QUICK_ACTIONS[0].prompt);
  }, [k]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const id = setInterval(() => { if (streamingId) el.scrollTop = el.scrollHeight; }, 120);
    el.scrollTop = el.scrollHeight;
    return () => clearInterval(id);
  }, [msgs.length, streamingId]);

  const submit = () => {
    const t = input.trim();
    if (!t) return;
    setInput('');
    ask(detectIntent(t), t);
  };

  return (
    <div className="page fit">
      <div className="grid responsive-stack" style={{ flex: 1, minHeight: 0, gridTemplateColumns: '330px minmax(0,1fr) 300px' }}>
        <Panel index="A1" title="Analysis context" subtitle={`${data.vulns.length} vulnerabilities · sorted by NRS`} bodyClass="flush">
          <div className="col" style={{ height: '100%' }}>
            <div style={{ padding: '0 12px 8px' }}><SearchInput value={q} onChange={setQ} placeholder="Find a CVE or product…" /></div>
            <button className={cx('list-item clickable')} style={{ padding: '8px 14px', background: aiVuln === null ? 'rgba(92,225,230,0.07)' : undefined }} onClick={() => setAiVuln(null)}>
              <Sparkles size={14} className="t-accent" /><span style={{ flex: 1 }}>Fleet-wide prioritisation</span>
            </button>
            <div style={{ flex: 1, overflow: 'auto', minHeight: 0 }}>
              {list.length === 0 && <EmptyState title="No matches" message="Try a different CVE or product name." />}
              {list.map((x) => {
                const i = data.vulns.indexOf(x);
                return (
                  <button key={x.id} className="list-item clickable" style={{ padding: '8px 14px', background: aiVuln === i ? 'rgba(143,125,255,0.10)' : undefined, boxShadow: aiVuln === i ? 'inset 2px 0 0 var(--accent-2)' : undefined }} onClick={() => setAiVuln(i)}>
                    <span className="sev-glyph" style={{ background: sevColor(x.severity) }} />
                    <span style={{ minWidth: 0, flex: 1 }}>
                      <div className="mono" style={{ fontSize: 12 }}>{x.cve}</div>
                      <div className="muted ellipsis" style={{ fontSize: 11.5 }}>{x.title}</div>
                    </span>
                    {transcripts.has(keyFor(i)) && <span className="pulse on" title="Has analysis" />}
                    <span className="mono num" style={{ fontSize: 12, color: sevColor(x.severity) }}>{x.riskScore}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </Panel>

        <Panel
          index="A2"
          title={v ? <>Analyst session · <span className="mono" style={{ textTransform: 'none', letterSpacing: 0 }}>{v.cve}</span></> : 'Analyst session · Fleet'}
          subtitle="SIMULATED AI · deterministic analysis over synthetic data · no LLM or external service connected"
          bodyClass="flush"
          actions={msgs.length > 0 && <Button size="sm" variant="ghost" icon={<Trash2 size={13} />} onClick={() => { transcripts.delete(k); setStreamingId(null); setBusyBoth(false); force((n) => n + 1); }}>Clear</Button>}
        >
          <div className="col" style={{ height: '100%', gap: 0 }}>
            <div ref={scrollRef} style={{ flex: 1, overflow: 'auto', padding: '6px 16px 16px', minHeight: 0 }}>
              {msgs.length === 0 ? <Welcome data={data} onPick={setAiVuln} /> : (
                <div className="chat">
                  {msgs.map((m) => m.role === 'user' ? (
                    <div className="msg user" key={m.id}><div className="bubble">{m.text}</div><div className="avatar sm"><User size={12} /></div></div>
                  ) : (
                    <AiMessage key={m.id} resp={m.resp} stream={m.id === streamingId} onDone={() => { setStreamingId(null); setBusyBoth(false); }} />
                  ))}
                </div>
              )}
            </div>
            <div style={{ borderTop: '1px solid var(--line)', padding: '10px 14px 12px' }}>
              <div className="row-wrap" style={{ marginBottom: 8, gap: 6 }}>
                {(v ? QUICK_ACTIONS : [{ intent: 'prioritize' as AiIntent, label: 'Prioritise fleet risk', prompt: 'What should we fix first across the fleet?' }]).map((a) => (
                  <button key={a.label} className="chip" disabled={busy} onClick={() => ask(a.intent, a.prompt)} style={{ opacity: busy ? 0.5 : 1 }}>{a.label}</button>
                ))}
              </div>
              <form className="row" onSubmit={(e) => { e.preventDefault(); submit(); }}>
                <input className="input" style={{ flex: 1 }} value={input} onChange={(e) => setInput(e.target.value)} placeholder={v ? `Ask about ${v.cve} — e.g. "which servers are exposed?"` : 'Ask the analyst — e.g. "what should we fix first?"'} aria-label="Ask the analyst" disabled={busy} />
                <Button type="submit" variant="primary" icon={<Send size={14} />} disabled={busy || !input.trim()}>Ask</Button>
              </form>
            </div>
          </div>
        </Panel>

        <Panel index="A3" title="Context facts" subtitle="Ground truth used by the analyst" bodyClass="scroll">
          {v ? (
            <div className="col" style={{ gap: 12 }}>
              <div className="row" style={{ alignItems: 'flex-start' }}>
                <ScoreRing value={v.riskScore} size={54} />
                <div style={{ minWidth: 0 }}>
                  <div className="mono">{v.cve}</div>
                  <div className="dim" style={{ fontSize: 12 }}>{v.title}</div>
                  <div className="row" style={{ marginTop: 6, gap: 4, flexWrap: 'wrap' }}><SevBadge s={v.severity} />{v.kev && <Badge tone="critical">KEV</Badge>}</div>
                </div>
              </div>
              <KvGrid min={120} items={[
                ['CVSS', v.cvss.toFixed(1)], ['EPSS', `${(v.epss * 100).toFixed(1)}%`], ['Endpoints', fmtNum(v.affected.length)], ['Servers', String(v.affectedServers.length)],
                ['Privileged', String(v.affected.filter((i) => data.endpoints[i].criticality !== 'Standard').length)], ['Offline', String(v.affected.filter((i) => !data.endpoints[i].online).length)]
              ]} />
              <div className="col" style={{ gap: 6 }}>
                <Button size="sm" icon={<ExternalLink size={13} />} onClick={() => open({ kind: 'vuln', idx: aiVuln! })}>Open vulnerability</Button>
                <Button size="sm" icon={<FileCode2 size={13} />} onClick={() => openModal({ kind: 'script', script: scriptForVulnerability(v) })}>Remediation script</Button>
              </div>
              <Callout tone="warning">AI outputs here are <b>simulated</b>. Validate recommendations against vendor advisories before acting.</Callout>
            </div>
          ) : (
            <div className="col" style={{ gap: 10 }}>
              <KvGrid min={120} items={[
                ['CVEs', String(data.vulns.length)], ['Critical', String(data.vulns.filter((x) => x.severity === 'Critical').length)],
                ['KEV', String(data.vulns.filter((x) => x.kev).length)], ['Endpoints', fmtNum(data.endpoints.length)]
              ]} />
              <Callout tone="info">Pick a vulnerability for a full risk briefing, exposure map, rollout plan, verification steps and PowerShell.</Callout>
              <Callout tone="warning">AI outputs here are <b>simulated</b>. No model or external API is invoked.</Callout>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
