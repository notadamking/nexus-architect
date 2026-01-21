import { useState } from 'react';
import type { TaskView, TaskStatus } from '@nexus/shared';
import { TaskKanbanCard } from './TaskKanbanCard';
import { Plus } from 'lucide-react';

interface TaskKanbanColumnProps {
  status: TaskStatus;
  tasks: TaskView[];
  onTaskClick: (task: TaskView) => void;
  onDrop: (taskId: string, newStatus: TaskStatus) => void;
  onCreateTask?: () => void;
}

const statusConfig: Record<TaskStatus, {
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  dotColor: string;
}> = {
  proposed: {
    label: 'Proposed',
    color: 'text-slate-400',
    bgColor: 'bg-slate-500/10',
    borderColor: 'border-slate-500/20',
    dotColor: 'bg-slate-500',
  },
  ready: {
    label: 'Ready',
    color: 'text-sky-400',
    bgColor: 'bg-sky-500/10',
    borderColor: 'border-sky-500/20',
    dotColor: 'bg-sky-500',
  },
  in_progress: {
    label: 'In Progress',
    color: 'text-accent',
    bgColor: 'bg-accent/10',
    borderColor: 'border-accent/20',
    dotColor: 'bg-accent',
  },
  verify: {
    label: 'Verify',
    color: 'text-amber-400',
    bgColor: 'bg-amber-500/10',
    borderColor: 'border-amber-500/20',
    dotColor: 'bg-amber-500',
  },
  done: {
    label: 'Done',
    color: 'text-emerald-400',
    bgColor: 'bg-emerald-500/10',
    borderColor: 'border-emerald-500/20',
    dotColor: 'bg-emerald-500',
  },
  paused: {
    label: 'Paused',
    color: 'text-violet-400',
    bgColor: 'bg-violet-500/10',
    borderColor: 'border-violet-500/20',
    dotColor: 'bg-violet-500',
  },
  canceled: {
    label: 'Canceled',
    color: 'text-red-400',
    bgColor: 'bg-red-500/10',
    borderColor: 'border-red-500/20',
    dotColor: 'bg-red-500',
  },
};

export function TaskKanbanColumn({
  status,
  tasks,
  onTaskClick,
  onDrop,
  onCreateTask,
}: TaskKanbanColumnProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const config = statusConfig[status];

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    try {
      const data = JSON.parse(e.dataTransfer.getData('application/json'));
      if (data.taskId) {
        onDrop(data.taskId, status);
      }
    } catch {
      // Ignore parse errors
    }
  };

  return (
    <div
      className={`
        flex flex-col min-w-[280px] max-w-[320px] bg-bg-secondary rounded-xl
        border transition-all duration-200
        ${isDragOver ? 'border-accent bg-accent/5 shadow-lg shadow-accent/10' : 'border-border-subtle'}
      `}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Column Header */}
      <div className={`flex items-center gap-3 px-4 py-3.5 border-b ${config.borderColor} ${config.bgColor}`}>
        <div className="flex items-center gap-2.5">
          <span className={`w-2.5 h-2.5 rounded-full ${config.dotColor}`} />
          <h3 className={`text-[13px] font-semibold ${config.color}`}>
            {config.label}
          </h3>
        </div>
        <span className="text-[11px] font-medium text-text-muted bg-bg-primary/60 px-2 py-0.5 rounded-full">
          {tasks.length}
        </span>
        {status === 'proposed' && onCreateTask && (
          <button
            className="ml-auto p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-bg-hover transition-all"
            onClick={onCreateTask}
            title="Add task"
          >
            <Plus size={14} />
          </button>
        )}
      </div>

      {/* Cards Container */}
      <div className="flex-1 p-3 space-y-2.5 overflow-y-auto max-h-[calc(100vh-280px)] scrollbar-thin scrollbar-thumb-border-subtle scrollbar-track-transparent">
        {tasks.length === 0 ? (
          <div className={`
            flex items-center justify-center h-24 border-2 border-dashed rounded-xl
            transition-all duration-200
            ${isDragOver ? 'border-accent bg-accent/5' : 'border-border-subtle'}
          `}>
            <span className="text-[12px] text-text-muted">
              {isDragOver ? 'Drop here' : 'No tasks'}
            </span>
          </div>
        ) : (
          tasks.map((task) => (
            <TaskKanbanCard
              key={task.taskId}
              task={task}
              onClick={() => onTaskClick(task)}
            />
          ))
        )}
      </div>
    </div>
  );
}
