import { useEffect, useRef } from 'react';
import { useStore } from '../store';

const DEBOUNCE_MS = 1000;

/**
 * Hook that persists UI state changes to the engine config.
 * Watches for changes to panel states, view preferences, and other UI state,
 * then debounces and sends updates to the engine.
 */
export function useConfigPersistence() {
  const sendCommand = useStore((s) => s.sendCommand);
  const isHydrated = useStore((s) => s.views.isHydrated);

  // Subscribe to UI state
  const leftPanelCollapsed = useStore((s) => s.views.leftPanelCollapsed);
  const rightPanelCollapsed = useStore((s) => s.views.rightPanelCollapsed);
  const rightPanelWidth = useStore((s) => s.views.rightPanelWidth);
  const centerView = useStore((s) => s.views.centerView);
  const leftPanelTab = useStore((s) => s.views.leftPanelTab);
  const tasksViewState = useStore((s) => s.views.tasksViewState);
  const selectedAgentId = useStore((s) => s.views.selectedAgentId);
  const selectedChannelId = useStore((s) => s.views.selectedChannelId);
  const selectedKnowledgeId = useStore((s) => s.views.selectedKnowledgeId);
  const timelineExpanded = useStore((s) => s.views.timelineExpanded);
  const openFiles = useStore((s) => s.views.openFiles);
  const activeFilePath = useStore((s) => s.views.activeFilePath);

  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const initializedRef = useRef(false);

  // Skip persistence during initial hydration
  useEffect(() => {
    if (isHydrated && !initializedRef.current) {
      // Wait a tick after hydration to avoid persisting the initial state
      const timeout = setTimeout(() => {
        initializedRef.current = true;
      }, 100);
      return () => clearTimeout(timeout);
    }
  }, [isHydrated]);

  // Debounced persist on state changes
  useEffect(() => {
    if (!initializedRef.current) return;

    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(async () => {
      try {
        await sendCommand({
          type: 'config:updateUI',
          updates: {
            panels: {
              leftCollapsed: leftPanelCollapsed,
              rightCollapsed: rightPanelCollapsed,
              timelineExpanded,
            },
            layout: {
              rightPanelWidth,
            },
            views: {
              centerView,
              leftPanelTab,
            },
            tasksView: {
              viewMode: tasksViewState.viewMode,
              sortField: tasksViewState.sortField,
              sortDirection: tasksViewState.sortDirection,
            },
            selections: {
              agentId: selectedAgentId,
              channelId: selectedChannelId,
              knowledgeEntryId: selectedKnowledgeId,
            },
            openFilePaths: openFiles.map((f) => f.path),
            activeFilePath,
          },
        });
      } catch (error) {
        console.error('Failed to persist UI config:', error);
      }
    }, DEBOUNCE_MS);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [
    leftPanelCollapsed,
    rightPanelCollapsed,
    rightPanelWidth,
    centerView,
    leftPanelTab,
    tasksViewState.viewMode,
    tasksViewState.sortField,
    tasksViewState.sortDirection,
    selectedAgentId,
    selectedChannelId,
    selectedKnowledgeId,
    timelineExpanded,
    openFiles,
    activeFilePath,
    sendCommand,
  ]);
}
