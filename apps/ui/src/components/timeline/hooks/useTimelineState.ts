import { useCallback, useState, useMemo, useEffect, useRef } from 'react';
import type { AnyNexusEvent } from '@nexus/shared';
import { useStore } from '../../../store';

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

// Viewport duration constraints
const MIN_VIEWPORT_DURATION = 5 * 60 * 1000; // 5 minutes in ms
const MAX_VIEWPORT_DURATION = 24 * 60 * 60 * 1000; // 24 hours in ms

// Zoom levels are relative to the auto-fit duration
// zoomLevel 1.0 = auto-fit (show all events within constraints)
// zoomLevel > 1 = zoomed in (see less time)
// zoomLevel < 1 = zoomed out (see more time, up to 24hr max)
const DEFAULT_ZOOM = 1.0;
const MIN_ZOOM = 0.1; // Can zoom out to see 10x the auto-fit duration (capped at 24hr)
const MAX_ZOOM = 100; // Can zoom in to see 1/100th of the auto-fit duration

export function useTimelineState(events: AnyNexusEvent[]) {
  // Use global store for expanded state (persisted to config)
  const isExpanded = useStore((s) => s.views.timelineExpanded);
  const setIsExpanded = useStore((s) => s.setTimelineExpanded);
  const [height, setHeight] = useState(DEFAULT_HEIGHT);
  const [zoomLevel, setZoomLevel] = useState(DEFAULT_ZOOM);
  const [selectedEventSeq, setSelectedEventSeq] = useState<number | null>(null);
  const [hoveredEventSeq, setHoveredEventSeq] = useState<number | null>(null);
  const [collapsedTracks, setCollapsedTracks] = useState<Set<string>>(new Set());
  const [playheadPosition, setPlayheadPosition] = useState<number | null>(null);
  const [viewportOffset, setViewportOffset] = useState(0); // Pan offset in ms

  // Calculate time bounds from events
  const { minTime, maxTime, eventDuration } = useMemo(() => {
    if (events.length === 0) {
      const now = Date.now();
      return { minTime: now, maxTime: now, eventDuration: 0 };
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
      eventDuration: max - min,
    };
  }, [events]);

  // Calculate the base (auto-fit) duration - clamped between 5min and 24hr
  const baseFitDuration = useMemo(() => {
    // Add 10% padding on each side for visual breathing room
    const paddedDuration = eventDuration * 1.2;

    // Clamp between min (5 minutes) and max (24 hours)
    return Math.max(MIN_VIEWPORT_DURATION, Math.min(MAX_VIEWPORT_DURATION, paddedDuration));
  }, [eventDuration]);

  // Track the last event count we've seen to detect when events load
  const lastEventCountRef = useRef(0);

  // Auto-fit when events first load or when they change significantly
  useEffect(() => {
    const prevCount = lastEventCountRef.current;
    const currentCount = events.length;

    // Detect when events first become available (0 -> N) or significantly change
    const eventsJustLoaded = prevCount === 0 && currentCount > 0;
    const significantChange = currentCount > 0 && Math.abs(currentCount - prevCount) > prevCount * 0.5;

    if (eventsJustLoaded || significantChange) {
      // Reset to auto-fit view when events load
      setZoomLevel(DEFAULT_ZOOM);
      setViewportOffset(0);
    }

    lastEventCountRef.current = currentCount;
  }, [events.length]);

  // Calculate visible viewport based on zoom and pan
  const { viewportStart, viewportEnd, viewportDuration } = useMemo(() => {
    // At zoom level 1.0, show the baseFitDuration
    // Zooming in (>1) shows less time, zooming out (<1) shows more time
    let viewDuration = baseFitDuration / zoomLevel;

    // Hard cap at 24 hours max viewport
    viewDuration = Math.min(MAX_VIEWPORT_DURATION, viewDuration);

    // Calculate the center point (right edge when live, adjusted by pan offset)
    const now = Date.now();
    const center = maxTime + viewportOffset;

    // Position the viewport - anchor to right edge in live mode
    let start = center - viewDuration * 0.9; // 90% of content on left
    let end = center + viewDuration * 0.1; // 10% buffer on right

    // Ensure we don't show too much future
    const maxEnd = now + 5000; // 5 seconds into future
    if (end > maxEnd) {
      const shift = end - maxEnd;
      end = maxEnd;
      start = start - shift;
    }

    // Ensure start doesn't go before first event (with some padding)
    const minStart = minTime - viewDuration * 0.05;
    if (start < minStart && events.length > 0) {
      start = minStart;
      end = start + viewDuration;
    }

    return {
      viewportStart: start,
      viewportEnd: end,
      viewportDuration: viewDuration,
    };
  }, [minTime, maxTime, baseFitDuration, zoomLevel, viewportOffset, events.length]);

  const toggleExpanded = useCallback(() => {
    setIsExpanded(!isExpanded);
  }, [isExpanded, setIsExpanded]);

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
    // Reset to auto-fit view (zoom level 1.0 = show baseFitDuration)
    setZoomLevel(DEFAULT_ZOOM);
    setViewportOffset(0);
    setPlayheadPosition(null); // Go back to live mode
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
    duration: eventDuration,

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
