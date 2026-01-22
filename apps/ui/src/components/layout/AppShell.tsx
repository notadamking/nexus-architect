import { Loader2, RefreshCw, AlertCircle, WifiOff } from 'lucide-react';
import { useStore } from '../../store';
import { LeftPanel } from './LeftPanel';
import { CenterStage } from './CenterStage';
import { RightSidebar } from './RightSidebar';
import { EventTimeline } from '../timeline';
import { SchemaVersionWarning } from './SchemaVersionWarning';
import { HistoricalViewBanner } from './HistoricalViewBanner';
import { ToastContainer } from '../common/ToastContainer';

export function AppShell() {
  const isHydrated = useStore((s) => s.views.isHydrated);
  const connectionState = useStore((s) => s.connection.state);
  const connectionError = useStore((s) => s.connection.error);
  const isOnline = useStore((s) => s.connection.isOnline);

  // Show error state if not hydrated and either disconnected/error or offline
  const showConnectionError = !isHydrated && (connectionState === 'disconnected' || connectionState === 'error' || !isOnline);

  if (!isHydrated) {
    // Show connection error state
    if (showConnectionError) {
      return (
        <div className="flex flex-col h-screen bg-bg-base text-text-primary font-sans overflow-hidden items-center justify-center">
          <div className="flex flex-col items-center gap-5 animate-fade-in-up max-w-md px-6">
            <div className="relative">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center shadow-lg shadow-orange-500/20">
                {!isOnline ? (
                  <WifiOff size={24} className="text-white" />
                ) : (
                  <AlertCircle size={24} className="text-white" />
                )}
              </div>
              <div className="absolute -inset-1 rounded-xl bg-gradient-to-br from-orange-500 to-red-500 opacity-20 blur-lg" />
            </div>
            <div className="flex flex-col items-center gap-2 text-center">
              <span className="text-[15px] font-semibold text-text-primary tracking-tight">
                {!isOnline ? 'No Internet Connection' : 'Engine Unavailable'}
              </span>
              <span className="text-[13px] text-text-muted leading-relaxed">
                {!isOnline
                  ? 'Please check your internet connection and try again.'
                  : connectionError
                    ? connectionError
                    : 'Cannot connect to the Nexus Engine. Make sure the engine is running.'}
              </span>
            </div>
            <div className="flex flex-col items-center gap-3 mt-2">
              <div className="flex items-center gap-2 text-[12px] text-text-muted">
                <RefreshCw size={12} className="animate-spin" />
                <span>Retrying automatically...</span>
              </div>
              <code className="text-[11px] text-text-muted bg-bg-surface px-3 py-1.5 rounded font-mono">
                pnpm dev
              </code>
            </div>
          </div>
        </div>
      );
    }

    // Show normal loading state while connecting
    return (
      <div className="flex flex-col h-screen bg-bg-base text-text-primary font-sans overflow-hidden items-center justify-center">
        <div className="flex flex-col items-center gap-5 animate-fade-in-up">
          <div className="relative">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-accent to-cyan flex items-center justify-center shadow-lg shadow-accent/20">
              <Loader2 size={24} className="text-bg-base animate-spin" />
            </div>
            <div className="absolute -inset-1 rounded-xl bg-gradient-to-br from-accent to-cyan opacity-20 blur-lg" />
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="text-[15px] font-semibold text-text-primary tracking-tight">
              {connectionState === 'connecting' ? 'Connecting' : 'Initializing'}
            </span>
            <span className="text-[13px] text-text-muted">
              {connectionState === 'connecting' ? 'Connecting to engine...' : 'Loading workspace...'}
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-bg-base text-text-primary font-sans overflow-hidden" data-testid="app-shell">
      <SchemaVersionWarning />
      <HistoricalViewBanner />

      {/* ═══ Main Content Area ═══ */}
      <div className="flex flex-1 overflow-hidden">
        <LeftPanel />
        <CenterStage />
        <RightSidebar />
      </div>

      {/* ═══ Event Timeline ═══ */}
      <EventTimeline />

      {/* ═══ Toast Notifications ═══ */}
      <ToastContainer />
    </div>
  );
}
