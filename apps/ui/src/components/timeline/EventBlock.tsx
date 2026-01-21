import type { AnyNexusEvent } from '@nexus/shared';
import type { LucideIcon } from 'lucide-react';
import {
  // Task icons
  ClipboardList,
  UserCheck,
  RefreshCw,
  Pause,
  XCircle,
  // Agent icons
  Rocket,
  Power,
  HeartPulse,
  Brain,
  // Message icons
  MessageSquare,
  User,
  Hand,
  // Checkpoint icons
  Flag,
  Bookmark,
  // File/Tool icons
  FileEdit,
  Wrench,
  // Error/Policy icons
  ShieldX,
  AlertTriangle,
  Ban,
  // System icons
  Play,
  Square,
  Key,
  KeyRound,
  // Verification icons
  ScanSearch,
  CheckCircle2,
  // Integration icons
  Plug,
  PlugZap,
  // Plan icons
  FileText,
  FileCheck,
  ArrowRight,
  // Knowledge icons
  BookOpen,
  Circle,
} from 'lucide-react';

interface EventBlockProps {
  event: AnyNexusEvent;
  position: number; // 0-1 percentage
  count: number; // Number of events in cluster
  trackHeight: number; // Track height for proper sizing
  isSelected: boolean;
  isHovered: boolean;
  onSelect: () => void;
  onHover: (hovered: boolean) => void;
}

// Event type to icon mapping
const EVENT_ICONS: Record<string, LucideIcon> = {
  // Task events
  TaskCreated: ClipboardList,
  TaskAssigned: UserCheck,
  TaskStatusChanged: RefreshCw,
  TaskPaused: Pause,
  TaskCanceled: XCircle,

  // Agent events
  AgentSpawned: Rocket,
  AgentTerminated: Power,
  AgentHeartbeat: HeartPulse,
  PlannerSpawned: Brain,
  PlannerTerminated: Power,

  // Message events
  MessagePosted: MessageSquare,
  HumanMessagePosted: User,
  HumanInterventionRecorded: Hand,

  // Checkpoint events
  CheckpointCreated: Flag,
  TimelineMarker: Bookmark,

  // File/Tool events
  FileChanged: FileEdit,
  ToolInvoked: Wrench,

  // Error/Policy events
  PolicyDenied: ShieldX,
  WipLimitExceeded: AlertTriangle,
  IntegrationBlocked: Ban,

  // System events
  RunStarted: Play,
  RunStopped: Square,
  LeaseAcquired: Key,
  LeaseReclaimed: KeyRound,

  // Verification events
  VerificationStarted: ScanSearch,
  VerificationFinished: CheckCircle2,

  // Integration events
  IntegrationStarted: Plug,
  IntegrationCompleted: PlugZap,

  // Plan events
  PlanProposed: FileText,
  PlanAccepted: FileCheck,
  PhaseAdvanced: ArrowRight,

  // Knowledge events
  KnowledgeUpdated: BookOpen,
};

const DEFAULT_ICON = Circle;

// Event type to color mapping - solid colors for clip-style blocks
const EVENT_COLORS: Record<string, { bg: string; border: string; glow: string }> = {
  // Task events - Cyan
  TaskCreated: { bg: 'bg-cyan-500', border: 'border-cyan-400', glow: 'shadow-cyan-500/40' },
  TaskAssigned: { bg: 'bg-cyan-400', border: 'border-cyan-300', glow: 'shadow-cyan-400/40' },
  TaskStatusChanged: { bg: 'bg-cyan-400', border: 'border-cyan-300', glow: 'shadow-cyan-400/40' },
  TaskPaused: { bg: 'bg-cyan-300', border: 'border-cyan-200', glow: 'shadow-cyan-300/40' },
  TaskCanceled: { bg: 'bg-cyan-600', border: 'border-cyan-500', glow: 'shadow-cyan-600/40' },

  // Agent events - Emerald
  AgentSpawned: { bg: 'bg-emerald-500', border: 'border-emerald-400', glow: 'shadow-emerald-500/40' },
  AgentTerminated: { bg: 'bg-emerald-600', border: 'border-emerald-500', glow: 'shadow-emerald-600/40' },
  AgentHeartbeat: { bg: 'bg-emerald-300', border: 'border-emerald-200', glow: 'shadow-emerald-300/40' },
  PlannerSpawned: { bg: 'bg-emerald-400', border: 'border-emerald-300', glow: 'shadow-emerald-400/40' },
  PlannerTerminated: { bg: 'bg-emerald-500', border: 'border-emerald-400', glow: 'shadow-emerald-500/40' },

  // Message events - Violet
  MessagePosted: { bg: 'bg-violet-400', border: 'border-violet-300', glow: 'shadow-violet-400/40' },
  HumanMessagePosted: { bg: 'bg-violet-500', border: 'border-violet-400', glow: 'shadow-violet-500/40' },
  HumanInterventionRecorded: { bg: 'bg-violet-600', border: 'border-violet-500', glow: 'shadow-violet-600/40' },

  // Checkpoint events - Amber
  CheckpointCreated: { bg: 'bg-amber-500', border: 'border-amber-400', glow: 'shadow-amber-500/40' },
  TimelineMarker: { bg: 'bg-amber-400', border: 'border-amber-300', glow: 'shadow-amber-400/40' },

  // File events - Teal
  FileChanged: { bg: 'bg-teal-400', border: 'border-teal-300', glow: 'shadow-teal-400/40' },
  ToolInvoked: { bg: 'bg-teal-500', border: 'border-teal-400', glow: 'shadow-teal-500/40' },

  // Error/Policy events - Rose
  PolicyDenied: { bg: 'bg-rose-500', border: 'border-rose-400', glow: 'shadow-rose-500/40' },
  WipLimitExceeded: { bg: 'bg-rose-400', border: 'border-rose-300', glow: 'shadow-rose-400/40' },
  IntegrationBlocked: { bg: 'bg-rose-500', border: 'border-rose-400', glow: 'shadow-rose-500/40' },

  // System events - Slate
  RunStarted: { bg: 'bg-slate-500', border: 'border-slate-400', glow: 'shadow-slate-500/40' },
  RunStopped: { bg: 'bg-slate-600', border: 'border-slate-500', glow: 'shadow-slate-600/40' },
  LeaseAcquired: { bg: 'bg-slate-400', border: 'border-slate-300', glow: 'shadow-slate-400/40' },
  LeaseReclaimed: { bg: 'bg-slate-400', border: 'border-slate-300', glow: 'shadow-slate-400/40' },

  // Verification events - Blue
  VerificationStarted: { bg: 'bg-blue-400', border: 'border-blue-300', glow: 'shadow-blue-400/40' },
  VerificationFinished: { bg: 'bg-blue-500', border: 'border-blue-400', glow: 'shadow-blue-500/40' },

  // Integration events - Indigo
  IntegrationStarted: { bg: 'bg-indigo-400', border: 'border-indigo-300', glow: 'shadow-indigo-400/40' },
  IntegrationCompleted: { bg: 'bg-indigo-500', border: 'border-indigo-400', glow: 'shadow-indigo-500/40' },

  // Plan events - Purple
  PlanProposed: { bg: 'bg-purple-400', border: 'border-purple-300', glow: 'shadow-purple-400/40' },
  PlanAccepted: { bg: 'bg-purple-500', border: 'border-purple-400', glow: 'shadow-purple-500/40' },
  PhaseAdvanced: { bg: 'bg-purple-400', border: 'border-purple-300', glow: 'shadow-purple-400/40' },

  // Knowledge events - Sky
  KnowledgeUpdated: { bg: 'bg-sky-400', border: 'border-sky-300', glow: 'shadow-sky-400/40' },
};

const DEFAULT_COLORS = { bg: 'bg-gray-400', border: 'border-gray-300', glow: 'shadow-gray-400/40' };

// Format timestamp for tooltip
function formatEventTime(ts: string): string {
  const date = new Date(ts);
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

const MIN_BLOCK_WIDTH = 20; // Width to accommodate icons
const MIN_BLOCK_WIDTH_NO_ICON = 8; // Smaller width for clustered events
const BLOCK_HEIGHT_RATIO = 0.65; // Height as percentage of track height

export function EventBlock({
  event,
  position,
  count,
  trackHeight,
  isSelected,
  isHovered,
  onSelect,
  onHover,
}: EventBlockProps) {
  const colors = EVENT_COLORS[event.type] || DEFAULT_COLORS;
  const Icon = EVENT_ICONS[event.type] || DEFAULT_ICON;
  const blockHeight = Math.round(trackHeight * BLOCK_HEIGHT_RATIO);
  const showIcon = count === 1;
  const iconSize = Math.max(10, Math.min(14, blockHeight - 8));

  return (
    <button
      className={`absolute top-1/2 rounded cursor-pointer transition-all duration-150 border flex items-center justify-center ${colors.bg} ${colors.border} ${
        isSelected
          ? `ring-2 ring-white/80 ring-offset-1 ring-offset-transparent z-20 shadow-lg ${colors.glow}`
          : ''
      } ${
        isHovered && !isSelected
          ? `z-10 shadow-md ${colors.glow} brightness-110`
          : ''
      }`}
      style={{
        left: `${position * 100}%`,
        minWidth: showIcon ? MIN_BLOCK_WIDTH : MIN_BLOCK_WIDTH_NO_ICON,
        height: blockHeight,
        paddingLeft: 3,
        paddingRight: 3,
        transform: `translateX(-50%) translateY(-50%) ${isHovered || isSelected ? 'scale(1.05)' : ''}`,
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      title={`${event.type}\n${formatEventTime(event.ts)}\nseq: ${event.seq}`}
    >
      {/* Inner shine effect for depth */}
      <div className="absolute inset-0 rounded bg-gradient-to-b from-white/20 to-transparent pointer-events-none" />

      {/* Icon for single events */}
      {showIcon && (
        <Icon
          size={iconSize}
          className="text-white drop-shadow-sm relative z-10"
          strokeWidth={2.5}
        />
      )}

      {/* Cluster count badge */}
      {count > 1 && (
        <span className="text-[9px] font-bold text-white drop-shadow-sm flex items-center justify-center relative z-10">
          {count}
        </span>
      )}
    </button>
  );
}
