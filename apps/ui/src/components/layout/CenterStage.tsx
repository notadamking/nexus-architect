import { useState, useCallback, useEffect, useRef } from "react";
import { useStore, OpenFile, CenterView } from "../../store";
import { AgentTerminal } from "../agents/AgentTerminal";
import { ConfirmDialog } from "../common/ConfirmDialog";
import { Tooltip } from "../common/Tooltip";
import { CodeEditor, Diagnostic } from "../editor/CodeEditor";
import { TasksView } from "../tasks/TasksView";
import { KnowledgeView } from "../knowledge/KnowledgeView";
import {
  Terminal,
  Map,
  X,
  FileCode2,
  FileJson,
  FileText,
  Palette,
  File,
  Loader2,
  Wand2,
  Copy,
  Check,
  ToggleLeft,
  ToggleRight,
  ListTodo,
  BookOpen,
} from "lucide-react";

// Keyboard shortcut mapping: Cmd/Ctrl + number -> view
const VIEW_SHORTCUTS: Record<string, CenterView> = {
  '1': 'map',
  '2': 'workspace',
  '3': 'tasks',
  '4': 'knowledge',
};

export function CenterStage() {
  const agents = useStore((s) => s.views.agents);
  const openFiles = useStore((s) => s.views.openFiles);
  const activeFilePath = useStore((s) => s.views.activeFilePath);
  const openFile = useStore((s) => s.views.openFile);
  const closeFileTab = useStore((s) => s.closeFileTab);
  const setActiveFile = useStore((s) => s.setActiveFile);
  const sendCommand = useStore((s) => s.sendCommand);
  const updateOpenFile = useStore((s) => s.updateOpenFile);
  const leftPanelTab = useStore((s) => s.views.leftPanelTab);
  const leftPanelCollapsed = useStore((s) => s.views.leftPanelCollapsed);
  const view = useStore((s) => s.views.centerView);
  const setView = useStore((s) => s.setCenterView);
  const [unsavedCloseConfirm, setUnsavedCloseConfirm] = useState<{
    isOpen: boolean;
    path: string;
    name: string;
  }>({ isOpen: false, path: "", name: "" });

  const runningAgents = agents.filter((a) => a.status === "running");

  // Track if this is the initial render to avoid overriding persisted state
  const initialRenderRef = useRef(true);
  const prevOpenFilesCountRef = useRef(openFiles.length);

  // Mark initial render as done after first effect cycle
  useEffect(() => {
    // Wait a tick to let hydration-triggered changes settle
    const timeout = setTimeout(() => {
      initialRenderRef.current = false;
      prevOpenFilesCountRef.current = openFiles.length;
    }, 100);
    return () => clearTimeout(timeout);
  }, []);

  // Keyboard shortcuts for view switching (Cmd/Ctrl + 1-4)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only respond to Cmd (Mac) or Ctrl (Windows/Linux) + number
      const isMod = e.metaKey || e.ctrlKey;
      if (!isMod) return;

      // Don't intercept if user is typing in an input/textarea
      const target = e.target as HTMLElement;
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable
      ) {
        return;
      }

      const targetView = VIEW_SHORTCUTS[e.key];
      if (targetView) {
        e.preventDefault();
        setView(targetView);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setView]);

  // Auto-switch to Workspace when fleet panel is opened (skip on initial load)
  useEffect(() => {
    if (initialRenderRef.current) return;
    if (leftPanelTab === "fleet" && !leftPanelCollapsed) {
      setView("workspace");
    }
  }, [leftPanelTab, leftPanelCollapsed, setView]);

  // Auto-switch to file view when NEW files are opened (skip on initial load/restore)
  useEffect(() => {
    if (initialRenderRef.current) return;
    // Only switch if files were added (not on initial load from config)
    if (openFiles.length > prevOpenFilesCountRef.current) {
      setView("file");
    }
    prevOpenFilesCountRef.current = openFiles.length;
  }, [openFiles.length, setView]);

  const handleCloseFileTab = (path: string) => {
    const file = openFiles.find((f) => f.path === path);
    if (file?.isDirty) {
      setUnsavedCloseConfirm({ isOpen: true, path, name: file.name });
      return;
    }
    closeFileTab(path);
    if (openFiles.length <= 1) {
      setView("workspace");
    }
  };

  const handleConfirmUnsavedClose = () => {
    const { path } = unsavedCloseConfirm;
    setUnsavedCloseConfirm({ isOpen: false, path: "", name: "" });
    closeFileTab(path);
    if (openFiles.length <= 1) {
      setView("workspace");
    }
  };

  const handleCancelUnsavedClose = () => {
    setUnsavedCloseConfirm({ isOpen: false, path: "", name: "" });
  };

  const handleSaveAndClose = async () => {
    const { path } = unsavedCloseConfirm;
    const file = openFiles.find((f) => f.path === path);
    if (file) {
      try {
        await sendCommand({
          type: "files:write",
          path: file.path,
          content: file.content,
        });
        updateOpenFile(file.path, {
          originalContent: file.content,
          isDirty: false,
        });
      } catch (err) {
        console.error("Failed to save file:", err);
      }
    }
    setUnsavedCloseConfirm({ isOpen: false, path: "", name: "" });
    closeFileTab(path);
    if (openFiles.length <= 1) {
      setView("workspace");
    }
  };

  const handleTabClick = (path: string) => {
    setActiveFile(path);
    setView("file");
  };

  const getFileIcon = (name: string) => {
    if (name.endsWith(".ts") || name.endsWith(".tsx"))
      return <FileCode2 size={14} className="text-cyan" />;
    if (name.endsWith(".js") || name.endsWith(".jsx"))
      return <FileCode2 size={14} className="text-amber" />;
    if (name.endsWith(".json"))
      return <FileJson size={14} className="text-amber" />;
    if (name.endsWith(".css"))
      return <Palette size={14} className="text-violet" />;
    return <FileText size={14} className="text-text-tertiary" />;
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-bg-primary relative">
      {/* ═══ Tab Bar ═══ */}
      <div className="flex items-center h-[56px] px-5 border-b border-border-subtle bg-bg-secondary/60 backdrop-blur-sm shrink-0 z-10">
        <div className="flex items-center gap-2 overflow-x-auto flex-1 min-w-0 scrollbar-thin scrollbar-thumb-border-subtle scrollbar-track-transparent py-2">
          {/* Plan Map Tab */}
          <Tooltip content="Plan Map (⌘1)" position="bottom">
            <button
              className={`flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 shrink-0 whitespace-nowrap ${
                view === "map"
                  ? "bg-accent text-bg-base shadow-sm shadow-accent/30"
                  : "text-text-secondary hover:text-text-primary hover:bg-bg-tertiary"
              }`}
              onClick={() => setView("map")}
            >
              <Map size={16} />
              <span>Plan Map</span>
            </button>
          </Tooltip>

          {/* Workspace Tab */}
          <Tooltip content="Workspace (⌘2)" position="bottom">
            <button
              className={`flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 shrink-0 whitespace-nowrap ${
                view === "workspace"
                  ? "bg-accent text-bg-base shadow-sm shadow-accent/30"
                  : "text-text-secondary hover:text-text-primary hover:bg-bg-tertiary"
              }`}
              onClick={() => setView("workspace")}
            >
              <Terminal size={16} />
              <span>Workspace</span>
              {runningAgents.length > 0 && (
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    view === "workspace"
                      ? "bg-white/25 text-white"
                      : "bg-emerald/15 text-emerald"
                  }`}
                >
                  {runningAgents.length}
                </span>
              )}
            </button>
          </Tooltip>

          {/* Tasks Tab */}
          <Tooltip content="Tasks (⌘3)" position="bottom">
            <button
              className={`flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 shrink-0 whitespace-nowrap ${
                view === "tasks"
                  ? "bg-accent text-bg-base shadow-sm shadow-accent/30"
                  : "text-text-secondary hover:text-text-primary hover:bg-bg-tertiary"
              }`}
              onClick={() => setView("tasks")}
            >
              <ListTodo size={16} />
              <span>Tasks</span>
            </button>
          </Tooltip>

          {/* Knowledge Tab */}
          <Tooltip content="Knowledge (⌘4)" position="bottom">
            <button
              className={`flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 shrink-0 whitespace-nowrap ${
                view === "knowledge"
                  ? "bg-accent text-bg-base shadow-sm shadow-accent/30"
                  : "text-text-secondary hover:text-text-primary hover:bg-bg-tertiary"
              }`}
              onClick={() => setView("knowledge")}
            >
              <BookOpen size={16} />
              <span>Knowledge</span>
            </button>
          </Tooltip>

          {/* Separator */}
          {openFiles.length > 0 && (
            <div className="w-px h-6 bg-border mx-2 shrink-0" />
          )}

          {/* File Tabs */}
          {openFiles.map((file) => {
            const isActive = view === "file" && activeFilePath === file.path;
            return (
              <div
                key={file.path}
                className={`group flex items-center gap-2.5 pl-4 pr-2.5 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 shrink-0 whitespace-nowrap max-w-[220px] cursor-pointer ${
                  isActive
                    ? "bg-bg-tertiary text-text-primary border border-border-subtle"
                    : "text-text-secondary hover:text-text-primary hover:bg-bg-tertiary/50"
                }`}
                onClick={() => handleTabClick(file.path)}
              >
                {getFileIcon(file.name)}
                <span className="flex items-center gap-2 flex-1 overflow-hidden text-ellipsis">
                  {file.isDirty && (
                    <span className="w-2 h-2 rounded-full bg-amber shrink-0" />
                  )}
                  <span className="truncate">{file.name}</span>
                </span>
                <button
                  className={`flex items-center justify-center w-6 h-6 rounded-lg ml-1 hover:bg-bg-hover transition-all duration-150 ${
                    isActive
                      ? "visible opacity-100"
                      : "invisible opacity-0 group-hover:visible group-hover:opacity-100"
                  }`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCloseFileTab(file.path);
                  }}
                >
                  <X
                    size={14}
                    className={`shrink-0 ${isActive ? "text-text-secondary hover:text-text-primary" : "text-text-muted hover:text-text-primary"}`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* ═══ Content Area ═══ */}
      <div className="flex-1 overflow-auto p-5">
        {view === "map" && <PlanMapView />}
        {view === "workspace" && <WorkspaceView />}
        {view === "tasks" && <TasksView />}
        {view === "knowledge" && <KnowledgeView />}
        {view === "file" && openFile && (
          <FileViewerView
            file={openFile}
            onClose={() => handleCloseFileTab(openFile.path)}
          />
        )}
      </div>

      <ConfirmDialog
        isOpen={unsavedCloseConfirm.isOpen}
        title="Unsaved Changes"
        message={`"${unsavedCloseConfirm.name}" has unsaved changes. Are you sure you want to close it? Your changes will be lost.`}
        confirmLabel="Save"
        cancelLabel="Cancel"
        variant="warning"
        onConfirm={handleSaveAndClose}
        onCancel={handleCancelUnsavedClose}
        secondaryAction={{
          label: "Continue Without Saving",
          onClick: handleConfirmUnsavedClose,
        }}
      />
    </div>
  );
}

function PlanMapView() {
  const tasks = useStore((s) => s.views.tasks);

  const statusConfig: Record<
    string,
    { border: string; bg: string; badge: string; label: string }
  > = {
    proposed: {
      border: "border-l-text-muted",
      bg: "bg-bg-tertiary/60",
      badge: "bg-bg-elevated text-text-muted",
      label: "Proposed",
    },
    ready: {
      border: "border-l-info",
      bg: "bg-info/5",
      badge: "bg-info/15 text-info",
      label: "Ready",
    },
    in_progress: {
      border: "border-l-accent",
      bg: "bg-accent/5",
      badge: "bg-accent/15 text-accent",
      label: "In Progress",
    },
    verify: {
      border: "border-l-amber",
      bg: "bg-amber/5",
      badge: "bg-amber/15 text-amber",
      label: "Verify",
    },
    done: {
      border: "border-l-emerald",
      bg: "bg-emerald/5",
      badge: "bg-emerald/15 text-emerald",
      label: "Done",
    },
  };

  return (
    <div className="h-full flex flex-col items-center justify-center">
      {tasks.length === 0 ? (
        <div className="flex flex-col items-center text-center animate-fade-in-up">
          <div className="w-16 h-16 rounded-2xl bg-bg-tertiary border border-border-subtle flex items-center justify-center mb-5">
            <Map size={32} className="text-text-muted" />
          </div>
          <p className="text-[16px] font-medium text-text-secondary mb-2">
            No Tasks Yet
          </p>
          <p className="text-[13px] text-text-muted max-w-[280px] leading-relaxed">
            Create tasks from the sidebar or chat with an agent to generate a
            plan
          </p>
        </div>
      ) : (
        <div className="flex flex-wrap gap-4 justify-center max-w-5xl p-4">
          {tasks.map((task, index) => {
            const config = statusConfig[task.status] || statusConfig.proposed;
            return (
              <div
                key={task.taskId}
                className={`p-4 rounded-xl border-l-[3px] min-w-[220px] max-w-[320px] border border-border-subtle animate-fade-in-up ${config.border} ${config.bg}`}
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${config.badge}`}
                  >
                    {config.label}
                  </span>
                </div>
                <div className="text-[14px] font-medium text-text-primary leading-snug">
                  {task.title}
                </div>
                {task.description && (
                  <div className="text-[12px] text-text-muted mt-2 line-clamp-2">
                    {task.description}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function WorkspaceView() {
  const agents = useStore((s) => s.views.agents);
  const planner = useStore((s) => s.views.planner);
  const selectedAgentIdFromStore = useStore((s) => s.views.selectedAgentId);
  const setSelectedAgentId = useStore((s) => s.setSelectedAgentId);
  const sendCommand = useStore((s) => s.sendCommand);
  const [terminateConfirm, setTerminateConfirm] = useState<{
    isOpen: boolean;
    agentId: string;
    agentName: string;
    isPlanner: boolean;
  }>({ isOpen: false, agentId: "", agentName: "", isPlanner: false });
  const [selectedTab, setSelectedTab] = useState<"planner" | string | null>(
    null
  );
  const prevPlannerRunningRef = useRef(false);
  const prevAgentIdsRef = useRef<Set<string>>(new Set());
  const isFirstRenderRef = useRef(true);

  const runningAgents = agents.filter((a) => a.status === "running");
  const isPlannerRunning = planner?.running ?? false;

  // Helper to check if store selection is valid
  const isStoreSelectionValid = useCallback(() => {
    if (!selectedAgentIdFromStore) return false;
    // Check if it's the planner
    if (planner?.plannerId === selectedAgentIdFromStore && isPlannerRunning) {
      return true;
    }
    // Check if it's a running agent
    return runningAgents.some((a) => a.agentId === selectedAgentIdFromStore);
  }, [selectedAgentIdFromStore, planner?.plannerId, isPlannerRunning, runningAgents]);

  // Sync selectedTab when selectedAgentId is changed externally (e.g., from chat panel)
  // This effect runs first and has priority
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

  // Auto-select planner when it starts running, or new agent when spawned
  // This effect handles auto-selection but respects external selections
  useEffect(() => {
    const wasPlannerRunning = prevPlannerRunningRef.current;
    prevPlannerRunningRef.current = isPlannerRunning;

    // Check for newly spawned agents
    const currentAgentIds = new Set(runningAgents.map((a) => a.agentId));
    const prevAgentIds = prevAgentIdsRef.current;

    // Find any new agents that weren't in the previous set
    // Skip on first render to avoid treating existing agents as "new" when component remounts
    const newAgents = isFirstRenderRef.current
      ? []
      : runningAgents.filter((a) => !prevAgentIds.has(a.agentId));

    // Update refs after checking
    prevAgentIdsRef.current = currentAgentIds;
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
    }

    // If a new agent was spawned, auto-select it
    if (newAgents.length > 0) {
      const newestAgent = newAgents[newAgents.length - 1];
      setSelectedTab(newestAgent.agentId);
      setSelectedAgentId(newestAgent.agentId);
      return;
    }

    if (isPlannerRunning && !wasPlannerRunning) {
      // Planner just started - always switch to it
      setSelectedTab("planner");
    } else if (!isPlannerRunning && selectedTab === "planner") {
      // Planner stopped, switch to first agent or null
      if (runningAgents.length > 0) {
        setSelectedTab(runningAgents[0].agentId);
        setSelectedAgentId(runningAgents[0].agentId);
      } else {
        setSelectedTab(null);
        setSelectedAgentId(null);
      }
    } else if (
      runningAgents.length > 0 &&
      selectedTab !== "planner" &&
      !isPlannerRunning
    ) {
      const selectedExists = runningAgents.some(
        (a) => a.agentId === selectedTab
      );
      // Only auto-select if no valid tab AND no valid store selection
      if ((!selectedTab || !selectedExists) && !isStoreSelectionValid()) {
        setSelectedTab(runningAgents[0].agentId);
        setSelectedAgentId(runningAgents[0].agentId);
      }
    } else if (runningAgents.length === 0 && !isPlannerRunning) {
      setSelectedTab(null);
      setSelectedAgentId(null);
    }
  }, [runningAgents, isPlannerRunning, selectedTab, setSelectedAgentId, isStoreSelectionValid]);

  // Create a fake agent object for the planner to use with AgentTerminal
  // Use plannerId if available, fallback to a generated ID (terminal won't work but UI will be consistent)
  const plannerAsAgent =
    isPlannerRunning && planner
      ? {
          agentId: planner.plannerId || `planner-fallback-${Date.now()}`,
          name: `Planner (${planner.plannerType || "claude-code"})`,
          type: planner.plannerType || "claude-code",
          status: "running" as const,
        }
      : null;

  const handleRequestClose = useCallback(
    (agentId: string, agentName: string, isPlanner: boolean = false) => {
      setTerminateConfirm({ isOpen: true, agentId, agentName, isPlanner });
    },
    []
  );

  const handleConfirmTerminate = useCallback(async () => {
    const { agentId, isPlanner } = terminateConfirm;
    setTerminateConfirm({
      isOpen: false,
      agentId: "",
      agentName: "",
      isPlanner: false,
    });
    try {
      if (isPlanner) {
        await sendCommand({
          type: "planner:terminate",
        });
      } else {
        await sendCommand({
          type: "agent:terminate",
          agentId,
          reason: "manual",
        });
      }
    } catch (error) {
      console.error(
        isPlanner ? "Failed to stop planner:" : "Failed to terminate agent:",
        error
      );
    }
  }, [terminateConfirm, sendCommand]);

  const handleCancelTerminate = useCallback(() => {
    setTerminateConfirm({
      isOpen: false,
      agentId: "",
      agentName: "",
      isPlanner: false,
    });
  }, []);

  const handleTabClose = useCallback(
    (
      e: React.MouseEvent,
      agentId: string,
      agentName: string,
      isPlanner: boolean = false
    ) => {
      e.stopPropagation();
      handleRequestClose(agentId, agentName, isPlanner);
    },
    [handleRequestClose]
  );

  const hasActiveTerminals = isPlannerRunning || runningAgents.length > 0;

  return (
    <div className="h-full flex flex-col">
      {!hasActiveTerminals ? (
        <div className="flex flex-col items-center justify-center h-full text-center animate-fade-in-up">
          <div className="w-16 h-16 rounded-2xl bg-bg-tertiary border border-border-subtle flex items-center justify-center mb-5">
            <Terminal size={32} className="text-text-muted" />
          </div>
          <p className="text-[16px] font-medium text-text-secondary mb-2">
            No Active Agents
          </p>
          <p className="text-[13px] text-text-muted max-w-[280px] leading-relaxed">
            Spawn an agent from the Fleet panel to see their terminal here
          </p>
        </div>
      ) : (
        <div className="flex flex-col h-full bg-bg-secondary rounded-xl border border-border-subtle overflow-hidden shadow-lg">
          {/* ═══ Agent Tab Bar ═══ */}
          <div className="flex items-center gap-3 px-5 py-4 border-b border-border-subtle bg-gradient-to-b from-bg-tertiary/80 to-bg-tertiary/40">
            {/* Planner Tab */}
            {isPlannerRunning && planner?.plannerId && (
              <div
                className={`group relative flex items-center gap-3 pl-4 pr-3 py-3 rounded-xl cursor-pointer transition-all duration-250 ${
                  selectedTab === "planner"
                    ? "bg-purple-500/15 text-text-primary shadow-md shadow-purple-500/10 ring-1 ring-purple-500/30"
                    : "text-text-secondary hover:text-text-primary hover:bg-bg-hover/80"
                }`}
                onClick={() => {
                  setSelectedTab("planner");
                  // Also update store to ensure sync with chat panel selection
                  if (planner?.plannerId) {
                    setSelectedAgentId(planner.plannerId);
                  }
                }}
              >
                {/* Status indicator */}
                <div className="relative flex items-center justify-center w-3 h-3">
                  <div className="w-2.5 h-2.5 rounded-full bg-purple-500 shadow-sm shadow-purple-500/50" />
                  {selectedTab === "planner" && (
                    <div className="absolute inset-0 w-3 h-3 rounded-full bg-purple-500/40 animate-ping" />
                  )}
                </div>
                <span className="text-[13px] font-semibold tracking-tight">
                  Planner
                </span>
                {/* Close button */}
                <Tooltip content="Stop planner" position="bottom">
                  <button
                    className={`ml-1 p-1.5 rounded-lg hover:bg-error/20 text-text-muted hover:text-error transition-all duration-150 ${
                      selectedTab === "planner"
                        ? "opacity-100"
                        : "opacity-0 group-hover:opacity-100"
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleTabClose(e, planner.plannerId!, "Planner", true);
                    }}
                  >
                    <X size={14} />
                  </button>
                </Tooltip>
                {/* Active indicator line */}
                {selectedTab === "planner" && (
                  <div className="absolute bottom-0 left-4 right-4 h-0.5 bg-purple-500 rounded-full" />
                )}
              </div>
            )}

            {/* Separator between planner and agents */}
            {isPlannerRunning && runningAgents.length > 0 && (
              <div className="w-px h-8 bg-gradient-to-b from-transparent via-border to-transparent" />
            )}

            {/* Agent Tabs */}
            {runningAgents.map((agent) => {
              const isSelected = selectedTab === agent.agentId;
              return (
                <div
                  key={agent.agentId}
                  className={`group relative flex items-center gap-3 pl-4 pr-3 py-3 rounded-xl cursor-pointer transition-all duration-250 ${
                    isSelected
                      ? "bg-emerald/10 text-text-primary shadow-md shadow-emerald/10 ring-1 ring-emerald/25"
                      : "text-text-secondary hover:text-text-primary hover:bg-bg-hover/80"
                  }`}
                  onClick={() => {
                    setSelectedTab(agent.agentId);
                    setSelectedAgentId(agent.agentId);
                  }}
                >
                  {/* Status indicator */}
                  <div className="relative flex items-center justify-center w-3 h-3">
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald shadow-sm shadow-emerald/50" />
                    {isSelected && (
                      <div className="absolute inset-0 w-3 h-3 rounded-full bg-emerald/40 animate-ping" />
                    )}
                  </div>
                  <span className="text-[13px] font-semibold tracking-tight">
                    {agent.name}
                  </span>
                  {/* Close button */}
                  <Tooltip content="Terminate agent" position="bottom">
                    <button
                      className={`ml-1 p-1.5 rounded-lg hover:bg-error/20 text-text-muted hover:text-error transition-all duration-150 ${
                        isSelected
                          ? "opacity-100"
                          : "opacity-0 group-hover:opacity-100"
                      }`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTabClose(e, agent.agentId, agent.name, false);
                      }}
                    >
                      <X size={14} />
                    </button>
                  </Tooltip>
                  {/* Active indicator line */}
                  {isSelected && (
                    <div className="absolute bottom-0 left-4 right-4 h-0.5 bg-emerald rounded-full" />
                  )}
                </div>
              );
            })}
          </div>

          {/* ═══ Terminal Area ═══ */}
          {/* Render all terminals but hide inactive ones to prevent buffer duplication on tab switch */}
          <div className="flex-1 overflow-hidden relative">
            {/* Planner Terminal - always mounted when running, hidden when not selected */}
            {plannerAsAgent && (
              <div
                className={`absolute inset-0 ${
                  selectedTab === "planner" ? "visible" : "invisible"
                }`}
              >
                <AgentTerminal
                  key={plannerAsAgent.agentId}
                  agent={plannerAsAgent}
                  showHeader={false}
                />
              </div>
            )}
            {/* Agent Terminals - always mounted, hidden when not selected */}
            {runningAgents.map((agent) => (
              <div
                key={agent.agentId}
                className={`absolute inset-0 ${
                  selectedTab === agent.agentId ? "visible" : "invisible"
                }`}
              >
                <AgentTerminal
                  agent={agent}
                  showHeader={false}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={terminateConfirm.isOpen}
        title={terminateConfirm.isPlanner ? "Stop Planner" : "Terminate Agent"}
        message={
          terminateConfirm.isPlanner
            ? "Are you sure you want to stop the planner? This will end the planner process and close its terminal."
            : `Are you sure you want to terminate "${terminateConfirm.agentName}"? This will end the agent's process and close its terminal.`
        }
        confirmLabel={terminateConfirm.isPlanner ? "Stop" : "Terminate"}
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={handleConfirmTerminate}
        onCancel={handleCancelTerminate}
      />
    </div>
  );
}

interface FileViewerViewProps {
  file: OpenFile;
  onClose: () => void;
}

function FileViewerView({ file, onClose }: FileViewerViewProps) {
  const isHistoricalView = useStore((s) => s.views.isHistoricalView);
  const sendCommand = useStore((s) => s.sendCommand);
  const updateOpenFile = useStore((s) => s.updateOpenFile);
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [isFormatting, setIsFormatting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formatAvailable, setFormatAvailable] = useState(false);
  const [formatOnSave, setFormatOnSave] = useState(true);
  const [copied, setCopied] = useState(false);

  const isSavingRef = useRef(false);
  const isReadOnly = isHistoricalView;

  const handleCopyPath = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(file.path);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy path:", err);
    }
  }, [file.path]);

  useEffect(() => {
    if (file.loading || file.error || !file.content) return;

    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    const lintableExts = [
      "js",
      "jsx",
      "ts",
      "tsx",
      "mjs",
      "cjs",
      "py",
      "pyi",
      "pyw",
    ];
    if (!lintableExts.includes(ext)) {
      setDiagnostics([]);
      return;
    }

    sendCommand({
      type: "files:lint",
      path: file.path,
    })
      .then((result: unknown) => {
        const data = result as { diagnostics?: Diagnostic[] };
        if (data.diagnostics) {
          setDiagnostics(data.diagnostics);
        }
      })
      .catch((err) => {
        console.error("Failed to lint file:", err);
      });
  }, [file.path, file.loading, file.error, sendCommand]);

  useEffect(() => {
    sendCommand({ type: "files:tools" })
      .then((result: unknown) => {
        const tools = result as {
          eslint?: boolean;
          prettier?: boolean;
          ruff?: boolean;
        };
        const ext = file.name.split(".").pop()?.toLowerCase() || "";
        const pythonExts = ["py", "pyi", "pyw"];
        const prettierExts = [
          "js",
          "jsx",
          "ts",
          "tsx",
          "mjs",
          "cjs",
          "json",
          "css",
          "scss",
          "less",
          "md",
          "mdx",
          "html",
          "yml",
          "yaml",
          "graphql",
          "gql",
        ];

        if (pythonExts.includes(ext) && tools.ruff) {
          setFormatAvailable(true);
        } else if (prettierExts.includes(ext) && tools.prettier) {
          setFormatAvailable(true);
        } else {
          setFormatAvailable(false);
        }
      })
      .catch(() => setFormatAvailable(false));
  }, [file.name, sendCommand]);

  const handleContentChange = useCallback(
    (newContent: string) => {
      const isDirty = newContent !== file.originalContent;
      updateOpenFile(file.path, {
        content: newContent,
        isDirty,
        // Once edited, the tab is pinned and won't be replaced by opening another file
        ...(isDirty && { isPinned: true }),
      });
    },
    [file.path, file.originalContent, updateOpenFile]
  );

  const handleSave = useCallback(
    async (content: string) => {
      if (isReadOnly) return;
      if (isSavingRef.current) return;

      isSavingRef.current = true;
      setIsSaving(true);

      let contentToSave = content;
      const filePath = file.path;

      try {
        if (formatAvailable && formatOnSave) {
          try {
            const formatPromise = sendCommand({
              type: "files:format",
              path: filePath,
              content: content,
            }) as Promise<{ content?: string }>;

            const timeoutPromise = new Promise<{ content?: string }>(
              (_, reject) =>
                setTimeout(() => reject(new Error("Format timeout")), 5000)
            );

            const formatResult = await Promise.race([
              formatPromise,
              timeoutPromise,
            ]);

            if (formatResult?.content) {
              contentToSave = formatResult.content;
            }
          } catch (formatErr) {
            console.warn(
              "Format-on-save failed, saving original content:",
              formatErr
            );
          }
        }

        await sendCommand({
          type: "files:write",
          path: filePath,
          content: contentToSave,
        });

        updateOpenFile(filePath, {
          content: contentToSave,
          originalContent: contentToSave,
          isDirty: false,
        });

        sendCommand({
          type: "files:lint",
          path: filePath,
        })
          .then((lintResult: unknown) => {
            const result = lintResult as { diagnostics?: Diagnostic[] };
            if (result?.diagnostics) {
              setDiagnostics(result.diagnostics);
            }
          })
          .catch(() => {});
      } catch (err) {
        console.error("Failed to save file:", err);
      } finally {
        isSavingRef.current = false;
        setIsSaving(false);
      }
    },
    [
      file.path,
      sendCommand,
      updateOpenFile,
      isReadOnly,
      formatAvailable,
      formatOnSave,
    ]
  );

  const handleFormat = useCallback(async () => {
    if (isFormatting || !formatAvailable) return;

    setIsFormatting(true);
    try {
      const result = (await sendCommand({
        type: "files:format",
        path: file.path,
        content: file.content,
      })) as { content?: string; toolUsed?: string };

      if (result.content) {
        const isDirty = result.content !== file.originalContent;
        updateOpenFile(file.path, {
          content: result.content,
          isDirty,
        });
        sendCommand({
          type: "files:lint",
          path: file.path,
        })
          .then((lintResult: unknown) => {
            const lr = lintResult as { diagnostics?: Diagnostic[] };
            if (lr.diagnostics) {
              setDiagnostics(lr.diagnostics);
            }
          })
          .catch(() => {});
      }
    } catch (err) {
      console.error("Failed to format file:", err);
    } finally {
      setIsFormatting(false);
    }
  }, [
    file.path,
    file.content,
    file.originalContent,
    sendCommand,
    updateOpenFile,
    isFormatting,
    formatAvailable,
  ]);

  const getFileIcon = (name: string) => {
    if (name.endsWith(".ts") || name.endsWith(".tsx"))
      return <FileCode2 size={16} className="text-cyan" />;
    if (name.endsWith(".js") || name.endsWith(".jsx"))
      return <FileCode2 size={16} className="text-amber" />;
    if (name.endsWith(".json"))
      return <FileJson size={16} className="text-amber" />;
    if (name.endsWith(".md"))
      return <FileText size={16} className="text-text-secondary" />;
    if (name.endsWith(".css"))
      return <Palette size={16} className="text-violet" />;
    return <File size={16} className="text-text-muted" />;
  };

  const formatSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getLanguageLabel = (name: string): string => {
    const ext = name.split(".").pop()?.toLowerCase() || "";
    const languageMap: Record<string, string> = {
      ts: "TypeScript",
      tsx: "TypeScript",
      js: "JavaScript",
      jsx: "JavaScript",
      json: "JSON",
      md: "Markdown",
      css: "CSS",
      scss: "SCSS",
      less: "Less",
      html: "HTML",
      xml: "XML",
      py: "Python",
      sh: "Shell",
      yml: "YAML",
      yaml: "YAML",
      sql: "SQL",
      go: "Go",
      rs: "Rust",
      java: "Java",
      c: "C",
      cpp: "C++",
      rb: "Ruby",
      php: "PHP",
      swift: "Swift",
      kt: "Kotlin",
      scala: "Scala",
    };
    return languageMap[ext] || "Plain Text";
  };

  return (
    <div className="flex flex-col h-full bg-bg-secondary rounded-xl border border-border-subtle overflow-hidden shadow-lg">
      {/* ═══ Toolbar ═══ */}
      <div className="flex items-center gap-5 px-6 py-4 bg-bg-tertiary/50 border-b border-border-subtle">
        <div className="flex items-center gap-3 min-w-0">
          <span className="shrink-0">{getFileIcon(file.name)}</span>
          <span
            className="text-[14px] text-text-primary truncate font-medium"
            title={file.path}
          >
            {file.path}
          </span>
          <button
            className={`p-1.5 rounded-lg transition-all shrink-0 ${copied ? "text-emerald bg-emerald/10" : "text-text-muted hover:text-text-primary hover:bg-bg-hover"}`}
            onClick={handleCopyPath}
            title={copied ? "Copied!" : "Copy path"}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
          </button>
          {file.isDirty && (
            <span
              className="w-2.5 h-2.5 rounded-full bg-amber shrink-0"
              title="Unsaved changes"
            />
          )}
        </div>

        <div className="flex-1" />

        <div className="flex items-center gap-3">
          <span className="text-[12px] text-text-muted px-3 py-1.5 bg-bg-elevated rounded-lg font-medium border border-border-subtle">
            {formatSize(file.size)}
          </span>
          <span className="text-[12px] text-text-muted px-3 py-1.5 bg-bg-elevated rounded-lg font-medium border border-border-subtle">
            {getLanguageLabel(file.name)}
          </span>
          {isHistoricalView && (
            <span className="text-[12px] font-semibold text-amber px-3 py-1.5 bg-amber/10 rounded-lg border border-amber/20">
              Read-Only
            </span>
          )}
          {isSaving && (
            <span className="flex items-center gap-2 text-[12px] text-accent font-medium">
              <Loader2 size={14} className="animate-spin" />
              Saving
            </span>
          )}
        </div>

        <div className="w-px h-6 bg-border-subtle" />

        <div className="flex items-center gap-3">
          {formatAvailable && !isReadOnly && (
            <Tooltip
              content={
                formatOnSave
                  ? "Format on Save enabled"
                  : "Format on Save disabled"
              }
              position="bottom"
            >
              <button
                className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-[12px] font-medium transition-all ${
                  formatOnSave
                    ? "text-emerald bg-emerald/10 border border-emerald/20"
                    : "text-text-secondary bg-bg-elevated border border-border-subtle hover:border-border hover:text-text-primary"
                }`}
                onClick={() => setFormatOnSave(!formatOnSave)}
              >
                {formatOnSave ? (
                  <ToggleRight size={16} className="text-emerald" />
                ) : (
                  <ToggleLeft size={16} />
                )}
                Auto
              </button>
            </Tooltip>
          )}
          {formatAvailable && !isReadOnly && (
            <button
              className="flex items-center gap-2 px-4 py-2 text-[13px] font-medium text-text-secondary hover:text-text-primary bg-bg-elevated hover:bg-bg-hover border border-border-subtle rounded-lg transition-all disabled:opacity-40"
              onClick={handleFormat}
              disabled={isFormatting}
              title="Format file"
            >
              {isFormatting ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Wand2 size={14} />
              )}
              Format
            </button>
          )}
          <button
            className="p-2 text-text-muted hover:text-text-primary hover:bg-bg-hover rounded-lg transition-colors"
            onClick={onClose}
            title="Close file"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* ═══ Editor Body ═══ */}
      <div className="flex-1 overflow-hidden">
        {file.loading ? (
          <div className="flex flex-col items-center justify-center h-full gap-3">
            <Loader2 size={28} className="animate-spin text-accent" />
            <span className="text-[13px] text-text-muted">Loading file...</span>
          </div>
        ) : file.error ? (
          <div className="flex items-center justify-center h-full">
            <div className="flex flex-col items-center text-center">
              <div className="w-12 h-12 rounded-xl bg-error/10 border border-error/20 flex items-center justify-center mb-4">
                <X size={24} className="text-error" />
              </div>
              <p className="text-[14px] font-medium text-error mb-1">
                Failed to Load
              </p>
              <p className="text-[13px] text-text-muted max-w-[300px]">
                {file.error}
              </p>
            </div>
          </div>
        ) : (
          <CodeEditor
            content={file.content}
            filePath={file.path}
            fileName={file.name}
            readOnly={isReadOnly}
            diagnostics={diagnostics}
            onContentChange={handleContentChange}
            onFormat={formatAvailable ? handleFormat : undefined}
            onSave={handleSave}
          />
        )}
      </div>
    </div>
  );
}
