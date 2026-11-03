import { Component, useEffect, type ReactNode } from 'react';
import { useStore } from './store/AppStore';
import { Rail, MobileNav } from './components/shell/Rail';
import { TopBar } from './components/shell/TopBar';
import { BootScreen } from './components/shell/BootScreen';
import { Toasts } from './components/ui/Toasts';
import { OverlayHost } from './overlays/OverlayHost';
import { ModalHost } from './overlays/Modals';
import { ErrorState } from './components/ui/States';
import { Overview } from './modules/Overview';
import { ThreatRadar } from './modules/ThreatRadar';
import { Vulnerabilities } from './modules/Vulnerabilities';
import { Patching } from './modules/Patching';
import { AIAnalyst } from './modules/AIAnalyst';
import { Infrastructure } from './modules/Infrastructure';
import { WarRoom } from './modules/WarRoom';
import { Assets } from './modules/Assets';
import { cx } from './lib/format';

class ModuleBoundary extends Component<{ children: ReactNode; name: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidUpdate(prev: { name: string }) {
    if (prev.name !== this.props.name && this.state.error) this.setState({ error: null });
  }
  render() {
    if (this.state.error)
      return (
        <div className="panel" style={{ margin: 'auto', maxWidth: 520 }}>
          <ErrorState title="This module failed to render" message={this.state.error.message} onRetry={() => this.setState({ error: null })} />
        </div>
      );
    return this.props.children;
  }
}

export function App() {
  const { status, route, openModal, modal, closeModal } = useStore();
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (modal?.kind === 'palette') closeModal();
        else openModal({ kind: 'palette' });
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [openModal, closeModal, modal]);

  if (status !== 'ready')
    return (
      <>
        <div className="backdrop" />
        <BootScreen />
      </>
    );

  const Module = { overview: Overview, threats: ThreatRadar, vulns: Vulnerabilities, patch: Patching, ai: AIAnalyst, infra: Infrastructure, warroom: WarRoom, assets: Assets }[route];
  return (
    <>
      <div className="backdrop" />
      <div className="app">
        <Rail />
        <TopBar />
        <main className={cx('main', (route === 'overview' || route === 'ai' || route === 'warroom' || route === 'assets' || route === 'threats') && 'fit')} id="main">
          <ModuleBoundary name={route}>
            <Module key={route} />
          </ModuleBoundary>
        </main>
        <MobileNav />
      </div>
      <OverlayHost />
      <ModalHost />
      <Toasts />
    </>
  );
}
