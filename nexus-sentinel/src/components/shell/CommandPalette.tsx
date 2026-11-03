import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Laptop, Search, Server, ShieldAlert, Siren } from 'lucide-react';
import { useStore, type Overlay, type RouteId } from '../../store/AppStore';
import { Modal } from '../ui/Overlay';
import { NAV } from './nav';
import { cx } from '../../lib/format';
import { SevBadge, Badge } from '../ui/primitives';
import { riskBand } from '../../services/scoring';
import type { ReactNode } from 'react';

interface Item { group: string; key: string; icon: ReactNode; title: ReactNode; sub: string; right?: ReactNode; go: () => void }

export function CommandPalette() {
  const { data, closeModal, open, navigate } = useStore();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const listRef = useRef<HTMLDivElement | null>(null);

  const items = useMemo<Item[]>(() => {
    const s = q.trim().toLowerCase();
    const openO = (o: Overlay) => () => { closeModal(); open(o); };
    const go = (r: RouteId) => () => { closeModal(); navigate(r); };
    const out: Item[] = [];
    NAV.filter((n) => !s || n.label.toLowerCase().includes(s)).forEach((n) => {
      const Icon = n.icon;
      out.push({ group: 'Modules', key: 'm' + n.id, icon: <Icon size={15} />, title: n.label, sub: n.subtitle, go: go(n.id) });
    });
    if (s.length >= 2) {
      data.vulns.filter((v) => v.cve.toLowerCase().includes(s) || v.title.toLowerCase().includes(s) || v.product.toLowerCase().includes(s)).slice(0, 6).forEach((v, i) =>
        out.push({ group: 'Vulnerabilities', key: 'v' + i + v.cve, icon: <ShieldAlert size={15} />, title: <span className="mono">{v.cve}</span>, sub: v.title, right: <SevBadge s={v.severity} />, go: openO({ kind: 'vuln', idx: data.vulns.indexOf(v) }) })
      );
      data.incidents.filter((x) => x.number.toLowerCase().includes(s) || x.title.toLowerCase().includes(s)).slice(0, 5).forEach((x) =>
        out.push({ group: 'Incidents', key: 'i' + x.id, icon: <Siren size={15} />, title: <span><span className="mono">{x.number}</span> · {x.title}</span>, sub: `${x.priority} · ${x.state} · ${x.assignmentGroup}`, right: <Badge tone={x.priority === 'P1' ? 'critical' : x.priority === 'P2' ? 'high' : 'neutral'}>{x.priority}</Badge>, go: openO({ kind: 'incident', id: x.id }) })
      );
      data.servers.filter((x) => x.name.toLowerCase().includes(s) || x.role.toLowerCase().includes(s) || x.ip.includes(s)).slice(0, 6).forEach((x) =>
        out.push({ group: 'Servers', key: 's' + x.idx, icon: <Server size={15} />, title: <span className="mono">{x.name}</span>, sub: `${x.role} · ${x.osName}`, right: <Badge tone={x.health === 'Healthy' ? 'good' : x.health === 'Degraded' ? 'medium' : 'critical'}>{x.health}</Badge>, go: openO({ kind: 'server', idx: x.idx }) })
      );
      let n = 0;
      for (const e of data.endpoints) {
        if (n >= 8) break;
        if (e.hostname.toLowerCase().includes(s) || e.user.toLowerCase().includes(s) || e.serial.toLowerCase().includes(s) || e.ip === s || e.upn.includes(s)) {
          n++;
          out.push({ group: 'Endpoints', key: 'e' + e.idx, icon: <Laptop size={15} />, title: <span className="mono">{e.hostname}</span>, sub: `${e.user} · ${e.department} · ${e.model}`, right: <SevBadge s={riskBand(e.riskScore)} label={`Risk ${e.riskScore}`} />, go: openO({ kind: 'endpoint', idx: e.idx }) });
        }
      }
    }
    return out;
  }, [q, data, closeModal, open, navigate]);

  useEffect(() => setSel(0), [q]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-i="${sel}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [sel]);

  let lastGroup = '';
  return (
    <Modal onClose={closeModal} bare className="palette">
      <div className="palette-input">
        <Search size={17} className="muted" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search hostname, user, serial, CVE, incident, server…"
          aria-label="Global search"
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(items.length - 1, s + 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
            if (e.key === 'Enter' && items[sel]) items[sel].go();
          }}
        />
        <span className="kbd">Esc</span>
      </div>
      <div className="palette-results" ref={listRef}>
        {items.length === 0 && <div className="state" style={{ minHeight: 140 }}><h4>No results for “{q}”</h4><p>Try a hostname fragment (e.g. “NYC-LT”), a CVE (e.g. “2025-29824”), or an incident number.</p></div>}
        {items.map((it, i) => {
          const header = it.group !== lastGroup ? <div className="palette-group">{it.group}</div> : null;
          lastGroup = it.group;
          return (
            <div key={it.key}>
              {header}
              <button data-i={i} className={cx('palette-item', i === sel && 'on')} onMouseEnter={() => setSel(i)} onClick={it.go}>
                <span className="muted">{it.icon}</span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <div className="ellipsis">{it.title}</div>
                  <div className="muted ellipsis" style={{ fontSize: 11.5 }}>{it.sub}</div>
                </span>
                {it.right}
                {i === sel && <ArrowRight size={14} className="t-accent" />}
              </button>
            </div>
          );
        })}
        {q.trim().length < 2 && <div className="muted" style={{ padding: '10px 12px', fontSize: 11.5 }}>Type at least 2 characters to search 7,000 endpoints, 150 servers, {data.vulns.length} CVEs and {data.incidents.length} incidents.</div>}
      </div>
    </Modal>
  );
}
