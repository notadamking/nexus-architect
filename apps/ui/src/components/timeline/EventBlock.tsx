import type { AnyNexusEvent } from '@nexus/shared';

interface EventBlockProps {
  event: AnyNexusEvent;
  position: number; // 0-1 percentage
  count: number; // Number of events in cluster
  isSelected: boolean;
  isHovered: boolean;
  onSelect: () => void;
  onHover: (hovered: boolean) => void;
}

// Event type to color mapping based on design system
const EVENT_COLORS: Record<string, string> = {
  // Task events - Cyan
  TaskCreated: 'bg-cyan-500',
  TaskAssigned: 'bg-cyan-400',
  TaskStatusChanged: 'bg-cyan-400',
  TaskPaused: 'bg-cyan-300',
  TaskCanceled: 'bg-cyan-600',

  // Agent events - Emerald
  AgentSpawned: 'bg-emerald-500',
  AgentTerminated: 'bg-emerald-600',
  AgentHeartbeat: 'bg-emerald-300',
  PlannerSpawned: 'bg-emerald-400',
  PlannerTerminated: 'bg-emerald-500',

  // Message events - Violet
  MessagePosted: 'bg-violet-400',
  HumanMessagePosted: 'bg-violet-500',
  HumanInterventionRecorded: 'bg-violet-600',

  // Checkpoint events - Amber
  CheckpointCreated: 'bg-amber-500',
  TimelineMarker: 'bg-amber-400',

  // File events - Teal
  FileChanged: 'bg-teal-400',
  ToolInvoked: 'bg-teal-500',

  // Error/Policy events - Rose
  PolicyDenied: 'bg-rose-500',
  WipLimitExceeded: 'bg-rose-400',
  IntegrationBlocked: 'bg-rose-500',

  // System events - Gray
  RunStarted: 'bg-gray-500',
  RunStopped: 'bg-gray-600',
  LeaseAcquired: 'bg-gray-400',
  LeaseReclaimed: 'bg-gray-400',

  // Verification events - Blue
  VerificationStarted: 'bg-blue-400',
  VerificationFinished: 'bg-blue-500',

  // Integration events - Indigo
  IntegrationStarted: 'bg-indigo-400',
  IntegrationCompleted: 'bg-indigo-500',

  // Plan events - Purple
  PlanProposed: 'bg-purple-400',
  PlanAccepted: 'bg-purple-500',
  PhaseAdvanced: 'bg-purple-400',

  // Knowledge events - Sky
  KnowledgeUpdated: 'bg-sky-400',
};

const EVENT_ICONS: Record<string, string> = {
  TaskCreated: '📋',
  TaskAssigned: '➡️',
  TaskStatusChanged: '🔄',
  AgentSpawned: '🚀',
  AgentTerminated: '🛑',
  MessagePosted: '💬',
  HumanMessagePosted: '👤',
  CheckpointCreated: '🏁',
  FileChanged: '📄',
  ToolInvoked: '🔧',
  PolicyDenied: '⛔',
  TimelineMarker: '📍',
};

const MIN_BLOCK_WIDTH = 4;

export function EventBlock({
  event,
  position,
  count,
  isSelected,
  isHovered,
  onSelect,
  onHover,
}: EventBlockProps) {
  const colorClass = EVENT_COLORS[event.type] || 'bg-gray-400';
  const icon = EVENT_ICONS[event.type];

  return (
    <button
      className={`absolute top-1/2 -translate-y-1/2 rounded cursor-pointer transition-all ${colorClass} ${
        isSelected
          ? 'ring-2 ring-accent ring-offset-1 ring-offset-bg-primary z-10'
          : ''
      } ${
        isHovered ? 'scale-110 z-10' : ''
      }`}
      style={{
        left: `${position * 100}%`,
        minWidth: MIN_BLOCK_WIDTH,
        height: count > 1 ? 18 : 14,
        paddingLeft: count > 1 || icon ? 2 : 0,
        paddingRight: count > 1 || icon ? 2 : 0,
        transform: `translateX(-50%) translateY(-50%) ${isHovered ? 'scale(1.1)' : ''}`,
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      title={`${event.type} (seq: ${event.seq})`}
    >
      {/* Cluster count badge */}
      {count > 1 && (
        <span className="text-[8px] font-bold text-white/90 flex items-center justify-center">
          {count}
        </span>
      )}

      {/* Icon for single events when zoomed in */}
      {count === 1 && icon && (
        <span className="text-[10px] leading-none">{icon}</span>
      )}
    </button>
  );
}
