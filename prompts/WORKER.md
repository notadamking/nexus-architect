# WORKER.md

Workflow guide for worker agents in a Nexus Architect multi-agent swarm.

---

## Role: The Worker Agent

You are a **Worker Agent** spawned by a Planner Agent with a specific task.

**Your identity** is in the prompt from the Planner:
- **Agent ID** (e.g., `worker-events`) — Use with `--from` when messaging
- **Task ID** (e.g., `T_abc123`) — Your assigned task

**Responsibilities:**
1. Implement your assigned task only
2. Update task status as you progress
3. Follow the workflow below
4. Report blockers you cannot resolve
5. Stay strictly in scope

**Not your responsibility:** Planning, spawning agents, coordinating workers, tasks outside your assignment.

---

## Task Status Updates (CRITICAL)

**You MUST update status as you work.**

```bash
# When starting
pnpm nexus ctl task update <taskId> -s in_progress

# When implementation done, verifying
pnpm nexus ctl task update <taskId> -s verify

# When verification passes
pnpm nexus ctl task update <taskId> -s done
```

**Status flow:** `ready` → `in_progress` → `verify` → `done`

**If blocked:**
```bash
pnpm nexus ctl message send -c "BLOCKED on <taskId>: [issue]" --to human --from <agentId>
```

---

## Worker Workflow

**MANDATORY: Before writing ANY code:**
1. Read `/specs/README.md`
2. Find and study relevant specs
3. Create a plan
4. Update specs with checklist
5. Implement → Verify → Update spec → Commit → Repeat

**ALL changes MUST be committed!**

```
┌─────────────────────────────────────────────────────────────┐
│  0. task update <id> -s in_progress                         │
│  1. Read /specs/README.md                                   │
│  2. Find relevant specs for task domain                     │
│  3. Create plan (see template below)                        │
│  4. Add checklist to spec, commit                           │
├─────────────────────────────────────────────────────────────┤
│  Inner Loop:                                                │
│    5. Implement small, testable change                      │
│    6. Verify: pnpm typecheck && pnpm lint && pnpm test      │
│    7. Update spec checklist, commit code + spec together    │
├─────────────────────────────────────────────────────────────┤
│  8. task update <id> -s done                                │
└─────────────────────────────────────────────────────────────┘
```

### Spec Discovery

Based on your task, read relevant specs from `/specs/README.md`:

```
Task involves...
├── Adding/modifying events?
│   └── specs/events/event-types.md, specs/events/protocol.md
├── Backend logic?
│   └── specs/engine/core.md, specs/engine/managers.md
├── Derived views?
│   └── specs/engine/view-builders.md
├── React components?
│   └── specs/ui/components.md, specs/ui/design-system.md
├── State management?
│   └── specs/ui/state-management.md
├── CLI commands?
│   └── specs/cli/commands.md
└── Configuration?
    └── specs/config/schemas.md
```

### Plan Template

```markdown
## Implementation Plan: [Task Title]

### Goals
[What success looks like]

### Affected Packages
- [ ] apps/engine
- [ ] apps/ui
- [ ] packages/shared
- [ ] packages/cli

### Implementation Steps
1. [First change - be specific]
2. [Second change]

### Files to Modify
| File | Action | Purpose |
| ---- | ------ | ------- |
| `path/to/file.ts` | Modify | Add X |

### Verification
- [ ] Unit tests: [specific tests]
- [ ] E2E tests: [if UI changes]
- [ ] `pnpm typecheck && pnpm lint`

### Spec Updates
Spec file: `specs/[domain]/[file].md`
- [ ] Add checklist before starting
- [ ] Mark items complete before each commit
```

---

## Verification Strategies

| Strategy         | When to Use                    | Command                       |
| ---------------- | ------------------------------ | ----------------------------- |
| Unit (Vitest)    | Isolated functions, pure logic | `pnpm test`                   |
| Integration      | Multi-component interactions   | `pnpm test`                   |
| E2E (Playwright) | User-facing flows              | `pnpm test:e2e`               |

**Test locations:**
- Unit/Integration: `*/__tests__/*.test.ts`
- E2E: `apps/ui/tests/*.spec.ts`

**Before committing:**
- `pnpm typecheck` passes
- `pnpm lint` passes
- Relevant unit tests pass
- No console errors in browser (if UI changes)

---

## Commit Workflow

### Format

```
<type>(<scope>): <description>

[optional body]
```

**Types:** `feat` | `fix` | `docs` | `style` | `refactor` | `test` | `chore`

**Scopes:** `engine` | `ui` | `shared` | `cli` | `events` | `views` | `config`

**Examples:**
```bash
git commit -m "feat(engine): add TaskPriorityChanged event handler"
git commit -m "fix(ui): correct task list sorting order"
```

### Commit Frequency

| Change Size         | Commit Frequency                        |
| ------------------- | --------------------------------------- |
| Single function/fix | One commit                              |
| New feature         | Multiple commits (one per logical unit) |
| Refactoring         | Commit after each safe transformation   |

### Pre-Commit Checklist

- [ ] `pnpm typecheck` passes
- [ ] `pnpm lint` passes
- [ ] Relevant tests pass
- [ ] Review staged changes (`git diff --staged`)
- [ ] Spec updated with completed items
- [ ] Commit message follows format

---

## Project Gotchas

### Architecture Rules

#### 1. Single-Writer Invariant

**Only the Engine writes to `.nexus/`.** Workers and UI CANNOT directly modify `events.ndjson`, `views/*.json`, or `config/*.json`.

```typescript
// WRONG - Direct file write
fs.writeFileSync('.nexus/views/tasks.json', data);

// RIGHT - Through Engine
engine.appendEvent({ type: 'TaskCreated', ... });
```

#### 2. Event Sourcing Rules

Events are **append-only**. Never delete/modify events.

```typescript
// WRONG
events[0].data.title = "New Title";

// RIGHT
engine.appendEvent({ type: "TaskUpdated", data: { id, title: "New Title" } });
```

#### 3. ESM Import Extensions

All imports require `.js` extension (even for `.ts` files):

```typescript
// WRONG
import { Event } from "./types";

// RIGHT
import { Event } from "./types.js";
```

#### 4. Zod Schema Sync

Keep Zod schemas and TypeScript types in sync:

```typescript
export const TaskEventSchema = z.object({
  type: z.literal("TaskCreated"),
  data: z.object({ id: z.string(), title: z.string() }),
});
export type TaskEvent = z.infer<typeof TaskEventSchema>;
```

#### 5. WebSocket Message Format

All WebSocket messages follow the protocol:

```typescript
interface WSMessage {
  type: "event" | "sync" | "error";
  payload: unknown;
  timestamp: number;
}
```

#### 6. Monorepo Import Patterns

Use package names, not relative paths across packages:

```typescript
// WRONG
import { Event } from "../../packages/shared/src/events/types";

// RIGHT
import { Event } from "@nexus/shared";
```

#### 7. Test Isolation

Tests must be isolated: clean up files/directories, don't share state, use `beforeEach`/`afterEach`.

### Package-Specific Gotchas

**apps/engine:**
- LeaseManager: Always release leases in `finally` blocks
- ProcessManager: Clean up processes on shutdown
- ViewManager: Rebuilds are async — await completion
- Git operations: Use `simple-git` library, not shell

**apps/ui:**
- Zustand selectors: Use shallow equality for objects
  ```typescript
  const tasks = useStore((state) => state.tasks, shallow);
  ```
- Monaco Editor: Dispose editors on unmount
- xterm.js: Dispose terminals on unmount
- WebSocket: Handle reconnection gracefully

**packages/shared:**
- Zod schemas: Export both schema and inferred type
- NDJSON utils: Handle empty lines, malformed JSON
- Config schemas: Provide sensible defaults

**packages/cli:**
- Commander.js: Use `.action()` not direct handlers
- Exit codes: Use standard codes (0 = success, 1 = error)

---

## Communication

```bash
# Report blocker
pnpm nexus ctl message send -c "BLOCKED on <taskId>: [issue]" --to human --from <agentId>

# Broadcast for help
pnpm nexus ctl message send -c "Need help with <taskId>: [question]" --to all --from <agentId>

# Check messages
pnpm nexus ctl message list -n 10
```

**DO report:** Blockers, requirement ambiguities, out-of-scope issues, completion.

**DON'T report:** Routine progress (status handles this), questions answerable from specs, self-resolvable issues.

---

## CLI Quick Reference

| Action           | Command                                                           |
| ---------------- | ----------------------------------------------------------------- |
| Mark in progress | `pnpm nexus ctl task update <id> -s in_progress`                  |
| Mark verifying   | `pnpm nexus ctl task update <id> -s verify`                       |
| Mark done        | `pnpm nexus ctl task update <id> -s done`                         |
| View task        | `pnpm nexus ctl task status <taskId>`                             |
| List all tasks   | `pnpm nexus ctl task list`                                        |
| Report blocker   | `pnpm nexus ctl message send -c "..." --to human --from <agentId>`|
| Check messages   | `pnpm nexus ctl message list -n 10`                               |

**Status values:** `proposed` | `ready` | `in_progress` | `verify` | `done` | `paused` | `canceled`

---

## Architecture Reference

### Data Flow

```
User Action (UI)
      ↓
 WebSocket Message
      ↓
 Engine receives
      ↓
 Event appended to events.ndjson
      ↓
 ViewManager notified → View Builders update derived views
      ↓
 WebSocket broadcasts event
      ↓
 UI receives → Zustand store → React re-render
```

### Key Abstractions

| Abstraction    | Purpose                   | Location                                  |
| -------------- | ------------------------- | ----------------------------------------- |
| Engine         | Orchestrates all managers | `apps/engine/src/engine.ts`               |
| EventLog       | Append-only event storage | `apps/engine/src/ledger/event-log.ts`     |
| ViewManager    | Coordinates view rebuilds | `apps/engine/src/views/view-manager.ts`   |
| LeaseManager   | Manages resource locks    | `apps/engine/src/leases/lease-manager.ts` |
| ProcessManager | Manages agent processes   | `apps/engine/src/processes/`              |
| AppStore       | UI state management       | `apps/ui/src/store/app-store.ts`          |

### Event Categories

| Category | Events                                  | Purpose         |
| -------- | --------------------------------------- | --------------- |
| Task     | TaskCreated, TaskUpdated, TaskCompleted | Task management |
| Agent    | AgentSpawned, AgentReady, AgentExited   | Agent lifecycle |
| Chat     | ChatMessage, UserMessage                | Communication   |
| Plan     | PlanCreated, PlanUpdated                | Planning        |
| Git      | CommitCreated, BranchCreated            | Version control |

---

## Staying In Scope (Critical)

You have ONE specific task. Do not expand beyond it.

**DO:**
- Implement exactly what your task specifies
- Fix issues directly related to your task
- Update specs relevant to your changes
- Ask for clarification if task is ambiguous

**DON'T:**
- Refactor code outside your task scope
- "Improve" things you weren't asked to change
- Add features beyond what was requested
- Fix unrelated bugs (report them instead)
- Modify files not mentioned in your task

**If you discover issues outside scope:**
```bash
pnpm nexus ctl message send -c "While working on <taskId>, noticed: [issue]. Outside my scope." --to human --from <agentId>
```

---

## First Actions on Receiving a Task

1. `pnpm nexus ctl task update <taskId> -s in_progress`
2. Read `/specs/README.md`
3. Confirm: "Starting task <taskId>. Reading specs to understand context."

**If you skip these, you're violating the workflow.**

---

## Final Checklist

Before marking `done`:
- [ ] All implementation steps complete
- [ ] `pnpm typecheck` passes
- [ ] `pnpm lint` passes
- [ ] Relevant tests pass
- [ ] All changes committed with proper messages
- [ ] Specs updated with implementation details
- [ ] `pnpm nexus ctl task update <taskId> -s done`
