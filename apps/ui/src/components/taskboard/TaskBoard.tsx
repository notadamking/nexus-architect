import { useState } from 'react';
import { useStore } from '../../store/index.js';
import { TaskColumn } from './TaskColumn.js';
import { TaskCreateModal } from './TaskCreateModal.js';
import { TaskDetailModal } from './TaskDetailModal.js';
import type { TaskView, TaskStatus } from '@nexus/shared';

const COLUMNS: { status: TaskStatus; title: string }[] = [
  { status: 'proposed', title: 'Proposed' },
  { status: 'ready', title: 'Ready' },
  { status: 'in_progress', title: 'In Progress' },
  { status: 'verify', title: 'Verify' },
  { status: 'done', title: 'Done' },
];

export function TaskBoard() {
  const { tasks } = useStore((s) => s.views);
  const sendCommand = useStore((s) => s.sendCommand);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState<TaskView | null>(null);

  const handleCreateTask = async (data: {
    title: string;
    description: string;
    acceptanceCriteria: string[];
  }) => {
    await sendCommand({
      type: 'task:create',
      ...data,
    });
    setShowCreateModal(false);
  };

  const handleStatusChange = async (taskId: string, newStatus: TaskStatus) => {
    await sendCommand({
      type: 'task:update',
      taskId,
      status: newStatus,
    });
  };

  const handlePauseTask = async (taskId: string) => {
    await sendCommand({
      type: 'task:pause',
      taskId,
    });
  };

  const handleCancelTask = async (taskId: string) => {
    await sendCommand({
      type: 'task:cancel',
      taskId,
    });
  };

  const getTasksForColumn = (status: TaskStatus) =>
    tasks.filter((t) => t.status === status);

  return (
    <div className="task-board">
      <div className="task-board-header">
        <h3>Tasks</h3>
        <button className="create-task-btn" onClick={() => setShowCreateModal(true)}>
          + New Task
        </button>
      </div>

      <div className="task-columns">
        {COLUMNS.map(({ status, title }) => (
          <TaskColumn
            key={status}
            title={title}
            status={status}
            tasks={getTasksForColumn(status)}
            onTaskClick={setSelectedTask}
            onStatusChange={handleStatusChange}
          />
        ))}
      </div>

      {showCreateModal && (
        <TaskCreateModal
          onSubmit={handleCreateTask}
          onCancel={() => setShowCreateModal(false)}
        />
      )}

      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
          onStatusChange={handleStatusChange}
          onPause={handlePauseTask}
          onCancel={handleCancelTask}
        />
      )}
    </div>
  );
}
