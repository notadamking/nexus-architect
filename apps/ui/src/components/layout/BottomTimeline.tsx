import { useState } from 'react';
import { ChevronUp, ChevronDown, Clock, Zap } from 'lucide-react';
import { useStore } from '../../store';

export function BottomTimeline() {
  const [isExpanded, setIsExpanded] = useState(false);
  const lastSeq = useStore((s) => s.connection.lastSeq);

  return (
    <div
      className={`bg-bg-secondary/80 backdrop-blur-xl border-t border-border-subtle shrink-0 relative mb-2 transition-all duration-300 ease-out ${
        isExpanded ? 'h-[130px]' : 'h-[44px]'
      }`}
    >
      {/* Top accent line */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-accent/40 to-transparent" />

      {/* Collapsed header / Toggle bar */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full px-6 py-2.5 flex items-center justify-between hover:bg-bg-hover/30 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-2 h-2 rounded-full bg-accent" />
            <div className="absolute inset-0 w-2 h-2 rounded-full bg-accent animate-ping opacity-40" />
          </div>
          <span className="text-[12px] font-semibold uppercase tracking-wider text-text-secondary">
            Event Timeline
          </span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Zap size={14} className="text-accent" />
            <span className="text-[12px] font-bold text-accent">
              {lastSeq} events
            </span>
          </div>
          <div className="w-6 h-6 rounded-lg bg-bg-tertiary flex items-center justify-center text-text-muted hover:text-text-secondary transition-colors">
            {isExpanded ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </div>
        </div>
      </button>

      {/* Expanded content */}
      {isExpanded && (
        <div className="px-8 pb-8 flex flex-col flex-1 animate-fade-in">
          {/* Timeline track */}
          <div className="relative flex items-center flex-1 min-h-[40px]">
            {/* Track background */}
            <div className="absolute inset-x-0 h-2.5 bg-bg-tertiary rounded-full" />

            {/* Progress fill with shimmer */}
            <div
              className="absolute left-0 h-2.5 bg-gradient-to-r from-accent-dark via-accent to-cyan rounded-full transition-all duration-500"
              style={{ width: '100%' }}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent animate-shimmer rounded-full" />
            </div>

            {/* Start marker */}
            <div className="relative z-10 flex flex-col items-center">
              <div className="w-5 h-5 rounded-full bg-bg-elevated border-2 border-text-muted shadow-md" title="Run Start" />
            </div>

            {/* Spacer */}
            <div className="flex-1" />

            {/* Current marker */}
            <div className="relative z-10 flex flex-col items-center">
              <div className="w-6 h-6 rounded-full bg-accent border-2 border-bg-secondary shadow-lg shadow-accent/30" title="Current">
                <div className="absolute inset-0 rounded-full bg-accent animate-pulse-slow opacity-50" />
              </div>
            </div>
          </div>

          {/* Labels */}
          <div className="flex justify-between mt-4">
            <span className="text-[12px] text-text-muted font-mono flex items-center gap-2">
              <Clock size={14} />
              Start
            </span>
            <span className="text-[12px] text-accent font-mono font-medium">Now</span>
          </div>
        </div>
      )}
    </div>
  );
}
