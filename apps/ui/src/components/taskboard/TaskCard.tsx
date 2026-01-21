import { Bot, Link } from 'lucide-react';
import type { TaskView } from '@nexus/shared';

interface TaskCardProps {
  task: TaskView;
  onClick: () => void;
}

export function TaskCard({ task, onClick }: TaskCardProps) {
  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('text/plain', task.taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  return (
    <div
      className={`task-card status-${task.status}`}
      onClick={onClick}
      draggable
      onDragStart={handleDragStart}
    >
      <div className="task-header">
        <span className="task-id">{task.taskId.slice(0, 8)}</span>
      </div>

      <h4 className="task-title">{task.title}</h4>

      {task.assignedTo && (
        <div className="task-assignee">
          <Bot size={12} className="assignee-icon" />
          <span className="assignee-name">{task.assignedTo}</span>
        </div>
      )}

      {task.acceptanceCriteria && task.acceptanceCriteria.length > 0 && (
        <div className="task-criteria">
          <span className="criteria-count">
            {task.acceptanceCriteria.length}
          </span>
          criteria
        </div>
      )}

      {task.dependencies && task.dependencies.length > 0 && (
        <div className="task-deps">
          <Link size={12} className="deps-icon" />
          <span className="deps-count">{task.dependencies.length}</span>
        </div>
      )}
    </div>
  );
}
