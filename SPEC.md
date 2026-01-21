# Nexus Architect — Product Specification

Mission Control for a local-first, code-first, multi-agent software engineering swarm.

## 1. Product Vision: The Sovereign Workspace

Nexus Architect is a high-density local “War Room” for orchestrating a planning agent and a fleet of specialized worker agents (external CLIs such as Claude Code / Codex). It turns complex software changes into a coordinated, auditable, reversible process—without relying on SaaS databases or cloud state.

**Primary promise:** Everything required to understand, reproduce, and rewind the swarm’s work lives in the repository under `.nexus/` and Git history.

---

## 2. Core Principles

1. **Local-first by default**: Runs fully on the developer’s machine. Network use is optional and policy-controlled.
2. **Code-first control**: Orchestration, policies, agent definitions, UI layouts, and runbooks are stored in-repo and reviewable.
3. **Event-sourced truth**: The canonical ledger is append-only, replayable, and auditable.
4. **Git as durable checkpoints**: Git stores coherent snapshots at meaningful boundaries, not every keystroke/message.
5. **Isolation over locking**: Prefer per-agent workspaces (git worktrees) to reduce collision and coordination complexity.
6. **Human attention is scarce**: UI defaults minimize cognitive load; the system surfaces only what needs intervention.

---

## 3. System Architecture

### 3.1 Components

- **Nexus Engine (Node.js)**

  - Owns all writes to `.nexus/` (single-writer invariant).
  - Spawns/controls worker harnesses (external CLIs).
  - Maintains the event log, derived views, checkpoints, leases, and health.
  - Exposes a WebSocket API to the UI.

- **Command Center UI (Vite/React)**
  - Subscribes to Engine events over WebSocket for realtime.
  - Reads derived views from `.nexus/views/` for fast reload and offline inspection.
  - Offers focus modes, task board, map, agent terminals, and time travel controls.

### 3.2 Data Flow (Live vs Truth)

- **Live path:** Engine emits events over WebSocket and appends them to the local event log.
- **Truth path:** Engine periodically creates Git checkpoints that include:
  - the event log up to a known offset
  - derived views
  - configuration/policy versions
  - optional “green” verification artifacts (test summary)

---

## 4. The `.nexus/` Ledger (Event-Sourced, Flat-File)

### 4.1 Directory Layout

```text
.nexus/
  config/
    nexus.json
    fleet.json
    ui.json
    policy.json
  runs/
    <runId>/
      events.ndjson
      checkpoints.json
      artifacts/
        test-summary.json
        diffs/
          <agentId>-<taskId>.patch
  views/
    chat.md
    tasks.json
    knowledge.md
    agents.json
    locks.json
    plan.json
  workspaces/
    worktrees/            (created/managed by Engine)
  cache/                  (ephemeral, safe to delete)
  VERSION
AGENTS.md
```

### 4.2 Canonical Ledger: `events.ndjson`

- Append-only newline-delimited JSON (NDJSON).
- Written only by the Engine (single-writer invariant).
- Each event includes monotonic sequence number and timestamp.

Example event:

```json
{
  "seq": 1842,
  "ts": "2026-01-19T23:05:41.921Z",
  "type": "TaskAssigned",
  "runId": "run_2026-01-19_1300HST",
  "actor": { "kind": "agent", "id": "PlanningAgent" },
  "data": { "taskId": "T-104", "agentId": "UI-Expert" }
}
```

### 4.3 Derived Views (Human-readable + UI-optimized)

Engine maintains derived, deterministic views under `.nexus/views/`:

- `tasks.json`: current task board state
- `chat.md`: compact transcript (not raw event log)
- `plan.json`: current Plan DAG + phase gates
- `agents.json`: agent status, capabilities, health
- `locks.json`: active leases/claims
- `knowledge.md`: curated notes / decisions

**Rule:** Views may be regenerated from the event log. The event log is the canonical record.

### 4.4 Schema & Migration

- `.nexus/VERSION` declares schema version.
- Engine performs forward migrations and emits `LedgerMigrated` events.
- UI warns on mismatch and offers “open read-only” mode.

---

## 5. Git Integration: Checkpoints, Not Chatter

### 5.1 Checkpoint Strategy

Engine creates **checkpoint commits** at meaningful boundaries, e.g.:

- Task completion (merged to integration branch)
- Plan phase transition (Spec → Implement → Verify → Integrate)
- Verification success (“green checkpoint”)
- Manual “Checkpoint” button in UI
- Time-based (optional, default off): e.g. every 15 minutes while active

Each checkpoint commit includes:

- `.nexus/runs/<runId>/events.ndjson` (or up to offset with manifest)
- `.nexus/views/*`
- relevant code changes that have been integrated (see §6)

### 5.2 Micro-commits (Re-scoped)

“Micro-commit engine” is retained but **moved inside workspaces**:

- Workers may commit locally within their own worktree/branch.
- The main repo history receives **checkpoint commits** that represent integrated, coherent states.
- Optional: keep worker micro-commits on their branch for audit, but squash on integration by policy.

### 5.3 Branching Model (Local-first)

- `main` (or `trunk`): stable baseline
- `nexus/integration`: planner-controlled integration branch
- `nexus/agent/<agentId>/<taskId>`: per-task worker branches

---

## 6. Concurrency Model: Worktree-First, Leases Second

### 6.1 Default: Per-Agent Git Worktrees

Each worker operates in an isolated filesystem view:

- Engine creates worktree:
  - `.nexus/workspaces/worktrees/<agentId>/<taskId>/`
- Worker writes code freely without colliding with others.
- Integration is explicit: merge/cherry-pick into `nexus/integration`.

This removes most file-level locking needs and avoids fragile “everyone edits the same checkout.”

### 6.2 Leased Locks (For Shared Resources Only)

Some resources remain shared:

- `.nexus/` itself (single-writer by Engine)
- ports, devices, global caches, or specific files (rare)

Locks are implemented as **leases** with TTL + heartbeats:

- Engine grants lease with expiry
- Worker must renew periodically
- Engine auto-reclaims on missed heartbeats and emits `LeaseReclaimed`

`locks.json` example:

```json
{
  "leases": [
    {
      "leaseId": "L-88",
      "scope": { "kind": "port", "value": 5173 },
      "owner": { "agentId": "UI-Expert", "taskId": "T-104" },
      "expiresAt": "2026-01-19T23:10:00.000Z"
    }
  ]
}
```

### 6.3 Conflict Handling at Integration

Even with isolation, conflicts can occur:

- Engine runs a pre-integration check:
  - apply changes → resolve if possible → run verification
- If conflicts:
  - assign to a **Resolver Agent** or escalate to human
  - emit `IntegrationBlocked` with conflict summary and recommended next step

---

## 7. Hierarchical Agent Strategy (Planner + Specialists + Verifier)

### 7.1 Roles

- **Planning Agent**

  - Produces/updates the Plan DAG.
  - **Orchestrates via `nexus ctl` commands:**
    - Creates tasks: `nexus ctl task create -t "Title"`
    - Spawns workers: `nexus ctl agent spawn -t claude-code`
    - Assigns tasks: `nexus ctl task assign <taskId> <agentId>`
    - Sends terminal input: `nexus ctl agent input <agentId> -m "..."`
    - Coordinates via channels: `nexus ctl message send -c "..." --to "#channel"`
  - Sets WIP limits and assigns tasks.
  - Proposes integration order and phase transitions.

- **Worker Agents**

  - Implement tasks inside isolated worktrees.
  - Produce structured outputs: patches, notes, test commands run, results.
  - Can message other agents and channels via CLI.

- **Verifier Agent (first-class)**

  - Runs tests/lints/security checks.
  - Certifies "green checkpoints".
  - Prevents integration of obviously broken states.

- **Resolver Agent (optional)**
  - Specialized in merge/conflict resolution and refactor coordination.

### 7.2 Plan DAG + Phase Gates

Planner maintains a `plan.json`:

- nodes: tasks with acceptance criteria
- edges: dependencies
- gates: Spec → Implement → Verify → Integrate

WIP limits are enforced by Engine:

- Example: max 2 “Implement” tasks in flight per subsystem.

### 7.3 Intervention Semantics (Human-in-the-loop without chaos)

Human can:

- Message planner or individual agents
- Pause/cancel tasks
- Open an agent terminal

All interventions become events:

- `HumanMessagePosted`
- `TaskPaused` / `TaskCanceled`
- `HumanPatchApplied` (if human edits in a worker worktree)

Planner must reconcile: the system records intent changes explicitly rather than silently diverging.

---

## 8. Communications Model

### 8.1 Global Discussion (Broadcast + Targeted)

- Slack-style channel in UI is a _view_ over message events.
- Tagging `@all` triggers a **blast-radius preview** if >N agents active:
  - shows which tasks will be paused/canceled/replanned
  - requires confirm

### 8.2 Agent Workspace (Direct Terminal Access)

- UI provides terminals attached to each worker harness.
- Terminal sessions are logged as structured events (with redaction rules).
- "Bypass orchestrator" still records events so the planner remains consistent.

### 8.3 CLI-Based Orchestration (For Planner/Agents)

The planner (and agents) use `nexus ctl` for programmatic orchestration:

**Task Management:**
- `nexus ctl task create -t "Title" -d "Description"` - Create a task
- `nexus ctl task assign <taskId> <agentId>` - Assign task to agent
- `nexus ctl task update <taskId> -s in_progress` - Update task status
- `nexus ctl task list --json` - List tasks (machine-readable)

**Agent Management:**
- `nexus ctl agent spawn -t claude-code --task <taskId>` - Spawn worker
- `nexus ctl agent input <agentId> -m "command"` - Send terminal input
- `nexus ctl agent terminate <agentId>` - Stop an agent
- `nexus ctl agent list --json` - List running agents

**Messaging:**
- `nexus ctl message send -c "text" --to agent:<id>` - Direct message
- `nexus ctl message send -c "text" --to "#channel"` - Channel message
- `nexus ctl message send -c "text" --to all` - Broadcast to all

### 8.4 Channel Messaging

Agents communicate via named channels for coordination:

- `#blockers` - Report and discuss blocking issues
- `#integration` - Coordinate merges and conflicts
- `#status` - Progress updates and summaries

Example usage from planner:
```bash
nexus ctl message send -c "Integration ready for T-104" --to "#integration"
```

All agents receive channel messages by default (no subscription required).

---

## 9. Time Travel Debugger (Non-Destructive, Deterministic)

### 9.1 Rewind Model

Time travel is implemented by:

1. Selecting a checkpoint commit (or named “green checkpoint”).
2. Creating/opening a **historical worktree** (read-only by default):
   - `.nexus/workspaces/worktrees/time-travel/<checkpointId>/`
3. Loading derived views from that snapshot.
4. Optionally replaying events forward to a chosen event offset.

### 9.2 Safety Guarantees

- Active agent worktrees are not disrupted by time travel.
- No in-place `git checkout` of the primary working directory while agents run.
- UI clearly indicates “Historical View” vs “Live View”.

---

## 10. Policy, Safety, and Trust (Local-First Still Needs Guardrails)

### 10.1 Enforceable Policy Config

`AGENTS.md` remains the human-readable protocol. Enforcement lives in `.nexus/config/policy.json`.

Example policy (sketch):

```json
{
  "secrets": {
    "redactPatterns": ["AWS_SECRET_ACCESS_KEY", "BEGIN PRIVATE KEY"]
  },
  "agents": {
    "UI-Expert": {
      "allowPaths": ["src/ui/**", "package.json", "pnpm-lock.yaml"],
      "denyPaths": [".env", ".nexus/**"],
      "allowCommands": ["pnpm*", "node*", "vite*", "git*"],
      "network": { "mode": "prompt" }
    }
  }
}
```

### 10.2 `.nexus/` Write Protection

- Only the Engine writes `.nexus/`.
- Workers cannot modify `.nexus/` directly (policy + harness sandboxing where possible).

### 10.3 Redaction + Commit Hygiene

- Engine redacts secrets in:
  - terminal logs
  - chat transcripts
  - artifacts
- Engine blocks checkpoint commits if it detects high-risk patterns unless overridden with explicit confirmation.

---

## 11. UI/UX Layout (Dense, but with Attention Controls)

### 11.1 Core Panels (Retained)

- Left: utilities (file tree, health, VCS viewer)
- Center: spatial orchestration map / agent workspace terminals
- Right: discussion, task board, knowledge base
- Bottom: time travel timeline

### 11.2 Focus Modes (New Default)

- **Plan Mode:** center = plan map + task dependencies; terminals minimized
- **Execute Mode:** center = active agents only; right = tasks + blockers
- **Debug Mode:** center = failing checks + diffs; bottom = timeline emphasized

### 11.3 Overwhelm Controls

- WIP indicators, queue visibility, and “swarm quiet mode”
- `@all` confirmation and impact preview
- “Escalations” inbox: only items that require human decision

---

## 12. Primary Workflow (Planner-Driven)

1. Human posts a goal → `GoalProposed`.
2. **Planner is spawned** (by human or auto-start): `nexus ctl planner:spawn`.
3. Planner analyzes goal, creates Plan DAG with tasks → `PlanProposed`.
4. Human approves (or edits) → `PlanAccepted`.
5. **Planner creates tasks via CLI**: `nexus ctl task create -t "..."`.
6. **Planner spawns workers**: `nexus ctl agent spawn -t claude-code`.
7. **Planner assigns tasks**: `nexus ctl task assign <taskId> <agentId>`.
8. Workers implement in isolated worktrees; produce diffs and notes.
9. **Planner coordinates via terminal input**: `nexus ctl agent input <agentId> -m "..."`.
10. Verifier runs checks; on success emits `VerificationPassed`.
11. Engine integrates to `nexus/integration`, creates checkpoint commit.
12. **Planner advances to next phase** or reports completion to human.

**Note:** Humans CAN manually create tasks, spawn agents, and send messages,
but the default workflow is planner-driven for autonomous operation.

---

## 13. MVP Scope (Production-Ready Minimum)

**Must-have**

- Engine single-writer ledger (`events.ndjson`) + derived views
- WebSocket live streaming to UI
- Per-agent worktrees + integration branch flow
- Leased locks for shared resources (ports at minimum)
- Checkpoint commits (manual + task-complete)
- Time travel via historical worktree (read-only)
- Policy enforcement basics: deny `.nexus/**`, secret redaction, command allowlist
- Focus modes + escalation inbox (basic)

**Explicit non-goals for MVP**

- Perfect automatic conflict resolution
- Full sandboxing across all OSes (start with policy + best-effort isolation)
- High-fidelity playback of every terminal keystroke (log structured summaries first)

---

## 14. Configuration Files (Code-First Control)

- `.nexus/config/fleet.json`: agent definitions, models, harness commands
- `.nexus/config/nexus.json`: checkpoint cadence, branch naming, run settings
- `.nexus/config/ui.json`: layouts, focus mode defaults, thresholds (e.g., `@all`)
- `.nexus/config/policy.json`: capabilities, secrets, network prompts

---

## 15. Operational Characteristics

- Designed for multi-agent concurrency without filesystem collisions by default.
- Works offline; deterministic replay from Git checkpoints + event log.
- Scales by limiting WIP and using isolation, not by increasing lock complexity.

---
