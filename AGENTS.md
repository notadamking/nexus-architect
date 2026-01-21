# AGENTS.md

Comprehensive workflow guide for AI coding agents working on Nexus Architect.

---

## Quick Reference

```bash
# Essential Commands
pnpm dev              # Start Engine + UI
pnpm test             # Run all tests
pnpm typecheck        # Type check all packages
pnpm lint             # Lint all packages
pnpm build            # Build all packages

# Package-specific tests
pnpm --filter @nexus/engine test
pnpm --filter @nexus/shared test
pnpm --filter @nexus/ui test

# E2E tests
pnpm test:e2e
```

---

## Part 1: The Agent Loop

Every agent follows this 7-step repeatable workflow:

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

Create a structured plan before writing code. Use the template below.

Key elements:

- **Goal Statement**: One sentence describing success
- **Affected Packages**: Which parts of the monorepo are touched
- **Implementation Steps**: Ordered list of changes
- **Verification Strategy**: How you'll test each change
- **Commit Plan**: Logical groupings for commits

Copy this template when starting a new task:

```markdown
## Implementation Plan: [Task Title]

### 1. Goals

[Concise bullet points describing what success looks like]

### 2. Non-Goals

[Concise bullet points describing what will not be focused on]

### 3. Affected Packages

- [ ] apps/engine
- [ ] apps/ui
- [ ] packages/shared
- [ ] packages/cli

### 4. Implementation Steps

1. [First change - be specific]
2. [Second change]
3. [Third change]
   ...

### 5. Files to Create/Modify

| File              | Action | Purpose           |
| ----------------- | ------ | ----------------- |
| `path/to/file.ts` | Modify | Add handler for X |
| `path/to/new.ts`  | Create | New utility for Y |

### 6. Dependencies

- Requires: [What must exist first]
- Blocks: [What depends on this]

### 7. Verification Strategy

- [ ] Unit tests: [Specific tests to write/run]
- [ ] Integration tests: [If applicable]
- [ ] E2E tests: [If UI changes]
- [ ] Manual QA: [What to check manually]

### 8. Spec Updates

Spec file: `specs/[domain]/[file].md`

- [ ] Add implementation checklist before starting
- [ ] Mark items complete before each commit
- [ ] Update outdated information

### 9. Commit Plan

1. `feat(scope): first logical change`
2. `feat(scope): second logical change`
3. `test(scope): add tests for feature`
```

### Step 4: Spec Update (Pre-work)

Before starting implementation:

1. Identify the relevant spec file(s) (or create one if needed)
2. Add a checklist to the spec with planned implementation tasks
3. Commit the spec update before beginning implementation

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

Run appropriate tests after each change. See [Part 3: Verification Strategies](#part-3-verification-strategies).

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

## Part 1.5: Spec Maintenance Workflow

Agents must keep specifications in sync with implementation.

### Before Starting Work

1. Identify the relevant spec file (or create one if needed)
2. Add a checklist to the spec with planned implementation tasks
3. Commit the spec update before beginning implementation

### Before Each Commit (During Implementation Loop)

1. Mark completed checklist items as done (`- [x]`)
2. Update any outdated information in the spec
3. Add any new learnings/patterns discovered
4. Keep specs concise - remove obsolete content, consolidate where possible
5. Stage spec changes with `git add -p`
6. Commit spec updates TOGETHER with code changes

### Spec Checklist Format

```markdown
## Implementation Status

- [x] Add TaskPriorityChanged event type
- [x] Create handler in TasksViewBuilder
- [ ] Add unit tests
- [ ] Update protocol documentation
```

### When to Create New Specs

Create a new spec when:

- Adding a major new feature domain
- Implementing a new subsystem
- Creating a new architectural pattern

New specs should be registered in `/specs/README.md`.

### Spec Structure Template

```markdown
# [Feature/Component Name]

## Overview

Brief description of purpose and scope.

## Architecture

How it fits into the larger system.

## API/Interface

Public methods, events, or endpoints.

## Implementation Status

- [ ] Task 1
- [ ] Task 2

## Examples

Usage examples and patterns.

## Related Specs

Links to related documentation.
```

---

## Part 2: Spec Discovery Protocol

### Pattern Search Commands

Find existing implementations before writing new code:

```bash
# Find files by name
find . -name "*.ts" | grep -i "task"

# Search for patterns in code
grep -r "TaskPriority" --include="*.ts" apps/ packages/

# Find event type definitions
grep -r "z.object" packages/shared/src/events/

# Find React components
grep -r "export function" --include="*.tsx" apps/ui/src/components/
```

## Part 3: Verification Strategies

Choose the appropriate verification strategy for your changes:

| Strategy         | When to Use                    | Command                       |
| ---------------- | ------------------------------ | ----------------------------- |
| Unit (Vitest)    | Isolated functions, pure logic | `pnpm test`                   |
| Integration      | Multi-component interactions   | `pnpm test`                   |
| Property-based   | Invariants, edge cases         | `pnpm test` (with fast-check) |
| E2E (Playwright) | User-facing flows              | `pnpm test:e2e`               |
| Manual QA        | Visual, complex interactions   | Claude in Chrome MCP          |

### Unit Tests (Vitest)

**When to use:** Testing isolated functions, pure logic, single components.

**Location:** `*/__tests__/*.test.ts`

**Pattern:**

```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import { MyFunction } from '../my-function.js';

describe('MyFunction', () => {
  beforeEach(() => {
    // Setup
  });

  it('should handle normal case', () => {
    // Arrange
    const input = { ... };

    // Act
    const result = MyFunction(input);

    // Assert
    expect(result).toEqual({ ... });
  });

  it('should handle edge case', () => {
    expect(() => MyFunction(null)).toThrow();
  });
});
```

**Commands:**

```bash
# Run all tests
pnpm test

# Run specific package tests
pnpm --filter @nexus/engine test
pnpm --filter @nexus/shared test

# Run tests in watch mode
pnpm --filter @nexus/engine test -- --watch

# Run specific test file
pnpm --filter @nexus/engine test -- my-function.test.ts
```

### Integration Tests

**When to use:** Testing interactions between multiple components, managers, or services.

**Location:** `*/__tests__/integration/*.test.ts` or alongside unit tests.

**Pattern:**

```typescript
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Engine } from '../engine.js';

describe('Engine Integration', () => {
  let engine: Engine;

  beforeAll(async () => {
    engine = await Engine.create({ ... });
  });

  afterAll(async () => {
    await engine.shutdown();
  });

  it('should process events end-to-end', async () => {
    // Test full event flow
    await engine.appendEvent({ ... });
    const views = await engine.getViews();
    expect(views.tasks).toContainEqual({ ... });
  });
});
```

### Property-Based Tests (fast-check)

**When to use:** Testing invariants that must hold for all inputs, finding edge cases.

**Pattern:**

```typescript
import { describe, it } from "vitest";
import fc from "fast-check";
import { parseEvent } from "../events.js";

describe("Event parsing properties", () => {
  it("should roundtrip any valid event", () => {
    fc.assert(
      fc.property(fc.jsonValue(), (json) => {
        // Property: if it parses, it should serialize back
        const parsed = parseEvent(json);
        if (parsed.success) {
          const reserialized = JSON.stringify(parsed.data);
          expect(parseEvent(JSON.parse(reserialized)).success).toBe(true);
        }
      })
    );
  });
});
```

### E2E Tests (Playwright)

**When to use:** Testing complete user flows through the UI.

**Location:** `apps/ui/tests/*.spec.ts`

**Pattern:**

```typescript
import { test, expect } from "@playwright/test";

test.describe("Task Management", () => {
  test("should create and complete a task", async ({ page }) => {
    await page.goto("/");

    // Create task
    await page.click('[data-testid="new-task"]');
    await page.fill('[data-testid="task-title"]', "Test Task");
    await page.click('[data-testid="submit"]');

    // Verify
    await expect(page.locator('[data-testid="task-list"]')).toContainText(
      "Test Task"
    );
  });
});
```

**Commands:**

```bash
# Run E2E tests
pnpm test:e2e

# Run with UI
pnpm test:e2e -- --ui

# Run specific test
pnpm test:e2e -- task-management.spec.ts
```

### Manual QA (Claude in Chrome)

**When to use:** Visual verification, complex interactions, accessibility testing.

**Process:**

1. Start the dev server: `pnpm dev`
2. Use Claude in Chrome MCP tools to navigate and interact
3. Verify visual appearance and behavior
4. Check console for errors

**MCP Tools for QA:**

```
mcp__claude-in-chrome__navigate     # Navigate to URLs
mcp__claude-in-chrome__read_page    # Read page structure
mcp__claude-in-chrome__computer     # Click, type, screenshot
mcp__claude-in-chrome__find         # Find elements
```

### Verification Checklist

Before committing, verify:

- [ ] `pnpm typecheck` passes
- [ ] `pnpm lint` passes
- [ ] Relevant unit tests pass
- [ ] No console errors in browser (if UI changes)
- [ ] Changes work as expected manually

---

## Part 4: Commit Workflow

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

### Using `git add -p` for Incremental Staging

Stage changes interactively to create focused commits:

```bash
git add -p
```

**Hunk commands:**

- `y` - Stage this hunk
- `n` - Don't stage this hunk
- `s` - Split into smaller hunks
- `e` - Manually edit hunk
- `q` - Quit (don't stage remaining)
- `?` - Help

**Best practices:**

1. Review each hunk carefully
2. Stage related changes together
3. Keep commits focused on single concern
4. Use `s` to split large hunks
5. Use `e` for fine-grained control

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

## Part 5: Project Gotchas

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

## Part 6: Code Style

### TypeScript Patterns

```typescript
// Prefer interfaces for object shapes
interface TaskData {
  id: string;
  title: string;
  status: "pending" | "active" | "done";
}

// Use type for unions/intersections
type TaskEvent = TaskCreated | TaskUpdated | TaskDeleted;

// Explicit return types for public functions
function processTask(task: TaskData): ProcessedTask {
  // ...
}

// Use async/await over .then()
async function fetchTasks(): Promise<Task[]> {
  const response = await fetch("/api/tasks");
  return response.json();
}
```

### React Component Structure

```typescript
// Functional components with explicit props
interface TaskCardProps {
  task: Task;
  onSelect: (id: string) => void;
}

export function TaskCard({ task, onSelect }: TaskCardProps) {
  // Hooks at top
  const [isHovered, setIsHovered] = useState(false);

  // Handlers
  const handleClick = useCallback(() => {
    onSelect(task.id);
  }, [task.id, onSelect]);

  // Render
  return (
    <div onClick={handleClick}>
      {task.title}
    </div>
  );
}
```

### Testing Patterns

```typescript
// Arrange-Act-Assert pattern
it("should update task status", () => {
  // Arrange
  const task = createTask({ status: "pending" });

  // Act
  const updated = updateStatus(task, "active");

  // Assert
  expect(updated.status).toBe("active");
});

// Use test helpers for common setup
const createTask = (overrides?: Partial<Task>): Task => ({
  id: "test-id",
  title: "Test Task",
  status: "pending",
  ...overrides,
});
```

### File Organization

```
src/
├── index.ts              # Public exports
├── types.ts              # TypeScript types
├── constants.ts          # Constants
├── utils/                # Utility functions
│   ├── index.ts
│   └── string-utils.ts
├── components/           # React components (UI only)
│   ├── index.ts
│   └── TaskCard/
│       ├── TaskCard.tsx
│       └── TaskCard.test.tsx
└── __tests__/            # Tests (if not colocated)
    └── integration/
```

---

## Part 7: Architecture Reference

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
