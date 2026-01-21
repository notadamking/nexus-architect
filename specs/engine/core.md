# Engine Core Specification

The Engine is the central orchestrator that manages all writes to `.nexus/`, spawns agents, and maintains the event-sourced state.

---

## Engine Class

**Location:** `apps/engine/src/engine.ts`

### Constructor

```typescript
new Engine({
  port?: number,       // Default: 47800
  host?: string,       // Default: '127.0.0.1'
  simulate?: boolean,  // Simulation mode with fake agents
  cwd?: string         // Working directory
})
```

### Properties

| Property | Type | Description |
|----------|------|-------------|
| `running` | `boolean` | Engine is active |
| `currentRunId` | `string \| null` | Active run session ID |
| `uptime` | `number` | Milliseconds since start |
| `nexusDir` | `string` | Path to `.nexus/` directory |

---

## Lifecycle

### `start()` — Initialization Sequence

1. **Logger initialization** (first priority)
2. **Schema version validation** — Check `.nexus/VERSION`
3. **Manager initialization** (in order):
   - ConfigManager (loads all config files)
   - RunManager (creates or resumes run session)
   - EventLog (opens append-only log)
   - ViewManager (loads/rebuilds derived views)
   - LeaseManager (starts TTL checking)
   - WorktreeManager (git worktree support)
   - AgentManager (agent process management)
   - PlannerManager (privileged planner)
   - CheckpointManager (git commits)
   - SnapshotManager (compressed view snapshots)
   - EventIndexer (sparse event indexing)
   - SeekManager (time-travel support)
   - LSPManager (language server protocol)
   - DevToolsService (linting/formatting)
4. **Fastify + WebSocket server startup**
5. **RunStarted event** (if new run)
6. **Simulator initialization** (if enabled)

### `stop()` — Graceful Shutdown

1. Emit `RunStopped` event
2. Stop simulator (if running)
3. Cleanup managers (planner, agent, lease)
4. Shutdown LSP servers
5. Close Fastify server
6. Close EventLog file handle

---

## Core Methods

### `appendEvent<T>(type, actor, data)`

Appends an event to the canonical ledger and propagates to views/clients.

```typescript
async appendEvent<T extends EventType>(
  type: T,
  actor: Actor,
  data: EventData<T>
): Promise<AnyNexusEvent>
```

**Flow:**
1. `EventLog.append()` — Write to NDJSON with fsync
2. `ViewManager.processEvent()` — Update derived views
3. `Server.broadcast()` — Push to all WebSocket clients

### `getViews()`

Returns aggregated state snapshot for hydration.

```typescript
async getViews(): Promise<ViewsSnapshot>
```

### `getHealthInfo()`

Returns engine health status.

```typescript
getHealthInfo(): {
  status: 'healthy' | 'degraded' | 'error'
  version: string
  uptime: number
  runId: string | null
  lastSeq: number
  clientCount: number
  gitMode: 'native' | 'shadow' | 'none'
}
```

---

## EventLog

**Location:** `apps/engine/src/ledger/event-log.ts`

Append-only NDJSON storage for the canonical event stream.

### Structure

```typescript
class EventLog {
  runPath: string           // .nexus/runs/<runId>/
  fileHandle: FileHandle    // Open file for append
  sequenceGenerator: SequenceGenerator
  _lastSeq: number

  filePath: string          // events.ndjson
}
```

### Methods

| Method | Description |
|--------|-------------|
| `append(type, runId, actor, data)` | Write event with sequence number and fsync |
| `replay()` | AsyncGenerator yielding all events |
| `replayAll()` | Collect all events into array |
| `getLastSequence()` | Scan to find final sequence number |
| `close()` | Close file handle |

### Event Format

```json
{"seq":1,"ts":"2026-01-19T23:05:41.921Z","type":"TaskCreated","runId":"run_2026-01-19_1300","actor":{"kind":"human","id":"operator"},"data":{"taskId":"T_abc123","title":"Implement auth"}}
```

---

## SequenceGenerator

**Location:** `apps/engine/src/ledger/sequence-generator.ts`

Generates monotonically increasing sequence numbers.

```typescript
class SequenceGenerator {
  private _current: number

  next(): number      // Return next sequence number
  current(): number   // Get current without incrementing
  reset(n: number)    // Reset to specific value
}
```

---

## Server

**Location:** `apps/engine/src/server/index.ts`

Fastify server with WebSocket support.

### Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Health check |
| `/ws` | GET | WebSocket upgrade |
| `/api/*` | * | REST API routes |

### NexusServer Interface

```typescript
interface NexusServer {
  start(): Promise<void>
  stop(): Promise<void>
  broadcast(message: WsMessage): void
  address: { host: string, port: number }
  clientCount: number
}
```

---

## Source Files

| File | Purpose |
|------|---------|
| `apps/engine/src/engine.ts` | Main Engine class |
| `apps/engine/src/ledger/event-log.ts` | EventLog implementation |
| `apps/engine/src/ledger/sequence-generator.ts` | Sequence generation |
| `apps/engine/src/server/index.ts` | Fastify server setup |
| `apps/engine/src/server/websocket.ts` | WebSocket handler |
| `apps/engine/src/server/handlers/commands.ts` | Command processing |
