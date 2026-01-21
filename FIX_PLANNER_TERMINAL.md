# Fix Planner Terminal Issue

## Problem
When the planner is started, the planner tab appears and gets focused, but no terminal is displayed.

## Root Cause Discovery (via browser testing)

### Test Results:
1. Planner section IS visible in Fleet panel (with dropdown and Start button)
2. When clicking Start, planner tab DOES appear
3. Terminal area is rendered but EMPTY (black box, no content)
4. Console error: **"Error: Planner is already running"** when trying to start
5. After page reload, UI shows planner as NOT running, but backend still has it running

### Key Finding:
**State Synchronization Issue** - The `ViewsSnapshot` interface used for hydration does NOT include planner state! When the page reloads:
- Backend still has planner running
- UI state resets to `planner: null`
- No PlannerSpawned event is replayed to restore state
- Result: UI shows "Start" but backend says "already running"

### Why Terminal is Empty:
When planner WAS showing (before state sync issue):
- Terminal container exists in DOM
- `textbox "Terminal input"` is present
- But NO terminal output is displayed
- This suggests the PTY connection isn't established properly with the planner's ID

## Solution Required

### Fix 1: Hydration must include planner state
The `ViewsSnapshot` in `packages/shared/src/protocol/types.ts` needs to include:
```typescript
planner: PlannerView | null;
```

And the engine must populate this during hydration.

### Fix 2: Verify PTY attachment works for planner
The AgentTerminal uses `agent.agentId` for PTY communication. For planner, we're using `planner.plannerId`. Need to verify this ID matches what the engine expects.

## Attempts

### Attempt 1: Changed plannerAsAgent condition
- Changed from `isPlannerRunning && planner?.plannerId` to `isPlannerRunning && planner`
- Added fallback ID
- Result: Doesn't help if planner state isn't hydrated

## Solution Implemented

### Fix 1: Added PlannerView interface and included in ViewsSnapshot
**File:** `packages/shared/src/protocol/types.ts`

Added:
```typescript
export interface PlannerView {
  running: boolean;
  plannerId: string | null;
  plannerType: PlannerType | null;
  startedAt: string | null;
  pid: number | null;
}
```

And added to ViewsSnapshot:
```typescript
export interface ViewsSnapshot {
  // ... existing fields
  planner: PlannerView | null;
}
```

### Fix 2: Engine includes planner in hydration
**File:** `apps/engine/src/engine.ts`

Updated `getViews()` to include planner status:
```typescript
async getViews() {
  const snapshot = await this.viewManager.getSnapshot();
  const plannerStatus = this.plannerManager?.getStatus() ?? null;
  return {
    ...snapshot,
    planner: plannerStatus,
  };
}
```

### Fix 3: UI Store uses incoming planner state
**File:** `apps/ui/src/store/index.ts`

Fixed `setViews` to use incoming planner state:
```typescript
planner: views.planner ?? s.views.planner,  // Was: planner: s.views.planner
```

### Fix 4: WebSocket PTY handlers support planner
**File:** `apps/engine/src/server/websocket.ts`

The PTY handlers (attach, input, resize) only supported agents, not the planner. Updated:

1. Added PTY output handler registration for planner:
```typescript
const plannerManager = engine.getPlannerManager();
if (plannerManager) {
  plannerManager.on('pty:output', ptyOutputHandler);
}
```

2. Updated `handlePtyAttach` to check for planner ID and handle planner attachment
3. Updated `handlePtyInput` to route input to planner when appropriate
4. Updated `handlePtyResize` to resize planner PTY when appropriate
5. Added cleanup for planner PTY handler on socket close/error

## Result
**FIXED!** The planner terminal now displays correctly. After reloading the page, the planner state is properly hydrated from the server, and PTY output is streamed to the UI.

### Verification
- Planner section shows running state with "claude-code" pill and "Stop" button
- Planner tab appears in Workspace view when planner is running
- Terminal shows Claude Code output including:
  - Shell prompt and `claude .` command
  - Claude Code banner (v2.1.9, Opus 4.5)
  - Interactive prompts and responses
  - Status messages like "Brewing... (ctrl+c to interrupt)"
