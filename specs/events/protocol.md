# WebSocket Protocol Specification

The Engine communicates with clients (UI, CLI) via WebSocket for real-time updates and command execution.

---

## Connection

**Endpoint:** `ws://127.0.0.1:47800/ws`

### Connection Flow

```
Client                                  Engine
   │                                      │
   ├──────── Connect WebSocket ──────────►│
   │                                      │
   │◄─────── connection:ack ──────────────┤
   │         {clientId, runId}            │
   │                                      │
   ├──────── hydrate:request ────────────►│
   │                                      │
   │◄─────── hydrate:response ────────────┤
   │         {views, lastSeq}             │
   │                                      │
   │◄─────── event:broadcast ─────────────┤
   │         (continuous)                 │
   │                                      │
   ├──────── command:request ────────────►│
   │◄─────── command:response ────────────┤
   │                                      │
```

---

## Message Types (30 types)

### Connection

| Type | Direction | Fields |
|------|-----------|--------|
| `connection:ack` | Engine → Client | `clientId`, `engineVersion`, `runId` |

### Hydration

| Type | Direction | Fields |
|------|-----------|--------|
| `hydrate:request` | Client → Engine | `requestId` |
| `hydrate:response` | Engine → Client | `requestId`, `views`, `lastSeq`, `schemaVersion?` |

### Events

| Type | Direction | Fields |
|------|-----------|--------|
| `event:broadcast` | Engine → Client | `event: AnyNexusEvent` |

### Commands

| Type | Direction | Fields |
|------|-----------|--------|
| `command:request` | Client → Engine | `requestId`, `command`, `payload` |
| `command:response` | Engine → Client | `requestId`, `success`, `data?`, `error?` |

### Keep-Alive

| Type | Direction | Fields |
|------|-----------|--------|
| `ping` | Either | (empty) |
| `pong` | Either | (empty) |

### Errors

| Type | Direction | Fields |
|------|-----------|--------|
| `error` | Engine → Client | `code`, `message`, `details?` |

---

## PTY (Terminal) Messages

For streaming terminal I/O to agent processes:

| Type | Direction | Fields |
|------|-----------|--------|
| `pty:attach` | Client → Engine | `agentId` |
| `pty:detach` | Client → Engine | `agentId` |
| `pty:output` | Engine → Client | `agentId`, `data` (Base64) |
| `pty:input` | Client → Engine | `agentId`, `data` |
| `pty:resize` | Client → Engine | `agentId`, `cols`, `rows` |

---

## LSP (Language Server) Messages

| Type | Direction | Fields |
|------|-----------|--------|
| `lsp:message` | Client → Engine | `id?`, `method`, `params?` (JSON-RPC 2.0) |
| `lsp:status` | Client → Engine | (query) |

---

## Timeline Messages

For time-travel and event navigation:

| Type | Direction | Fields |
|------|-----------|--------|
| `timeline:subscribe` | Client → Engine | `filters?` |
| `timeline:unsubscribe` | Client → Engine | (empty) |
| `timeline:events` | Engine → Client | `events[]` |
| `timeline:seek` | Client → Engine | `targetSeq` |
| `timeline:seekResponse` | Engine → Client | `views`, `replayCount` |

---

## Command Types (27+)

Commands are sent via `command:request` with a `command` field:

### Chat
| Command | Payload |
|---------|---------|
| `chat:post` | `content`, `target?`, `replyTo?` |

### Tasks
| Command | Payload |
|---------|---------|
| `task:create` | `title`, `description?`, `acceptanceCriteria?`, `dependencies?`, `phase?`, `priority?` |
| `task:update` | `taskId`, `status?`, `priority?`, `title?`, `description?` |
| `task:assign` | `taskId`, `agentId` |
| `task:pause` | `taskId` |
| `task:cancel` | `taskId` |

### Agents
| Command | Payload |
|---------|---------|
| `agent:spawn` | `agentType`, `agentId?`, `taskId?` |
| `agent:terminate` | `agentId`, `reason?` |

### Planner
| Command | Payload |
|---------|---------|
| `planner:spawn` | `plannerType` |
| `planner:terminate` | `reason?` |

### Knowledge
| Command | Payload |
|---------|---------|
| `knowledge:create` | `title`, `entryType`, `parentId?`, `order?`, `icon?`, `content?`, `tags?` |
| `knowledge:update` | `entryId`, `title`, `content`, `tags?` |
| `knowledge:delete` | `entryId` |
| `knowledge:move` | `entryId`, `newParentId?`, `newOrder` |

### Leases
| Command | Payload |
|---------|---------|
| `lease:acquire` | `scope`, `agentId`, `taskId?`, `ttlSeconds?` |
| `lease:release` | `leaseId` |

### Checkpoints
| Command | Payload |
|---------|---------|
| `checkpoint:create` | `description?`, `reason?`, `taskId?`, `force?` |

### Files
| Command | Payload |
|---------|---------|
| `files:list` | `path?` |
| `files:read` | `path` |
| `files:write` | `path`, `content` |
| `files:rename` | `oldPath`, `newPath` |
| `files:delete` | `path` |
| `files:lint` | `path` |
| `files:format` | `path` |
| `files:tools` | (empty) |

### Plan
| Command | Payload |
|---------|---------|
| `phase:advance` | `planId`, `newPhase`, `reason?` |

### Run
| Command | Payload |
|---------|---------|
| `run:start` | `resume?` |
| `run:stop` | `reason?` |

---

## ViewsSnapshot (Hydration Response)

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

### TaskView
```typescript
{
  taskId, title, description?, acceptanceCriteria?,
  status, priority?, paused?, assignedTo?,
  dependencies?, phase?, createdAt, updatedAt
}
```

### AgentView
```typescript
{
  agentId, name, type, status: 'idle'|'running'|'error',
  currentTask?, workspacePath?, lastHeartbeat?, error?
}
```

### ChatMessage
```typescript
{
  messageId, content, sender: {kind, id},
  target?, timestamp, replyTo?
}
```

---

## Source Files

| File | Purpose |
|------|---------|
| `packages/shared/src/protocol/types.ts` | Message type definitions |
| `packages/shared/src/protocol/commands.ts` | Command payload types |
| `apps/engine/src/server/websocket.ts` | WebSocket handler |
| `apps/ui/src/hooks/useWebSocket.ts` | Client WebSocket hook |
