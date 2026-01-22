<p align="center">
  <img src="https://img.shields.io/badge/Architecture-Event--Sourced-06b6d4?style=for-the-badge" alt="Event Sourced" />
  <img src="https://img.shields.io/badge/Agents-Multi--Agent%20Orchestration-8b5cf6?style=for-the-badge" alt="Multi-Agent" />
  <img src="https://img.shields.io/badge/Storage-Local--First-22c55e?style=for-the-badge" alt="Local First" />
  <img src="https://img.shields.io/badge/License-MIT-f59e0b?style=for-the-badge" alt="MIT License" />
</p>

<h1 align="center">Nexus Architect</h1>

<p align="center">
  <strong>Mission Control for AI Coding Agent Swarms</strong>
  <br />
  <em>Orchestrate. Observe. Rewind.</em>
</p>

<p align="center">
  A local-first "War Room" for coordinating multiple AI coding agents working in parallel.<br />
  Every decision recorded. Every change reversible. No cloud required.
</p>

---

## The Problem

Modern AI coding agents are powerful, but coordinating multiple agents on complex tasks is chaos:

- **No visibility** into what agents are doing
- **No coordination** between parallel work streams
- **No history** of how decisions were made
- **No rollback** when things go wrong
- **Cloud lock-in** with opaque state

## The Solution

Nexus Architect transforms multi-agent development into a **coordinated, auditable, reversible process**:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           NEXUS COMMAND CENTER                              │
├──────────────┬──────────────────────────────────┬──────────────────────────┤
│              │                                  │                          │
│  FLEET       │         WORKSPACE                │      DISCUSSION          │
│  ────────    │         ─────────                │      ──────────          │
│  Planner ●   │   ┌─────────────────────────┐    │  @planner Ready to       │
│  Worker-1 ●  │   │ $ claude --task T-101   │    │  begin task T-101        │
│  Worker-2 ●  │   │ Implementing auth...    │    │                          │
│  Worker-3 ○  │   │ > Created login.ts      │    │  @worker-1 Found issue   │
│              │   └─────────────────────────┘    │  with token refresh      │
│  HEALTH      │                                  │                          │
│  ────────    │   ┌─────────────────────────┐    │      TASKS               │
│  Events: 847 │   │ $ claude --task T-102   │    │      ─────               │
│  Agents: 3/4 │   │ Writing tests...        │    │  ◆ T-101 In Progress    │
│  Tasks:  12  │   └─────────────────────────┘    │  ◆ T-102 In Progress    │
│              │                                  │  ○ T-103 Ready          │
├──────────────┴──────────────────────────────────┴──────────────────────────┤
│  TIMELINE  ◀━━━━━━━━━━━●━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━▶      │
│            seq:420     ↑ TaskCreated  AgentSpawned  Checkpoint             │
│                     You Are Here                                            │
└─────────────────────────────────────────────────────────────────────────────┘
```

**Everything required to understand, reproduce, and rewind the swarm's work lives in your repository.**

---

## Core Concepts

Before diving in, here's what makes Nexus different:

| Concept | What It Means |
|---------|---------------|
| **Event Sourcing** | Every action is an immutable event. State is derived, never stored directly. Delete your views—replay events—exact same state. |
| **Derived Views** | 7 specialized builders transform events into queryable state (tasks, agents, chat, plans, checkpoints, knowledge, leases). Views are disposable. |
| **Worktrees** | Each agent gets its own git worktree—a full working copy on an isolated branch. No file locks, no race conditions, true parallel work. |
| **Planner + Workers** | A privileged planner agent orchestrates multiple worker agents. Workers execute tasks in isolation; the planner coordinates integration. |
| **Checkpoints** | Git commits at meaningful boundaries (task complete, tests pass), not every keystroke. Secret scanning blocks commits with leaked credentials. |
| **Time-Travel** | Compressed snapshots enable instant seeking to any point in history. Debug past states without replaying thousands of events. |

---

## Key Features

### Event-Sourced Architecture
Every state change is an immutable event in an append-only ledger. **36 event types** across 15 categories capture the complete history—from task creation to agent heartbeats to checkpoint commits. **7 specialized view builders** (Tasks, Agents, Chat, Plans, Checkpoints, Knowledge, Leases) derive queryable state from events. Delete your views, replay events, get the exact same state—guaranteed.

### Git Worktree Isolation
Each agent works in its own git worktree. No file locks. No race conditions. Multiple agents modify code simultaneously without stepping on each other. Works with existing repos (native mode), creates managed git for non-git projects (shadow mode), or runs without version control (none mode).

```
main
 └── nexus/integration          ← Planner-controlled merge point
      ├── nexus/agent/A1/T-101  ← Worker 1's isolated branch
      ├── nexus/agent/A2/T-102  ← Worker 2's isolated branch
      └── nexus/agent/A3/T-103  ← Worker 3's isolated branch
```

### Time-Travel Debugging
Scrub the timeline to any point in history. Compressed snapshots at configurable intervals (default: every 500 events) enable instant seeking—no need to replay thousands of events. See exactly what state looked like at sequence 420. Understand how a bug was introduced. Roll back to a known-good checkpoint.

### Real-Time War Room
WebSocket-powered live updates. Watch agents work in real-time. Chat with the team. See events flow through the system. All synchronized across every connected client.

### Policy & Security
- Secret detection blocks commits with leaked credentials
- Per-agent access policies restrict file and network access
- WIP limits prevent task overload
- Complete audit trail for compliance

### Fully Local
Runs entirely on your machine. No cloud accounts. No API keys for orchestration. No vendor lock-in. Fork it, modify it, own it.

---

## Quick Start

```bash
# Install
git clone https://github.com/your-org/nexus-architect
cd nexus-architect && pnpm install && pnpm build

# Initialize in your project
cd /path/to/your/project
nexus init

# Launch the War Room
nexus dev
```

This starts:
- **Engine** at `http://localhost:47800` — Event log, WebSocket API, agent orchestration
- **UI** at `http://localhost:5173` — Command Center dashboard

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Your Repository                              │
│  ┌───────────────────────────────────────────────────────────────┐  │
│  │  .nexus/                         ← All orchestration state    │  │
│  │  ├── config/                     ← Configuration files        │  │
│  │  │   ├── nexus.json              ← Engine settings            │  │
│  │  │   ├── fleet.json              ← Agent definitions          │  │
│  │  │   ├── ui.json                 ← UI preferences             │  │
│  │  │   └── policy.json             ← Security policies          │  │
│  │  ├── views/                      ← Derived state (rebuildable)│  │
│  │  ├── runs/<runId>/               ← Session data               │  │
│  │  │   ├── events.ndjson           ← Append-only event log      │  │
│  │  │   └── checkpoints.json        ← Git snapshot manifest      │  │
│  │  └── workspaces/worktrees/       ← Per-agent git worktrees    │  │
│  └───────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘

┌──────────────┐    WebSocket     ┌──────────────┐
│   Nexus      │◄────────────────►│   Command    │
│   Engine     │    Real-time     │   Center UI  │
│  (Node.js)   │    Events        │   (React)    │
└──────┬───────┘                  └──────────────┘
       │ PTY
       ▼
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│   Planner    │  │   Worker 1   │  │   Worker 2   │
│   Agent      │  │   Agent      │  │   Agent      │
│  (Claude,    │  │  (Isolated   │  │  (Isolated   │
│   Codex...)  │  │   Worktree)  │  │   Worktree)  │
└──────────────┘  └──────────────┘  └──────────────┘
```

### Data Flow

```
Action (UI/Agent/CLI)
         │
         ▼
┌─────────────────────┐
│  Engine.appendEvent │ ◄── Single writer, crash-safe fsync
└─────────┬───────────┘
         │
         ▼
┌─────────────────────┐
│   events.ndjson     │ ◄── Append-only, immutable ledger
└─────────┬───────────┘
         │
         ▼
┌─────────────────────┐
│   7 View Builders   │ ◄── Tasks, Agents, Chat, Plans, Checkpoints, Knowledge, Leases
└─────────┬───────────┘
         │
         ▼
┌─────────────────────┐
│  WebSocket Broadcast│ ◄── Real-time to all connected clients
└─────────────────────┘
```

### Core Principles

| Principle | Implementation |
|-----------|----------------|
| **Local-first** | Everything runs on your machine, stores in your repo |
| **Event-sourced** | Append-only ledger is the single source of truth |
| **Git checkpoints** | Meaningful snapshots at task boundaries, not every keystroke |
| **Isolation** | Per-agent worktrees eliminate coordination complexity |
| **Rebuildable** | Views derived from events—delete them, replay events, same state |

---

## The Event System

All state flows through immutable events:

```json
{
  "seq": 847,
  "ts": "2024-01-15T14:32:01.234Z",
  "type": "TaskStatusChanged",
  "runId": "run_2024-01-15_140000",
  "actor": { "kind": "agent", "id": "worker-1" },
  "data": { "taskId": "T-101", "previousStatus": "in_progress", "newStatus": "done" }
}
```

**Event Categories:**

| Category | Events | Purpose |
|----------|--------|---------|
| Run | 2 | Session lifecycle (start/stop) |
| Task | 6 | Creation, assignment, status, priority, pause, cancel |
| Agent | 3 | Spawn, terminate, heartbeat |
| Planner | 2 | Planner spawn and terminate |
| Message | 2 | Team and agent communication |
| Plan | 3 | Plan proposals and phase advancement |
| Verification | 2 | Test/check start and finish |
| Checkpoint | 1 | Git snapshots with secret scanning |
| Lease | 2 | Resource locking with TTL |
| Integration | 3 | Merge operations and conflict tracking |
| Knowledge | 4 | Documentation hierarchy |
| Policy | 1 | Access denial logging |
| System | 2 | WIP limits, human interventions |
| File & Tool | 2 | File changes, tool invocations |
| Timeline | 1 | User annotations and milestones |

---

## UI: The War Room

The Command Center provides a four-region layout optimized for multi-agent oversight:

### Left Panel — Fleet & Files
- **Fleet Tab**: Agent status cards with health indicators
- **Files Tab**: Project file tree with quick navigation
- **Health Tab**: Engine statistics and system metrics
- **VCS Tab**: Checkpoint history with one-click rollback

### Center Stage — Active Work
- **Workspace**: Live agent terminals (xterm.js + PTY)
- **File View**: Monaco editor with LSP integration
- **Tasks View**: Kanban board or table view
- **Knowledge**: Hierarchical documentation wiki

### Right Sidebar — Communication
- **Chat**: @mention autocomplete, channels (#all, #blockers)
- **Tasks**: Quick status overview
- **Knowledge**: Reference panel

### Bottom Timeline — Time Travel
- Seekable event playhead
- Per-actor event tracks (System, Human, Agents)
- Historical mode for debugging past states

---

## CLI Reference

### Bootstrap & Run

```bash
nexus init              # Create .nexus/ directory structure
nexus init --force      # Overwrite existing config
nexus dev               # Start Engine + UI together
nexus engine            # Engine only (headless)
nexus engine --simulate # With fake agents for testing
```

### Control Commands

```bash
# Agents
nexus ctl agent spawn -t claude-code --task T-101
nexus ctl agent list
nexus ctl agent terminate agent-1 --reason "Task complete"

# Tasks
nexus ctl task create -t "Implement auth" -d "OAuth2 flow"
nexus ctl task assign T-101 agent-1
nexus ctl task list --status in_progress

# Timeline
nexus ctl timeline list --from 800 --to 900
nexus ctl timeline mark --type milestone --message "MVP complete"

# History (Time Travel)
nexus ctl history state --at-seq 500
nexus ctl history diff --from 400 --to 500
nexus ctl history checkpoints
```

---

## Configuration

### nexus.json — Engine Behavior

```json
{
  "run": {
    "autoResume": true,
    "checkpointOnTaskComplete": true,
    "timeBasedCheckpoint": false,
    "timeBasedCheckpointIntervalMinutes": 15
  },
  "wipLimits": {
    "enabled": true,
    "byPhase": { "in_progress": 3 }
  }
}
```

### fleet.json — Agent Definitions

```json
{
  "agents": [
    {
      "id": "claude-worker",
      "name": "Claude Worker",
      "type": "worker",
      "command": "claude",
      "args": ["--dangerously-skip-permissions"],
      "capabilities": ["coding", "debugging"]
    }
  ]
}
```

### policy.json — Security Rules

```json
{
  "secrets": {
    "redactPatterns": ["GITHUB_TOKEN", "API_KEY", "-----BEGIN.*PRIVATE KEY-----"],
    "blockCheckpointOnSecret": true
  },
  "defaultAgentPolicy": {
    "denyPaths": [".nexus/**", ".env", ".env.*"],
    "network": { "mode": "prompt" }
  }
}
```

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Engine** | Node.js, Fastify, WebSocket, node-pty |
| **UI** | React 18, Vite, Zustand, Tailwind CSS |
| **Editor** | Monaco Editor with LSP integration |
| **Terminal** | xterm.js with full PTY support |
| **Validation** | Zod schemas for events, config, protocol |
| **Git** | simple-git for worktree management |
| **CLI** | Commander.js with chalk styling |
| **Testing** | Vitest (unit), Playwright (E2E) |

---

## Project Structure

```
nexus-architect/
├── apps/
│   ├── engine/              # Node.js backend
│   │   ├── src/
│   │   │   ├── engine.ts    # Core orchestrator
│   │   │   ├── ledger/      # EventLog, SequenceGenerator
│   │   │   ├── views/       # ViewBuilder implementations
│   │   │   ├── agents/      # AgentManager, PTY handling
│   │   │   ├── server/      # Fastify, WebSocket, REST
│   │   │   └── git/         # WorktreeManager
│   │   └── package.json
│   └── ui/                  # React frontend
│       ├── src/
│       │   ├── store/       # Zustand state management
│       │   ├── components/  # React components
│       │   └── hooks/       # useWebSocket, useStore
│       └── package.json
├── packages/
│   ├── shared/              # @nexus/shared
│   │   └── src/
│   │       ├── events/      # Event type schemas
│   │       ├── protocol/    # WebSocket message types
│   │       └── config/      # Configuration schemas
│   └── cli/                 # @nexus/cli
│       └── src/commands/    # init, dev, engine, ctl
└── specs/                   # Architecture documentation
```

---

## Development

```bash
pnpm install        # Install dependencies
pnpm build          # Build all packages
pnpm dev            # Start dev environment
pnpm test           # Run unit tests
pnpm test:e2e       # Run E2E tests
pnpm typecheck      # TypeScript validation
pnpm lint           # ESLint checks
```

---

## Why Nexus Architect?

| Traditional Approach | Nexus Architect |
|---------------------|-----------------|
| Agents work in same directory | Each agent gets isolated worktree |
| State in cloud database | State in your repo under `.nexus/` |
| Opaque decision history | Complete audit trail via events |
| Manual coordination | Planner orchestrates automatically |
| Hope nothing breaks | Checkpoint and rollback anytime |
| Vendor lock-in | Fork it, own it, modify it |

---

## Roadmap

- [ ] Plugin system for custom view builders
- [ ] Multi-repository orchestration
- [ ] Remote engine clustering
- [ ] VS Code extension
- [ ] Prometheus metrics export

---

## Contributing

We welcome contributions! Please read [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

1. Fork the repository
2. Create a feature branch
3. Read `/specs/` for architecture context
4. Follow the agent workflow in `AGENTS.md`
5. Submit a PR with tests

---

## License

MIT — See [LICENSE](LICENSE) for details.

---

<p align="center">
  <strong>Stop hoping your AI agents coordinate.</strong><br />
  <strong>Start commanding them.</strong>
</p>

<p align="center">
  <a href="#quick-start">Get Started</a> •
  <a href="#architecture">Architecture</a> •
  <a href="#cli-reference">CLI Reference</a> •
  <a href="#configuration">Configuration</a>
</p>
