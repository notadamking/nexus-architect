# Nexus Architect

Local-first, code-first "War Room" for orchestrating AI coding agents.

## Overview

Nexus Architect is a high-density local workspace for orchestrating a planning agent and a fleet of specialized worker agents. It turns complex software changes into a coordinated, auditable, reversible process—without relying on SaaS databases or cloud state.

**Primary promise:** Everything required to understand, reproduce, and rewind the swarm's work lives in the repository under `.nexus/` and Git history.

### Key Features

- **Event-sourced architecture** - Append-only ledger as single source of truth
- **Git worktrees** - Agent isolation without branch switching
- **Real-time UI** - WebSocket-based live updates
- **Policy enforcement** - Path/command rules and secret redaction
- **WIP limits** - Prevent task overload
- **Checkpoints** - Git-based snapshots with secret scanning
- **Simulation mode** - Test UI without external CLIs

## Prerequisites

- Node.js 18+
- pnpm 8+
- Git

## Installation

```bash
# Clone the repository
git clone <repo-url>
cd command-control

# Install dependencies
pnpm install

# Build all packages
pnpm build
```

## Quick Start

1. **Initialize a repository:**

```bash
cd /path/to/your/project
nexus init
```

This creates a `.nexus/` directory with:

- `.nexus/config/` - Configuration files
- `.nexus/views/` - Derived views
- `.nexus/runs/` - Event logs per run
- `AGENTS.md` - Starter guidance for agents

2. **Start development mode:**

```bash
nexus dev
```

This starts both the Engine and UI:

- Engine: `http://localhost:47800` (WebSocket + REST)
- UI: `http://localhost:5173`

3. **Start engine standalone:**

```bash
# Default port
nexus engine

# Custom port
nexus engine --port 8080

# With simulation mode (generates fake agents/events for UI testing)
nexus engine --simulate
```

## Project Structure

```
command-control/
├── apps/
│   ├── engine/          # Node.js backend (event log, WebSocket, views)
│   └── ui/              # Vite/React frontend (Command Center)
├── packages/
│   ├── cli/             # CLI commands (nexus init/dev/engine)
│   └── shared/          # Shared types, event schemas, utilities
└── .nexus/              # Workspace state (created by `nexus init`)
```

## .nexus Directory Structure

```
.nexus/
├── VERSION              # Schema version
├── config/
│   ├── nexus.json       # Engine configuration
│   ├── fleet.json       # Agent definitions
│   ├── ui.json          # UI settings
│   └── policy.json      # Security policies
├── views/
│   ├── tasks.json       # Task board state
│   ├── agents.json      # Agent statuses
│   ├── chat.md          # Discussion history
│   ├── plan.json        # Plan DAG
│   ├── locks.json       # Resource leases
│   └── knowledge.md     # Knowledge base
├── runs/
│   └── <runId>/
│       ├── events.ndjson    # Append-only event log
│       ├── checkpoints.json # Checkpoint manifest
│       └── artifacts/       # Test results, etc.
├── workspaces/
│   └── worktrees/           # Per-agent git worktrees
└── cache/
    └── engine.log           # Structured logs (ephemeral)
```

## Configuration

After running `nexus init`, you'll find configuration files in `.nexus/config/`:

### nexus.json

Engine settings, run behavior, WIP limits:

```json
{
  "version": "1.0.0",
  "run": {
    "autoResume": true,
    "checkpointOnTaskComplete": true
  },
  "wipLimits": {
    "enabled": true,
    "byPhase": {
      "in_progress": 3
    }
  }
}
```

### fleet.json

Agent definitions (types, commands, capabilities):

```json
{
  "agents": [
    {
      "id": "CodeWorker",
      "name": "Code Worker",
      "type": "worker",
      "command": "claude",
      "capabilities": ["coding", "debugging"]
    }
  ]
}
```

### ui.json

Layout defaults, focus mode configs:

```json
{
  "defaultFocusMode": "execute",
  "atAllThreshold": 2,
  "layout": {
    "leftPanelWidth": 250,
    "rightPanelWidth": 350
  }
}
```

### policy.json

Security policies, secret redaction patterns:

```json
{
  "secrets": {
    "redactPatterns": ["GITHUB_TOKEN", "API_KEY"],
    "blockCheckpointOnSecret": true
  },
  "defaultAgentPolicy": {
    "denyPaths": [".nexus/**", ".env"]
  }
}
```

## Architecture

### Components

- **Nexus Engine** (Node.js)
  - Owns all writes to `.nexus/` (single-writer invariant)
  - Maintains event log (`events.ndjson`) and derived views
  - Exposes WebSocket API for real-time updates
  - Manages agent processes with PTY terminals
  - Creates git worktrees for agent isolation

- **Command Center UI** (Vite/React)
  - Four-region layout: Left utilities, Center stage, Right sidebar, Bottom timeline
  - Focus modes: Plan, Execute, Debug
  - Real-time updates via WebSocket

### Event Sourcing

All state changes are recorded as events in `events.ndjson`:

```json
{
  "seq": 1,
  "ts": "2024-01-01T00:00:00Z",
  "type": "TaskCreated",
  "runId": "run-123",
  "actor": { "kind": "human", "id": "user" },
  "data": { "taskId": "task-1", "title": "Add feature" }
}
```

Views are derived from events and can be rebuilt at any time.

### WebSocket Protocol

The Engine exposes a WebSocket API for:

- Initial hydration (get current state)
- Command execution (create task, post message, etc.)
- Real-time event broadcasts

### Git Integration

- Per-agent worktrees under `.nexus/workspaces/worktrees/`
- Integration branch: `nexus/integration`
- Agent branches: `nexus/agent/<agentId>/<taskId>`
- Checkpoints: Git commits with view snapshots

### Key Principles

1. **Local-first** - Runs fully on your machine, no cloud dependencies
2. **Event-sourced** - Append-only ledger is the source of truth
3. **Git checkpoints** - Meaningful snapshots, not every keystroke
4. **Isolation** - Per-agent git worktrees for parallel work

## UI Features

The UI provides a four-region layout:

- **Left Panel** - File tree, health status, VCS viewer
- **Center Stage** - Plan map or workspace (terminals)
- **Right Sidebar** - Discussion, task board, knowledge base
- **Bottom Timeline** - Event timeline and time travel

### Focus Modes

- **Plan Mode** - Emphasizes task planning and dependencies
- **Execute Mode** - Emphasizes active agents and blockers
- **Debug Mode** - Emphasizes diffs, failures, and timeline

## Development

```bash
# Run all tests
pnpm test

# Run E2E tests
pnpm test:e2e

# Type check
pnpm typecheck

# Lint
pnpm lint

# Build all packages
pnpm build
```

## Limitations

- **Windows** - PTY terminal support may be limited; use WSL for best results
- **Large repos** - Initial file tree scan may be slow for very large codebases
- **Network** - Designed for local-first operation (no cloud dependencies required)

## License

MIT
