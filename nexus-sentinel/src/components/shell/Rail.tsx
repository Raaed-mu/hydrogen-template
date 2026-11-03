import { NAV } from './nav';
import { useStore } from '../../store/AppStore';
import { cx } from '../../lib/format';
import { LogoMark } from './Logo';
import { StatusDot } from '../ui/primitives';

export function Rail() {
  const { route, navigate, data, snConfig, openModal, snLog } = useStore();
  const counts: Partial<Record<string, { n: number; hot?: boolean }>> = {
    threats: { n: data.threats.filter((t) => t.status === 'Active').length, hot: true },
    vulns: { n: data.vulns.filter((v) => v.severity === 'Critical').length },
    patch: { n: data.endpoints.filter((e) => e.failure).length },
    warroom: { n: data.incidents.filter((i) => i.state !== 'Resolved').length, hot: data.incidents.some((i) => i.priority === 'P1' && i.state !== 'Resolved') }
  };
  const snOk = snConfig.connected && !snConfig.simulateOutage;
  const lastErr = snLog.find((l) => !l.ok);
  return (
    <nav className="rail" aria-label="Primary">
      <div className="brand">
        <LogoMark className="brand-mark" />
        <div className="brand-name">NEXUS<span>SENTINEL</span></div>
      </div>
      <div className="nav-label">Operations</div>
      {NAV.map((n) => {
        const Icon = n.icon;
        const c = counts[n.id];
        return (
          <button key={n.id} className={cx('nav-item', route === n.id && 'active')} onClick={() => navigate(n.id)} title={n.label} aria-current={route === n.id ? 'page' : undefined}>
            <Icon size={17} />
            <span className="lbl">{n.rail}</span>
            {c && <span className={cx('nav-count', c.hot && 'hot')}>{c.n}</span>}
          </button>
        );
      })}
      <div className="rail-foot">
        <button className="integration-card" style={{ textAlign: 'left', cursor: 'pointer', color: 'inherit' }} onClick={() => openModal({ kind: 'snLog' })}>
          <div className="row"><span className="dim">Integrations</span><span className="sim-tag">Simulated</span></div>
          <div className="row"><span className="row" style={{ gap: 6 }}><StatusDot tone={snOk ? 'good' : 'critical'} />ServiceNow</span><span className="muted mono" style={{ fontSize: 10.5 }}>{snOk ? 'mock · ok' : 'mock · down'}</span></div>
          <div className="row"><span className="row" style={{ gap: 6 }}><StatusDot tone="good" />ConfigMgr</span><span className="muted mono" style={{ fontSize: 10.5 }}>synthetic</span></div>
          <div className="row"><span className="row" style={{ gap: 6 }}><StatusDot tone="good" />Defender XDR</span><span className="muted mono" style={{ fontSize: 10.5 }}>synthetic</span></div>
          {lastErr && <div className="muted" style={{ fontSize: 10.5 }}>Last error: HTTP {lastErr.status}</div>}
        </button>
      </div>
    </nav>
  );
}

export function MobileNav() {
  const { route, navigate } = useStore();
  return (
    <nav className="mobile-nav" aria-label="Primary mobile">
      {NAV.map((n) => {
        const Icon = n.icon;
        return (
          <button key={n.id} className={cx(route === n.id && 'on')} onClick={() => navigate(n.id)}>
            <Icon size={17} />
            {n.short}
          </button>
        );
      })}
    </nav>
  );
}
