# System Architecture Overview

## Product Vision

Nexus Architect is a high-density local "War Room" for orchestrating a planning agent and a fleet of specialized worker agents (external CLIs such as Claude Code / Codex). It turns complex software changes into a coordinated, auditable, reversible process—without relying on SaaS databases or cloud state.

**Primary Promise:** Everything required to understand, reproduce, and rewind the swarm's work lives in the repository under `.nexus/` and Git history.

---

## Core Principles

1. **Local-first by default** — Runs fully on the developer's machine. Network use is optional and policy-controlled.
2. **Code-first control** — Orchestration, policies, agent definitions, UI layouts, and runbooks are stored in-repo and reviewable.
3. **Event-sourced truth** — The canonical ledger is append-only, replayable, and auditable.
4. **Git as durable checkpoints** — Git stores coherent snapshots at meaningful boundaries, not every keystroke/message.
5. **Isolation over locking** — Prefer per-agent workspaces (git worktrees) to reduce collision and coordination complexity.
6. **Human attention is scarce** — UI defaults minimize cognitive load; the system surfaces only what needs intervention.

---

## System Components

```
┌─────────────────────────────────────────────────────────────────┐
│                         Developer Machine                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────┐    WebSocket     ┌──────────────────────────┐ │
│  │   Nexus UI   │◄────────────────►│     Nexus Engine         │ │
│  │  (React/Vite)│                  │     (Node.js/Fastify)    │ │
│  │  Port: 5173  │                  │     Port: 47800          │ │
│  └──────────────┘                  └───────────┬──────────────┘ │
│                                                │                 │
│                                    ┌───────────▼──────────────┐ │
│                                    │      .nexus/ Ledger      │ │
│                                    │  (events.ndjson + views) │ │
│                                    └───────────┬──────────────┘ │
│                                                │                 │
│         ┌──────────────────────────────────────┼─────────────┐  │
│         │                                      │             │  │
│  ┌──────▼──────┐  ┌──────────────┐  ┌─────────▼────────┐    │  │
│  │   Planner   │  │   Worker 1   │  │    Worker N      │    │  │
│  │ (claude-code)│  │ (claude-code)│  │  (codex/etc)    │    │  │
│  │  Terminal   │  │   Worktree   │  │    Worktree      │    │  │
│  └─────────────┘  └──────────────┘  └──────────────────┘    │  │
│         └──────────────────────────────────────┬─────────────┘  │
│                                                │                 │
│                                    ┌───────────▼──────────────┐ │
│                                    │    Git Repository        │ │
│                                    │  (main + nexus branches) │ │
│                                    └──────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

### Nexus Engine (Node.js)
- Owns all writes to `.nexus/` (single-writer invariant)
- Spawns/controls worker harnesses (external CLIs via PTY)
- Maintains the event log, derived views, checkpoints, leases, and health
- Exposes WebSocket API to the UI and REST API for CLI

### Command Center UI (Vite/React)
- Subscribes to Engine events over WebSocket for realtime updates
- Reads derived views from `.nexus/views/` for fast reload and offline inspection
- Offers focus modes, task board, map, agent terminals, and time travel controls

### CLI (@nexus/cli)
- `nexus init` — Bootstrap `.nexus/` directory
- `nexus dev` — Start Engine + UI together
- `nexus ctl` — Control commands for agents, tasks, messages

---

## Data Flow

### Live Path (Real-time)
```
User Action → WebSocket Command → Engine.appendEvent()
                                       │
              ┌────────────────────────┼────────────────────────┐
              ▼                        ▼                        ▼
         EventLog.append()    ViewManager.processEvent()   Server.broadcast()
         (events.ndjson)      (Update view builders)       (To all clients)
```

### Truth Path (Persistence)
Engine periodically creates Git checkpoints that include:
- The event log up to a known offset
- Derived views (`.nexus/views/*`)
- Configuration/policy versions
- Optional "green" verification artifacts (test summary)

---

## `.nexus/` Directory Layout

```
.nexus/
├── VERSION                    # Schema version (e.g., "1.0.0")
├── config/
│   ├── nexus.json            # Engine config, WIP limits, branches
│   ├── fleet.json            # Agent definitions and capabilities
│   ├── ui.json               # Layout, focus modes, thresholds
│   └── policy.json           # Security policies, secret redaction
├── runs/
│   └── <runId>/
│       ├── events.ndjson     # Canonical event log (append-only)
│       ├── checkpoints.json  # Checkpoint manifest
│       ├── artifacts/
│       │   ├── test-summary.json
│       │   └── diffs/
│       └── snapshots/        # Compressed view snapshots
│           └── index.json
├── views/                    # Derived views (auto-rebuilt from events)
│   ├── tasks.json
│   ├── agents.json
│   ├── chat.md
│   ├── plan.json
│   ├── locks.json
│   └── knowledge.json
├── workspaces/
│   └── worktrees/            # Per-agent git worktrees
│       └── <agentId>/
│           └── <taskId>/
├── cache/                    # Ephemeral, safe to delete
└── git/                      # Shadow git (if no native .git)
```

---

## Agent Hierarchy

### Planning Agent
- Produces/updates the Plan DAG
- Orchestrates via `nexus ctl` commands
- Creates tasks, spawns workers, assigns tasks
- Sets WIP limits and proposes phase transitions

### Worker Agents
- Implement tasks inside isolated worktrees
- Produce structured outputs: patches, notes, test results
- Can message other agents and channels via CLI

### Verifier Agent
- Runs tests/lints/security checks
- Certifies "green checkpoints"
- Prevents integration of obviously broken states

### Resolver Agent (Optional)
- Specialized in merge/conflict resolution
- Coordinates refactoring across multiple agents

---

## Primary Workflow

1. Human posts a goal → `GoalProposed`
2. Planner spawned → `PlannerSpawned`
3. Planner creates Plan DAG → `PlanProposed`
4. Human approves → `PlanAccepted`
5. Planner creates tasks → `TaskCreated`
6. Planner spawns workers → `AgentSpawned`
7. Planner assigns tasks → `TaskAssigned`
8. Workers implement in worktrees
9. Planner coordinates via terminal input
10. Verifier runs checks → `VerificationPassed`
11. Engine integrates to `nexus/integration`
12. Checkpoint commit created → `CheckpointCreated`
