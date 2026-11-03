import { useStore } from '../store/AppStore';
import { EndpointDrawer } from './EndpointDrawer';
import { ServerDrawer } from './ServerDrawer';
import { VulnDrawer } from './VulnDrawer';
import { IncidentDrawer } from './IncidentDrawer';
import { ThreatDrawer } from './ThreatDrawer';
import { DrillDrawer } from './DrillDrawer';

export function OverlayHost() {
  const { overlays, closeOverlay } = useStore();
  const top = overlays[overlays.length - 1];
  if (!top) return null;
  const back = overlays.length > 1 ? closeOverlay : undefined;
  const k = JSON.stringify(top);
  switch (top.kind) {
    case 'endpoint': return <EndpointDrawer key={k} idx={top.idx} onBack={back} />;
    case 'server': return <ServerDrawer key={k} idx={top.idx} onBack={back} />;
    case 'vuln': return <VulnDrawer key={k} idx={top.idx} onBack={back} />;
    case 'incident': return <IncidentDrawer key={k} id={top.id} onBack={back} />;
    case 'threat': return <ThreatDrawer key={k} id={top.id} onBack={back} />;
    case 'drill': return <DrillDrawer key={k} drillKey={top.key} onBack={back} />;
  }
}
