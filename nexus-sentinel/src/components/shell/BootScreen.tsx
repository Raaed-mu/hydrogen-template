import { useStore } from '../../store/AppStore';
import { LogoMark } from './Logo';
import { ErrorState } from '../ui/States';

export function BootScreen() {
  const { status, stage, error, reload } = useStore();
  return (
    <div className="boot">
      <div className="boot-card">
        <LogoMark className="boot-mark" size={84} />
        <h1 className="boot-title">NEXUS <span>SENTINEL</span></h1>
        {status === 'error' ? (
          <div className="panel" style={{ width: '100%' }}>
            <ErrorState title="Unable to load command data" message={error ?? 'Unknown error'} onRetry={reload} />
          </div>
        ) : (
          <>
            <div className="boot-stage" aria-live="polite">{stage.label}…</div>
            <div className="boot-bar" role="progressbar" aria-valuenow={Math.round(stage.progress * 100)} aria-valuemin={0} aria-valuemax={100}>
              <i style={{ width: `${stage.progress * 100}%` }} />
            </div>
          </>
        )}
        <div className="boot-note">SYNTHETIC ENTERPRISE DATASET · SIMULATED INTEGRATIONS · NO LIVE SYSTEMS CONNECTED</div>
      </div>
    </div>
  );
}
