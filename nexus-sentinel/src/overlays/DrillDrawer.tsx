import { useMemo, useState } from 'react';
import { ArrowRight, Download } from 'lucide-react';
import { useStore, type DrillRow } from '../store/AppStore';
import { Drawer } from '../components/ui/Overlay';
import { BarList, Button, SectionTitle } from '../components/ui/primitives';
import { AreaChart } from '../components/charts/AreaChart';
import { EndpointRow, IncidentRow, ServerRow, ThreatRow, VulnRow } from '../components/rows';
import { buildDrill } from '../services/drill';
import { downloadText, fmtDateShort, fmtNum, toCsv } from '../lib/format';
import { EmptyState } from '../components/ui/States';

const toneColor = (t?: string) => (t ? `var(--${t === 'accent' ? 'accent' : t})` : 'var(--accent)');

export function DrillDrawer({ drillKey, onBack }: { drillKey: string; onBack?: () => void }) {
  const { data, version, closeAllOverlays, open, navigate } = useStore();
  const cfg = useMemo(() => buildDrill(drillKey, data), [drillKey, data, version]);
  const [limit, setLimit] = useState(50);
  const renderRow = (r: DrillRow) => {
    if (r.kind === 'endpoint') return <EndpointRow key={'e' + r.id} e={data.endpoints[r.id as number]} onClick={() => open({ kind: 'endpoint', idx: r.id as number })} />;
    if (r.kind === 'server') return <ServerRow key={'s' + r.id} s={data.servers[r.id as number]} onClick={() => open({ kind: 'server', idx: r.id as number })} />;
    if (r.kind === 'vuln') return <VulnRow key={'v' + r.id} v={data.vulns[r.id as number]} onClick={() => open({ kind: 'vuln', idx: r.id as number })} />;
    if (r.kind === 'incident') {
      const i = data.incidents.find((x) => x.id === r.id);
      return i ? <IncidentRow key={'i' + r.id} i={i} onClick={() => open({ kind: 'incident', id: i.id })} /> : null;
    }
    const t = data.threats.find((x) => x.id === r.id);
    return t ? <ThreatRow key={'t' + r.id} t={t} host={data.endpoints[t.deviceIdx].hostname} onClick={() => open({ kind: 'threat', id: t.id })} /> : null;
  };
  const exportRows = () => {
    const rows = (cfg.rows ?? []).map((r) => {
      if (r.kind === 'endpoint') { const e = data.endpoints[r.id as number]; return { type: 'endpoint', id: e.hostname, user: e.user, site: e.site, os: e.osName, risk: e.riskScore, patch: e.patchState }; }
      if (r.kind === 'server') { const s = data.servers[r.id as number]; return { type: 'server', id: s.name, user: s.owner, site: s.site, os: s.osName, risk: 0, patch: s.health }; }
      if (r.kind === 'vuln') { const v = data.vulns[r.id as number]; return { type: 'vulnerability', id: v.cve, user: v.product, site: '', os: '', risk: v.riskScore, patch: v.severity }; }
      if (r.kind === 'incident') { const i = data.incidents.find((x) => x.id === r.id)!; return { type: 'incident', id: i.number, user: i.assignee ?? '', site: '', os: '', risk: 0, patch: i.state }; }
      const t = data.threats.find((x) => x.id === r.id)!; return { type: 'threat', id: t.id, user: data.endpoints[t.deviceIdx].hostname, site: '', os: t.technique, risk: 0, patch: t.severity };
    });
    downloadText(`nexus-drilldown-${drillKey.replace(/[^a-z0-9]+/gi, '-')}.csv`, toCsv(rows), 'text/csv');
  };
  return (
    <Drawer
      kicker="Drill-down"
      title={cfg.title}
      subtitle={cfg.subtitle}
      onClose={closeAllOverlays}
      onBack={onBack}
      actions={
        <>
          {cfg.link && <Button variant="primary" icon={<ArrowRight size={14} />} onClick={() => navigate(cfg.link!.route, cfg.link!.params)}>{cfg.link.label}</Button>}
          {cfg.rows && cfg.rows.length > 0 && <Button icon={<Download size={14} />} onClick={exportRows}>Export CSV</Button>}
        </>
      }
    >
      {cfg.headline && (
        <div className="row" style={{ alignItems: 'baseline', gap: 12 }}>
          <span className="display" style={{ fontSize: 40, fontWeight: 600, color: toneColor(cfg.headline.tone) }}>{cfg.headline.value}</span>
          <span className="muted">{cfg.headline.label}</span>
        </div>
      )}
      {cfg.trend && cfg.trend.values.length > 1 && (
        <div>
          <SectionTitle>{cfg.trend.title}</SectionTitle>
          <div style={{ height: 190 }}>
            <AreaChart labels={cfg.trend.labels} series={[{ name: cfg.title, color: 'var(--accent)', values: cfg.trend.values }]} xFormat={fmtDateShort} yFormat={(n) => `${n >= 100 ? fmtNum(n) : n.toFixed(cfg.trend!.unit === '%' ? 1 : 0)}${cfg.trend!.unit ?? ''}`} onIndexClick={(i) => cfg.trend!.labels[i]?.length === 10 && open({ kind: 'drill', key: `day:${cfg.trend!.labels[i]}` })} />
          </div>
        </div>
      )}
      {cfg.breakdown && (
        <div>
          <SectionTitle>{cfg.breakdown.title}</SectionTitle>
          <BarList
            items={cfg.breakdown.items.map((b) => ({ label: b.label, value: b.value, color: toneColor(b.tone), sub: b.drill ? '›' : undefined }))}
            format={fmtNum}
            onClick={cfg.breakdown.items.some((b) => b.drill) ? (i) => {
              const d = cfg.breakdown!.items[i].drill;
              if (!d) return;
              if (d.startsWith('vuln:')) open({ kind: 'vuln', idx: Number(d.slice(5)) });
              else open({ kind: 'drill', key: d });
            } : undefined}
          />
        </div>
      )}
      {cfg.rows && (
        <div>
          <SectionTitle>{cfg.rowsTitle ?? 'Records'} · {fmtNum(cfg.rows.length)}</SectionTitle>
          {cfg.rows.length === 0 ? <EmptyState title="No matching records" message="Nothing currently meets this condition." /> : (
            <>
              <div className="list">{cfg.rows.slice(0, limit).map(renderRow)}</div>
              {limit < cfg.rows.length && <Button size="sm" variant="ghost" style={{ marginTop: 8 }} onClick={() => setLimit((l) => l + 100)}>Show more ({fmtNum(cfg.rows.length - limit)} remaining)</Button>}
            </>
          )}
        </div>
      )}
    </Drawer>
  );
}
