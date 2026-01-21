import { useMemo, useCallback, useRef } from 'react';
import { ChevronDown, ChevronUp, Zap } from 'lucide-react';
import type { AnyNexusEvent } from '@nexus/shared';
import { useStore } from '../../store';
import { useTimelineState } from './hooks/useTimelineState';
import { TimelineHeader } from './TimelineHeader';
import { TimelineTrack } from './TimelineTrack';
import { TimelineControls } from './TimelineControls';
import { Playhead } from './Playhead';
import { EventDetailPopover } from './EventDetailPopover';

const TRACK_LABEL_WIDTH = 140;
const COLLAPSED_HEIGHT = 44;

interface ActorTrack {
  actorId: string;
  actorKind: 'human' | 'agent' | 'system';
  label: string;
  events: AnyNexusEvent[];
}

export function EventTimeline() {
  const containerRef = useRef<HTMLDivElement>(null);
  const lastSeq = useStore((s) => s.connection.lastSeq);
  const isHistoricalView = useStore((s) => s.views.isHistoricalView);
  const agents = useStore((s) => s.views.agents);
  // Use real events from the store (populated via WebSocket)
  const events = useStore((s) => s.views.timelineEvents);

  // Timeline state management
  const timeline = useTimelineState(events);

  // Group events by actor for tracks
  const tracks: ActorTrack[] = useMemo(() => {
    const trackMap = new Map<string, ActorTrack>();

    // Always show system track
    trackMap.set('system:engine', {
      actorId: 'engine',
      actorKind: 'system',
      label: 'System',
      events: [],
    });

    // Always show human track
    trackMap.set('human:human', {
      actorId: 'human',
      actorKind: 'human',
      label: 'Human',
      events: [],
    });

    // Add tracks for active agents
    for (const agent of agents) {
      const key = `agent:${agent.agentId}`;
      if (!trackMap.has(key)) {
        trackMap.set(key, {
          actorId: agent.agentId,
          actorKind: 'agent',
          label: agent.name || agent.agentId,
          events: [],
        });
      }
    }

    // Distribute events to tracks
    for (const event of events) {
      const key = `${event.actor.kind}:${event.actor.id}`;
      let track = trackMap.get(key);

      if (!track) {
        // Create track for unknown actor
        track = {
          actorId: event.actor.id,
          actorKind: event.actor.kind,
          label: event.actor.id,
          events: [],
        };
        trackMap.set(key, track);
      }

      track.events.push(event);
    }

    // Sort: System first, then human, then agents by name
    return Array.from(trackMap.values()).sort((a, b) => {
      if (a.actorKind !== b.actorKind) {
        const order = { system: 0, human: 1, agent: 2 };
        return order[a.actorKind] - order[b.actorKind];
      }
      return a.label.localeCompare(b.label);
    });
  }, [events, agents]);

  // Handle wheel for zoom and pan
  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      if (!timeline.isExpanded) return;

      if (e.shiftKey) {
        // Shift + scroll = pan
        e.preventDefault();
        const panAmount = timeline.viewportDuration * 0.1 * Math.sign(e.deltaY);
        timeline.pan(panAmount);
      } else if (e.ctrlKey || e.metaKey) {
        // Ctrl/Cmd + scroll = zoom
        e.preventDefault();
        if (e.deltaY < 0) {
          timeline.zoomIn();
        } else {
          timeline.zoomOut();
        }
      }
    },
    [timeline]
  );

  // Handle ruler click for seeking
  const handleRulerClick = useCallback(
    (timestamp: number) => {
      timeline.seekTo(timestamp);
    },
    [timeline]
  );

  // Handle playhead drag
  const handlePlayheadSeek = useCallback(
    (position: number) => {
      const timestamp = timeline.viewportStart + position * (timeline.viewportEnd - timeline.viewportStart);
      timeline.seekTo(timestamp);
    },
    [timeline]
  );

  // Calculate playhead position
  const playheadPosition = useMemo(() => {
    if (timeline.playheadPosition === null) {
      // Live mode - at the right edge
      return 1;
    }
    const pos = (timeline.playheadPosition - timeline.viewportStart) /
      (timeline.viewportEnd - timeline.viewportStart);
    return Math.max(0, Math.min(1, pos));
  }, [timeline.playheadPosition, timeline.viewportStart, timeline.viewportEnd]);

  // Get selected event for popover
  const selectedEvent = useMemo(() => {
    if (!timeline.selectedEventSeq) return null;
    return events.find((e) => e.seq === timeline.selectedEventSeq) ?? null;
  }, [events, timeline.selectedEventSeq]);

  return (
    <div
      ref={containerRef}
      className={`bg-bg-secondary/80 backdrop-blur-xl border-t border-border-subtle shrink-0 relative mb-2 transition-all duration-300 ease-out flex flex-col`}
      style={{ height: timeline.isExpanded ? timeline.height : COLLAPSED_HEIGHT }}
      onWheel={handleWheel}
    >
      {/* Top accent line */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-accent/40 to-transparent" />

      {/* Collapsed header / Toggle bar */}
      <button
        onClick={timeline.toggleExpanded}
        className="w-full px-6 py-2.5 flex items-center justify-between hover:bg-bg-hover/30 transition-colors cursor-pointer shrink-0"
      >
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-2 h-2 rounded-full bg-accent" />
            <div className="absolute inset-0 w-2 h-2 rounded-full bg-accent animate-ping opacity-40" />
          </div>
          <span className="text-[12px] font-semibold uppercase tracking-wider text-text-secondary">
            Event Timeline
          </span>
          {isHistoricalView && (
            <span className="px-2 py-0.5 bg-amber-500/20 text-amber-500 text-[10px] font-medium rounded">
              HISTORICAL VIEW
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {timeline.isExpanded && (
            <TimelineControls
              isExpanded={timeline.isExpanded}
              isLive={timeline.playheadPosition === null}
              zoomLevel={timeline.zoomLevel}
              onToggleExpand={timeline.toggleExpanded}
              onZoomIn={timeline.zoomIn}
              onZoomOut={timeline.zoomOut}
              onZoomToFit={timeline.zoomToFit}
              onGoToLive={timeline.goToLive}
            />
          )}
          <div className="flex items-center gap-2">
            <Zap size={14} className="text-accent" />
            <span className="text-[12px] font-bold text-accent">
              {lastSeq} events
            </span>
          </div>
          <div className="w-6 h-6 rounded-lg bg-bg-tertiary flex items-center justify-center text-text-muted hover:text-text-secondary transition-colors">
            {timeline.isExpanded ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </div>
        </div>
      </button>

      {/* Expanded timeline content */}
      {timeline.isExpanded && (
        <div className="flex-1 flex flex-col min-h-0 animate-fade-in">
          {/* Time ruler */}
          <TimelineHeader
            viewportStart={timeline.viewportStart}
            viewportEnd={timeline.viewportEnd}
            trackLabelWidth={TRACK_LABEL_WIDTH}
            onRulerClick={handleRulerClick}
          />

          {/* Tracks container with scroll */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden relative">
            {/* Playhead */}
            <Playhead
              position={playheadPosition}
              isLive={timeline.playheadPosition === null}
              trackLabelWidth={TRACK_LABEL_WIDTH}
              onSeek={handlePlayheadSeek}
            />

            {/* Tracks */}
            {tracks.map((track) => (
              <TimelineTrack
                key={`${track.actorKind}:${track.actorId}`}
                actorId={track.actorId}
                actorKind={track.actorKind}
                label={track.label}
                events={track.events}
                viewportStart={timeline.viewportStart}
                viewportEnd={timeline.viewportEnd}
                trackLabelWidth={TRACK_LABEL_WIDTH}
                isCollapsed={timeline.collapsedTracks.has(track.actorId)}
                selectedEventSeq={timeline.selectedEventSeq}
                hoveredEventSeq={timeline.hoveredEventSeq}
                onToggle={() => timeline.toggleTrack(track.actorId)}
                onSelectEvent={timeline.selectEvent}
                onHoverEvent={timeline.hoverEvent}
              />
            ))}
          </div>

          {/* Event detail popover */}
          {selectedEvent && (
            <div className="absolute bottom-16 left-1/2 -translate-x-1/2 z-50">
              <EventDetailPopover
                event={selectedEvent}
                onClose={() => timeline.selectEvent(null)}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
