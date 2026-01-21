import { useEffect, useRef, useCallback } from 'react';
import { useStore } from '../../../store';

// Use relative URL - Vite proxy will forward to engine server
const API_BASE = '/api';

/**
 * Hook to fetch and load historical timeline events from the server.
 * Called when the timeline is expanded and has no events.
 */
export function useTimelineEvents() {
  const timelineEvents = useStore((s) => s.views.timelineEvents);
  const lastSeq = useStore((s) => s.connection.lastSeq);
  const loadTimelineEvents = useStore((s) => s.loadTimelineEvents);
  const isLoadingRef = useRef(false);
  const hasLoadedRef = useRef(false);

  const fetchEvents = useCallback(async () => {
    if (isLoadingRef.current || hasLoadedRef.current) return;
    if (lastSeq === 0) return;

    isLoadingRef.current = true;

    try {
      const limit = Math.min(1000, lastSeq);
      const response = await fetch(`${API_BASE}/events?limit=${limit}`);

      if (!response.ok) {
        console.error('Failed to fetch timeline events:', response.statusText);
        return;
      }

      const data = await response.json();

      if (data.events && Array.isArray(data.events)) {
        loadTimelineEvents(data.events);
        hasLoadedRef.current = true;
      }
    } catch (error) {
      console.error('Error fetching timeline events:', error);
    } finally {
      isLoadingRef.current = false;
    }
  }, [lastSeq, loadTimelineEvents]);

  // Fetch events when needed
  useEffect(() => {
    if (lastSeq > 0 && timelineEvents.length === 0 && !hasLoadedRef.current) {
      fetchEvents();
    }
  }, [lastSeq, timelineEvents.length, fetchEvents]);

  return {
    events: timelineEvents,
    hasEvents: timelineEvents.length > 0,
    isLoading: isLoadingRef.current,
    refetch: fetchEvents,
  };
}
