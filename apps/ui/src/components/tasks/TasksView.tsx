import { useState, useMemo } from 'react';
import type { TaskView, TaskStatus, TaskPriority } from '@nexus/shared';
import { useStore } from '../../store';
import { TasksToolbar } from './TasksToolbar';
import { TasksTableView } from './TasksTableView';
import { TasksKanbanView } from './TasksKanbanView';
import { TaskEditModal } from './TaskEditModal';

export function TasksView() {
  const tasks = useStore((s) => s.views.tasks);
  const agents = useStore((s) => s.views.agents);
  const { viewMode, sortField, sortDirection, filters } = useStore((s) => s.views.tasksViewState);
  const sendCommand = useStore((s) => s.sendCommand);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskView | null>(null);

  // Filter tasks
  const filteredTasks = useMemo(() => {
    let result = [...tasks];

    // Apply status filter
    if (filters.status && filters.status.length > 0) {
      result = result.filter((t) => filters.status!.includes(t.status));
    }

    // Apply priority filter
    if (filters.priority && filters.priority.length > 0) {
      result = result.filter((t) => filters.priority!.includes(t.priority ?? 'medium'));
    }

    // Apply search filter
    if (filters.searchQuery) {
      const query = filters.searchQuery.toLowerCase();
      result = result.filter(
        (t) =>
          t.title.toLowerCase().includes(query) ||
          t.description?.toLowerCase().includes(query) ||
          t.taskId.toLowerCase().includes(query)
      );
    }

    // Sort tasks (for table view)
    if (viewMode === 'table') {
      const priorityOrder: Record<TaskPriority, number> = {
        urgent: 0,
        high: 1,
        medium: 2,
        low: 3,
      };

      result.sort((a, b) => {
        let comparison = 0;

        switch (sortField) {
          case 'taskId':
            comparison = a.taskId.localeCompare(b.taskId);
            break;
          case 'title':
            comparison = a.title.localeCompare(b.title);
            break;
          case 'status':
            comparison = a.status.localeCompare(b.status);
            break;
          case 'priority':
            comparison = priorityOrder[a.priority ?? 'medium'] - priorityOrder[b.priority ?? 'medium'];
            break;
          case 'createdAt':
            comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
            break;
          case 'assignedTo':
            comparison = (a.assignedTo ?? '').localeCompare(b.assignedTo ?? '');
            break;
        }

        return sortDirection === 'asc' ? comparison : -comparison;
      });
    }

    return result;
  }, [tasks, filters, viewMode, sortField, sortDirection]);

  const handleCreateTask = async (data: {
    title: string;
    description: string;
    acceptanceCriteria: string[];
    priority: TaskPriority;
    assignedTo?: string | null;
  }) => {
    try {
      await sendCommand({
        type: 'task:create',
        title: data.title,
        description: data.description,
        acceptanceCriteria: data.acceptanceCriteria,
        priority: data.priority,
        assignedTo: data.assignedTo,
      });
      setShowCreateModal(false);
    } catch (error) {
      console.error('Failed to create task:', error);
    }
  };

  const handleStatusChange = async (taskId: string, status: TaskStatus) => {
    try {
      await sendCommand({
        type: 'task:update',
        taskId,
        status,
      });
    } catch (error) {
      console.error('Failed to update task status:', error);
    }
  };

  const handlePriorityChange = async (taskId: string, priority: TaskPriority) => {
    try {
      await sendCommand({
        type: 'task:update',
        taskId,
        priority,
      });
    } catch (error) {
      console.error('Failed to update task priority:', error);
    }
  };

  const handleAssigneeChange = async (taskId: string, assignedTo: string | null) => {
    try {
      await sendCommand({
        type: 'task:update',
        taskId,
        assignedTo,
      });
    } catch (error) {
      console.error('Failed to update task assignee:', error);
    }
  };

  const handleTaskClick = (task: TaskView) => {
    setEditingTask(task);
  };

  const handleUpdateTask = async (data: {
    title: string;
    description: string;
    acceptanceCriteria: string[];
    priority: TaskPriority;
    status?: TaskStatus;
    assignedTo?: string | null;
  }) => {
    if (!editingTask) return;

    try {
      // Update all task fields
      await sendCommand({
        type: 'task:update',
        taskId: editingTask.taskId,
        title: data.title,
        description: data.description,
        acceptanceCriteria: data.acceptanceCriteria,
        priority: data.priority,
        status: data.status,
        assignedTo: data.assignedTo,
      });
      setEditingTask(null);
    } catch (error) {
      console.error('Failed to update task:', error);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      await sendCommand({
        type: 'task:delete',
        taskId,
      });
    } catch (error) {
      console.error('Failed to delete task:', error);
    }
  };

  return (
    <div className="h-full flex flex-col">
      {/* Toolbar */}
      <div className="shrink-0 mb-5">
        <TasksToolbar
          onCreateTask={() => setShowCreateModal(true)}
          taskCount={filteredTasks.length}
        />
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {viewMode === 'table' ? (
          <TasksTableView
            tasks={filteredTasks}
            agents={agents}
            onTaskClick={handleTaskClick}
            onStatusChange={handleStatusChange}
            onPriorityChange={handlePriorityChange}
            onAssigneeChange={handleAssigneeChange}
            onDelete={handleDeleteTask}
          />
        ) : (
          <TasksKanbanView
            tasks={filteredTasks}
            onTaskClick={handleTaskClick}
            onStatusChange={handleStatusChange}
            onCreateTask={() => setShowCreateModal(true)}
          />
        )}
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <TaskEditModal
          agents={agents}
          onSubmit={handleCreateTask}
          onCancel={() => setShowCreateModal(false)}
        />
      )}

      {/* Edit Modal */}
      {editingTask && (
        <TaskEditModal
          task={editingTask}
          agents={agents}
          onSubmit={handleUpdateTask}
          onCancel={() => setEditingTask(null)}
        />
      )}
    </div>
  );
}
