# Control Commands Specification

`nexus ctl` provides subcommands for controlling the Engine from the command line or AI planners.

---

## Global Options

All `nexus ctl` subcommands accept:

| Option | Default | Description |
|--------|---------|-------------|
| `--host <host>` | 127.0.0.1 | Engine host |
| `--port <port>` | 47800 | Engine port |

---

## Status Commands

### nexus ctl status

Get system status.

```bash
nexus ctl status [--json]
```

**Output:**
```
Nexus Engine Status

Engine:
  Status: healthy
  Version: 0.1.0
  Run ID: run_2026-01-19_1300
  Uptime: 1h 23m
  Clients: 2
  Git Mode: native

Agents:
  Total: 3
  Running: 2

Tasks:
  Total: 10
  proposed: 2
  ready: 3
  in_progress: 2
  done: 3
```

---

## Planner Commands

### nexus ctl planner

Show planner status.

```bash
nexus ctl planner
```

### nexus ctl planner:spawn

Spawn the planner agent.

```bash
nexus ctl planner:spawn [-t, --type <type>]
```

**Types:** `claude-code` (default), `codex`, `opencode`

### nexus ctl planner:terminate

Terminate the planner.

```bash
nexus ctl planner:terminate
```

---

## Agent Commands

### nexus ctl agent spawn

Spawn a new agent.

```bash
nexus ctl agent spawn -t <type> [--task <taskId>] [--id <agentId>]
```

| Option | Required | Description |
|--------|----------|-------------|
| `-t, --type <type>` | Yes | `claude-code`, `codex`, `opencode` |
| `--task <taskId>` | No | Assign to task on spawn |
| `--id <agentId>` | No | Custom agent ID |

### nexus ctl agent terminate

Terminate an agent.

```bash
nexus ctl agent terminate <agentId> [--reason <reason>]
```

### nexus ctl agent list

List all agents.

```bash
nexus ctl agent list [--json]
```

**Output:**
```
Agents:
  agent-1 (claude-code)
    Status: running
    Task: T_abc123
    Workspace: .nexus/workspaces/worktrees/agent-1/T_abc123
  agent-2 (codex)
    Status: idle
```

### nexus ctl agent status

Get agent details.

```bash
nexus ctl agent status <agentId> [--json]
```

### nexus ctl agent input

Send input to agent terminal.

```bash
nexus ctl agent input <agentId> -m <message> [--no-newline]
```

| Option | Description |
|--------|-------------|
| `-m, --message <message>` | Text to send |
| `--no-newline` | Don't append newline (partial input) |

---

## Task Commands

### nexus ctl task create

Create a new task.

```bash
nexus ctl task create -t <title> [-d <description>] [-p <phase>]
```

### nexus ctl task assign

Assign task to agent.

```bash
nexus ctl task assign <taskId> <agentId>
```

### nexus ctl task list

List tasks.

```bash
nexus ctl task list [--status <status>] [--json]
```

**Statuses:** `proposed`, `ready`, `in_progress`, `verify`, `done`, `paused`, `canceled`

### nexus ctl task status

Get task details.

```bash
nexus ctl task status <taskId> [--json]
```

### nexus ctl task update

Update task status.

```bash
nexus ctl task update <taskId> -s <status>
```

---

## Message Commands

### nexus ctl message send

Send a message.

```bash
nexus ctl message send -c <content> [--to <target>]
```

**Targets:**
| Target | Example | Description |
|--------|---------|-------------|
| `all` | `--to all` | Broadcast to all |
| `human` | `--to human` | To human operator |
| `agent:<id>` | `--to agent:worker-1` | Direct to agent |
| `<id>` | `--to worker-1` | Shorthand for agent |
| `#<channel>` | `--to "#blockers"` | To named channel |

**Default:** `all`

### nexus ctl message list

List recent messages.

```bash
nexus ctl message list [-n <limit>] [--json]
```

**Default limit:** 20

---

## Timeline Commands

### nexus ctl timeline list

List events.

```bash
nexus ctl timeline list [options]
```

| Option | Description |
|--------|-------------|
| `--from <seq>` | Starting sequence |
| `--to <seq>` | Ending sequence |
| `--type <types>` | Comma-separated event types |
| `--actor <actors>` | Comma-separated actor IDs |
| `--limit <n>` | Max events (default: 50) |
| `--json` | JSON output |

### nexus ctl timeline show

Show event details.

```bash
nexus ctl timeline show <seq> [--context <n>] [--json]
```

### nexus ctl timeline summary

Get event summary.

```bash
nexus ctl timeline summary [--group-by <field>] [--json]
```

**Group by:** `type`, `actor`, `hour`

### nexus ctl timeline mark

Create timeline marker.

```bash
nexus ctl timeline mark -l <label> [-t <type>] [-d <description>] [--link <seq>]
```

**Marker types:** `milestone`, `error`, `decision`, `rollback`, `custom`

---

## History Commands

### nexus ctl history checkpoints

List checkpoints.

```bash
nexus ctl history checkpoints [--limit <n>] [--reason <reason>] [--json]
```

### nexus ctl history state

Get state at specific sequence.

```bash
nexus ctl history state --at-seq <seq> [--include <views>] [--json]
```

**Views:** `tasks`, `agents`, `chat`, `locks` (comma-separated)

### nexus ctl history file

Get file at specific sequence.

```bash
nexus ctl history file <path> [--at-seq <seq>] [--diff]
```

### nexus ctl history diff

Show differences between sequences.

```bash
nexus ctl history diff --from <seq> --to <seq> [--json]
```

### nexus ctl history snapshots

List snapshots.

```bash
nexus ctl history snapshots [--json]
```

---

## API Client

**Location:** `packages/cli/src/lib/api-client.ts`

### Configuration

- Host: `NEXUS_ENGINE_HOST` env var or `127.0.0.1`
- Port: `NEXUS_ENGINE_PORT` env var or `47800`
- Base URL: `http://{host}:{port}`

### Key Endpoints

| Category | Endpoint | Method |
|----------|----------|--------|
| Status | `/api/status` | GET |
| Status | `/api/views` | GET |
| Agents | `/api/agents` | GET, POST |
| Agents | `/api/agents/{id}` | GET, DELETE |
| Agents | `/api/agents/{id}/terminal` | POST |
| Tasks | `/api/tasks` | GET, POST |
| Tasks | `/api/tasks/{id}` | GET, PATCH |
| Tasks | `/api/tasks/{id}/assign` | POST |
| Messages | `/api/messages` | GET, POST |
| Planner | `/api/planner` | GET, POST, DELETE |
| Timeline | `/api/events` | GET |
| Timeline | `/api/events/{seq}` | GET |
| Checkpoints | `/api/checkpoints` | GET |
| Snapshots | `/api/snapshots` | GET |

---

## Error Handling

Connection refused errors show helpful message:
```
Cannot connect to Nexus Engine at http://127.0.0.1:47800
Is the engine running? Start with: nexus dev
```

---

## Source Files

| File | Description |
|------|-------------|
| `packages/cli/src/commands/ctl.ts` | Main ctl command + status/planner |
| `packages/cli/src/commands/ctl/agent.ts` | Agent subcommands |
| `packages/cli/src/commands/ctl/task.ts` | Task subcommands |
| `packages/cli/src/commands/ctl/message.ts` | Message subcommands |
| `packages/cli/src/commands/ctl/timeline.ts` | Timeline subcommands |
| `packages/cli/src/commands/ctl/history.ts` | History subcommands |
| `packages/cli/src/lib/api-client.ts` | HTTP client |
