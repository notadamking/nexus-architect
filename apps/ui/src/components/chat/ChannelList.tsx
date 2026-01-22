import { useState } from "react";
import {
  Hash,
  AtSign,
  Sparkles,
  Zap,
  Code2,
  Brain,
  Plus,
  X,
  MessageCircle,
  ChevronDown,
} from "lucide-react";
import type { AgentView } from "@nexus/shared";
import type { PlannerState, CustomChannel } from "../../store";
import { UnreadBadge } from "./UnreadBadge";

// Agent type to icon mapping
const AGENT_TYPE_ICONS: Record<string, typeof Sparkles> = {
  "claude-code": Sparkles,
  codex: Zap,
  opencode: Code2,
};

interface ChannelListProps {
  agents: AgentView[];
  planner: PlannerState | null;
  customChannels: CustomChannel[];
  selectedChannelId: string | null;
  unreadCounts: Record<string, number>;
  onSelectChannel: (channelId: string | null) => void;
  onCreateChannel: (name: string) => void;
  onDeleteChannel: (channelId: string) => void;
  onSelectAgent: (agentId: string) => void;
}

// Reusable channel item component for consistent styling
function ChannelItem({
  isSelected,
  onClick,
  icon: Icon,
  iconClassName,
  label,
  sublabel,
  unreadCount,
  showStatusDot,
  statusColor,
  onDelete,
}: {
  isSelected: boolean;
  onClick: () => void;
  icon: typeof Hash;
  iconClassName?: string;
  label: string;
  sublabel?: string;
  unreadCount?: number;
  showStatusDot?: boolean;
  statusColor?: string;
  onDelete?: () => void;
}) {
  return (
    <div
      className={`
        group relative flex items-center gap-2.5 w-full pl-3 pr-2 py-2 rounded-lg cursor-pointer
        transition-all duration-150 ease-out
        ${
          isSelected
            ? "bg-gradient-to-r from-accent/12 to-accent/6 shadow-[inset_0_0_0_1px_rgba(6,182,212,0.15)]"
            : "hover:bg-bg-hover/60"
        }
      `}
      onClick={onClick}
    >
      {/* Selection indicator bar */}
      <div
        className={`
          absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full
          transition-all duration-200 ease-out
          ${isSelected ? "bg-accent opacity-100" : "bg-transparent opacity-0 group-hover:bg-text-muted/30 group-hover:opacity-100"}
        `}
      />

      {/* Icon container */}
      <div
        className={`
          relative flex items-center justify-center w-7 h-7 rounded-md shrink-0
          transition-all duration-150
          ${
            isSelected
              ? "bg-accent/15"
              : "bg-bg-tertiary/80 group-hover:bg-bg-elevated"
          }
        `}
      >
        <Icon
          size={15}
          className={`
            transition-colors duration-150
            ${iconClassName || (isSelected ? "text-accent" : "text-text-muted group-hover:text-text-secondary")}
          `}
        />
        {showStatusDot && (
          <span
            className={`
              absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-bg-secondary
              ${statusColor || "bg-emerald"}
            `}
            style={{
              boxShadow: `0 0 6px ${statusColor === "bg-amber" ? "var(--color-amber)" : "var(--color-emerald)"}40`,
            }}
          />
        )}
      </div>

      {/* Label section */}
      <div className="flex-1 min-w-0 flex items-center gap-2">
        <span
          className={`
            text-[13px] font-medium truncate transition-colors duration-150
            ${
              isSelected
                ? "text-text-primary"
                : unreadCount && unreadCount > 0
                  ? "text-text-primary font-semibold"
                  : "text-text-secondary group-hover:text-text-primary"
            }
          `}
        >
          {label}
        </span>
        {sublabel && (
          <span className="text-[10px] text-text-muted font-mono uppercase tracking-wider shrink-0">
            {sublabel}
          </span>
        )}
      </div>

      {/* Right side: unread badge or delete button */}
      <div className="flex items-center gap-1.5 shrink-0">
        {unreadCount && unreadCount > 0 ? (
          <UnreadBadge count={unreadCount} />
        ) : null}
        {onDelete && (
          <button
            className={`
              p-1 rounded-md opacity-0 group-hover:opacity-100
              text-text-muted hover:text-error hover:bg-error/10
              transition-all duration-150
            `}
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            title="Delete channel"
          >
            <X size={12} />
          </button>
        )}
      </div>
    </div>
  );
}

// Section header component
function SectionHeader({
  title,
  count,
  action,
  collapsed,
  onToggle,
}: {
  title: string;
  count?: number;
  action?: React.ReactNode;
  collapsed?: boolean;
  onToggle?: () => void;
}) {
  return (
    <div className="flex items-center justify-between px-3 py-2 mt-1">
      <button
        className="flex items-center gap-1.5 text-[10px] font-bold text-text-muted uppercase tracking-[0.08em] hover:text-text-secondary transition-colors"
        onClick={onToggle}
      >
        {onToggle && (
          <ChevronDown
            size={12}
            className={`transition-transform duration-200 ${collapsed ? "-rotate-90" : ""}`}
          />
        )}
        <span>{title}</span>
        {count !== undefined && count > 0 && (
          <span className="text-[9px] font-semibold text-text-muted/60 tabular-nums">
            {count}
          </span>
        )}
      </button>
      {action}
    </div>
  );
}

export function ChannelList({
  agents,
  planner,
  customChannels,
  selectedChannelId,
  unreadCounts,
  onSelectChannel,
  onCreateChannel,
  onDeleteChannel,
  onSelectAgent,
}: ChannelListProps) {
  const [showCreateInput, setShowCreateInput] = useState(false);
  const [newChannelName, setNewChannelName] = useState("");
  const [channelsCollapsed, setChannelsCollapsed] = useState(false);
  const [agentsCollapsed, setAgentsCollapsed] = useState(false);

  // Calculate total unread for "All" badge
  const totalUnread = Object.values(unreadCounts).reduce(
    (sum, count) => sum + count,
    0
  );

  const handleCreateChannel = () => {
    if (newChannelName.trim()) {
      onCreateChannel(newChannelName.trim());
      setNewChannelName("");
      setShowCreateInput(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleCreateChannel();
    } else if (e.key === "Escape") {
      setShowCreateInput(false);
      setNewChannelName("");
    }
  };

  const hasAgents =
    agents.length > 0 || (planner?.running && planner.plannerId);

  return (
    <div className="flex flex-col">
      {/* ═══ Overview Section ═══ */}
      <div className="px-1 pb-2">
        <ChannelItem
          isSelected={selectedChannelId === null}
          onClick={() => onSelectChannel(null)}
          icon={Hash}
          label="All Messages"
          unreadCount={totalUnread}
        />
      </div>

      {/* ═══ Channels Section ═══ */}
      <SectionHeader
        title="Channels"
        count={customChannels.length}
        collapsed={channelsCollapsed}
        onToggle={() => setChannelsCollapsed(!channelsCollapsed)}
        action={
          <button
            className="p-1 rounded-md text-text-muted hover:text-accent hover:bg-accent/10 transition-all duration-150"
            onClick={(e) => {
              e.stopPropagation();
              setShowCreateInput(true);
            }}
            title="Create channel"
          >
            <Plus size={13} strokeWidth={2.5} />
          </button>
        }
      />

      {!channelsCollapsed && (
        <>
          {/* Create Channel Input */}
          {showCreateInput && (
            <div className="px-2 pb-2 animate-fade-in">
              <div className="flex items-center gap-1.5 p-1 bg-bg-tertiary/50 rounded-lg border border-border-subtle focus-within:border-accent/40 focus-within:bg-bg-tertiary transition-all">
                <div className="pl-2 text-text-muted">
                  <Hash size={14} />
                </div>
                <input
                  type="text"
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="channel-name"
                  autoFocus
                  className="flex-1 px-1 py-1.5 bg-transparent border-none text-[13px] text-text-primary placeholder:text-text-muted/60 focus:outline-none"
                />
                <button
                  className="p-1.5 rounded-md bg-accent/90 text-bg-base hover:bg-accent transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  onClick={handleCreateChannel}
                  disabled={!newChannelName.trim()}
                >
                  <Plus size={12} strokeWidth={3} />
                </button>
                <button
                  className="p-1.5 rounded-md text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors"
                  onClick={() => {
                    setShowCreateInput(false);
                    setNewChannelName("");
                  }}
                >
                  <X size={12} />
                </button>
              </div>
            </div>
          )}

          {/* Custom Channels List */}
          <div className="px-1 space-y-0.5 animate-fade-in">
            {customChannels.map((channel) => (
              <ChannelItem
                key={channel.id}
                isSelected={selectedChannelId === channel.id}
                onClick={() => onSelectChannel(channel.id)}
                icon={MessageCircle}
                label={`#${channel.name}`}
                unreadCount={unreadCounts[channel.id]}
                onDelete={() => onDeleteChannel(channel.id)}
              />
            ))}
            {customChannels.length === 0 && !showCreateInput && hasAgents && (
              <div className="px-3 py-3 text-[11px] text-text-muted/60 text-center italic">
                No custom channels
              </div>
            )}
          </div>
        </>
      )}

      {/* ═══ Agents Section ═══ */}
      {hasAgents && (
        <>
          <SectionHeader
            title="Agents"
            count={agents.length + (planner?.running ? 1 : 0)}
            collapsed={agentsCollapsed}
            onToggle={() => setAgentsCollapsed(!agentsCollapsed)}
          />

          {!agentsCollapsed && (
            <div className="px-1 space-y-0.5 animate-fade-in">
              {/* Planner */}
              {planner?.running && planner.plannerId && (
                <ChannelItem
                  isSelected={false}
                  onClick={() => onSelectAgent(planner.plannerId!)}
                  icon={Brain}
                  label="Planner"
                  sublabel="System"
                  unreadCount={unreadCounts[planner.plannerId]}
                  showStatusDot
                  statusColor="bg-violet"
                />
              )}

              {/* Agent Items - click opens workspace */}
              {agents.map((agent) => {
                const AgentIcon = AGENT_TYPE_ICONS[agent.type] || AtSign;
                return (
                  <ChannelItem
                    key={agent.agentId}
                    isSelected={false}
                    onClick={() => onSelectAgent(agent.agentId)}
                    icon={AgentIcon}
                    label={agent.name}
                    unreadCount={unreadCounts[agent.agentId]}
                    showStatusDot
                    statusColor={
                      agent.status === "running" ? "bg-emerald" : "bg-amber"
                    }
                  />
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Empty state when nothing exists */}
      {!hasAgents && customChannels.length === 0 && !showCreateInput && (
        <div className="px-4 py-6 text-center animate-fade-in">
          <div className="w-10 h-10 mx-auto mb-3 rounded-xl bg-bg-tertiary/50 flex items-center justify-center">
            <MessageCircle size={20} className="text-text-muted/40" />
          </div>
          <p className="text-[12px] text-text-muted/70 leading-relaxed">
            Create a channel or spawn an agent to get started
          </p>
        </div>
      )}
    </div>
  );
}
