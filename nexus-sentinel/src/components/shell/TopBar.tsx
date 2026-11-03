import { useState } from 'react';
import { Search } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { NAV } from './nav';
import { useInterval } from '../../lib/hooks';
import { simNow } from '../../lib/clock';
import { cx } from '../../lib/format';

export function TopBar() {
  const { route, openModal, live, setLive, operator } = useStore();
  const nav = NAV.find((n) => n.id === route)!;
  const [now, setNow] = useState(simNow());
  useInterval(() => setNow(simNow()), 1000);
  const d = new Date(now);
  return (
    <header className="topbar">
      <div className="crumb">
        <h1>{nav.label}</h1>
        <p>{nav.subtitle}</p>
      </div>
      <button className="search-trigger" onClick={() => openModal({ kind: 'palette' })} aria-label="Search">
        <Search size={15} />
        <span className="lbl">Search devices, CVEs, incidents, servers…</span>
        <span className="kbd">Ctrl K</span>
      </button>
      <span className="sim-tag" title="All data is synthetic. Integrations are simulated; no live systems are contacted.">Synthetic data · Simulated integrations</span>
      <button className={cx('live-pill', live && 'on')} onClick={() => setLive(!live)} aria-pressed={live} title="Toggle simulated live telemetry stream">
        <span className={cx('pulse', live && 'on')} />
        <span className="lbl">{live ? 'Live feed' : 'Feed paused'}</span>
      </button>
      <div className="clock">
        {d.toISOString().slice(11, 19)} UTC
        <small>{d.toISOString().slice(0, 10)} · SIM CLOCK</small>
      </div>
      <div className="avatar" title={`${operator} · Incident Commander`}>{operator.split(' ').map((p) => p[0]).join('')}</div>
    </header>
  );
}
