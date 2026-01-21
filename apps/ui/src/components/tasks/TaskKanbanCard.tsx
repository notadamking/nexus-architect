import { useMemo } from 'react';
import type { TaskView, TaskPriority } from '@nexus/shared';
import { Bot, GripVertical, Clock, CheckCircle2 } from 'lucide-react';
import { PriorityBadge } from './PriorityBadge';

interface TaskKanbanCardProps {
  task: TaskView;
  onClick: () => void;
  isDragging?: boolean;
}

export function TaskKanbanCard({ task, onClick, isDragging }: TaskKanbanCardProps) {
  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('application/json', JSON.stringify({ taskId: task.taskId }));
    e.dataTransfer.effectAllowed = 'move';
  };

  const criteriaCount = task.acceptanceCriteria?.length ?? 0;

  const timeAgo = useMemo(() => {
    const now = new Date();
    const created = new Date(task.createdAt);
    const diffMs = now.getTime() - created.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMins = Math.floor(diffMs / (1000 * 60));

    if (diffDays > 0) return `${diffDays}d ago`;
    if (diffHours > 0) return `${diffHours}h ago`;
    if (diffMins > 0) return `${diffMins}m ago`;
    return 'Just now';
  }, [task.createdAt]);

  const priorityBorderColors: Record<TaskPriority, string> = {
    urgent: 'border-l-red-500',
    high: 'border-l-amber-500',
    medium: 'border-l-sky-500',
    low: 'border-l-slate-500',
  };

  return (
    <div
      className={`
        group relative bg-bg-tertiary/80 border border-border-subtle rounded-xl
        cursor-pointer transition-all duration-200
        hover:bg-bg-elevated hover:border-border hover:shadow-lg hover:shadow-black/20
        ${isDragging ? 'opacity-50 scale-[0.98]' : ''}
        border-l-[3px] ${priorityBorderColors[task.priority ?? 'medium']}
      `}
      onClick={onClick}
      draggable
      onDragStart={handleDragStart}
    >
      {/* Drag Handle */}
      <div className="absolute left-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing">
        <GripVertical size={14} className="text-text-muted" />
      </div>

      <div className="p-4 pl-6">
        {/* Header with ID and Priority */}
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="text-[10px] font-mono text-text-muted uppercase tracking-wide">
            #{task.taskId.slice(0, 8)}
          </span>
          {task.priority && (
            <PriorityBadge priority={task.priority} size="sm" showLabel={false} />
          )}
        </div>

        {/* Title */}
        <h4 className="text-[13px] font-medium text-text-primary leading-snug mb-3 line-clamp-2">
          {task.title}
        </h4>

        {/* Footer */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Assignee */}
          {task.assignedTo && (
            <div className="flex items-center gap-1.5 text-[11px] text-text-secondary bg-bg-primary/50 px-2 py-1 rounded-md">
              <Bot size={11} className="text-emerald" />
              <span className="truncate max-w-[80px]">{task.assignedTo.slice(0, 12)}</span>
            </div>
          )}

          {/* Criteria count */}
          {criteriaCount > 0 && (
            <div className="flex items-center gap-1.5 text-[11px] text-text-muted">
              <CheckCircle2 size={11} />
              <span>{criteriaCount}</span>
            </div>
          )}

          {/* Time */}
          <div className="flex items-center gap-1 text-[10px] text-text-muted ml-auto">
            <Clock size={10} />
            <span>{timeAgo}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
