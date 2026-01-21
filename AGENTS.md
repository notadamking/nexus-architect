# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Nexus Architect is a local-first "War Room" for orchestrating AI coding agents (Claude Code, Codex, etc.). It uses event-sourcing with an append-only NDJSON ledger as the source of truth, with derived views rebuilt from events.

## Commands

```bash
# Development (starts Engine + UI together)
pnpm dev

# Build all packages
pnpm build

# Type check
pnpm typecheck

# Lint
pnpm lint

# Run all tests
pnpm test

# Run E2E tests
pnpm test:e2e

# Run a single package's tests
pnpm --filter @nexus/engine test
pnpm --filter @nexus/shared test

# Run engine standalone
pnpm nexus engine                # Default port 47800
pnpm nexus engine --port 8080
pnpm nexus engine --simulate     # Simulation mode (fake data for UI testing)
```

## Architecture

### Monorepo Structure

- **apps/engine/** - Node.js backend (Fastify + WebSocket). Single-writer to `.nexus/`, manages event log, derived views, agent processes, and git worktrees.
- **apps/ui/** - Vite/React frontend. Subscribes to Engine via WebSocket, reads derived views.
- **packages/shared/** - Shared types, Zod schemas for events and config, NDJSON utilities.
- **packages/cli/** - CLI entry point (`nexus init/dev/engine` commands).

### Key Patterns

**Event Sourcing**: All state changes become events in `events.ndjson`. Views are derived and can be rebuilt.

**Single-Writer Invariant**: Only the Engine writes to `.nexus/`. Workers cannot modify it directly.

**Agent Isolation**: Each agent operates in its own git worktree under `.nexus/workspaces/worktrees/<agentId>/<taskId>/`.

**Leased Locks**: Shared resources (ports, files) use leases with TTL + heartbeats. See `apps/engine/src/leases/lease-manager.ts`.

### Data Flow

1. Events appended to `runs/<runId>/events.ndjson`
2. ViewManager rebuilds derived views in `.nexus/views/` (tasks.json, agents.json, chat.md, etc.)
3. WebSocket broadcasts events to UI in real-time
4. Checkpoints create git commits at meaningful boundaries

### Critical Files

- `packages/shared/src/events/types.ts` - All 27 event types with Zod schemas
- `apps/engine/src/engine.ts` - Main Engine class orchestrating all managers
- `apps/engine/src/ledger/event-log.ts` - NDJSON event storage
- `apps/engine/src/views/view-manager.ts` - Coordinates view builders
- `apps/engine/src/server/websocket.ts` - WebSocket server for UI communication
- `apps/ui/src/store/app-store.ts` - Zustand state management

### Tech Stack

- **Runtime**: Node.js 18+ (native ESM)
- **Backend**: Fastify, node-pty (terminals), simple-git, Zod
- **Frontend**: React 18, Vite, Monaco Editor, xterm, Zustand, Tailwind CSS
- **Testing**: Vitest (unit), Playwright (E2E)

## .nexus/ Directory

Created by `nexus init`. Contains:

- `config/` - nexus.json, fleet.json, ui.json, policy.json
- `runs/<runId>/events.ndjson` - Canonical event log
- `views/` - Derived views (tasks.json, agents.json, chat.md, plan.json, locks.json, knowledge.md)
- `workspaces/worktrees/` - Per-agent git worktrees

## Git Branch Model

- `main` - Stable baseline
- `nexus/integration` - Planner-controlled integration branch
- `nexus/agent/<agentId>/<taskId>` - Per-task worker branches
