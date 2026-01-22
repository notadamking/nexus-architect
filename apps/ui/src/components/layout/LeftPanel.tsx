import { useState, useCallback, useRef, useEffect } from "react";
import {
  FolderTree,
  Activity,
  GitBranch,
  Users,
  Bot,
  Plus,
  Trash2,
  Sparkles,
  Zap,
  Code2,
  Play,
  StopCircle,
  Wifi,
  WifiOff,
  Loader2 as LoaderIcon,
  AlertCircle,
  ServerOff,
  GitCommit,
  Hand,
  CheckCircle,
  Circle,
  Clock,
  History,
} from "lucide-react";
import { useStore, LeftPanelTab, type CheckpointViewEntry } from "../../store";
import { ConfirmDialog } from "../common/ConfirmDialog";
import { FileTree } from "../filetree/index.js";
import { Tooltip } from "../common/Tooltip";

type AgentType = "claude-code" | "codex" | "opencode";

const AGENT_TYPES: {
  value: AgentType;
  label: string;
  description: string;
  Icon: typeof Bot;
}[] = [
  {
    value: "claude-code",
    label: "Claude Code",
    description: "Anthropic Claude",
    Icon: Sparkles,
  },
  { value: "codex", label: "Codex", description: "OpenAI Codex", Icon: Zap },
  {
    value: "opencode",
    label: "OpenCode",
    description: "Open source",
    Icon: Code2,
  },
];

const MIN_WIDTH = 280;
const MAX_WIDTH = 560;
const DEFAULT_WIDTH = 400;

const TAB_ITEMS = [
  { id: "fleet" as const, icon: Users, label: "Fleet" },
  { id: "files" as const, icon: FolderTree, label: "Files" },
  { id: "health" as const, icon: Activity, label: "Health" },
  { id: "vcs" as const, icon: GitBranch, label: "VCS" },
];

export function LeftPanel() {
  const activeTab = useStore((s) => s.views.leftPanelTab);
  const isCollapsed = useStore((s) => s.views.leftPanelCollapsed);
  const setActiveTab = useStore((s) => s.setLeftPanelTab);
  const setIsCollapsed = useStore((s) => s.setLeftPanelCollapsed);
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [isResizing, setIsResizing] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  // Connection state for status indicator
  const connectionState = useStore((s) => s.connection.state);
  const isOnline = useStore((s) => s.connection.isOnline);

  const handleTabClick = useCallback(
    (tabId: LeftPanelTab) => {
      if (activeTab === tabId && !isCollapsed) {
        // Clicking active tab when open - collapse the panel
        setIsCollapsed(true);
      } else {
        // Clicking different tab or when collapsed - open to that tab
        setActiveTab(tabId);
        setIsCollapsed(false);
      }
    },
    [activeTab, isCollapsed, setActiveTab, setIsCollapsed]
  );

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  }, []);

  useEffect(() => {
    if (!isResizing) return;

    document.body.classList.add("resizing-col");

    const handleMouseMove = (e: MouseEvent) => {
      const newWidth = e.clientX;
      setWidth(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, newWidth)));
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      document.body.classList.remove("resizing-col");
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.classList.remove("resizing-col");
    };
  }, [isResizing]);

  // Connection status config - prioritize internet connectivity
  const statusConfig: Record<
    string,
    { color: string; Icon: typeof Wifi; label: string }
  > = {
    connected: { color: "bg-emerald", Icon: Wifi, label: "Connected" },
    connecting: { color: "bg-amber", Icon: LoaderIcon, label: "Connecting" },
    disconnected: {
      color: "bg-text-muted",
      Icon: ServerOff,
      label: "Server Disconnected",
    },
    error: { color: "bg-error", Icon: AlertCircle, label: "Error" },
    offline: { color: "bg-error", Icon: WifiOff, label: "Network Offline" },
  };
  const effectiveState = !isOnline ? "offline" : connectionState;
  const connStatus = statusConfig[effectiveState] || statusConfig.disconnected;
  const ConnIcon = connStatus.Icon;

  return (
    <div
      className={`relative flex bg-bg-secondary border-r border-border-subtle transition-all duration-300 ${isResizing ? "select-none" : ""}`}
      ref={panelRef}
      style={{ width: isCollapsed ? 72 : width }}
    >
      {/* ═══ Vertical Tab Strip ═══ */}
      <div className="flex flex-col items-center w-[72px] py-4 px-3 border-r border-border-subtle bg-bg-primary/50 shrink-0">
        {/* ─── Brand Logo ─── */}
        <div
          className="relative mb-6 group cursor-default"
          title="Nexus Architect"
        >
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-accent via-accent to-cyan flex items-center justify-center shadow-lg shadow-accent/20 transition-transform duration-200 group-hover:scale-105">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              className="text-bg-base"
            >
              <path
                d="M12 2L2 7L12 12L22 7L12 2Z"
                fill="currentColor"
                opacity="0.9"
              />
              <path
                d="M2 17L12 22L22 17"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M2 12L12 17L22 12"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div className="absolute -inset-1 rounded-xl bg-accent/25 blur-md -z-10 opacity-60" />
        </div>

        {/* ─── Separator ─── */}
        <div className="w-8 h-px bg-gradient-to-r from-transparent via-border to-transparent mb-4" />

        {/* ─── Navigation Tabs ─── */}
        <div className="flex flex-col items-center gap-2 flex-1">
          {TAB_ITEMS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id && !isCollapsed;
            return (
              <button
                key={tab.id}
                className={`relative w-11 h-11 flex items-center justify-center rounded-xl transition-all duration-200 ${
                  isActive
                    ? "bg-accent text-bg-base shadow-md shadow-accent/25"
                    : "text-text-muted hover:text-text-secondary hover:bg-bg-hover"
                }`}
                onClick={() => handleTabClick(tab.id)}
                title={
                  isCollapsed
                    ? `Open ${tab.label}`
                    : activeTab === tab.id
                      ? `Close ${tab.label}`
                      : tab.label
                }
                data-testid={
                  tab.id === "files" ? "left-panel-files-tab" : undefined
                }
              >
                <Icon size={22} strokeWidth={isActive ? 2.5 : 2} />
                {isActive && (
                  <div className="absolute -left-3 top-1/2 -translate-y-1/2 w-1 h-5 bg-accent rounded-full" />
                )}
              </button>
            );
          })}
        </div>

        {/* ─── Connection Status ─── */}
        <div className="mt-4 pt-4 border-t border-border-subtle/50 w-full flex justify-center">
          <Tooltip content={connStatus.label} position="right">
            <div className="relative w-11 h-11 flex items-center justify-center rounded-xl bg-bg-tertiary/50 border border-border-subtle transition-all hover:bg-bg-hover group cursor-default">
              <ConnIcon
                size={18}
                className={`${effectiveState === "connecting" ? "animate-spin text-amber" : effectiveState === "connected" ? "text-emerald" : "text-error"}`}
              />
              {effectiveState === "connected" && (
                <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-emerald">
                  <div className="absolute inset-0 rounded-full bg-emerald animate-ping opacity-50" />
                </div>
              )}
            </div>
          </Tooltip>
        </div>
      </div>

      {/* ═══ Content Area ═══ */}
      {!isCollapsed && (
        <div className="flex-1 flex flex-col overflow-hidden min-w-0 animate-fade-in">
          {activeTab === "fleet" && <FleetPanel />}
          {activeTab === "files" && <FileTreePanel />}
          {activeTab === "health" && <HealthPanel />}
          {activeTab === "vcs" && <VCSPanel />}
        </div>
      )}

      {/* ═══ Resize Handle ═══ */}
      {!isCollapsed && (
        <div
          className="absolute top-0 right-0 w-1 h-full cursor-col-resize group z-10"
          onMouseDown={handleMouseDown}
        >
          <div className="absolute inset-y-0 -left-0.5 w-2 transition-colors group-hover:bg-accent/40" />
        </div>
      )}
    </div>
  );
}

function FleetPanel() {
  const agents = useStore((s) => s.views.agents);
  const sendCommand = useStore((s) => s.sendCommand);
  const connectionState = useStore((s) => s.connection.state);
  const [isSpawning, setIsSpawning] = useState(false);
  const [terminateConfirm, setTerminateConfirm] = useState<{
    isOpen: boolean;
    agentId: string;
    agentName: string;
  }>({ isOpen: false, agentId: "", agentName: "" });

  // Planner state
  const planner = useStore((s) => s.views.planner);
  const [selectedPlannerType, setSelectedPlannerType] =
    useState<AgentType>("claude-code");
  const [isPlannerLoading, setIsPlannerLoading] = useState(false);
  const isPlannerRunning = planner?.running ?? false;

  const handleSpawnAgent = useCallback(
    async (agentType: AgentType) => {
      if (isSpawning) return;
      setIsSpawning(true);
      try {
        await sendCommand({
          type: "agent:spawn",
          agentType,
        });
      } catch (error) {
        console.error("Failed to spawn agent:", error);
      } finally {
        setIsSpawning(false);
      }
    },
    [isSpawning, sendCommand]
  );

  const handleRequestTerminate = useCallback(
    (agentId: string, agentName: string) => {
      setTerminateConfirm({ isOpen: true, agentId, agentName });
    },
    []
  );

  const handleConfirmTerminate = useCallback(async () => {
    const { agentId } = terminateConfirm;
    setTerminateConfirm({ isOpen: false, agentId: "", agentName: "" });
    try {
      await sendCommand({
        type: "agent:terminate",
        agentId,
        reason: "manual",
      });
    } catch (error) {
      console.error("Failed to terminate agent:", error);
    }
  }, [terminateConfirm, sendCommand]);

  const handleCancelTerminate = useCallback(() => {
    setTerminateConfirm({ isOpen: false, agentId: "", agentName: "" });
  }, []);

  const handleStartPlanner = useCallback(async () => {
    setIsPlannerLoading(true);
    try {
      await sendCommand({
        type: "planner:spawn",
        plannerType: selectedPlannerType,
      });
    } catch (error) {
      console.error("Failed to start planner:", error);
    } finally {
      setIsPlannerLoading(false);
    }
  }, [sendCommand, selectedPlannerType]);

  const handleStopPlanner = useCallback(async () => {
    setIsPlannerLoading(true);
    try {
      await sendCommand({
        type: "planner:terminate",
      });
    } catch (error) {
      console.error("Failed to stop planner:", error);
    } finally {
      setIsPlannerLoading(false);
    }
  }, [sendCommand]);

  const isConnected = connectionState === "connected";
  const runningAgents = agents.filter((a) => a.status === "running");

  return (
    <div className="flex flex-col h-full">
      {/* ═══ Header ═══ */}
      <div className="flex items-center gap-3 px-6 py-5 border-b border-border-subtle bg-bg-primary/30">
        <div className="w-2.5 h-2.5 rounded-full bg-emerald shadow-sm shadow-emerald/50" />
        <h3 className="text-[15px] font-semibold text-text-primary tracking-tight">
          Agent Fleet
        </h3>
      </div>

      <div className="flex-1 overflow-auto">
        {/* ═══ Planner Section ═══ */}
        <div className="pt-5 px-6 pb-4 border-b border-border-subtle">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-purple-500" />
              <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
                Planner
              </span>
            </div>
            <div className="flex items-center gap-2">
              {isPlannerRunning ? (
                <>
                  <span className="text-[11px] font-medium py-1 px-2 rounded-full bg-purple-500/15 text-purple-400">
                    {planner?.plannerType || "running"}
                  </span>
                  <button
                    className="flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-error/15 text-error hover:bg-error/25 border border-error/20 transition-colors disabled:opacity-50 text-[11px] font-semibold"
                    onClick={handleStopPlanner}
                    disabled={isPlannerLoading}
                    title="Stop planner"
                  >
                    <StopCircle size={14} />
                    Stop
                  </button>
                </>
              ) : (
                <>
                  <select
                    className="bg-bg-elevated border border-border-subtle rounded px-2 py-1 text-[11px] text-text-secondary focus:outline-none focus:border-accent"
                    value={selectedPlannerType}
                    onChange={(e) =>
                      setSelectedPlannerType(e.target.value as AgentType)
                    }
                    disabled={isPlannerLoading}
                  >
                    {AGENT_TYPES.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                  <button
                    className="py-1.5 px-4 bg-purple-600 hover:bg-purple-500 text-white rounded text-[11px] font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
                    onClick={handleStartPlanner}
                    disabled={isPlannerLoading || !isConnected}
                  >
                    <Play size={12} fill="currentColor" className="shrink-0" />
                    Start
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* ═══ Spawn Section ═══ */}
        <div className="pt-5 px-6 pb-6">
          <div className="text-[11px] font-semibold text-text-muted uppercase tracking-wider mb-5">
            Spawn Agent
          </div>
          <div className="flex flex-col gap-4">
            {AGENT_TYPES.map((agent) => {
              const AgentIcon = agent.Icon;
              return (
                <button
                  key={agent.value}
                  className="flex items-center gap-4 px-5 py-4 rounded-xl bg-bg-tertiary/50 border border-border-subtle hover:bg-bg-tertiary hover:border-border transition-all duration-200 text-left disabled:opacity-35 disabled:cursor-not-allowed group"
                  onClick={() => handleSpawnAgent(agent.value)}
                  disabled={!isConnected || isSpawning}
                  title={`Spawn ${agent.label}`}
                >
                  <div className="w-12 h-12 rounded-xl bg-bg-elevated border border-border-subtle flex items-center justify-center">
                    <AgentIcon size={22} className="text-accent" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[14px] font-medium text-text-primary truncate">
                      {agent.label}
                    </div>
                    <div className="text-[12px] text-text-muted truncate mt-0.5">
                      {agent.description}
                    </div>
                  </div>
                  <div className="w-8 h-8 rounded-lg bg-bg-hover flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <Plus size={16} className="text-accent" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* ═══ Divider ═══ */}
        <div className="h-px mx-6 bg-gradient-to-r from-transparent via-border to-transparent" />

        {/* ═══ Running Agents ═══ */}
        <div className="p-6">
          <div className="flex items-center gap-3 mb-5">
            <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
              Active
            </span>
            <span className="min-w-[22px] h-[22px] px-1.5 rounded-full text-[11px] font-bold bg-emerald/15 text-emerald border border-emerald/20 flex items-center justify-center">
              {runningAgents.length}
            </span>
          </div>

          {runningAgents.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-center">
              <div className="w-16 h-16 rounded-xl bg-bg-tertiary border border-border-subtle flex items-center justify-center mb-5">
                <Bot size={28} className="text-text-muted" />
              </div>
              <p className="text-[15px] text-text-muted font-medium">
                No agents running
              </p>
              <p className="text-[13px] text-text-muted/70 mt-2">
                Spawn an agent to get started
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {runningAgents.map((agent) => (
                <div
                  key={agent.agentId}
                  className="flex items-center gap-4 px-5 py-4 rounded-xl bg-bg-tertiary/50 border border-border-subtle hover:bg-bg-tertiary transition-colors group"
                >
                  <div className="relative">
                    <div className="w-11 h-11 rounded-xl bg-emerald/10 border border-emerald/20 flex items-center justify-center">
                      <Bot size={18} className="text-emerald" />
                    </div>
                    <div className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald border-2 border-bg-secondary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="block text-[14px] font-medium text-text-primary truncate">
                      {agent.name || agent.agentId}
                    </span>
                    <span className="block text-[12px] text-emerald font-medium mt-0.5">
                      Running
                    </span>
                  </div>
                  <button
                    className="p-2.5 rounded-lg hover:bg-error/15 text-text-muted hover:text-error transition-all"
                    onClick={() =>
                      handleRequestTerminate(
                        agent.agentId,
                        agent.name || agent.agentId
                      )
                    }
                    title="Terminate agent"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={terminateConfirm.isOpen}
        title="Terminate Agent"
        message={`Are you sure you want to terminate "${terminateConfirm.agentName}"? This will end the agent's process.`}
        confirmLabel="Terminate"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={handleConfirmTerminate}
        onCancel={handleCancelTerminate}
      />
    </div>
  );
}

function FileTreePanel() {
  return <FileTree />;
}

interface HealthInfo {
  status: "healthy" | "degraded" | "stopped";
  version: string;
  uptime: number;
  runId: string | null;
  lastSeq: number;
  connectedClients: number;
}

function HealthPanel() {
  const connectionState = useStore((s) => s.connection.state);
  const agents = useStore((s) => s.views.agents);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchHealth = async () => {
      try {
        // Use proxied /health endpoint to avoid CORS issues
        const response = await fetch("/health");
        const data = await response.json();
        setHealth(data);
      } catch {
        setHealth(null);
      } finally {
        setIsLoading(false);
      }
    };

    fetchHealth();
    const interval = setInterval(fetchHealth, 5000);
    return () => clearInterval(interval);
  }, []);

  const formatUptime = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ${hours % 24}h`;
    if (hours > 0) return `${hours}h ${minutes % 60}m`;
    if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
    return `${seconds}s`;
  };

  const activeAgents = agents.filter((a) => a.status === "running").length;
  const isConnected = connectionState === "connected";
  const isHealthy = health?.status === "healthy";
  const isDegraded = health?.status === "degraded";

  const getStatusColor = () => {
    if (!health || !isConnected) return "bg-text-muted";
    if (isHealthy) return "bg-emerald";
    if (isDegraded) return "bg-amber";
    return "bg-error";
  };

  const getStatusText = () => {
    if (!isConnected) return "Disconnected";
    if (isLoading) return "Checking...";
    if (!health) return "Offline";
    if (isHealthy) return "Healthy";
    if (isDegraded) return "Degraded";
    return "Stopped";
  };

  const metrics = [
    { label: "Version", value: health?.version || "—" },
    { label: "Uptime", value: health ? formatUptime(health.uptime) : "—" },
    {
      label: "Run ID",
      value: health?.runId?.slice(0, 8) || "—",
      mono: true,
    },
    { label: "Events", value: health?.lastSeq?.toLocaleString() || "—" },
    { label: "Clients", value: health?.connectedClients?.toString() || "—" },
    {
      label: "Agents",
      value: activeAgents.toString(),
      highlight: activeAgents > 0,
    },
  ];

  return (
    <div className="flex flex-col h-full">
      {/* ═══ Header ═══ */}
      <div className="flex items-center justify-between px-6 py-5 border-b border-border-subtle bg-bg-primary/30">
        <div className="flex items-center gap-3">
          <div
            className={`w-2.5 h-2.5 rounded-full ${getStatusColor()} shadow-sm ${isHealthy ? "shadow-emerald/50" : ""}`}
          />
          <h3 className="text-[15px] font-semibold text-text-primary tracking-tight">
            System Health
          </h3>
        </div>
        <span
          className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
            isHealthy
              ? "bg-emerald/15 text-emerald border border-emerald/20"
              : isDegraded
                ? "bg-amber/15 text-amber border border-amber/20"
                : "bg-bg-tertiary text-text-muted border border-border-subtle"
          }`}
        >
          {getStatusText()}
        </span>
      </div>

      <div className="flex-1 overflow-auto">
        {!health && !isLoading ? (
          /* ═══ Offline State ═══ */
          <div className="flex flex-col items-center justify-center h-full text-center px-6">
            <div className="w-16 h-16 rounded-xl bg-bg-tertiary border border-border-subtle flex items-center justify-center mb-5">
              <ServerOff size={28} className="text-text-muted" />
            </div>
            <p className="text-[15px] font-medium text-text-secondary mb-2">
              Engine Offline
            </p>
            <p className="text-[13px] text-text-muted/70 max-w-[220px]">
              Unable to connect to the Nexus engine
            </p>
          </div>
        ) : (
          /* ═══ Health Metrics ═══ */
          <div className="p-6">
            {/* Status Overview */}
            <div className="mb-6 p-4 rounded-xl bg-bg-tertiary/50 border border-border-subtle">
              <div className="flex items-center gap-3 mb-3">
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    isHealthy
                      ? "bg-emerald/10 border border-emerald/20"
                      : isDegraded
                        ? "bg-amber/10 border border-amber/20"
                        : "bg-bg-elevated border border-border-subtle"
                  }`}
                >
                  <Activity
                    size={20}
                    className={
                      isHealthy
                        ? "text-emerald"
                        : isDegraded
                          ? "text-amber"
                          : "text-text-muted"
                    }
                  />
                </div>
                <div>
                  <p className="text-[14px] font-medium text-text-primary">
                    {isHealthy
                      ? "All Systems Operational"
                      : isDegraded
                        ? "Performance Degraded"
                        : "System Status Unknown"}
                  </p>
                  <p className="text-[12px] text-text-muted mt-0.5">
                    Last checked: just now
                  </p>
                </div>
              </div>
            </div>

            {/* Metrics Grid */}
            <div className="text-[11px] font-semibold text-text-muted uppercase tracking-wider mb-4">
              Metrics
            </div>
            <div className="grid grid-cols-2 gap-3">
              {metrics.map((metric) => (
                <div
                  key={metric.label}
                  className="px-4 py-3 rounded-lg bg-bg-tertiary/50 border border-border-subtle"
                >
                  <div className="text-[11px] text-text-muted font-medium mb-1">
                    {metric.label}
                  </div>
                  <div
                    className={`text-[14px] font-semibold ${
                      metric.highlight
                        ? "text-emerald"
                        : "text-text-primary"
                    } ${metric.mono ? "font-mono" : ""}`}
                  >
                    {metric.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function VCSPanel() {
  const checkpoints = useStore((s) => s.views.checkpoints);
  const sendCommand = useStore((s) => s.sendCommand);
  const connectionState = useStore((s) => s.connection.state);
  const isHistoricalView = useStore((s) => s.views.isHistoricalView);
  const enterHistoricalView = useStore((s) => s.enterHistoricalView);
  const [isCreating, setIsCreating] = useState(false);
  const [selectedCheckpoint, setSelectedCheckpoint] =
    useState<CheckpointViewEntry | null>(null);

  const isConnected = connectionState === "connected";

  const handleCreateCheckpoint = useCallback(async () => {
    if (isCreating || !isConnected) return;
    setIsCreating(true);
    try {
      await sendCommand({
        type: "checkpoint:create",
        reason: "manual",
      });
    } catch (error) {
      console.error("Failed to create checkpoint:", error);
    } finally {
      setIsCreating(false);
    }
  }, [isCreating, isConnected, sendCommand]);

  const handleTimeTravel = useCallback(
    (checkpoint: CheckpointViewEntry) => {
      enterHistoricalView(checkpoint.checkpointId);
    },
    [enterHistoricalView]
  );

  const getReasonIcon = (reason: string) => {
    switch (reason) {
      case "manual":
        return <Hand size={14} />;
      case "task_complete":
        return <CheckCircle size={14} />;
      case "green":
        return (
          <Circle size={14} fill="currentColor" className="text-emerald" />
        );
      case "time_based":
        return <Clock size={14} />;
      default:
        return <GitCommit size={14} />;
    }
  };

  const getReasonLabel = (reason: string) => {
    switch (reason) {
      case "manual":
        return "Manual";
      case "task_complete":
        return "Task Complete";
      case "green":
        return "Green Build";
      case "time_based":
        return "Auto";
      default:
        return reason;
    }
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const formatDate = (timestamp: string) => {
    const date = new Date(timestamp);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return "Today";
    } else if (date.toDateString() === yesterday.toDateString()) {
      return "Yesterday";
    }
    return date.toLocaleDateString([], { month: "short", day: "numeric" });
  };

  return (
    <div className="flex flex-col h-full">
      {/* ═══ Header ═══ */}
      <div className="flex items-center justify-between px-6 py-5 border-b border-border-subtle bg-bg-primary/30">
        <div className="flex items-center gap-3">
          <div className="w-2.5 h-2.5 rounded-full bg-violet shadow-sm shadow-violet/50" />
          <h3 className="text-[15px] font-semibold text-text-primary tracking-tight">
            Version Control
          </h3>
        </div>
        <button
          className="flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-violet/15 text-violet hover:bg-violet/25 border border-violet/20 transition-colors disabled:opacity-50 text-[11px] font-semibold"
          onClick={handleCreateCheckpoint}
          disabled={isCreating || !isConnected}
          title="Create checkpoint"
        >
          <Plus size={14} />
          Checkpoint
        </button>
      </div>

      <div className="flex-1 overflow-auto">
        {checkpoints.length === 0 ? (
          /* ═══ Empty State ═══ */
          <div className="flex flex-col items-center justify-center h-full text-center px-6">
            <div className="w-16 h-16 rounded-xl bg-bg-tertiary border border-border-subtle flex items-center justify-center mb-5">
              <GitCommit size={28} className="text-text-muted" />
            </div>
            <p className="text-[15px] font-medium text-text-secondary mb-2">
              No Checkpoints
            </p>
            <p className="text-[13px] text-text-muted/70 max-w-[220px]">
              Create a checkpoint to save your current progress
            </p>
          </div>
        ) : (
          /* ═══ Checkpoints List ═══ */
          <div className="p-4 space-y-3">
            {checkpoints.map((checkpoint) => (
              <div
                key={checkpoint.checkpointId}
                className={`p-4 rounded-xl bg-bg-tertiary/50 border cursor-pointer transition-all ${
                  selectedCheckpoint?.checkpointId === checkpoint.checkpointId
                    ? "border-violet bg-violet/5"
                    : "border-border-subtle hover:bg-bg-tertiary hover:border-border"
                }`}
                onClick={() => setSelectedCheckpoint(checkpoint)}
              >
                {/* Reason and Time */}
                <div className="flex items-center gap-2 text-[12px] text-text-muted mb-2">
                  <span className="text-text-secondary">
                    {getReasonIcon(checkpoint.reason)}
                  </span>
                  <span className="font-medium">
                    {getReasonLabel(checkpoint.reason)}
                  </span>
                  <span className="ml-auto text-[11px]">
                    {formatDate(checkpoint.timestamp)}{" "}
                    {formatTime(checkpoint.timestamp)}
                  </span>
                </div>

                {/* Commit Hash */}
                <div className="flex items-center gap-2 mb-2">
                  <span
                    className="text-[11px] font-mono text-violet px-2 py-0.5 bg-violet/10 rounded"
                    title={checkpoint.commitHash}
                  >
                    {checkpoint.commitHash.slice(0, 8)}
                  </span>
                </div>

                {/* Description */}
                {checkpoint.description && (
                  <p className="text-[13px] text-text-secondary mb-3 line-clamp-2">
                    {checkpoint.description}
                  </p>
                )}

                {/* Actions */}
                <div className="flex gap-2">
                  <button
                    className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium bg-violet/10 text-violet hover:bg-violet/20 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleTimeTravel(checkpoint);
                    }}
                    disabled={isHistoricalView}
                    title={
                      isHistoricalView
                        ? "Already in historical view"
                        : "View this checkpoint (read-only)"
                    }
                  >
                    <History size={12} />
                    Time Travel
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
