import { useCallback, useState, useMemo } from 'react';
import type { AnyNexusEvent } from '@nexus/shared';

export interface TimelineState {
  isExpanded: boolean;
  height: number; // 200-400px when expanded
  viewportStart: number; // Timestamp (ms) of left edge
  viewportEnd: number; // Timestamp (ms) of right edge
  playheadPosition: number | null; // null = live/now
  zoomLevel: number; // 1.0 = normal, higher = zoomed in
  selectedEventSeq: number | null;
  hoveredEventSeq: number | null;
  collapsedTracks: Set<string>; // Collapsed actor IDs
}

const DEFAULT_HEIGHT = 250;
const MIN_HEIGHT = 150;
const MAX_HEIGHT = 500;
const DEFAULT_ZOOM = 1.0;
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 10;

export function useTimelineState(events: AnyNexusEvent[]) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [height, setHeight] = useState(DEFAULT_HEIGHT);
  const [zoomLevel, setZoomLevel] = useState(DEFAULT_ZOOM);
  const [selectedEventSeq, setSelectedEventSeq] = useState<number | null>(null);
  const [hoveredEventSeq, setHoveredEventSeq] = useState<number | null>(null);
  const [collapsedTracks, setCollapsedTracks] = useState<Set<string>>(new Set());
  const [playheadPosition, setPlayheadPosition] = useState<number | null>(null);
  const [viewportOffset, setViewportOffset] = useState(0); // Pan offset in ms

  // Calculate time bounds from events
  const { minTime, maxTime, duration } = useMemo(() => {
    if (events.length === 0) {
      const now = Date.now();
      return { minTime: now, maxTime: now, duration: 0 };
    }

    let min = Infinity;
    let max = -Infinity;

    for (const event of events) {
      const ts = new Date(event.ts).getTime();
      if (ts < min) min = ts;
      if (ts > max) max = ts;
    }

    return {
      minTime: min,
      maxTime: max,
      duration: max - min,
    };
  }, [events]);

  // Calculate visible viewport based on zoom and pan
  const { viewportStart, viewportEnd, viewportDuration } = useMemo(() => {
    const baseDuration = duration || 60000; // Default to 1 minute if no events
    const viewDuration = baseDuration / zoomLevel;

    // Center on the current position, adjusted by pan offset
    const center = maxTime + viewportOffset;
    const start = center - viewDuration / 2;
    const end = center + viewDuration / 2;

    return {
      viewportStart: Math.max(minTime, start),
      viewportEnd: Math.min(Date.now() + 5000, end), // Allow a bit of future
      viewportDuration: viewDuration,
    };
  }, [minTime, maxTime, duration, zoomLevel, viewportOffset]);

  const toggleExpanded = useCallback(() => {
    setIsExpanded((prev) => !prev);
  }, []);

  const adjustHeight = useCallback((delta: number) => {
    setHeight((prev) => Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, prev + delta)));
  }, []);

  const zoomIn = useCallback(() => {
    setZoomLevel((prev) => Math.min(MAX_ZOOM, prev * 1.5));
  }, []);

  const zoomOut = useCallback(() => {
    setZoomLevel((prev) => Math.max(MIN_ZOOM, prev / 1.5));
  }, []);

  const zoomToFit = useCallback(() => {
    setZoomLevel(DEFAULT_ZOOM);
    setViewportOffset(0);
  }, []);

  const pan = useCallback((deltaMs: number) => {
    setViewportOffset((prev) => prev + deltaMs);
  }, []);

  const selectEvent = useCallback((seq: number | null) => {
    setSelectedEventSeq(seq);
  }, []);

  const hoverEvent = useCallback((seq: number | null) => {
    setHoveredEventSeq(seq);
  }, []);

  const toggleTrack = useCallback((actorId: string) => {
    setCollapsedTracks((prev) => {
      const next = new Set(prev);
      if (next.has(actorId)) {
        next.delete(actorId);
      } else {
        next.add(actorId);
      }
      return next;
    });
  }, []);

  const seekTo = useCallback((timestamp: number | null) => {
    setPlayheadPosition(timestamp);
    if (timestamp !== null) {
      // Center viewport on the seek position
      setViewportOffset(timestamp - maxTime);
    }
  }, [maxTime]);

  const goToLive = useCallback(() => {
    setPlayheadPosition(null);
    setViewportOffset(0);
  }, []);

  return {
    // State
    isExpanded,
    height,
    viewportStart,
    viewportEnd,
    viewportDuration,
    playheadPosition,
    zoomLevel,
    selectedEventSeq,
    hoveredEventSeq,
    collapsedTracks,
    minTime,
    maxTime,
    duration,

    // Actions
    toggleExpanded,
    adjustHeight,
    zoomIn,
    zoomOut,
    zoomToFit,
    pan,
    selectEvent,
    hoverEvent,
    toggleTrack,
    seekTo,
    goToLive,
    setIsExpanded,
    setHeight,
  };
}

export type TimelineStateReturn = ReturnType<typeof useTimelineState>;
