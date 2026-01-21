# UI State Management Specification

The UI uses Zustand for state management with a single store containing interconnected slices.

**Location:** `apps/ui/src/store/index.ts`

---

## Store Structure

```typescript
interface StoreState extends ConnectionSlice, ViewsSlice {
  // Combined from all slices
}
```

---

## Connection Slice

Manages WebSocket connection state.

```typescript
interface ConnectionSlice {
  // State
  connectionState: 'disconnected' | 'connecting' | 'connected' | 'error'
  clientId: string | null
  runId: string | null
  lastSeq: number
  error: string | null
  isOnline: boolean
  webSocket: WebSocket | null

  // Actions
  setConnectionState(state): void
  setClientId(id): void
  setRunId(id): void
  setConnectionError(error): void
  setWebSocket(ws): void
  setOnline(online): void
}
```

---

## Views Slice

Manages all application data and UI state.

### Data Collections

```typescript
// Core data from hydration
tasks: TaskView[]
agents: AgentView[]
chat: ChatMessage[]
plan: PlanView | null
locks: LeaseView[]
knowledge: KnowledgeEntry[]
checkpoints: CheckpointViewEntry[]
escalations: EscalationItem[]
planner: PlannerState | null
timelineEvents: AnyNexusEvent[]  // Rolling window, max 10k
```

### UI State

```typescript
// Hydration
isHydrated: boolean

// Agent workspace
selectedAgentId: string | null

// File editor (multi-tab)
openFiles: OpenFile[]
activeFilePath: string | null

// Historical view (time-travel)
isHistoricalView: boolean
historicalCheckpointId: string | null
historicalSeq: number | null

// Chat channels
selectedChannelId: string | null
unreadCounts: Record<string, number>
customChannels: CustomChannel[]

// Layout
leftPanelTab: 'fleet' | 'files' | 'health' | 'vcs'
leftPanelCollapsed: boolean
centerView: 'map' | 'workspace' | 'file' | 'tasks' | 'knowledge'

// Tasks view
tasksViewState: TasksViewState

// Knowledge
selectedKnowledgeId: string | null
expandedSections: Set<string>
```

### OpenFile Structure

```typescript
interface OpenFile {
  path: string
  content: string
  language: string
  isDirty: boolean
  originalContent: string
  isPinned: boolean
}
```

### TasksViewState

```typescript
interface TasksViewState {
  viewMode: 'table' | 'kanban'
  sortField: string
  sortDirection: 'asc' | 'desc'
  filters: {
    status?: TaskStatus[]
    priority?: TaskPriority[]
    searchQuery?: string
  }
}
```

---

## Actions

### View Updates

| Action | Description |
|--------|-------------|
| `setViews(views)` | Batch hydration update |
| `processEvent(event)` | Single event reducer |
| `addTimelineEvent(event)` | Timeline buffer management |
| `setHydrated(bool)` | Hydration flag |

### Event Processing

The `processEvent()` action routes events to update relevant state:

| Event | State Update |
|-------|--------------|
| `TaskCreated` | Add to `tasks` |
| `TaskStatusChanged` | Update task status |
| `TaskAssigned` | Update task assignedTo |
| `MessagePosted` | Add to `chat` |
| `AgentSpawned` | Add to `agents` |
| `AgentTerminated` | Remove from `agents` |
| `LeaseAcquired` | Add to `locks` |
| `LeaseReclaimed` | Remove from `locks` |
| `KnowledgeCreated` | Add to `knowledge` |
| `CheckpointCreated` | Add to `checkpoints` |

### File Management

| Action | Description |
|--------|-------------|
| `openFileInTab(file)` | Open or focus file tab |
| `updateOpenFile(path, updates)` | Modify content/dirty state |
| `closeFileTab(path)` | Close tab (handles dirty check) |
| `setActiveFile(path)` | Switch active tab |

### Historical View

| Action | Description |
|--------|-------------|
| `enterHistoricalView(checkpointId, seq)` | Enter time-travel mode |
| `exitHistoricalView()` | Return to live view |
| `seekToSeq(seq)` | Jump to event sequence |

### Chat

| Action | Description |
|--------|-------------|
| `setSelectedChannel(id)` | Switch channel |
| `markChannelAsRead(id)` | Clear unread badge |
| `createChannel(channel)` | New custom channel |
| `deleteChannel(id)` | Remove channel |

### Layout

| Action | Description |
|--------|-------------|
| `setLeftPanelTab(tab)` | Switch left panel |
| `setLeftPanelCollapsed(bool)` | Toggle collapse |
| `setCenterView(view)` | Switch center view |

### Commands

```typescript
sendCommand(command: string, payload: unknown): Promise<unknown>
```

Sends WebSocket command with:
- Request/response matching via requestId
- 30-second timeout
- Blocks in historical view mode

---

## WebSocket Hook

**Location:** `apps/ui/src/hooks/useWebSocket.ts`

### Connection Flow

1. `connect()` — Create WebSocket to `ws://127.0.0.1:47800/ws`
2. Auto-reconnect after 3 seconds on disconnect
3. Route messages to handlers

### Message Handlers

| Message Type | Handler |
|--------------|---------|
| `connection:ack` | Store clientId, runId |
| `hydrate:response` | Load views, set hydrated |
| `event:broadcast` | Process event, add to timeline |
| `pty:output` | (Handled by AgentTerminal) |
| `error` | Log error |
| `pong` | Log keep-alive |

### Returned Interface

```typescript
{
  connect(): void
  disconnect(): void
  send(message: WsMessage): void
  isConnected: boolean
}
```

---

## Hydration Hook

**Location:** `apps/ui/src/hooks/useHydration.ts`

### Flow

1. Wait for WebSocket to be open
2. Send `hydrate:request` with requestId
3. Receive `hydrate:response` with views
4. Call `setViews()` and `setHydrated(true)`

### ViewsSnapshot

```typescript
interface ViewsSnapshot {
  tasks: TaskView[]
  agents: AgentView[]
  chat: ChatMessage[]
  plan: PlanView | null
  locks: LeaseView[]
  knowledge: KnowledgeEntry[]
  planner?: PlannerStatus
}
```

---

## Usage Patterns

### Accessing State

```typescript
import { useStore } from '@/store'

// Select specific state
const tasks = useStore(state => state.tasks)
const isConnected = useStore(state => state.connectionState === 'connected')

// Select multiple values
const { tasks, agents } = useStore(state => ({
  tasks: state.tasks,
  agents: state.agents
}))
```

### Dispatching Actions

```typescript
const setViews = useStore(state => state.setViews)
const processEvent = useStore(state => state.processEvent)
const sendCommand = useStore(state => state.sendCommand)

// Send command and wait for response
const result = await sendCommand('task:create', {
  title: 'New Task',
  description: 'Description'
})
```

---

## Source Files

| File | Description |
|------|-------------|
| `apps/ui/src/store/index.ts` | Main store definition |
| `apps/ui/src/hooks/useWebSocket.ts` | WebSocket hook |
| `apps/ui/src/hooks/useHydration.ts` | Hydration hook |
