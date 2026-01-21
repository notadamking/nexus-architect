import type { TaskPriority } from '@nexus/shared';
import { AlertTriangle, ArrowUp, Minus, ArrowDown } from 'lucide-react';

interface PriorityBadgeProps {
  priority: TaskPriority;
  size?: 'sm' | 'md';
  showLabel?: boolean;
}

const priorityConfig: Record<TaskPriority, {
  bg: string;
  text: string;
  border: string;
  icon: typeof AlertTriangle;
  label: string;
  glow: string;
}> = {
  urgent: {
    bg: 'bg-red-500/15',
    text: 'text-red-400',
    border: 'border-red-500/30',
    icon: AlertTriangle,
    label: 'Urgent',
    glow: 'shadow-red-500/20',
  },
  high: {
    bg: 'bg-amber-500/15',
    text: 'text-amber-400',
    border: 'border-amber-500/30',
    icon: ArrowUp,
    label: 'High',
    glow: 'shadow-amber-500/20',
  },
  medium: {
    bg: 'bg-sky-500/15',
    text: 'text-sky-400',
    border: 'border-sky-500/30',
    icon: Minus,
    label: 'Medium',
    glow: 'shadow-sky-500/20',
  },
  low: {
    bg: 'bg-slate-500/15',
    text: 'text-slate-400',
    border: 'border-slate-500/30',
    icon: ArrowDown,
    label: 'Low',
    glow: 'shadow-slate-500/20',
  },
};

export function PriorityBadge({ priority, size = 'sm', showLabel = true }: PriorityBadgeProps) {
  const config = priorityConfig[priority];
  const Icon = config.icon;

  const sizeClasses = size === 'sm'
    ? 'px-2 py-1 text-[10px] gap-1'
    : 'px-3 py-1.5 text-[11px] gap-1.5';

  const iconSize = size === 'sm' ? 10 : 12;

  return (
    <span className={`
      inline-flex items-center font-bold uppercase tracking-wider rounded-md
      border transition-all duration-200
      ${config.bg} ${config.text} ${config.border}
      ${sizeClasses}
    `}>
      <Icon size={iconSize} className="shrink-0" />
      {showLabel && <span>{config.label}</span>}
    </span>
  );
}

export function PriorityDot({ priority }: { priority: TaskPriority }) {
  const colors: Record<TaskPriority, string> = {
    urgent: 'bg-red-500',
    high: 'bg-amber-500',
    medium: 'bg-sky-500',
    low: 'bg-slate-500',
  };

  return (
    <span className={`w-2 h-2 rounded-full ${colors[priority]}`} />
  );
}
