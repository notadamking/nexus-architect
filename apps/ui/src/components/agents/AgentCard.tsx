import {
  Circle,
  Folder,
  Heart,
  AlertTriangle,
  Terminal,
  Square,
  Play,
} from "lucide-react";
import type { AgentView } from "@nexus/shared";

interface AgentCardProps {
  agent: AgentView;
  isSelected?: boolean;
  onSelect: () => void;
  onTerminate?: () => void;
  onSpawn?: () => void;
}

const statusCardStyles: Record<string, string> = {
  running: 'border-l-emerald cursor-pointer hover:shadow-[0_0_20px_rgba(52,211,153,0.1)]',
  idle: 'border-l-text-muted opacity-70',
  error: 'border-l-rose bg-[rgba(251,113,133,0.05)]',
};

const statusIconStyles: Record<string, string> = {
  running: 'text-emerald animate-pulse-slow',
  idle: 'text-text-muted',
  error: 'text-rose',
};

export function AgentCard({
  agent,
  isSelected,
  onSelect,
  onTerminate,
  onSpawn,
}: AgentCardProps) {
  const isRunning = agent.status === "running";
  const isError = agent.status === "error";

  const getStatusIcon = () => {
    switch (agent.status) {
      case "running":
        return (
          <Circle
            className={statusIconStyles.running}
            size={10}
            fill="currentColor"
          />
        );
      case "idle":
        return <Circle className={statusIconStyles.idle} size={10} />;
      case "error":
        return (
          <Circle className={statusIconStyles.error} size={10} fill="currentColor" />
        );
      default:
        return <Circle className={statusIconStyles.idle} size={10} />;
    }
  };

  const getTimeSince = (isoString?: string) => {
    if (!isoString) return "";
    const seconds = Math.floor(
      (Date.now() - new Date(isoString).getTime()) / 1000,
    );
    if (seconds < 60) return `${seconds}s ago`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    return `${hours}h ago`;
  };

  return (
    <div
      className={`p-3 bg-bg-secondary rounded-lg border border-border-subtle border-l-[3px] transition-all duration-200 hover:border-border hover:bg-bg-tertiary ${statusCardStyles[agent.status] || ''} ${
        isSelected ? 'bg-bg-elevated border-accent border-l-accent shadow-[0_0_20px_var(--color-accent-glow)]' : ''
      }`}
      onClick={isRunning ? onSelect : undefined}
    >
      <div className="flex items-center gap-2 mb-2">
        <span className="text-[10px]">{getStatusIcon()}</span>
        <span className="font-semibold text-[13px] text-text-primary">{agent.agentId}</span>
        {agent.type && (
          <span className="text-[11px] text-text-muted py-1 px-2 bg-bg-elevated rounded-sm ml-auto capitalize">
            {agent.type}
          </span>
        )}
      </div>

      {isRunning && (
        <>
          {agent.currentTask && (
            <div className="flex gap-2 text-[13px] mb-2">
              <span className="text-text-muted">Task:</span>
              <span className="font-mono text-accent-light font-medium">{agent.currentTask.slice(0, 8)}</span>
            </div>
          )}

          {agent.workspacePath && (
            <div className="flex items-center gap-2 text-[11px] text-text-muted mb-2 p-2 bg-bg-elevated rounded-sm">
              <Folder className="text-[10px] text-cyan" size={12} />
              <span className="font-mono whitespace-nowrap overflow-hidden text-ellipsis" title={agent.workspacePath}>
                {agent.workspacePath.split("/").slice(-2).join("/")}
              </span>
            </div>
          )}

          <div className="flex gap-4 text-[10px] text-text-muted mb-2 font-mono">
            {agent.lastHeartbeat && (
              <span className="flex items-center gap-1 before:content-['●'] before:text-[8px] before:animate-pulse-slow before:text-emerald">
                <Heart size={10} /> {getTimeSince(agent.lastHeartbeat)}
              </span>
            )}
          </div>

          <div className="flex gap-2 mt-2 pt-2 border-t border-border-subtle">
            <button
              className="py-2 px-3 bg-bg-elevated border border-border-subtle rounded-md text-[11px] font-medium text-text-secondary transition-all duration-200 hover:bg-bg-tertiary hover:border-border hover:text-text-primary flex items-center gap-1"
              onClick={onSelect}
            >
              <Terminal size={12} /> Terminal
            </button>
            <button
              className="py-2 px-3 bg-bg-elevated border border-border-subtle rounded-md text-[11px] font-medium text-rose transition-all duration-200 hover:bg-[rgba(251,113,133,0.1)] hover:border-rose flex items-center gap-1"
              onClick={(e) => {
                e.stopPropagation();
                onTerminate?.();
              }}
            >
              <Square size={12} /> Stop
            </button>
          </div>
        </>
      )}

      {!isRunning && onSpawn && (
        <div className="flex gap-2 mt-2 pt-2 border-t border-border-subtle">
          <button
            className="py-2 px-3 bg-gradient-to-br from-accent to-accent-dark border-transparent rounded-md text-[11px] font-medium text-white transition-all duration-200 hover:from-accent-light hover:to-accent hover:shadow-[0_2px_8px_var(--color-accent-glow)] flex items-center gap-1"
            onClick={onSpawn}
          >
            <Play size={12} /> Spawn Agent
          </button>
        </div>
      )}

      {isError && agent.error && (
        <div className="flex items-start gap-2 mt-2 py-2 px-3 bg-[rgba(251,113,133,0.1)] border border-[rgba(251,113,133,0.2)] rounded-md text-[11px] text-rose">
          <AlertTriangle className="shrink-0 text-[13px]" size={14} />
          <span>{agent.error}</span>
        </div>
      )}
    </div>
  );
}
