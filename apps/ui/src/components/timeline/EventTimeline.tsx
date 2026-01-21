import { useMemo, useCallback, useRef } from "react";
import { ChevronDown, ChevronUp, Zap } from "lucide-react";
import type { AnyNexusEvent } from "@nexus/shared";
import { useStore } from "../../store";
import { useTimelineState } from "./hooks/useTimelineState";
import { useTimelineEvents } from "./hooks/useTimelineEvents";
import { TimelineHeader } from "./TimelineHeader";
import { TimelineTrack } from "./TimelineTrack";
import { TimelineControls } from "./TimelineControls";
import { Playhead } from "./Playhead";
import { EventDetailPopover } from "./EventDetailPopover";

const TRACK_LABEL_WIDTH = 140;
const COLLAPSED_HEIGHT = 44;

interface ActorTrack {
  actorId: string;
  actorKind: "human" | "agent" | "system";
  label: string;
  events: AnyNexusEvent[];
}

export function EventTimeline() {
  const containerRef = useRef<HTMLDivElement>(null);
  const lastSeq = useStore((s) => s.connection.lastSeq);
  const isHistoricalView = useStore((s) => s.views.isHistoricalView);
  const agents = useStore((s) => s.views.agents);

  // Use timeline events hook - fetches historical events if needed
  const { events } = useTimelineEvents();

  // Timeline state management
  const timeline = useTimelineState(events);

  // Group events by actor for tracks
  const tracks: ActorTrack[] = useMemo(() => {
    const trackMap = new Map<string, ActorTrack>();

    // Always show system track
    trackMap.set("system:engine", {
      actorId: "engine",
      actorKind: "system",
      label: "System",
      events: [],
    });

    // Always show human track
    trackMap.set("human:human", {
      actorId: "human",
      actorKind: "human",
      label: "Human",
      events: [],
    });

    // Add tracks for active agents
    for (const agent of agents) {
      const key = `agent:${agent.agentId}`;
      if (!trackMap.has(key)) {
        trackMap.set(key, {
          actorId: agent.agentId,
          actorKind: "agent",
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
      const timestamp =
        timeline.viewportStart +
        position * (timeline.viewportEnd - timeline.viewportStart);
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
    const pos =
      (timeline.playheadPosition - timeline.viewportStart) /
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
      className={`bg-bg-secondary/90 backdrop-blur-xl border-t border-border-subtle shrink-0 relative mb-2 transition-all duration-300 ease-out flex flex-col overflow-hidden ${
        timeline.isExpanded ? "shadow-lg shadow-black/20" : ""
      }`}
      style={{
        height: timeline.isExpanded ? timeline.height : COLLAPSED_HEIGHT,
      }}
      onWheel={handleWheel}
    >
      {/* Top accent line - glowing when expanded */}
      <div
        className={`absolute top-0 left-0 right-0 h-px transition-all duration-300 ${
          timeline.isExpanded
            ? "bg-linear-to-r from-accent/20 via-accent/60 to-accent/20 shadow-[0_0_8px_rgba(0,255,204,0.3)]"
            : "bg-linear-to-r from-transparent via-accent/40 to-transparent"
        }`}
      />

      {/* Header bar - restructured to separate toggle from controls */}
      <div className="w-full px-4 py-2 flex items-center justify-between shrink-0 border-b border-border-subtle/50">
        {/* Left side: Toggle + Title */}
        <div className="flex items-center gap-2">
          {/* Dedicated toggle button */}
          <button
            onClick={timeline.toggleExpanded}
            className="w-7 h-7 rounded-md bg-bg-tertiary/80 flex items-center justify-center text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors"
            title={
              timeline.isExpanded ? "Collapse timeline" : "Expand timeline"
            }
          >
            {timeline.isExpanded ? (
              <ChevronDown className="shrink-0" size={16} />
            ) : (
              <ChevronUp className="shrink-0" size={16} />
            )}
          </button>

          {/* Title section - clickable to toggle */}
          <button
            onClick={timeline.toggleExpanded}
            className="flex items-center gap-2.5 px-2 py-1 rounded-md hover:bg-bg-hover/50 transition-colors"
          >
            <div className="relative">
              <div className="w-2 h-2 rounded-full bg-accent" />
              <div className="absolute inset-0 w-2 h-2 rounded-full bg-accent animate-ping opacity-40" />
            </div>
            <span className="text-[12px] font-semibold uppercase tracking-wider text-text-secondary">
              Event Timeline
            </span>
          </button>

          {isHistoricalView && (
            <span className="px-2 py-0.5 bg-amber-500/20 text-amber-500 text-[10px] font-semibold rounded border border-amber-500/30">
              HISTORICAL
            </span>
          )}
        </div>

        {/* Right side: Controls + Stats */}
        <div className="flex items-center gap-3">
          {/* Timeline controls - only shown when expanded */}
          {timeline.isExpanded && (
            <TimelineControls
              isLive={timeline.playheadPosition === null}
              zoomLevel={timeline.zoomLevel}
              onZoomIn={timeline.zoomIn}
              onZoomOut={timeline.zoomOut}
              onZoomToFit={timeline.zoomToFit}
              onGoToLive={timeline.goToLive}
            />
          )}

          {/* Event count badge */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-bg-tertiary/60 rounded-md border border-border-subtle/50">
            <Zap size={12} className="text-accent" />
            <span className="text-[11px] font-bold text-accent tabular-nums">
              {lastSeq}
            </span>
            <span className="text-[10px] text-text-muted">events</span>
          </div>
        </div>
      </div>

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
          <div className="flex-1 overflow-y-auto overflow-x-hidden relative bg-bg-primary/30">
            {/* Subtle grid pattern background */}
            <div
              className="absolute inset-0 pointer-events-none opacity-[0.03]"
              style={{
                backgroundImage: `
                  linear-gradient(to right, currentColor 1px, transparent 1px),
                  linear-gradient(to bottom, currentColor 1px, transparent 1px)
                `,
                backgroundSize: "20px 20px",
              }}
            />
            {/* Playhead */}
            <Playhead
              position={playheadPosition}
              isLive={timeline.playheadPosition === null}
              trackLabelWidth={TRACK_LABEL_WIDTH}
              currentTime={timeline.playheadPosition ?? timeline.viewportEnd}
              onSeek={handlePlayheadSeek}
            />

            {/* Tracks */}
            {tracks.map((track, index) => (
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
                index={index}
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
