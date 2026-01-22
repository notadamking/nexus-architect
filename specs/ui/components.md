# UI Components Specification

The Command Center UI is a React application using Vite, providing a four-region layout for orchestrating multi-agent work.

**Location:** `apps/ui/`

---

## Four-Region Layout

```
┌─────────────────────────────────────────────────────────────────┐
│  LeftPanel (280-560px)   │   CenterStage (flex)   │ RightSidebar │
│                          │                         │   (360px)    │
│  Tabs:                   │  Views:                 │              │
│  • Fleet (agents)        │  • Workspace (terms)    │  Tabs:       │
│  • Files (tree)          │  • File (editor)        │  • Chat      │
│  • Health (stats)        │  • Tasks (kanban)       │  • Tasks     │
│  • VCS (checkpoints)     │  • Knowledge (wiki)     │  • Knowledge │
│                          │                         │              │
├──────────────────────────┴─────────────────────────┴──────────────┤
│  BottomTimeline (collapsible)                                     │
│  Real-time event stream with playhead for time-travel             │
└───────────────────────────────────────────────────────────────────┘
```

---

## AppShell

**Location:** `apps/ui/src/components/layout/AppShell.tsx`

Main layout container that:
- Renders four-region layout
- Shows loading state during hydration
- Displays schema version warnings
- Shows historical view banner in time-travel mode

---

## Left Panel

**Location:** `apps/ui/src/components/layout/LeftPanel.tsx`

Vertical tab strip (72px) + collapsible content area (280-560px resizable).

### Fleet Tab

Manages agents and planner:
- **PlannerSection** — Planner status and controls
- **SpawnAgentModal** — Create new agents
- **Agent cards** — List of running agents

### Files Tab

- **FileTree** — Recursive file browser
- Click to open file in CenterStage editor

### Health Tab

- **HealthPanel** — Engine stats and system health metrics

### VCS Tab

- **VCSPanel** — Version Control panel with:
  - Checkpoint history list (sorted newest first)
  - Create checkpoint button for manual checkpoints
  - Reason icons (manual, task complete, green build, auto)
  - Commit hash display with copy-to-clipboard
  - Time travel button to view historical state
  - Support for `CheckpointCreated` events

---

## Center Stage

**Location:** `apps/ui/src/components/layout/CenterStage.tsx`

Main content area with tab switching.

### Views

| View | Component | Description |
|------|-----------|-------------|
| Workspace | `WorkspaceView` | Agent terminal tabs |
| File | `FileViewerView` | Monaco code editor |
| Tasks | `TasksView` | Kanban or table view |
| Knowledge | `KnowledgeView` | Hierarchical wiki editor |

### Multi-Tab File Editor

- Supports 5-8 open file tabs
- Dirty tracking with visual indicator
- Tab closure prompts for unsaved changes
- Format-on-save with LSP diagnostics

---

## Right Sidebar

**Location:** `apps/ui/src/components/layout/RightSidebar.tsx`

Fixed 360px width with tabs.

### Chat Tab

- **DiscussionPanel** — Message list and input
- **ChannelList** — Channel switcher with unread badges
- **MentionAutocomplete** — @mention dropdown

### Tasks Tab

- **TaskBoard** — Kanban columns (Proposed, In Progress, Verify, Done)
- **TaskCard** — Individual task cards
- Drag-and-drop status changes

### Knowledge Tab

- **KnowledgePanel** — Quick add and search

---

## Bottom Timeline

**Location:** `apps/ui/src/components/timeline/EventTimeline.tsx`

Collapsible event timeline for time-travel debugging.

### Components

| Component | Description |
|-----------|-------------|
| `TimelineHeader` | Time ruler |
| `TimelineTrack` | Per-actor event track |
| `Playhead` | Seekable position marker |
| `EventBlock` | Individual event visualization |
| `TimelineControls` | Zoom, pan, live mode |
| `EventDetailPopover` | Event details on click |

### Features

- Per-track visualization (System, Human, Agents)
- Zoom/pan controls (Ctrl+scroll, Shift+scroll)
- Live mode (playhead at right edge)
- Collapsible tracks
- Historical view mode blocks commands

---

## Key Components

### AgentTerminal

**Location:** `apps/ui/src/components/agents/AgentTerminal.tsx`

xterm.js terminal with PTY streaming.

- Full duplex I/O via WebSocket
- Buffer replay on attach
- 10k line scrollback
- Responsive sizing with FitAddon
- GitHub dark theme

### CodeEditor

**Location:** `apps/ui/src/components/editor/CodeEditor.tsx`

Monaco editor with:
- LSP diagnostics overlay
- Format-on-save (Prettier/Ruff)
- Keyboard shortcuts
- Syntax highlighting

### TaskBoard

**Location:** `apps/ui/src/components/taskboard/TaskBoard.tsx`

Kanban board with:
- Drag-and-drop between columns
- Task creation modal
- Task detail modal
- Priority indicators

### DiscussionPanel

**Location:** `apps/ui/src/components/discussion/DiscussionPanel.tsx`

Chat interface with:
- @mention parsing and autocomplete
- Channel support (#all, #blockers, etc.)
- Unread count badges
- Two-phase sending (chat:post + pty:input)

### KnowledgeView

**Location:** `apps/ui/src/components/knowledge/KnowledgeView.tsx`

Two-column wiki editor:
- **KnowledgeSidebar** — Hierarchical tree navigation
- **KnowledgeEditor** — Markdown editor with wikilinks

---

## Component Directories

| Directory | Contents |
|-----------|----------|
| `components/layout/` | AppShell, panels, regions |
| `components/agents/` | AgentTerminal, AgentCard, SpawnAgentModal |
| `components/chat/` | ChannelList, MentionAutocomplete |
| `components/discussion/` | DiscussionPanel, MessageList, MessageInput |
| `components/tasks/` | TasksView, TasksKanbanView, TasksTableView |
| `components/taskboard/` | TaskBoard, TaskColumn, TaskCard |
| `components/knowledge/` | KnowledgeView, KnowledgeEditor, KnowledgeSidebar |
| `components/timeline/` | EventTimeline, TimelineTrack, Playhead |
| `components/editor/` | CodeEditor |
| `components/filetree/` | FileTree |
| `components/common/` | ConfirmDialog, Tooltip |

---

## Hooks

| Hook | Location | Purpose |
|------|----------|---------|
| `useWebSocket` | `hooks/useWebSocket.ts` | WebSocket lifecycle |
| `useHydration` | `hooks/useHydration.ts` | Initial state load |

---

## Source Files

| File | Description |
|------|-------------|
| `apps/ui/src/App.tsx` | Entry point |
| `apps/ui/src/components/layout/AppShell.tsx` | Main layout |
| `apps/ui/src/components/agents/AgentTerminal.tsx` | Terminal |
| `apps/ui/src/components/editor/CodeEditor.tsx` | Monaco editor |
| `apps/ui/src/components/timeline/EventTimeline.tsx` | Timeline |
