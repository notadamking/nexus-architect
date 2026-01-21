import type { TaskView, TaskStatus } from '@nexus/shared';
import { TaskCard } from './TaskCard.js';

interface TaskColumnProps {
  title: string;
  status: TaskStatus;
  tasks: TaskView[];
  wipLimit?: number;
  onTaskClick: (task: TaskView) => void;
  onStatusChange: (taskId: string, status: TaskStatus) => void;
}

export function TaskColumn({
  title,
  status,
  tasks,
  wipLimit,
  onTaskClick,
  onStatusChange,
}: TaskColumnProps) {
  const isAtLimit = wipLimit !== undefined && tasks.length >= wipLimit;

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.currentTarget.classList.add('drag-over');
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.currentTarget.classList.remove('drag-over');
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.currentTarget.classList.remove('drag-over');

    const taskId = e.dataTransfer.getData('text/plain');
    if (taskId) {
      onStatusChange(taskId, status);
    }
  };

  return (
    <div
      className={`task-column ${isAtLimit ? 'at-limit' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="column-header">
        <span className="column-title">{title}</span>
        <span className="column-count">
          {tasks.length}
          {wipLimit !== undefined && ` / ${wipLimit}`}
        </span>
      </div>

      {isAtLimit && (
        <div className="wip-warning">WIP limit reached</div>
      )}

      <div className="column-tasks">
        {tasks.map((task) => (
          <TaskCard
            key={task.taskId}
            task={task}
            onClick={() => onTaskClick(task)}
          />
        ))}

        {tasks.length === 0 && (
          <div className="empty-column">No tasks</div>
        )}
      </div>
    </div>
  );
}
