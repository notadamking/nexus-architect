import { useMemo } from 'react';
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
  onToggle: () => void;
  onSelectEvent: (seq: number | null) => void;
  onHoverEvent: (seq: number | null) => void;
}

const ACTOR_ICONS: Record<string, string> = {
  human: '👤',
  agent: '🤖',
  system: '🖥️',
};

const TRACK_HEIGHT = 28;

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
  onToggle,
  onSelectEvent,
  onHoverEvent,
}: TimelineTrackProps) {
  const duration = viewportEnd - viewportStart;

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

  return (
    <div
      className="flex border-b border-border-subtle hover:bg-bg-hover/30 transition-colors"
      style={{ height: isCollapsed ? TRACK_HEIGHT / 2 : TRACK_HEIGHT }}
    >
      {/* Track label */}
      <button
        className="shrink-0 flex items-center gap-2 px-2 border-r border-border-subtle text-left hover:bg-bg-hover/50 transition-colors"
        style={{ width: trackLabelWidth }}
        onClick={onToggle}
        title={isCollapsed ? 'Expand track' : 'Collapse track'}
      >
        <span className="text-sm">{ACTOR_ICONS[actorKind] || '•'}</span>
        {!isCollapsed && (
          <span className="text-[11px] text-text-secondary truncate flex-1">
            {label}
          </span>
        )}
        {!isCollapsed && events.length > 0 && (
          <span className="text-[9px] text-text-muted font-mono">
            {events.length}
          </span>
        )}
      </button>

      {/* Event blocks area */}
      <div className="flex-1 relative">
        {!isCollapsed &&
          clusteredEvents.map(({ event, position, count }) => (
            <EventBlock
              key={event.seq}
              event={event}
              position={position}
              count={count}
              isSelected={selectedEventSeq === event.seq}
              isHovered={hoveredEventSeq === event.seq}
              onSelect={() => onSelectEvent(event.seq)}
              onHover={(hovered) => onHoverEvent(hovered ? event.seq : null)}
            />
          ))}

        {/* Collapsed view shows a simple line */}
        {isCollapsed && visibleEvents.length > 0 && (
          <div className="absolute inset-y-1 left-0 right-0 flex items-center">
            {/* Event density visualization */}
            <div
              className="h-1 bg-accent/40 rounded-full"
              style={{
                marginLeft: `${(visibleEvents[0]?.position ?? 0) * 100}%`,
                width: `${
                  ((visibleEvents[visibleEvents.length - 1]?.position ?? 0) -
                    (visibleEvents[0]?.position ?? 0)) *
                  100
                }%`,
                minWidth: '4px',
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
