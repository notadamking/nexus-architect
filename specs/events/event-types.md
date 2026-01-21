# Event Types Specification

All state changes in Nexus Architect are captured as events in an append-only NDJSON log. Events are the single source of truth; derived views are regenerated from events.

---

## Base Event Schema

Every event has these fields:

```typescript
{
  seq: number        // Monotonically increasing sequence number
  ts: string         // ISO 8601 timestamp
  type: EventType    // Event type discriminator
  runId: string      // Run session identifier
  actor: Actor       // Who/what caused the event
  data: EventData    // Type-specific payload
}
```

### Actor Types

```typescript
type ActorKind = 'human' | 'agent' | 'system'

interface Actor {
  kind: ActorKind
  id: string  // e.g., "operator", "agent_abc123", "engine"
}
```

---

## Event Categories

### Run Management (2 events)

| Event | Data Fields | Description |
|-------|-------------|-------------|
| `RunStarted` | `config?`, `resumedFrom?` | Session started (new or resumed) |
| `RunStopped` | `reason: 'manual'\|'error'\|'completed'`, `error?` | Session ended |

---

### Task Management (6 events)

| Event | Data Fields | Description |
|-------|-------------|-------------|
| `TaskCreated` | `taskId`, `title`, `description?`, `acceptanceCriteria?`, `dependencies?`, `phase?`, `priority?` | New task created |
| `TaskAssigned` | `taskId`, `agentId` | Task assigned to agent |
| `TaskStatusChanged` | `taskId`, `status`, `reason?` | Status transition |
| `TaskPriorityChanged` | `taskId`, `priority` | Priority changed |
| `TaskPaused` | `taskId`, `reason?` | Task paused |
| `TaskCanceled` | `taskId`, `reason?` | Task canceled |

**Task Statuses:** `proposed` → `ready` → `in_progress` → `verify` → `done` (or `paused`, `canceled`)

**Task Priorities:** `low`, `medium`, `high`, `urgent`

---

### Messaging (2 events)

| Event | Data Fields | Description |
|-------|-------------|-------------|
| `MessagePosted` | `messageId`, `content`, `target?` | Agent/system message |
| `HumanMessagePosted` | `messageId`, `content`, `target?` | Human-originated message |

**Target Types:**
- `{ kind: 'agent', id: string }` — Direct to agent
- `{ kind: 'all' }` — Broadcast
- `{ kind: 'human' }` — To human operator
- `{ kind: 'channel', id: string }` — To named channel

---

### Agent Lifecycle (3 events)

| Event | Data Fields | Description |
|-------|-------------|-------------|
| `AgentSpawned` | `agentId`, `agentType`, `taskId?`, `workspacePath?`, `pid?` | Agent process started |
| `AgentTerminated` | `agentId`, `reason: 'completed'\|'error'\|'manual'\|'timeout'`, `exitCode?`, `error?` | Agent process ended |
| `AgentHeartbeat` | `agentId`, `status: 'idle'\|'running'\|'error'`, `currentTask?` | Agent health check |

---

### Planner Events (2 events)

| Event | Data Fields | Description |
|-------|-------------|-------------|
| `PlannerSpawned` | `plannerId`, `plannerType: 'claude-code'\|'codex'\|'opencode'`, `workspacePath?`, `pid?` | Planner started |
| `PlannerTerminated` | `plannerId`, `reason`, `exitCode?`, `error?` | Planner ended |

---

### Plan Management (3 events)

| Event | Data Fields | Description |
|-------|-------------|-------------|
| `PlanProposed` | `planId`, `tasks: {taskId, title, dependencies}[]`, `phases: string[]` | Plan DAG proposed |
| `PlanAccepted` | `planId` | Plan approved by human |
| `PhaseAdvanced` | `planId`, `previousPhase`, `newPhase`, `reason?` | Phase transition |

---

### Verification (2 events)

| Event | Data Fields | Description |
|-------|-------------|-------------|
| `VerificationStarted` | `verificationId`, `taskId?`, `branch?`, `commands: string[]` | Verification begun |
| `VerificationFinished` | `verificationId`, `passed: boolean`, `summary`, `artifactPath?` | Verification completed |

---

### Checkpoint (1 event)

| Event | Data Fields | Description |
|-------|-------------|-------------|
| `CheckpointCreated` | `checkpointId`, `commitHash`, `reason: 'manual'\|'task_complete'\|'green'\|'time_based'`, `eventOffset`, `description?` | Git checkpoint created |

---

### Lease Management (2 events)

| Event | Data Fields | Description |
|-------|-------------|-------------|
| `LeaseAcquired` | `leaseId`, `scope: {kind, value}`, `owner: {agentId, taskId?}`, `expiresAt` | Resource lease acquired |
| `LeaseReclaimed` | `leaseId`, `reason: 'expired'\|'manual'\|'agent_terminated'` | Lease released/expired |

**Scope Kinds:** `port`, `file`, `resource`

---

### Integration (3 events)

| Event | Data Fields | Description |
|-------|-------------|-------------|
| `IntegrationStarted` | `integrationId`, `sourceBranch`, `targetBranch`, `taskId?` | Merge started |
| `IntegrationCompleted` | `integrationId`, `commitHash` | Merge succeeded |
| `IntegrationBlocked` | `integrationId`, `reason`, `conflicts?`, `recommendedAction?` | Merge failed |

---

### Knowledge Base (4 events)

| Event | Data Fields | Description |
|-------|-------------|-------------|
| `KnowledgeCreated` | `entryId`, `title`, `type: 'section'\|'page'`, `parentId?`, `order`, `icon?`, `content?`, `tags?` | Entry created |
| `KnowledgeUpdated` | `entryId`, `title`, `content`, `tags?` | Entry updated |
| `KnowledgeDeleted` | `entryId` | Entry deleted (cascades) |
| `KnowledgeMoved` | `entryId`, `newParentId?`, `newOrder` | Entry moved in tree |

---

### Policy (1 event)

| Event | Data Fields | Description |
|-------|-------------|-------------|
| `PolicyDenied` | `agentId`, `action`, `resource`, `rule`, `details?` | Policy violation logged |

---

### System Events (2 events)

| Event | Data Fields | Description |
|-------|-------------|-------------|
| `WipLimitExceeded` | `phase`, `limit`, `current`, `blockedTask` | WIP limit hit |
| `HumanInterventionRecorded` | `taskId?`, `agentId?`, `description`, `action` | Manual intervention logged |

---

### File & Tool Events (2 events)

| Event | Data Fields | Description |
|-------|-------------|-------------|
| `FileChanged` | `path`, `operation: 'create'\|'modify'\|'delete'\|'rename'`, `agentId?`, `taskId?`, `contentHash?`, `diffSummary?` | File operation tracked |
| `ToolInvoked` | `toolType`, `name`, `status`, `duration?`, `input?`, `output?`, `error?` | Tool execution logged |

**Tool Types:** `bash`, `read`, `write`, `edit`, `search`, `git`, `test`, `lint`, `format`

---

### Timeline (1 event)

| Event | Data Fields | Description |
|-------|-------------|-------------|
| `TimelineMarker` | `markerId`, `type: 'milestone'\|'error'\|'decision'\|'rollback'\|'custom'`, `label`, `description?`, `color?`, `linkedEventSeq?` | User annotation |

---

## Validation

Events are validated using Zod schemas at runtime:

```typescript
import { validateEvent, parseEvent } from '@nexus/shared'

// Type guard
if (validateEvent(unknownData)) {
  // unknownData is AnyNexusEvent
}

// Parse with error throw
const event = parseEvent(unknownData)
```

---

## Source Files

| File | Purpose |
|------|---------|
| `packages/shared/src/events/types.ts` | TypeScript interfaces |
| `packages/shared/src/events/schemas.ts` | Zod validation schemas |
| `packages/shared/src/events/index.ts` | Public exports |
