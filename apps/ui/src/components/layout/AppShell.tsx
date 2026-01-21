import { Loader2 } from 'lucide-react';
import { useStore } from '../../store';
import { LeftPanel } from './LeftPanel';
import { CenterStage } from './CenterStage';
import { RightSidebar } from './RightSidebar';
import { EventTimeline } from '../timeline';
import { SchemaVersionWarning } from './SchemaVersionWarning';
import { HistoricalViewBanner } from './HistoricalViewBanner';

export function AppShell() {
  const isHydrated = useStore((s) => s.views.isHydrated);

  if (!isHydrated) {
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
            <span className="text-[15px] font-semibold text-text-primary tracking-tight">Initializing</span>
            <span className="text-[13px] text-text-muted">Loading workspace...</span>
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
    </div>
  );
}
