# AGENTS.md — Nexus Architect Protocol

This repository is orchestrated by Nexus Architect for multi-agent software development.

## Workspace Structure

- `.nexus/` - Nexus state (do not modify manually)
  - `config/` - Configuration files
  - `views/` - Derived views (auto-generated)
  - `runs/` - Event logs and artifacts

## Agent Roles

### Planning Agent
- Produces and updates the Plan DAG
- Assigns tasks to worker agents
- Coordinates integration order

### Worker Agents
- Implement tasks in isolated git worktrees
- Operate under `.nexus/workspaces/worktrees/`
- Produce patches and notes

### Verifier Agent
- Runs tests and lints
- Certifies "green checkpoints"
- Prevents integration of broken states

## Policies

- Workers must NEVER write to `.nexus/**`
- Workers must NEVER access `.env` or similar secret files
- All work happens in isolated worktrees
- Integration requires verification to pass

## Commands

- `nexus init` - Initialize workspace
- `nexus dev` - Start engine and UI
- `nexus engine` - Start engine only
