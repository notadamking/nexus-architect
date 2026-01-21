import { useMemo } from 'react';
import { ChevronRight, ChevronDown } from 'lucide-react';
import type { AnyNexusEvent } from '@nexus/shared';
import { EventBlock } from './EventBlock';

interface TimelineTrackProps {
  actorId: string;
  actorKind: 'human' | 'agent' | 'system';
  label: string;
  events: AnyNexusEvent[];
  viewportStart: number;
  viewportEnd: number;
  trackLabelWidth: number;
  isCollapsed: boolean;
  selectedEventSeq: number | null;
  hoveredEventSeq: number | null;
  index?: number; // For alternating backgrounds
  onToggle: () => void;
  onSelectEvent: (seq: number | null) => void;
  onHoverEvent: (seq: number | null) => void;
}

const ACTOR_ICONS: Record<string, string> = {
  human: '👤',
  agent: '🤖',
  system: '🖥️',
};

// Professional NLE-style track colors by actor kind
const TRACK_ACCENT_COLORS: Record<string, string> = {
  system: 'border-l-slate-400',
  human: 'border-l-violet-400',
  agent: 'border-l-emerald-400',
};

const TRACK_HEIGHT = 36; // Increased for better click targets
const COLLAPSED_TRACK_HEIGHT = 18;

export function TimelineTrack({
  actorId,
  actorKind,
  label,
  events,
  viewportStart,
  viewportEnd,
  trackLabelWidth,
  isCollapsed,
  selectedEventSeq,
  hoveredEventSeq,
  index = 0,
  onToggle,
  onSelectEvent,
  onHoverEvent,
}: TimelineTrackProps) {
  const duration = viewportEnd - viewportStart;
  const isEven = index % 2 === 0;

  // Filter and position events within viewport
  const visibleEvents = useMemo(() => {
    return events
      .filter((event) => {
        const ts = new Date(event.ts).getTime();
        return ts >= viewportStart && ts <= viewportEnd;
      })
      .map((event) => {
        const ts = new Date(event.ts).getTime();
        const position = (ts - viewportStart) / duration;
        return { event, position };
      });
  }, [events, viewportStart, viewportEnd, duration]);

  // Cluster nearby events when zoomed out
  const clusteredEvents = useMemo(() => {
    if (visibleEvents.length < 50) {
      return visibleEvents.map((e) => ({ ...e, count: 1 }));
    }

    // Cluster events that are within 2% of each other
    const clusters: { event: AnyNexusEvent; position: number; count: number }[] = [];
    const clusterThreshold = 0.02;

    for (const ve of visibleEvents) {
      const lastCluster = clusters[clusters.length - 1];
      if (lastCluster && ve.position - lastCluster.position < clusterThreshold) {
        lastCluster.count++;
      } else {
        clusters.push({ ...ve, count: 1 });
      }
    }

    return clusters;
  }, [visibleEvents]);

  const accentColor = TRACK_ACCENT_COLORS[actorKind] || 'border-l-gray-400';

  return (
    <div
      className={`flex border-b border-border-subtle/60 transition-colors group ${
        isEven ? 'bg-bg-secondary/40' : 'bg-bg-tertiary/30'
      } hover:bg-bg-hover/40 border-l-2 ${accentColor}`}
      style={{ height: isCollapsed ? COLLAPSED_TRACK_HEIGHT : TRACK_HEIGHT }}
    >
      {/* Track label - NLE style */}
      <button
        className="shrink-0 flex items-center gap-1.5 px-2 border-r border-border-subtle/60 text-left hover:bg-bg-hover/60 transition-colors"
        style={{ width: trackLabelWidth }}
        onClick={onToggle}
        title={isCollapsed ? 'Expand track' : 'Collapse track'}
      >
        {/* Collapse chevron */}
        <span className="text-text-muted group-hover:text-text-secondary transition-colors w-4 flex-shrink-0">
          {isCollapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
        </span>

        {/* Actor icon */}
        <span className="text-sm flex-shrink-0">{ACTOR_ICONS[actorKind] || '•'}</span>

        {/* Track name */}
        {!isCollapsed && (
          <span className="text-[11px] font-medium text-text-secondary truncate flex-1 tracking-tight">
            {label}
          </span>
        )}

        {/* Event count badge */}
        {!isCollapsed && events.length > 0 && (
          <span className="text-[9px] text-text-muted font-mono bg-bg-tertiary/80 px-1.5 py-0.5 rounded tabular-nums">
            {events.length}
          </span>
        )}
      </button>

      {/* Event blocks area - the "track lane" */}
      <div className="flex-1 relative">
        {/* Subtle grid lines every 10% for reference */}
        <div className="absolute inset-0 pointer-events-none opacity-20">
          {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((pct) => (
            <div
              key={pct}
              className="absolute top-0 bottom-0 w-px bg-border-subtle"
              style={{ left: `${pct}%` }}
            />
          ))}
        </div>

        {/* Event blocks */}
        {!isCollapsed &&
          clusteredEvents.map(({ event, position, count }) => (
            <EventBlock
              key={event.seq}
              event={event}
              position={position}
              count={count}
              trackHeight={TRACK_HEIGHT}
              isSelected={selectedEventSeq === event.seq}
              isHovered={hoveredEventSeq === event.seq}
              onSelect={() => onSelectEvent(event.seq)}
              onHover={(hovered) => onHoverEvent(hovered ? event.seq : null)}
            />
          ))}

        {/* Collapsed view - density bar */}
        {isCollapsed && visibleEvents.length > 0 && (
          <div className="absolute inset-y-1 left-0 right-0 flex items-center">
            <div
              className="h-2 bg-accent/50 rounded-sm"
              style={{
                marginLeft: `${(visibleEvents[0]?.position ?? 0) * 100}%`,
                width: `${Math.max(
                  1,
                  ((visibleEvents[visibleEvents.length - 1]?.position ?? 0) -
                    (visibleEvents[0]?.position ?? 0)) *
                    100
                )}%`,
                minWidth: '8px',
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
