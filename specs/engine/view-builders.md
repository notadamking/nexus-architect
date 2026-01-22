# View Builders Specification

View Builders maintain derived state from the canonical event log. Views are deterministically regenerable and provide optimized access patterns for the UI.

---

## ViewBuilder Interface

**Location:** `apps/engine/src/views/view-builder.ts`

```typescript
abstract class ViewBuilder {
  abstract fileName: string

  abstract processEvent(event: AnyNexusEvent): Promise<boolean>
  abstract save(): Promise<void>
  abstract load(): Promise<void>
  abstract reset(): void
}
```

| Method | Description |
|--------|-------------|
| `processEvent()` | Handle event, return `true` if state changed |
| `save()` | Persist to `.nexus/views/{fileName}` |
| `load()` | Load existing view from disk |
| `reset()` | Clear internal state for rebuild |

---

## ViewManager

**Location:** `apps/engine/src/views/view-manager.ts`

Orchestrates all ViewBuilders.

```typescript
class ViewManager {
  nexusDir: string
  eventLog: EventLog
  builders: ViewBuilder[]
  initialized: boolean

  async initialize()        // Load or rebuild views
  async processEvent(event) // Route to all builders, save if changed
  async rebuildFromEvents() // Full rebuild from event log
  async getSnapshot()       // Aggregate all builder states
}
```

---

## TasksViewBuilder

**File:** `tasks.json`

**State:** `Map<taskId, TaskView>`

### Tracked Events

| Event | Action |
|-------|--------|
| `TaskCreated` | Create task with status `'proposed'` |
| `TaskAssigned` | Set `assignedTo` field |
| `TaskStatusChanged` | Update `status` field |
| `TaskPriorityChanged` | Update `priority` field |
| `TaskPaused` | Set `paused: true` |
| `TaskCanceled` | Set `status: 'canceled'` |

### TaskView Structure

```typescript
{
  taskId: string
  title: string
  description?: string
  acceptanceCriteria?: string[]
  status: TaskStatus
  priority?: TaskPriority
  paused?: boolean
  assignedTo?: string
  dependencies?: string[]
  phase?: string
  createdAt: string
  updatedAt: string
}
```

---

## ChatViewBuilder

**File:** `chat.md`

**State:** `ChatMessage[]`

### Tracked Events

| Event | Action |
|-------|--------|
| `MessagePosted` | Append message to array |
| `HumanMessagePosted` | Append message to array |

### ChatMessage Structure

```typescript
{
  messageId: string
  content: string
  sender: { kind: ActorKind, id: string }
  target?: MessageTarget
  timestamp: string
  replyTo?: string
}
```

### Markdown Format

```markdown
## Discussion

**10:30:45** [User] → #all
Hello team, starting the sprint

**10:31:02** [agent-1] → @planner
Ready for task assignment
```

**Note:** Markdown is rendered output. On load, messages are reconstructed from events, not parsed from markdown.

---

## AgentsViewBuilder

**File:** `agents.json`

**State:** `Map<agentId, AgentView>`

### Tracked Events

| Event | Action |
|-------|--------|
| `AgentSpawned` | Create agent with status `'running'` |
| `AgentTerminated` | Delete agent from map |
| `AgentHeartbeat` | Update `status` and `currentTask` |
| `TaskAssigned` | Update `currentTask` for assigned agent |

### AgentView Structure

```typescript
{
  agentId: string
  name: string
  type: 'planner' | 'worker' | 'verifier' | 'resolver'
  status: 'idle' | 'running' | 'error'
  currentTask?: string
  workspacePath?: string
  lastHeartbeat?: string
  error?: string
}
```

---

## LocksViewBuilder

**File:** `locks.json`

**State:** `Map<leaseId, LeaseView>`

### Tracked Events

| Event | Action |
|-------|--------|
| `LeaseAcquired` | Create lease with expiration |
| `LeaseReclaimed` | Delete lease |
| `AgentTerminated` | Cascade delete all agent's leases |

### LeaseView Structure

```typescript
{
  leaseId: string
  scope: { kind: 'port' | 'file' | 'resource', value: string | number }
  owner: { agentId: string, taskId?: string }
  expiresAt: string
}
```

---

## PlanViewBuilder

**File:** `plan.json`

**State:** `PlanView | null` + `Map<taskId, TaskStatus>`

### Tracked Events

| Event | Action |
|-------|--------|
| `PlanProposed` | Create plan with nodes and phases |
| `PlanAccepted` | No-op (plan already stored) |
| `PhaseAdvanced` | Update `currentPhase` |
| `TaskCreated` | Add node if plan exists |
| `TaskStatusChanged` | Update node status |
| `TaskPaused` / `TaskCanceled` | Update node status |

### PlanView Structure

```typescript
{
  planId: string
  nodes: PlanNode[]
  phases: string[]
  currentPhase?: string
}

interface PlanNode {
  taskId: string
  title: string
  dependencies: string[]
  status?: TaskStatus
}
```

---

## KnowledgeViewBuilder

**File:** `knowledge.json`

**State:** `Map<entryId, KnowledgeEntry>` (hierarchical)

### Tracked Events

| Event | Action |
|-------|--------|
| `KnowledgeCreated` | Create entry with parent/order/icon |
| `KnowledgeUpdated` | Update entry (create if missing) |
| `KnowledgeDeleted` | Cascade delete entry + all descendants |
| `KnowledgeMoved` | Update `parentId` and `order` |

### KnowledgeEntry Structure

```typescript
{
  entryId: string
  title: string
  content?: string
  tags?: string[]
  type: 'section' | 'page'
  parentId?: string
  order: number
  icon?: string
  createdAt: string
  updatedAt: string
}
```

### Helper Methods

| Method | Description |
|--------|-------------|
| `getNextOrder(parentId)` | Compute next sibling order |
| `getDescendants(entryId)` | Get all descendants for cascade delete |

---

## CheckpointsViewBuilder

**File:** `checkpoints.json`

**State:** `Map<checkpointId, CheckpointView>`

### Tracked Events

| Event | Action |
|-------|--------|
| `CheckpointCreated` | Create checkpoint with timestamp, reason, commit hash |

### CheckpointView Structure

```typescript
{
  checkpointId: string
  commitHash: string
  timestamp: string
  reason: 'manual' | 'task_complete' | 'green' | 'time_based'
  description?: string
  taskId?: string
}
```

### Helper Methods

| Method | Description |
|--------|-------------|
| `getCheckpoints()` | Get all checkpoints sorted by timestamp (newest first) |
| `getCheckpoint(id)` | Get checkpoint by ID |
| `getCheckpointByCommit(hash)` | Find checkpoint by commit hash |

---

## Rebuild Process

When views need regeneration (e.g., missing files):

```typescript
async rebuildFromEvents() {
  // 1. Reset all builders to empty state
  for (const builder of this.builders) {
    builder.reset()
  }

  // 2. Replay all events through builders
  for await (const event of this.eventLog.replay()) {
    for (const builder of this.builders) {
      await builder.processEvent(event)
    }
  }

  // 3. Save all views to disk
  for (const builder of this.builders) {
    await builder.save()
  }
}
```

---

## Source Files

| File | Purpose |
|------|---------|
| `apps/engine/src/views/view-manager.ts` | ViewManager orchestration |
| `apps/engine/src/views/view-builder.ts` | Abstract base class |
| `apps/engine/src/views/builders/tasks-view.ts` | Tasks view |
| `apps/engine/src/views/builders/chat-view.ts` | Chat view |
| `apps/engine/src/views/builders/agents-view.ts` | Agents view |
| `apps/engine/src/views/builders/locks-view.ts` | Locks view |
| `apps/engine/src/views/builders/plan-view.ts` | Plan view |
| `apps/engine/src/views/builders/knowledge-view.ts` | Knowledge view |
| `apps/engine/src/views/builders/checkpoints-view.ts` | Checkpoints view |
