import { create } from 'zustand';
import type {
  ViewsSnapshot,
  TaskView,
  AgentView,
  ChatMessage,
  PlanView,
  LeaseView,
  KnowledgeEntry,
  AnyNexusEvent,
  AllConfigs,
  CommandType,
  SchemaVersionStatus,
  PlannerType,
  TaskStatus,
  TaskPriority,
} from '@nexus/shared'; 

type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'error';

// Display name mapping for agent types
const AGENT_TYPE_DISPLAY_NAMES: Record<string, string> = {
  'claude-code': 'Claude Code',
  'codex': 'Codex',
  'opencode': 'OpenCode',
};

function getAgentDisplayName(agentType: string): string {
  return AGENT_TYPE_DISPLAY_NAMES[agentType] || agentType;
}

// Checkpoint entry for VCS viewer
export interface CheckpointViewEntry {
  checkpointId: string;
  commitHash: string;
  timestamp: string;
  reason: string;
  description?: string;
}

// Escalation item for inbox
export interface EscalationItem {
  id: string;
  type: 'approval' | 'conflict' | 'error' | 'question';
  title: string;
  description: string;
  agentId?: string;
  taskId?: string;
  timestamp: string;
  resolved: boolean;
}

interface ConnectionSlice {
  state: ConnectionState;
  clientId: string | null;
  runId: string | null;
  lastSeq: number;
  error: string | null;
  isOnline: boolean; // Browser internet connectivity
}

// File viewer state for center panel
export interface OpenFile {
  path: string;
  name: string;
  content: string;
  originalContent: string; // Original content for dirty tracking
  size: number;
  loading: boolean;
  isDirty: boolean; // True if content has been modified
  isPinned: boolean; // True if file has ever been edited (persists after save)
  error?: string;
}

// Planner state
export interface PlannerState {
  running: boolean;
  plannerId: string | null;
  plannerType: PlannerType | null;
  startedAt: string | null;
  pid: number | null;
}

// Custom channel for grouping messages
export interface CustomChannel {
  id: string;
  name: string;
  createdAt: string;
}

// Toast notification
export interface Toast {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  timestamp: string;
  autoHide?: boolean;
  duration?: number; // ms, default 5000
}

export type LeftPanelTab = 'files' | 'fleet' | 'health' | 'vcs';
export type CenterView = 'workspace' | 'file' | 'tasks' | 'knowledge';

// Tasks View State
export interface TasksViewState {
  viewMode: 'table' | 'kanban';
  sortField: 'taskId' | 'title' | 'status' | 'priority' | 'createdAt' | 'assignedTo';
  sortDirection: 'asc' | 'desc';
  filters: {
    status: TaskStatus[] | null;
    priority: TaskPriority[] | null;
    searchQuery: string;
  };
}

export interface ViewsSlice {
  tasks: TaskView[];
  agents: AgentView[];
  chat: ChatMessage[];
  plan: PlanView | null;
  locks: LeaseView[];
  knowledge: KnowledgeEntry[];
  checkpoints: CheckpointViewEntry[];
  escalations: EscalationItem[];
  planner: PlannerState | null;
  toasts: Toast[];
  isHydrated: boolean;
  // Currently selected agent in the workspace tabs
  selectedAgentId: string | null;
  // Open files in center panel (multi-tab support)
  openFiles: OpenFile[];
  activeFilePath: string | null;
  // Legacy single file accessor (computed from openFiles)
  openFile: OpenFile | null;
  // Historical view (time travel) mode
  isHistoricalView: boolean;
  historicalCheckpointId: string | null;
  historicalSeq: number | null; // Event sequence for timeline seeking
  // Channel state for Slack-like chat
  selectedChannelId: string | null; // null = "All" channel
  unreadCounts: Record<string, number>; // agentId -> unread count
  customChannels: CustomChannel[]; // User-created channels
  // Left panel active tab (for cross-component coordination)
  leftPanelTab: LeftPanelTab;
  leftPanelCollapsed: boolean;
  // Right panel state
  rightPanelCollapsed: boolean;
  rightPanelWidth: number;
  // Center panel view
  centerView: CenterView;
  // Timeline events (rolling window)
  timelineEvents: AnyNexusEvent[];
  timelineEventsMaxCount: number;
  // Timeline panel expanded state
  timelineExpanded: boolean;
  // Tasks View state
  tasksViewState: TasksViewState;
  // Knowledge Base state
  selectedKnowledgeId: string | null;
  expandedSections: Set<string>;
}

export interface StoreState {
  connection: ConnectionSlice;
  views: ViewsSlice;
  config: Partial<AllConfigs> | null;
  schemaVersion: SchemaVersionStatus | null;

  // WebSocket reference for sending commands
  _ws: WebSocket | null;

  // Connection actions
  setConnectionState: (state: ConnectionState) => void;
  setClientId: (clientId: string) => void;
  setRunId: (runId: string | null) => void;
  setConnectionError: (error: string | null) => void;
  setWebSocket: (ws: WebSocket | null) => void;
  setOnline: (isOnline: boolean) => void;

  // Views actions
  setViews: (views: ViewsSnapshot, lastSeq: number, schemaVersion?: SchemaVersionStatus) => void;
  setSchemaVersion: (version: SchemaVersionStatus | null) => void;
  processEvent: (event: AnyNexusEvent) => void;
  addTimelineEvent: (event: AnyNexusEvent) => void;
  loadTimelineEvents: (events: AnyNexusEvent[]) => void;
  setHydrated: (hydrated: boolean) => void;
  setConfig: (config: Partial<AllConfigs>) => void;
  setSelectedAgentId: (agentId: string | null) => void;
  // Multi-tab file management
  openFileInTab: (file: OpenFile) => void;
  updateOpenFile: (path: string, updates: Partial<OpenFile>) => void;
  closeFileTab: (path: string) => void;
  setActiveFile: (path: string | null) => void;
  // Legacy single file support
  setOpenFile: (file: OpenFile | null) => void;
  closeFile: () => void;
  // Historical view (time travel) actions
  enterHistoricalView: (checkpointId: string) => void;
  exitHistoricalView: () => void;
  seekToSeq: (seq: number) => void;

  // Channel actions
  setSelectedChannel: (channelId: string | null) => void;
  markChannelAsRead: (channelId: string) => void;
  createChannel: (name: string) => string; // Returns the new channel ID
  deleteChannel: (channelId: string) => void;

  // Left panel actions
  setLeftPanelTab: (tab: LeftPanelTab) => void;
  setLeftPanelCollapsed: (collapsed: boolean) => void;

  // Right panel actions
  setRightPanelCollapsed: (collapsed: boolean) => void;
  setRightPanelWidth: (width: number) => void;

  // Center panel actions
  setCenterView: (view: CenterView) => void;

  // Timeline actions
  setTimelineExpanded: (expanded: boolean) => void;

  // Tasks View actions
  setTasksViewMode: (mode: 'table' | 'kanban') => void;
  setTasksSort: (field: TasksViewState['sortField'], direction: 'asc' | 'desc') => void;
  setTasksFilters: (filters: Partial<TasksViewState['filters']>) => void;

  // Knowledge Base actions
  setSelectedKnowledge: (entryId: string | null) => void;
  toggleKnowledgeSection: (sectionId: string) => void;

  // Toast actions
  addToast: (toast: Omit<Toast, 'id' | 'timestamp'>) => void;
  removeToast: (id: string) => void;
  clearToasts: () => void;

  // Command actions
  sendCommand: (payload: { type: CommandType; [key: string]: unknown }) => Promise<unknown>;
}

export const useStore = create<StoreState>((set, get) => ({
  connection: {
    state: 'disconnected',
    clientId: null,
    runId: null,
    lastSeq: 0,
    error: null,
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  },
  views: {
    tasks: [],
    agents: [],
    chat: [],
    plan: null,
    locks: [],
    knowledge: [],
    checkpoints: [],
    escalations: [],
    planner: null,
    toasts: [],
    isHydrated: false,
    selectedAgentId: null,
    openFiles: [],
    activeFilePath: null,
    openFile: null,
    isHistoricalView: false,
    historicalCheckpointId: null,
    historicalSeq: null,
    selectedChannelId: null,
    unreadCounts: {},
    customChannels: [],
    leftPanelTab: 'fleet',
    leftPanelCollapsed: false,
    rightPanelCollapsed: false,
    rightPanelWidth: 360,
    centerView: 'workspace',
    timelineEvents: [],
    timelineEventsMaxCount: 10000,
    timelineExpanded: false,
    tasksViewState: {
      viewMode: 'table',
      sortField: 'createdAt',
      sortDirection: 'desc',
      filters: {
        status: null,
        priority: null,
        searchQuery: '',
      },
    },
    selectedKnowledgeId: null,
    expandedSections: new Set<string>(),
  },
  config: null,
  schemaVersion: null,
  _ws: null,

  // Connection actions
  setConnectionState: (state) =>
    set((s) => ({ connection: { ...s.connection, state } })),
  setClientId: (clientId) =>
    set((s) => ({ connection: { ...s.connection, clientId } })),
  setRunId: (runId) =>
    set((s) => ({ connection: { ...s.connection, runId } })),
  setConnectionError: (error) =>
    set((s) => ({ connection: { ...s.connection, error, state: error ? 'error' : s.connection.state } })),
  setOnline: (isOnline) =>
    set((s) => ({ connection: { ...s.connection, isOnline } })),

  // Views actions
  setViews: (views, lastSeq, schemaVersion) =>
    set((s) => {
      // Filter to only running agents and assign sequential names (1, 2, 3, ...)
      const runningAgents = views.agents.filter((a) => a.status === 'running');
      const agentsWithNames = runningAgents.map((agent, index) => ({
        ...agent,
        name: `${getAgentDisplayName(agent.type)} (${index + 1})`,
      }));

      // Apply UI config from persisted config if available (first hydration)
      // Config is set before setViews is called, so it's available in s.config
      const uiConfig = s.config?.ui;
      const applyConfig = !s.views.isHydrated && uiConfig;

      // Map hydrated checkpoints to UI format
      const hydratedCheckpoints = (views.checkpoints || []).map((cp) => ({
        checkpointId: cp.checkpointId,
        commitHash: cp.commitHash,
        timestamp: cp.timestamp,
        reason: cp.reason,
        description: cp.description,
      }));

      return {
        views: {
          ...views,
          agents: agentsWithNames,
          checkpoints: hydratedCheckpoints,
          escalations: s.views.escalations,
          planner: views.planner ?? s.views.planner,
          toasts: s.views.toasts,
          isHydrated: true,
          // Apply persisted selections or keep current
          selectedAgentId: applyConfig ? uiConfig.selections?.agentId ?? s.views.selectedAgentId : s.views.selectedAgentId,
          openFiles: s.views.openFiles,
          activeFilePath: s.views.activeFilePath,
          openFile: s.views.openFile,
          isHistoricalView: s.views.isHistoricalView,
          historicalCheckpointId: s.views.historicalCheckpointId,
          historicalSeq: s.views.historicalSeq,
          selectedChannelId: applyConfig ? uiConfig.selections?.channelId ?? s.views.selectedChannelId : s.views.selectedChannelId,
          unreadCounts: s.views.unreadCounts,
          customChannels: s.views.customChannels,
          // Apply persisted view preferences or keep current
          leftPanelTab: applyConfig ? uiConfig.views?.leftPanelTab ?? s.views.leftPanelTab : s.views.leftPanelTab,
          leftPanelCollapsed: applyConfig ? uiConfig.panels?.leftCollapsed ?? s.views.leftPanelCollapsed : s.views.leftPanelCollapsed,
          rightPanelCollapsed: applyConfig ? uiConfig.panels?.rightCollapsed ?? s.views.rightPanelCollapsed : s.views.rightPanelCollapsed,
          rightPanelWidth: applyConfig ? uiConfig.layout?.rightPanelWidth ?? s.views.rightPanelWidth : s.views.rightPanelWidth,
          centerView: applyConfig ? uiConfig.views?.centerView ?? s.views.centerView : s.views.centerView,
          timelineEvents: s.views.timelineEvents,
          timelineEventsMaxCount: s.views.timelineEventsMaxCount,
          timelineExpanded: applyConfig ? uiConfig.panels?.timelineExpanded ?? s.views.timelineExpanded : s.views.timelineExpanded,
          // Apply persisted tasks view state or keep current
          tasksViewState: applyConfig ? {
            ...s.views.tasksViewState,
            viewMode: uiConfig.tasksView?.viewMode ?? s.views.tasksViewState.viewMode,
            sortField: uiConfig.tasksView?.sortField ?? s.views.tasksViewState.sortField,
            sortDirection: uiConfig.tasksView?.sortDirection ?? s.views.tasksViewState.sortDirection,
          } : s.views.tasksViewState,
          selectedKnowledgeId: applyConfig ? uiConfig.selections?.knowledgeEntryId ?? s.views.selectedKnowledgeId : s.views.selectedKnowledgeId,
          expandedSections: s.views.expandedSections,
        },
        connection: { ...s.connection, lastSeq },
        schemaVersion: schemaVersion ?? s.schemaVersion,
      };
    }),

  setSchemaVersion: (version) =>
    set({ schemaVersion: version }),

  processEvent: (event) =>
    set((s) => {
      const { views } = s;

      switch (event.type) {
        case 'MessagePosted':
        case 'HumanMessagePosted': {
          // Deduplicate by messageId
          if (views.chat.some((m) => m.messageId === event.data.messageId)) {
            return { connection: { ...s.connection, lastSeq: event.seq } };
          }
          const msg: ChatMessage = {
            messageId: event.data.messageId,
            content: event.data.content,
            sender: event.actor,
            target: event.data.target,
            timestamp: event.ts,
            replyTo: event.data.replyTo,
          };

          // Track unread count if message is from an agent and not viewing that channel
          let newUnreadCounts = views.unreadCounts;
          if (event.actor.kind === 'agent') {
            const senderId = event.actor.id;
            const selectedChannel = views.selectedChannelId;

            if (senderId !== selectedChannel) {
              const current = views.unreadCounts[senderId] || 0;
              newUnreadCounts = {
                ...views.unreadCounts,
                [senderId]: current + 1,
              };
            }
          }

          // Add toast notification when message targets human (from any sender)
          let newToasts = views.toasts;
          if (event.data.target?.kind === 'human') {
            const toastId = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
            const senderLabel = event.actor.kind === 'agent'
              ? event.actor.id
              : event.actor.kind === 'human' ? 'User' : 'System';
            const newToast: Toast = {
              id: toastId,
              type: 'info',
              title: `Message from ${senderLabel}`,
              message: msg.content.length > 100 ? `${msg.content.substring(0, 100)}...` : msg.content,
              timestamp: event.ts,
              autoHide: true,
              duration: 5000,
            };
            newToasts = [...views.toasts, newToast];
          }

          return {
            views: { ...views, chat: [...views.chat, msg], unreadCounts: newUnreadCounts, toasts: newToasts },
            connection: { ...s.connection, lastSeq: event.seq },
          };
        }

        case 'TaskCreated': {
          // Deduplicate by taskId
          if (views.tasks.some((t) => t.taskId === event.data.taskId)) {
            return { connection: { ...s.connection, lastSeq: event.seq } };
          }
          const task: TaskView = {
            taskId: event.data.taskId,
            title: event.data.title,
            description: event.data.description,
            acceptanceCriteria: event.data.acceptanceCriteria,
            status: 'proposed',
            priority: event.data.priority ?? 'medium',
            dependencies: event.data.dependencies,
            phase: event.data.phase,
            createdAt: event.ts,
            updatedAt: event.ts,
          };
          return {
            views: { ...views, tasks: [...views.tasks, task] },
            connection: { ...s.connection, lastSeq: event.seq },
          };
        }

        case 'TaskStatusChanged': {
          const tasks = views.tasks.map((t) =>
            t.taskId === event.data.taskId
              ? { ...t, status: event.data.newStatus, updatedAt: event.ts }
              : t
          );
          return {
            views: { ...views, tasks },
            connection: { ...s.connection, lastSeq: event.seq },
          };
        }

        case 'TaskAssigned': {
          const tasks = views.tasks.map((t) =>
            t.taskId === event.data.taskId
              ? { ...t, assignedTo: event.data.agentId, updatedAt: event.ts }
              : t
          );
          return {
            views: { ...views, tasks },
            connection: { ...s.connection, lastSeq: event.seq },
          };
        }

        case 'TaskUpdated': {
          const tasks = views.tasks.map((t) =>
            t.taskId === event.data.taskId
              ? {
                  ...t,
                  ...(event.data.title !== undefined && { title: event.data.title }),
                  ...(event.data.description !== undefined && { description: event.data.description }),
                  ...(event.data.acceptanceCriteria !== undefined && { acceptanceCriteria: event.data.acceptanceCriteria }),
                  updatedAt: event.ts,
                }
              : t
          );
          return {
            views: { ...views, tasks },
            connection: { ...s.connection, lastSeq: event.seq },
          };
        }

        case 'TaskDeleted': {
          const tasks = views.tasks.filter((t) => t.taskId !== event.data.taskId);
          return {
            views: { ...views, tasks },
            connection: { ...s.connection, lastSeq: event.seq },
          };
        }

        case 'AgentSpawned': {
          // Deduplicate by agentId
          if (views.agents.some((a) => a.agentId === event.data.agentId)) {
            return { connection: { ...s.connection, lastSeq: event.seq } };
          }

          // New agent gets the next index (current count + 1)
          const newIndex = views.agents.length + 1;
          const agent: AgentView = {
            agentId: event.data.agentId,
            name: `${getAgentDisplayName(event.data.agentType)} (${newIndex})`,
            type: event.data.agentType,
            status: 'running',
            currentTask: event.data.taskId,
            workspacePath: event.data.workspacePath,
            lastHeartbeat: event.ts,
          };

          return {
            views: {
              ...views,
              agents: [...views.agents, agent],
              selectedAgentId: event.data.agentId, // Auto-focus the new agent tab
            },
            connection: { ...s.connection, lastSeq: event.seq },
          };
        }

        case 'AgentTerminated': {
          // Remove the agent and renumber remaining agents
          const filteredAgents = views.agents.filter((a) => a.agentId !== event.data.agentId);
          const renumberedAgents = filteredAgents.map((agent, index) => ({
            ...agent,
            name: `${getAgentDisplayName(agent.type)} (${index + 1})`,
          }));

          return {
            views: {
              ...views,
              agents: renumberedAgents,
            },
            connection: { ...s.connection, lastSeq: event.seq },
          };
        }

        case 'PlannerSpawned': {
          const plannerState: PlannerState = {
            running: true,
            plannerId: event.data.plannerId,
            plannerType: event.data.plannerType,
            startedAt: event.ts,
            pid: event.data.pid ?? null,
          };
          return {
            views: { ...views, planner: plannerState },
            connection: { ...s.connection, lastSeq: event.seq },
          };
        }

        case 'PlannerTerminated': {
          return {
            views: { ...views, planner: null },
            connection: { ...s.connection, lastSeq: event.seq },
          };
        }

        case 'TaskPriorityChanged': {
          const tasks = views.tasks.map((t) =>
            t.taskId === event.data.taskId
              ? { ...t, priority: event.data.newPriority, updatedAt: event.ts }
              : t
          );
          return {
            views: { ...views, tasks },
            connection: { ...s.connection, lastSeq: event.seq },
          };
        }

        case 'KnowledgeCreated': {
          // Deduplicate by entryId
          if (views.knowledge.some((k) => k.entryId === event.data.entryId)) {
            return { connection: { ...s.connection, lastSeq: event.seq } };
          }
          const newEntry: KnowledgeEntry = {
            entryId: event.data.entryId,
            title: event.data.title,
            content: event.data.content ?? '',
            tags: event.data.tags,
            type: event.data.type,
            parentId: event.data.parentId,
            order: event.data.order,
            icon: event.data.icon,
            createdAt: event.ts,
            updatedAt: event.ts,
          };
          return {
            views: { ...views, knowledge: [...views.knowledge, newEntry] },
            connection: { ...s.connection, lastSeq: event.seq },
          };
        }

        case 'KnowledgeDeleted': {
          // Remove entry and all descendants
          const getDescendants = (entryId: string): string[] => {
            const children = views.knowledge.filter((k) => k.parentId === entryId);
            return children.flatMap((c) => [c.entryId, ...getDescendants(c.entryId)]);
          };
          const toDelete = new Set([event.data.entryId, ...getDescendants(event.data.entryId)]);
          const knowledge = views.knowledge.filter((k) => !toDelete.has(k.entryId));
          return {
            views: { ...views, knowledge },
            connection: { ...s.connection, lastSeq: event.seq },
          };
        }

        case 'KnowledgeMoved': {
          const knowledge = views.knowledge.map((k) =>
            k.entryId === event.data.entryId
              ? { ...k, parentId: event.data.newParentId, order: event.data.newOrder, updatedAt: event.ts }
              : k
          );
          return {
            views: { ...views, knowledge },
            connection: { ...s.connection, lastSeq: event.seq },
          };
        }

        case 'CheckpointCreated': {
          // Deduplicate by checkpointId
          if (views.checkpoints.some((c) => c.checkpointId === event.data.checkpointId)) {
            return { connection: { ...s.connection, lastSeq: event.seq } };
          }
          const newCheckpoint = {
            checkpointId: event.data.checkpointId,
            commitHash: event.data.commitHash,
            timestamp: event.ts,
            reason: event.data.reason,
            description: event.data.description,
          };
          // Add to beginning of array (newest first)
          return {
            views: { ...views, checkpoints: [newCheckpoint, ...views.checkpoints] },
            connection: { ...s.connection, lastSeq: event.seq },
          };
        }

        default:
          return { connection: { ...s.connection, lastSeq: event.seq } };
      }
    }),

  addTimelineEvent: (event) =>
    set((s) => {
      // Add event to timeline, maintaining max count
      const newEvents = [...s.views.timelineEvents, event];
      const maxCount = s.views.timelineEventsMaxCount;
      const trimmedEvents = newEvents.length > maxCount
        ? newEvents.slice(newEvents.length - maxCount)
        : newEvents;
      return {
        views: { ...s.views, timelineEvents: trimmedEvents },
      };
    }),

  loadTimelineEvents: (events) =>
    set((s) => {
      // Load events from API, replacing existing events
      // Sort by seq to ensure chronological order
      const sortedEvents = [...events].sort((a, b) => a.seq - b.seq);
      const maxCount = s.views.timelineEventsMaxCount;
      const trimmedEvents = sortedEvents.length > maxCount
        ? sortedEvents.slice(sortedEvents.length - maxCount)
        : sortedEvents;
      return {
        views: { ...s.views, timelineEvents: trimmedEvents },
      };
    }),

  setHydrated: (hydrated) =>
    set((s) => ({ views: { ...s.views, isHydrated: hydrated } })),

  setConfig: (config) =>
    set({ config }),

  setSelectedAgentId: (agentId) =>
    set((s) => ({ views: { ...s.views, selectedAgentId: agentId } })),

  // Multi-tab file management
  openFileInTab: (file) =>
    set((s) => {
      const existingIndex = s.views.openFiles.findIndex(f => f.path === file.path);
      if (existingIndex >= 0) {
        // File already open - update it in the array and set as active
        // Preserve isPinned state from existing file
        const openFiles = [...s.views.openFiles];
        const updatedFile = { ...file, isPinned: openFiles[existingIndex].isPinned };
        openFiles[existingIndex] = updatedFile;
        return {
          views: {
            ...s.views,
            openFiles,
            activeFilePath: file.path,
            openFile: updatedFile,
          },
        };
      }
      // Check if there's any unpinned tab we can replace
      const unpinnedFile = s.views.openFiles.find(f => !f.isPinned);

      if (unpinnedFile) {
        // Replace the unpinned tab with the new file
        const openFiles = s.views.openFiles.map(f =>
          f.path === unpinnedFile.path ? file : f
        );
        return {
          views: {
            ...s.views,
            openFiles,
            activeFilePath: file.path,
            openFile: file,
          },
        };
      }

      // All tabs are pinned - add new tab
      return {
        views: {
          ...s.views,
          openFiles: [...s.views.openFiles, file],
          activeFilePath: file.path,
          openFile: file,
        },
      };
    }),

  updateOpenFile: (path, updates) =>
    set((s) => {
      const openFiles = s.views.openFiles.map(f =>
        f.path === path ? { ...f, ...updates } : f
      );
      const activeFile = s.views.activeFilePath === path
        ? openFiles.find(f => f.path === path) || null
        : s.views.openFile;
      return {
        views: {
          ...s.views,
          openFiles,
          openFile: activeFile,
        },
      };
    }),

  closeFileTab: (path) =>
    set((s) => {
      const openFiles = s.views.openFiles.filter(f => f.path !== path);
      let activeFilePath = s.views.activeFilePath;
      let openFile = s.views.openFile;

      if (activeFilePath === path) {
        // Need to select a new active file
        if (openFiles.length > 0) {
          activeFilePath = openFiles[openFiles.length - 1].path;
          openFile = openFiles[openFiles.length - 1];
        } else {
          activeFilePath = null;
          openFile = null;
        }
      }

      return {
        views: {
          ...s.views,
          openFiles,
          activeFilePath,
          openFile,
        },
      };
    }),

  setActiveFile: (path) =>
    set((s) => {
      const file = path ? s.views.openFiles.find(f => f.path === path) || null : null;
      return {
        views: {
          ...s.views,
          activeFilePath: path,
          openFile: file,
        },
      };
    }),

  // Legacy single file support
  setOpenFile: (file) =>
    set((s) => ({ views: { ...s.views, openFile: file } })),

  closeFile: () =>
    set((s) => ({ views: { ...s.views, openFile: null } })),

  // Historical view (time travel) actions
  enterHistoricalView: (checkpointId) =>
    set((s) => ({
      views: {
        ...s.views,
        isHistoricalView: true,
        historicalCheckpointId: checkpointId,
      },
    })),

  exitHistoricalView: () =>
    set((s) => ({
      views: {
        ...s.views,
        isHistoricalView: false,
        historicalCheckpointId: null,
        historicalSeq: null,
      },
    })),

  seekToSeq: (seq) =>
    set((s) => ({
      views: {
        ...s.views,
        isHistoricalView: true,
        historicalSeq: seq,
      },
    })),

  // Channel actions
  setSelectedChannel: (channelId) =>
    set((s) => {
      const newUnreadCounts = { ...s.views.unreadCounts };
      // Mark the channel as read when selecting it
      if (channelId !== null) {
        delete newUnreadCounts[channelId];
      }
      return {
        views: {
          ...s.views,
          selectedChannelId: channelId,
          unreadCounts: newUnreadCounts,
        },
      };
    }),

  markChannelAsRead: (channelId) =>
    set((s) => {
      const newUnreadCounts = { ...s.views.unreadCounts };
      delete newUnreadCounts[channelId];
      return {
        views: {
          ...s.views,
          unreadCounts: newUnreadCounts,
        },
      };
    }),

  createChannel: (name) => {
    const channelId = `channel-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const newChannel: CustomChannel = {
      id: channelId,
      name,
      createdAt: new Date().toISOString(),
    };
    set((s) => ({
      views: {
        ...s.views,
        customChannels: [...s.views.customChannels, newChannel],
        selectedChannelId: channelId, // Auto-select the new channel
      },
    }));
    return channelId;
  },

  deleteChannel: (channelId) =>
    set((s) => {
      const newChannels = s.views.customChannels.filter((c) => c.id !== channelId);
      const newUnreadCounts = { ...s.views.unreadCounts };
      delete newUnreadCounts[channelId];
      return {
        views: {
          ...s.views,
          customChannels: newChannels,
          unreadCounts: newUnreadCounts,
          // If we deleted the selected channel, go back to "All"
          selectedChannelId: s.views.selectedChannelId === channelId ? null : s.views.selectedChannelId,
        },
      };
    }),

  // Left panel actions
  setLeftPanelTab: (tab) =>
    set((s) => ({ views: { ...s.views, leftPanelTab: tab } })),

  setLeftPanelCollapsed: (collapsed) =>
    set((s) => ({ views: { ...s.views, leftPanelCollapsed: collapsed } })),

  // Right panel actions
  setRightPanelCollapsed: (collapsed) =>
    set((s) => ({ views: { ...s.views, rightPanelCollapsed: collapsed } })),

  setRightPanelWidth: (width) =>
    set((s) => ({ views: { ...s.views, rightPanelWidth: width } })),

  // Center panel actions
  setCenterView: (view) =>
    set((s) => ({ views: { ...s.views, centerView: view } })),

  // Timeline actions
  setTimelineExpanded: (expanded) =>
    set((s) => ({ views: { ...s.views, timelineExpanded: expanded } })),

  // Tasks View actions
  setTasksViewMode: (mode) =>
    set((s) => ({
      views: {
        ...s.views,
        tasksViewState: { ...s.views.tasksViewState, viewMode: mode },
      },
    })),

  setTasksSort: (field, direction) =>
    set((s) => ({
      views: {
        ...s.views,
        tasksViewState: { ...s.views.tasksViewState, sortField: field, sortDirection: direction },
      },
    })),

  setTasksFilters: (filters) =>
    set((s) => ({
      views: {
        ...s.views,
        tasksViewState: {
          ...s.views.tasksViewState,
          filters: { ...s.views.tasksViewState.filters, ...filters },
        },
      },
    })),

  // Knowledge Base actions
  setSelectedKnowledge: (entryId) =>
    set((s) => ({ views: { ...s.views, selectedKnowledgeId: entryId } })),

  toggleKnowledgeSection: (sectionId) =>
    set((s) => {
      const newExpanded = new Set(s.views.expandedSections);
      if (newExpanded.has(sectionId)) {
        newExpanded.delete(sectionId);
      } else {
        newExpanded.add(sectionId);
      }
      return { views: { ...s.views, expandedSections: newExpanded } };
    }),

  // Toast actions
  addToast: (toast) =>
    set((s) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const newToast: Toast = {
        ...toast,
        id,
        timestamp: new Date().toISOString(),
        autoHide: toast.autoHide ?? true,
        duration: toast.duration ?? 5000,
      };
      return {
        views: {
          ...s.views,
          toasts: [...s.views.toasts, newToast],
        },
      };
    }),

  removeToast: (id) =>
    set((s) => ({
      views: {
        ...s.views,
        toasts: s.views.toasts.filter((t) => t.id !== id),
      },
    })),

  clearToasts: () =>
    set((s) => ({
      views: {
        ...s.views,
        toasts: [],
      },
    })),

  // WebSocket management
  setWebSocket: (ws) =>
    set({ _ws: ws }),

  // Send command via WebSocket
  sendCommand: async (payload) => {
    const state = get();
    const ws = state._ws;

    // Block commands in historical view mode
    if (state.views.isHistoricalView) {
      throw new Error('Cannot send commands in historical view mode. Return to live view to make changes.');
    }

    if (!ws || ws.readyState !== WebSocket.OPEN) {
      throw new Error('WebSocket not connected');
    }

    const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const message = {
      type: 'command:request' as const,
      requestId,
      command: payload.type,
      payload,
    };

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Command timeout'));
      }, 30000);

      const handler = (event: MessageEvent) => {
        try {
          const response = JSON.parse(event.data);
          if (response.type === 'command:response' && response.requestId === requestId) {
            clearTimeout(timeout);
            ws.removeEventListener('message', handler);
            if (response.success) {
              resolve(response.data);
            } else {
              reject(new Error(response.error || 'Command failed'));
            }
          }
        } catch {
          // Ignore parse errors for other messages
        }
      };

      ws.addEventListener('message', handler);
      ws.send(JSON.stringify(message));
    });
  },
}));
