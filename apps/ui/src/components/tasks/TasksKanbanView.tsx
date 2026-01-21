import { useMemo } from 'react';
import type { TaskView, TaskStatus, TaskPriority } from '@nexus/shared';
import { TaskKanbanColumn } from './TaskKanbanColumn';

interface TasksKanbanViewProps {
  tasks: TaskView[];
  onTaskClick: (task: TaskView) => void;
  onStatusChange: (taskId: string, status: TaskStatus) => void;
  onCreateTask?: () => void;
}

const visibleStatuses: TaskStatus[] = ['proposed', 'ready', 'in_progress', 'verify', 'done'];

export function TasksKanbanView({
  tasks,
  onTaskClick,
  onStatusChange,
  onCreateTask,
}: TasksKanbanViewProps) {
  // Group tasks by status
  const tasksByStatus = useMemo(() => {
    const groups: Record<TaskStatus, TaskView[]> = {
      proposed: [],
      ready: [],
      in_progress: [],
      verify: [],
      done: [],
      paused: [],
      canceled: [],
    };

    for (const task of tasks) {
      groups[task.status].push(task);
    }

    // Sort each group by priority (urgent first) then by creation date
    const priorityOrder: Record<TaskPriority, number> = {
      urgent: 0,
      high: 1,
      medium: 2,
      low: 3,
    };

    for (const status of Object.keys(groups) as TaskStatus[]) {
      groups[status].sort((a, b) => {
        const aPriority = priorityOrder[a.priority ?? 'medium'];
        const bPriority = priorityOrder[b.priority ?? 'medium'];
        if (aPriority !== bPriority) return aPriority - bPriority;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
    }

    return groups;
  }, [tasks]);

  const handleDrop = (taskId: string, newStatus: TaskStatus) => {
    onStatusChange(taskId, newStatus);
  };

  return (
    <div className="flex gap-4 overflow-x-auto pb-4 h-full scrollbar-thin scrollbar-thumb-border-subtle scrollbar-track-transparent">
      {visibleStatuses.map((status) => (
        <TaskKanbanColumn
          key={status}
          status={status}
          tasks={tasksByStatus[status]}
          onTaskClick={onTaskClick}
          onDrop={handleDrop}
          onCreateTask={status === 'proposed' ? onCreateTask : undefined}
        />
      ))}
    </div>
  );
}
