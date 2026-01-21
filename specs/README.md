# Nexus Architect Specifications

> Mission Control for a local-first, code-first, multi-agent software engineering swarm.

This directory contains specification documents for the Nexus Architect codebase. Use these specs to quickly understand the system architecture, components, and patterns before beginning work.

---

## Architecture

| Spec | Path | Description |
|------|------|-------------|
| System Overview | [architecture/overview.md](architecture/overview.md) | Core principles, system components, data flow, and directory layout |

---

## Events & Protocol

| Spec | Path | Description |
|------|------|-------------|
| Event Types | [events/event-types.md](events/event-types.md) | All 35+ event type definitions organized by category with schemas |
| WebSocket Protocol | [events/protocol.md](events/protocol.md) | WebSocket message types, connection flow, command payloads |

---

## Engine (Backend)

| Spec | Path | Description |
|------|------|-------------|
| Engine Core | [engine/core.md](engine/core.md) | Engine class lifecycle, EventLog, SequenceGenerator |
| View Builders | [engine/view-builders.md](engine/view-builders.md) | 6 ViewBuilder implementations that derive state from events |
| Managers | [engine/managers.md](engine/managers.md) | All manager classes (Run, Config, Lease, Agent, Worktree, etc.) |

---

## CLI

| Spec | Path | Description |
|------|------|-------------|
| Main Commands | [cli/commands.md](cli/commands.md) | `nexus init`, `nexus dev`, `nexus engine` commands |
| Control Commands | [cli/ctl-commands.md](cli/ctl-commands.md) | `nexus ctl` subcommands for agent, task, message, timeline management |

---

## UI (Frontend)

| Spec | Path | Description |
|------|------|-------------|
| Components | [ui/components.md](ui/components.md) | Four-region layout, component hierarchy, key patterns |
| State Management | [ui/state-management.md](ui/state-management.md) | Zustand store structure, slices, actions |
| Design System | [ui/design-system.md](ui/design-system.md) | Colors, typography, spacing, animations, component styles |

---

## Configuration

| Spec | Path | Description |
|------|------|-------------|
| Config Schemas | [config/schemas.md](config/schemas.md) | NexusConfig, FleetConfig, UIConfig, PolicyConfig with defaults |

---

## Git Integration

| Spec | Path | Description |
|------|------|-------------|
| Worktrees | [git/worktrees.md](git/worktrees.md) | Git modes, branching model, checkpoint strategy, conflict handling |

---

## Quick Reference

### Package Structure
```
packages/
  cli/      @nexus/cli     - Command-line interface
  shared/   @nexus/shared  - Shared types, schemas, utilities

apps/
  engine/   @nexus/engine  - Backend server (Fastify + WebSocket)
  ui/       @nexus/ui      - Frontend (React + Vite)
```

### Key Files
| Purpose | Location |
|---------|----------|
| Event definitions | `packages/shared/src/events/` |
| Config schemas | `packages/shared/src/config/` |
| Engine class | `apps/engine/src/engine.ts` |
| View builders | `apps/engine/src/views/builders/` |
| Zustand store | `apps/ui/src/store/index.ts` |
| CLI commands | `packages/cli/src/commands/` |

### Commands
```bash
pnpm dev          # Start Engine + UI
pnpm build        # Build all packages
pnpm test         # Run tests
pnpm nexus init   # Bootstrap .nexus/ directory
```
