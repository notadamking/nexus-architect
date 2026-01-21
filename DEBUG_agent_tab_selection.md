# Debug: Agent Tab Selection Not Working

## Problem Statement
When clicking an agent in the chat panel, the workspace view opens but the correct agent tab is not always selected.

**Reproduction steps:**
1. Have multiple agents running (e.g., Planner, Claude Code, Codex)
2. Be on a different view (e.g., file view or map view)
3. Click an agent in the chat panel's agent list
4. Observe that workspace opens but wrong tab is selected

## Expected Behavior
- Clicking an agent in the chat panel should:
  1. Switch to workspace view
  2. Select the clicked agent's tab in the workspace

## Actual Behavior
- Issue 1: Clicking the Planner doesn't open the planner tab
- Issue 2: Clicking an agent while on file view opens workspace but selects wrong tab (often the first agent instead of the clicked one)

## Environment
- Date: 2026-01-20
- Relevant files:
  - `apps/ui/src/components/layout/RightSidebar.tsx` (handleSelectAgent)
  - `apps/ui/src/components/layout/CenterStage.tsx` (WorkspaceView)
  - `apps/ui/src/components/chat/ChannelList.tsx` (agent click handlers)
  - `apps/ui/src/store/index.ts` (selectedAgentId, centerView)
- Browser: Chrome

## Key Context

### Relevant Code

**Click Handler (RightSidebar.tsx:297-301)**
```typescript
// Handle agent click - navigate to workspace and select the agent
const handleSelectAgent = (agentId: string) => {
  setSelectedAgentId(agentId);
  setCenterView('workspace');
};
```

**WorkspaceView Rendering (CenterStage.tsx:217)**
```typescript
{view === "workspace" && <WorkspaceView />}
```
WorkspaceView is conditionally rendered - it unmounts when not on workspace view.

**WorkspaceView State (CenterStage.tsx:344-346)**
```typescript
const [selectedTab, setSelectedTab] = useState<"planner" | string | null>(
  null
);
```
Local state initializes to `null` on every mount.

**Sync Effect (CenterStage.tsx:364-380)**
```typescript
useEffect(() => {
  if (!selectedAgentIdFromStore) return;

  // Check if it's the planner
  if (planner?.plannerId === selectedAgentIdFromStore && isPlannerRunning) {
    setSelectedTab("planner");
    return;
  }

  // Check if it's a running agent
  const agent = runningAgents.find((a) => a.agentId === selectedAgentIdFromStore);
  if (agent) {
    setSelectedTab(agent.agentId);
  }
}, [selectedAgentIdFromStore, planner?.plannerId, isPlannerRunning, runningAgents]);
```

**Auto-select Effect (CenterStage.tsx:382-433)**
This effect can override the sync effect if conditions are met (e.g., `selectedTab` is null).

### Data Flow
1. User clicks agent in chat panel
2. `handleSelectAgent(agentId)` is called
3. `setSelectedAgentId(agentId)` updates store
4. `setCenterView('workspace')` updates store
5. CenterStage re-renders, `WorkspaceView` mounts (fresh, selectedTab=null)
6. Both effects run - sync effect and auto-select effect
7. **Problem**: Effects may race or auto-select may override sync

### State Shape
```typescript
// Store state
{
  views: {
    selectedAgentId: string | null,  // Set by handleSelectAgent
    centerView: 'map' | 'workspace' | 'file',  // Set by handleSelectAgent
    agents: AgentView[],  // Running agents
    planner: { running: boolean, plannerId: string | null, ... }
  }
}

// WorkspaceView local state
{
  selectedTab: "planner" | string | null  // Starts as null on mount
}
```

## Root Cause Hypotheses

1. **Race condition between effects** - Both effects run on mount, auto-select effect may run after sync effect and override it because `selectedTab` starts as `null`

2. **Effect dependencies causing re-runs** - The auto-select effect has `selectedTab` as a dependency, so when sync effect sets it, auto-select re-runs and may override

3. **Conditional rendering timing** - WorkspaceView unmounts/remounts, losing the ability to "remember" the selection; the store value might not be read correctly on initial mount

4. **Planner-specific logic issue** - The planner check in sync effect requires `isPlannerRunning` which might not be true at the right time

---

## Attempt Log

### Attempt 1: Previous fix - Added isStoreSelectionValid guard
**Hypothesis**: Auto-select was overriding because it didn't check store
**Changes Made**:
- Added `isStoreSelectionValid()` helper
- Added guard in auto-select effect

**Testing Method**: User testing
**Result**: ❌ Failed - Issues still occur
**Observations**: Both issues persist
**Next Steps**: Add console logging to understand effect execution order

---

### Attempt 2: Add debug logging
**Hypothesis**: Need to understand exact execution order and values
**Changes Made**:
- Add console.log to both effects to trace execution

**Testing Method**: Browser console + Claude in Chrome
**Result**: ✅ Identified root cause
**Observations**:
```
[DEBUG CLICK] handleSelectAgent called with: planner_1768985826450
[DEBUG SYNC] Setting selectedTab to "planner"
[DEBUG AUTO] New agent spawned, selecting: A_a29b4d9429872b8e  <-- BUG!
```
The auto-select effect thinks agents are "new" because `prevAgentIdsRef` is empty on mount.
**Next Steps**: Fix the initialization of prevAgentIdsRef

---

### Attempt 3: Skip "new agent" detection on first render
**Hypothesis**: prevAgentIdsRef starts empty when component mounts, causing all agents to appear "new"
**Changes Made**:
- Added `isFirstRenderRef = useRef(true)` to track first render
- Modified new agent detection to skip on first render:
  ```typescript
  const newAgents = isFirstRenderRef.current
    ? []
    : runningAgents.filter((a) => !prevAgentIds.has(a.agentId));

  prevAgentIdsRef.current = currentAgentIds;
  if (isFirstRenderRef.current) {
    isFirstRenderRef.current = false;
  }
  ```

**Testing Method**: Claude in Chrome
**Result**: ✅ Success
**Observations**:
- Tested clicking Planner from Plan Map → Workspace opens with Planner tab ✅
- Tested clicking Claude Code (1) from Plan Map → Workspace opens with Claude Code (1) tab ✅
- Both issues are now fixed

---

## Solution

**Root Cause**: When `WorkspaceView` remounts after being on a different view (map/file), `prevAgentIdsRef.current` is empty (initialized as `new Set()`). This causes all existing agents to appear "new" to the auto-select effect, which then auto-selects the "newest" agent, overriding the sync effect that correctly set the tab based on the store's `selectedAgentId`.

**Fix**: Added `isFirstRenderRef` to skip new agent detection on the first render of the component. This allows the sync effect to properly set the tab based on the external selection from the chat panel. After the first render, the new agent detection works normally to auto-select genuinely new agents that spawn while already viewing the workspace.

**Key insight**: The sync effect was working correctly - it was setting `selectedTab` to the right value. But then the auto-select effect ran immediately after and overrode it because it thought all agents were "new" (since `prevAgentIdsRef` was empty on mount).

**Related**: This pattern of "skip first render" with refs is common when you need to track changes over time but don't want the initial state to trigger the change-detection logic.

---

## Follow-up Issue: Planner Tab Click in Workspace

### Problem Statement
Clicking the Planner tab in the WorkspaceView appeared not to work - the tab styling changed but the user reported the terminal wasn't switching.

### Investigation

**Attempt 4: Debug Planner tab click**
**Hypothesis**: The Planner tab click handler might not be updating state correctly
**Changes Made**:
- Added debug logging to planner tab click handler
- Added `setSelectedAgentId(planner.plannerId)` to sync store state

**Testing Method**: Claude in Chrome
**Result**: ✅ Fix works, but issue was partially a misunderstanding

**Observations**:
1. The Planner tab click WAS working - `selectedTab` was being set to "planner"
2. The terminal WAS switching - but since both Planner and agent use `claude-code` type, their terminals look very similar
3. The key difference is the greeting message:
   - Agent: "How can I help you today?"
   - Planner: "Hello! I'm ready to help you with your software engineering tasks."
4. The original issue was that clicking Planner tab only set local state, not store state

**Fix Applied**:
```typescript
onClick={() => {
  setSelectedTab("planner");
  // Also update store to ensure sync with chat panel selection
  if (planner?.plannerId) {
    setSelectedAgentId(planner.plannerId);
  }
}}
```

This ensures the Planner tab click:
1. Sets local `selectedTab` to "planner" (controls tab styling and terminal visibility)
2. Sets store `selectedAgentId` to planner ID (keeps store in sync for chat panel)
