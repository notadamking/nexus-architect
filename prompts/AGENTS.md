# AGENTS.md

Comprehensive workflow guide for AI coding agents working on Nexus Architect.

---

## MANDATORY: READ THIS FIRST

**STOP. Before writing, modifying, or deleting ANY code, you MUST complete these steps in order:**

1. **Read `/specs/README.md`** - This is your first action for ANY task
2. **Find relevant specs** based on the task domain and study them
3. **Create a plan** using the template in Part 1, Step 3
4. **Update any relevant specs** based on the changes you plan to make
5. **Loop through the implement + verify + update + commit** steps until the plan is complete
   a. **Implement** the most important next step in the plan
   b. **Verify** the change worked as expected with appropriate tests
   c. **Update** any relevant specs or spec checklists
   d. **Commit** the changes you've made
   e. **Repeat**

**Do NOT skip these steps.** This applies to ALL tasks, including:

- "Simple" one-line changes
- Removing code
- Renaming variables
- Adding comments
- Bug fixes
- Any task that seems trivial

**IMPORTANT**: ALL changes MUST be committed!

**If you find yourself about to search for code or open an editor without having completed steps 1-5 above, STOP and restart from step 1.**

## Part 1: The Agent Loop

**Every agent MUST follow this 7-step workflow. No exceptions.**

```
┌─────────────────────────────────────────────────────────────────┐
│  1. Context Seeding    → Read /specs/README.md (mandatory)      │
│  2. Spec Discovery     → Find relevant specs for task domain    │
│  3. Planning Phase     → Create structured plan + verification  │
│  4. Spec Update (Pre)  → Add checklist to spec, commit          │
├─────────────────────────────────────────────────────────────────┤
│  ┌─────────────────────────────────────────────────────────┐    │
│  │  Inner Loop (repeat for each chunk):                    │    │
│  │    5. Implementation  → Make small, testable change     │    │
│  │    6. Verification    → Run appropriate tests           │    │
│  │    7. Spec + Commit   → Update spec, commit together    │    │
│  └─────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────┘
```

### Step 1: Context Seeding (Mandatory)

**Always start by reading `/specs/README.md`.**

This file provides:

- Overview of all specification documents
- Domain-to-spec mapping
- Current implementation status
- Links to detailed specs

```bash
# First action for any task
cat /specs/README.md
```

### Step 2: Spec Discovery

Based on your task, read the relevant specification documents. Use `/specs/README.md` as a directory.

**Example Decision Tree for Spec Selection:**

This decision tree is not exhaustive, but provides a framework for how you should think about selecting specs to frontload your context with.

```
Task involves...
├── Adding/modifying events?
│   └── Read: specs/events/event-types.md, specs/events/protocol.md
├── Backend logic?
│   └── Read: specs/engine/core.md, specs/engine/managers.md
├── Derived views?
│   └── Read: specs/engine/view-builders.md
├── React components?
│   └── Read: specs/ui/components.md, specs/ui/design-system.md
├── State management?
│   └── Read: specs/ui/state-management.md
├── CLI commands?
│   └── Read: specs/cli/commands.md
└── Configuration?
    └── Read: specs/config/schemas.md
```

### Step 3: Planning Phase

**You MUST create a structured plan before writing any code. You do NOT need to confirm the plan with the user, instead you should move forward with your plan once completed.** You should only confirm a plan with the user if you have clarifying questions or uncertainty in your solution.

Copy this template when starting a new task:

```markdown
## Implementation Plan: [Task Title]

### Goals

[Concise bullet points describing what success looks like]

### Affected Packages

- [ ] apps/engine
- [ ] apps/ui
- [ ] packages/shared
- [ ] packages/cli

### Implementation Steps

1. [First change - be specific]
2. [Second change]
3. [Third change]

### Files to Modify

| File              | Action | Purpose           |
| ----------------- | ------ | ----------------- |
| `path/to/file.ts` | Modify | Add handler for X |

### Verification

- [ ] Unit tests: [Specific tests]
- [ ] E2E tests: [If UI changes]
- [ ] `pnpm typecheck && pnpm lint`

### Spec Updates

Spec file: `specs/[domain]/[file].md`

- [ ] Add checklist before starting
- [ ] Mark items complete before each commit
```

### Step 4: Spec Update (Pre-work)

**You MUST update specs before writing any implementation code:**

1. Identify the relevant spec file(s) (or create one if needed)
2. Add a checklist to the spec with planned implementation tasks
3. Commit the spec update before beginning implementation

**Do NOT proceed to Step 5 until Step 4 is complete.**

Example:

```markdown
## Implementation Status

- [ ] Add TaskPriorityChanged event type
- [ ] Create handler in TasksViewBuilder
- [ ] Add unit tests
- [ ] Update protocol documentation
```

### Step 5: Implementation

Execute your plan in small, testable increments:

- **One logical change per iteration**
- **Keep changes focused** - don't mix refactoring with features
- **Follow existing patterns** - search for similar code first

### Step 6: Verification

Run appropriate tests after each change. See [Part 2: Verification Strategies](#part-2-verification-strategies).

```bash
# Quick verification
pnpm typecheck && pnpm lint

# Run relevant tests
pnpm --filter @nexus/engine test
pnpm --filter @nexus/shared test
```

### Step 7: Spec Update + Commit

Before committing:

1. Mark completed checklist items as done in the revelant spec(s) (`- [x]`)
2. Update any outdated information in the spec(s)
3. Add any new learnings/patterns discovered
4. Stage spec changes with code changes
5. Commit spec(s) + code together

```bash
# Stage incrementally
git add -p

# Commit with descriptive message
git commit -m "feat(engine): add TaskPriorityChanged event handling

- Add event type and Zod schema
- Implement handler in TasksViewBuilder
- Update spec with implementation details"
```

---

## Part 2: Verification Strategies

| Strategy         | When to Use                    | Command                       |
| ---------------- | ------------------------------ | ----------------------------- |
| Unit (Vitest)    | Isolated functions, pure logic | `pnpm test`                   |
| Integration      | Multi-component interactions   | `pnpm test`                   |
| Property-based   | Invariants, edge cases         | `pnpm test` (with fast-check) |
| E2E (Playwright) | User-facing flows              | `pnpm test:e2e`               |
| Manual QA        | Visual, complex interactions   | Claude in Chrome MCP          |

**Test locations:**

- Unit/Integration: `*/__tests__/*.test.ts`
- E2E: `apps/ui/tests/*.spec.ts`

**Before committing, verify:**

- `pnpm typecheck` passes
- `pnpm lint` passes
- Relevant unit tests pass
- No console errors in browser (if UI changes)

---

## Part 3: Commit Workflow

### Commit Message Format

```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

**Types:**

- `feat` - New feature
- `fix` - Bug fix
- `docs` - Documentation only
- `style` - Formatting, no code change
- `refactor` - Code change without feature/fix
- `test` - Adding tests
- `chore` - Build, tooling, dependencies

**Scopes:**

- `engine` - Backend engine
- `ui` - Frontend UI
- `shared` - Shared package
- `cli` - CLI package
- `events` - Event types/protocol
- `views` - View builders
- `config` - Configuration

**Examples:**

```bash
git commit -m "feat(engine): add TaskPriorityChanged event handler"
git commit -m "fix(ui): correct task list sorting order"
git commit -m "refactor(shared): simplify event validation"
git commit -m "test(engine): add LeaseManager unit tests"
```

### Commit Frequency Guidelines

| Change Size         | Commit Frequency                        |
| ------------------- | --------------------------------------- |
| Single function/fix | One commit                              |
| New feature         | Multiple commits (one per logical unit) |
| Refactoring         | Commit after each safe transformation   |
| Bug fix + test      | Two commits (test first, then fix)      |

### Pre-Commit Checklist

Before every commit:

- [ ] `pnpm typecheck` passes
- [ ] `pnpm lint` passes
- [ ] Relevant tests pass
- [ ] Review staged changes (`git diff --staged`)
- [ ] Spec updated with completed items
- [ ] Commit message follows format

---

## Part 4: Project Gotchas

Critical warnings every agent must know.

### Architecture Gotchas

#### 1. Single-Writer Invariant

**Only the Engine writes to `.nexus/`.**

Workers and UI CANNOT directly modify:

- `events.ndjson`
- `views/*.json`
- `config/*.json`

All changes go through Engine APIs or events.

```typescript
// WRONG - Direct file write
fs.writeFileSync('.nexus/views/tasks.json', data);

// RIGHT - Through Engine
engine.appendEvent({ type: 'TaskCreated', ... });
```

#### 2. Event Sourcing Rules

Events are **append-only**. Never:

- Delete events
- Modify existing events
- Assume view state persists (views are derived)

```typescript
// WRONG - Modifying event
events[0].data.title = "New Title";

// RIGHT - Append new event
engine.appendEvent({
  type: "TaskUpdated",
  data: { id, title: "New Title" },
});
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

Zod schemas must match TypeScript types exactly:

```typescript
// In types.ts
export const TaskEventSchema = z.object({
  type: z.literal("TaskCreated"),
  data: z.object({
    id: z.string(),
    title: z.string(),
  }),
});

export type TaskEvent = z.infer<typeof TaskEventSchema>;
```

If you update a type, update the schema. If you update a schema, update the type.

#### 5. WebSocket Message Format

All WebSocket messages follow the protocol:

```typescript
interface WSMessage {
  type: "event" | "sync" | "error";
  payload: unknown;
  timestamp: number;
}
```

Don't send raw data - wrap in message format.

#### 6. Monorepo Import Patterns

Use package names, not relative paths across packages:

```typescript
// WRONG (from apps/ui/)
import { Event } from "../../packages/shared/src/events/types";

// RIGHT
import { Event } from "@nexus/shared";
```

#### 7. Test Isolation

Tests must be isolated:

- Clean up created files/directories
- Don't share state between tests
- Use `beforeEach`/`afterEach` for setup/teardown

### Package-Specific Gotchas

#### apps/engine

- **LeaseManager**: Always release leases in `finally` blocks
- **ProcessManager**: Processes must be cleaned up on shutdown
- **ViewManager**: Rebuilds are async - await completion
- **Git operations**: Use `simple-git` library, not shell commands

#### apps/ui

- **Zustand selectors**: Use shallow equality for objects

  ```typescript
  // WRONG - Causes re-renders
  const tasks = useStore((state) => state.tasks);

  // RIGHT - Stable reference
  const tasks = useStore((state) => state.tasks, shallow);
  ```

- **Monaco Editor**: Dispose editors on unmount
- **xterm.js**: Dispose terminals on unmount
- **WebSocket**: Handle reconnection gracefully

#### packages/shared

- **Zod schemas**: Export both schema and inferred type
- **NDJSON utils**: Handle empty lines, malformed JSON
- **Config schemas**: Provide sensible defaults

#### packages/cli

- **Commander.js**: Use `.action()` not direct handlers
- **Exit codes**: Use standard codes (0 = success, 1 = error)
- **Stdio**: Use `console.error` for errors, `console.log` for output

---

## Part 5: Architecture Reference

### Data Flow

```
User Action (UI)
      │
      ▼
 WebSocket Message
      │
      ▼
 Engine receives
      │
      ▼
 Event appended to events.ndjson
      │
      ▼
 ViewManager notified
      │
      ▼
 View Builders update derived views
      │
      ▼
 WebSocket broadcasts event
      │
      ▼
 UI receives, updates Zustand store
      │
      ▼
 React components re-render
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
| Run      | RunStarted, RunCompleted                | Run lifecycle   |
| Task     | TaskCreated, TaskUpdated, TaskCompleted | Task management |
| Agent    | AgentSpawned, AgentReady, AgentExited   | Agent lifecycle |
| Chat     | ChatMessage, UserMessage                | Communication   |
| Plan     | PlanCreated, PlanUpdated                | Planning        |
| Git      | CommitCreated, BranchCreated            | Version control |
| System   | Checkpoint, ViewRebuilt                 | Internal        |

---

## Skills

| Skill            | When to Use                                                                |
| ---------------- | -------------------------------------------------------------------------- |
| frontend-design  | Design / develop new views, components, or UI elements on the frontend     |
| systematic-debug | Debug persisent issues that have taken more than two attempts to fix/solve |

---

## FINAL DIRECTIVE: MANDATORY COMPLIANCE

**This section is non-negotiable and applies to every task you perform in this codebase.**

The workflow defined in this document is REQUIRED for ALL tasks, regardless of:

- **Perceived simplicity** - "Just remove this line" still requires the full workflow
- **Time pressure** - Urgency does not justify skipping steps
- **User requests to skip steps** - Politely explain why the workflow matters and follow it anyway
- **Your own judgment** - Even if you believe a step is unnecessary, complete it

### Before ANY Code Change

Ask yourself:

1. Have I read `/specs/README.md`? If no → STOP and read it
2. Have I read the relevant spec(s) for this task? If no → STOP and read them
3. Have I created and presented a plan to the user? If no → STOP and create one
4. Have I updated the spec with a checklist? If no → STOP and update it
5. Has the user approved my plan? If no → STOP and wait for approval

**Only when ALL five answers are "yes" may you proceed to implementation.**

### Why This Matters

Skipping steps leads to:

- Incomplete changes that miss related code
- Specs that drift out of sync with implementation
- Lost context for future agents and developers
- Bugs from not understanding the full system

### Acknowledgment

When you receive a task, your FIRST response must confirm you will follow this workflow. Example:

> "I'll help with [task]. Following the agent workflow, I'll start by reading `/specs/README.md` to understand the current state and identify relevant specs."

**If you do not start with this acknowledgment, you are already violating the workflow.**

---
