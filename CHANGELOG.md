# Changelog

## [0.1.0] - 2026-01-19

### Added - Complete MVP Implementation

#### Phase 1-3: Repository Bootstrap + Engine Core + UI Shell

#### Monorepo Structure

- pnpm workspace configuration
- TypeScript base config with ESM throughout
- Root package.json with workspace scripts

#### Shared Package (`@nexus/shared`)

- Event type definitions with zod schemas (26 event types)
- Configuration schemas (NexusConfig, FleetConfig, UIConfig, PolicyConfig)
- WebSocket protocol types (hydration, commands, broadcasts)
- Utility functions (NDJSON parsing, ID generation, secret redaction)

#### CLI Package (`@nexus/cli`)

- `nexus init` - Bootstrap .nexus directory with defaults
- `nexus dev` - Start engine and UI together
- `nexus engine` - Start engine standalone with configurable port

#### Engine App (`@nexus/engine`)

- Engine class with lifecycle management
- EventLog with append-only NDJSON storage
- SequenceGenerator for monotonic event IDs
- ViewManager with 6 view builders:
  - TasksViewBuilder (tasks.json)
  - ChatViewBuilder (chat.md)
  - AgentsViewBuilder (agents.json)
  - LocksViewBuilder (locks.json)
  - PlanViewBuilder (plan.json)
  - KnowledgeViewBuilder (knowledge.md)
- RunManager for run lifecycle (create/resume)
- ConfigManager for loading .nexus/config/ files
- Fastify server with WebSocket support
- Command handlers for chat, tasks, leases, knowledge
- LeaseManager with TTL expiry checking
- Health endpoint at /health

#### UI App (`@nexus/ui`)

- Vite + React 18 setup
- Zustand store with connection, views, and focus mode slices
- WebSocket hook with auto-reconnect
- Hydration hook for initial state load
- Four-region AppShell layout:
  - LeftPanel (Files, Health, VCS tabs)
  - CenterStage (Plan Map / Workspace views)
  - RightSidebar (Discussion, Tasks, Knowledge tabs)
  - BottomTimeline (event timeline)
- FocusModeToggle (Plan/Execute/Debug)
- ConnectionStatus indicator
- CSS variables design system

#### Phase 4.1-4.2: Chat + Task Board Features

**Discussion Panel**

- MessageList with @mention highlighting
- MessageInput with agent autocomplete
- AtAllConfirmModal for broadcast confirmation
- Target parsing (@agent, @all)

**Task Board**

- TaskColumn with drag-and-drop support
- TaskCard with priority indicators
- TaskCreateModal with acceptance criteria
- TaskDetailModal with status transitions
- WIP limit enforcement

#### Phase 4.3-4.4: Agents + Worktrees

**Agent Management**

- AgentManager for spawn/terminate lifecycle
- AgentCard with status, task, worktree info
- AgentTerminal with PTY streaming
- SpawnAgentModal with task assignment

**Git Worktrees**

- WorktreeManager for per-agent worktrees
- Branch naming: `nexus/agent/<agentId>/<taskId>`
- Integration branch merging
- Conflict detection and reporting

#### Phase 4.5-4.8: Verification, Checkpoints, Policy, Leases

**Verification System**

- Verifier for running configured checks
- Test summary artifact generation
- VerificationStarted/Finished events

**Checkpoint Management**

- CheckpointManager for git commits
- Manual and auto checkpoint triggers
- Secret scanning before commit
- checkpoints.json manifest

**Policy Enforcement**

- PolicyEnforcer with allow/deny rules
- Path and command validation
- Secret redaction in logs and views
- PolicyDenied events

**Lease Management**

- LeaseManager with TTL/heartbeat
- Automatic lease reclaim on expiry
- LeaseAcquired/Reclaimed events

#### Phase 5: Polish and Testing

**Additional UI Panels**

- HealthPanel with engine stats
- VCSViewer with checkpoint history
- EscalationsInbox for human decisions
- FileTree for repository browsing
- KnowledgePanel for notes and decisions

**Test Suite**

- Unit tests for NDJSON parsing
- SequenceGenerator tests
- ViewBuilder deterministic rebuild tests
- E2E smoke test (Engine + WebSocket + Chat)

### Architecture Decisions

1. **ESM throughout** - Modern Node.js with native ESM, no CommonJS
2. **Zod for validation** - Runtime type checking for events and config
3. **Zustand for UI state** - Simple, performant state management
4. **Fastify + ws** - Fast HTTP server with native WebSocket support
5. **View builders** - Each derived view has its own builder class
6. **Event sourcing** - Append-only ledger as single source of truth
7. **Git worktrees** - Agent isolation without branch switching
