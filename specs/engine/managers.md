# Engine Managers Specification

Managers handle specific domains of functionality within the Engine.

---

## RunManager

**Location:** `apps/engine/src/runs/run-manager.ts`

Manages run session lifecycle (create/resume).

### Methods

| Method | Description |
|--------|-------------|
| `initializeRun()` | Check autoResume config, create or resume run |
| `createNewRun()` | Generate runId, create directory structure |
| `resumeRun(runId)` | Load existing run state |
| `listRuns()` | List all run_* directories |
| `getRunMetadata(runId)` | Get run stats |

### Run Directory Structure

```
.nexus/runs/<runId>/
├── events.ndjson      # Event log
├── checkpoints.json   # Checkpoint manifest
├── artifacts/
│   ├── diffs/
│   └── test-summary.json
└── snapshots/
    └── index.json
```

### RunId Format

`run_YYYY-MM-DD_HHMMSS` (e.g., `run_2026-01-19_1300HST`)

---

## ConfigManager

**Location:** `apps/engine/src/config/config-manager.ts`

Loads and validates configuration files.

### Properties

| Property | Config File |
|----------|-------------|
| `nexusConfig` | `config/nexus.json` |
| `fleetConfig` | `config/fleet.json` |
| `uiConfig` | `config/ui.json` |
| `policyConfig` | `config/policy.json` |

### Methods

| Method | Description |
|--------|-------------|
| `load()` | Load all config files |
| `checkSchemaVersion()` | Compare VERSION file with expected |
| `writeSchemaVersion()` | Write current schema version |

---

## LeaseManager

**Location:** `apps/engine/src/leases/lease-manager.ts`

Manages resource leases with TTL and auto-reclaim.

### Methods

| Method | Description |
|--------|-------------|
| `start()` | Start 5-second expiry check interval |
| `stop()` | Stop interval |
| `checkExpiredLeases()` | Emit `LeaseReclaimed` for expired |
| `renewLease(leaseId, ttlSeconds)` | Extend lease expiration |
| `findLeaseByScope(scope)` | Find existing lease |

### Lease Lifecycle

1. Agent requests via `LeaseAcquired` event
2. LeaseManager checks expiration every 5 seconds
3. Expired leases emit `LeaseReclaimed` event
4. Agents must renew before expiration (default TTL: 60s)

---

## AgentManager

**Location:** `apps/engine/src/agents/agent-manager.ts`

Manages agent process lifecycle via PTY.

### Methods

| Method | Description |
|--------|-------------|
| `spawnAgent(agentId, agentType, taskId)` | Create worktree, spawn PTY, emit event |
| `terminateAgent(agentId, reason)` | Kill process, emit event |
| `writeInput(agentId, data)` | Send to PTY stdin |
| `resize(agentId, cols, rows)` | Resize PTY |
| `getOutputBuffer(agentId)` | Get PTY scrollback |
| `recordHeartbeat(agentId)` | Update last activity |
| `checkHeartbeats()` | Timeout agents after 5 minutes |

### Agent State

```typescript
interface AgentState {
  agentId: string
  agentType: string
  taskId?: string
  workspacePath?: string
  pid: number
  lastHeartbeat: Date
  outputBuffer: string[]
}
```

### Session Logging

30-second intervals emit `AgentHeartbeat` events with activity status detection.

---

## WorktreeManager

**Location:** `apps/engine/src/git/worktree-manager.ts`

Manages per-agent git worktrees for isolation.

### Git Modes

| Mode | Description |
|------|-------------|
| `native` | Real `.git` directory exists |
| `shadow` | Managed git in `.nexus/git/` |
| `none` | Not a git repository |

### Methods

| Method | Description |
|--------|-------------|
| `detectGitMode()` | Check for .git directory/file |
| `initialize()` | Ensure integration branch exists |
| `createWorktree(agentId, taskId)` | Create isolated worktree |
| `removeWorktree(agentId, taskId)` | Remove worktree |
| `integrate(agentId, taskId, message)` | Merge to integration branch |
| `getWorktreeStatus(agentId, taskId)` | Check worktree state |
| `commitChanges(agentId, taskId, message)` | Commit in worktree |

### Branch Naming

- Integration: `nexus/integration`
- Agent work: `nexus/agent/<agentId>/<taskId>`

### Worktree Location

`.nexus/workspaces/worktrees/<agentId>/<taskId>/`

---

## CheckpointManager

**Location:** `apps/engine/src/checkpoints/checkpoint-manager.ts`

Creates git commits for snapshots.

### Methods

| Method | Description |
|--------|-------------|
| `createCheckpoint(options)` | Scan secrets, stage views, commit |
| `getCheckpoints()` | List all checkpoints |
| `getCheckpoint(id)` | Get by checkpointId |
| `getCheckpointByCommit(hash)` | Get by commit hash |
| `scanForSecrets(patterns)` | Check staged files for secrets |

### Checkpoint Reasons

| Reason | Description |
|--------|-------------|
| `manual` | User triggered |
| `task_complete` | Task finished |
| `green` | Verification passed |
| `time_based` | Auto-checkpoint interval |

### Commit Message Format

```
[nexus] Manual checkpoint
[nexus] Task complete: T_abc123
[nexus] Green build checkpoint
[nexus] Auto checkpoint
```

---

## PlannerManager

**Location:** `apps/engine/src/planner/planner-manager.ts`

Manages the singleton planner agent.

### Methods

| Method | Description |
|--------|-------------|
| `isRunning()` | Check if planner active |
| `getStatus()` | Get planner state |
| `spawnPlanner(plannerType)` | Start planner process |
| `terminatePlanner(reason)` | Stop planner |
| `writeInput(data)` | Send to planner PTY |
| `resize(cols, rows)` | Resize planner PTY |
| `getOutputBuffer()` | Get planner scrollback |

### Planner Types

- `claude-code`
- `codex`
- `opencode`

### Privileges

- Singleton (only one at a time)
- Has `NEXUS_IS_PLANNER=true` environment variable
- Full terminal access for CLI tool invocations

---

## SnapshotManager

**Location:** `apps/engine/src/snapshots/snapshot-manager.ts`

Creates compressed view snapshots for fast seeking.

### Policy

```typescript
{
  eventInterval: 500,    // Snapshot every N events
  timeInterval: 300000,  // Snapshot every 5 minutes
  maxSnapshots: 50       // Keep last 50
}
```

### Methods

| Method | Description |
|--------|-------------|
| `createSnapshot(views, eventSeq, reason)` | Compress and store |
| `loadSnapshot(idOrSeq)` | Decompress and parse |
| `findNearestSnapshot(targetSeq)` | Binary search for seq <= target |

### Storage

Snapshots stored as `snap-{seq}.json.gz` in `.nexus/runs/<runId>/snapshots/`

---

## EventIndexer

**Location:** `apps/engine/src/snapshots/event-indexer.ts`

Sparse indexing for fast event log seeking.

### Configuration

```typescript
sparseInterval: 100  // Index every 100th event
```

### Index Entry

```typescript
{ seq: number, byteOffset: number, ts: string }
```

### Methods

| Method | Description |
|--------|-------------|
| `indexEvent(event, byteOffset)` | Record if seq % interval === 0 |
| `findNearestOffset(targetSeq)` | Binary search for offset |
| `readEventsFromOffset(offset, targetSeq)` | Stream from byte position |
| `rebuildIndex()` | Full scan and rebuild |

---

## SeekManager

**Location:** `apps/engine/src/timeline/seek-manager.ts`

Reconstructs state at any point in history.

### Methods

| Method | Description |
|--------|-------------|
| `seekToSeq(targetSeq)` | Load snapshot, replay events to target |
| `queryEvents(options)` | Filter events by type, actor, range |
| `getEventSummary(fromSeq, toSeq)` | Aggregate stats |
| `getEventContext(seq, before, after)` | Get surrounding events |

### Seek Result

```typescript
{
  targetSeq: number
  actualSeq: number
  views: ViewsSnapshot
  fromSnapshot: SnapshotEntry | null
  eventsReplayed: number
}
```

---

## PolicyEnforcer

**Location:** `apps/engine/src/policy/policy-enforcer.ts`

Validates agent actions against policy rules.

### Methods

| Method | Description |
|--------|-------------|
| `checkPath(agentId, path, operation)` | Validate file access |
| `checkCommand(agentId, command)` | Validate command execution |
| `redactSecrets(text)` | Replace secret patterns with `***` |
| `containsSecrets(text)` | Check if text contains secrets |

### Path Matching

Uses minimatch for glob patterns:
- `allowPaths: ["src/**", "tests/**"]`
- `denyPaths: [".nexus/**", ".env"]`

### Command Matching

- Exact match
- Glob match (minimatch)
- Regex match (patterns starting with `^`)

---

## Verifier

**Location:** `apps/engine/src/verification/verifier.ts`

Runs configured verification checks.

### Methods

| Method | Description |
|--------|-------------|
| `runVerification(config, targetPath)` | Execute all checks |
| `runCheck(check, cwd)` | Run single command |
| `saveTestSummary(summary)` | Write artifact |

### Verification Config

```typescript
{
  commands: [{
    name: string       // "Unit Tests"
    command: string    // "npm"
    args?: string[]    // ["test"]
    timeout?: number   // milliseconds
  }]
}
```

### Check Result

```typescript
{
  name: string
  passed: boolean
  duration: number
  output?: string
  error?: string
}
```

---

## Source Files

| Manager | Location |
|---------|----------|
| RunManager | `apps/engine/src/runs/run-manager.ts` |
| ConfigManager | `apps/engine/src/config/config-manager.ts` |
| LeaseManager | `apps/engine/src/leases/lease-manager.ts` |
| AgentManager | `apps/engine/src/agents/agent-manager.ts` |
| WorktreeManager | `apps/engine/src/git/worktree-manager.ts` |
| CheckpointManager | `apps/engine/src/checkpoints/checkpoint-manager.ts` |
| PlannerManager | `apps/engine/src/planner/planner-manager.ts` |
| SnapshotManager | `apps/engine/src/snapshots/snapshot-manager.ts` |
| EventIndexer | `apps/engine/src/snapshots/event-indexer.ts` |
| SeekManager | `apps/engine/src/timeline/seek-manager.ts` |
| PolicyEnforcer | `apps/engine/src/policy/policy-enforcer.ts` |
| Verifier | `apps/engine/src/verification/verifier.ts` |
