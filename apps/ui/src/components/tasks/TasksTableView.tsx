import type { TaskView, TaskStatus, TaskPriority, AgentView } from '@nexus/shared';
import { useStore, TasksViewState } from '../../store';
import { TaskRow } from './TaskRow';
import { ArrowUp, ArrowDown, Inbox } from 'lucide-react';

interface TasksTableViewProps {
  tasks: TaskView[];
  agents: AgentView[];
  onTaskClick: (task: TaskView) => void;
  onStatusChange: (taskId: string, status: TaskStatus) => void;
  onPriorityChange: (taskId: string, priority: TaskPriority) => void;
  onAssigneeChange: (taskId: string, assignedTo: string | null) => void;
  onDelete: (taskId: string) => void;
}

type SortField = TasksViewState['sortField'];

const columns: { key: SortField; label: string; width: string }[] = [
  { key: 'taskId', label: 'ID', width: 'w-24' },
  { key: 'title', label: 'Title', width: 'flex-1' },
  { key: 'status', label: 'Status', width: 'w-36' },
  { key: 'priority', label: 'Priority', width: 'w-28' },
  { key: 'assignedTo', label: 'Assignee', width: 'w-32' },
  { key: 'createdAt', label: 'Created', width: 'w-24' },
];

export function TasksTableView({
  tasks,
  agents,
  onTaskClick,
  onStatusChange,
  onPriorityChange,
  onAssigneeChange,
  onDelete,
}: TasksTableViewProps) {
  const { sortField, sortDirection } = useStore((s) => s.views.tasksViewState);
  const setTasksSort = useStore((s) => s.setTasksSort);

  const handleSort = (field: SortField) => {
    if (field === sortField) {
      setTasksSort(field, sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setTasksSort(field, 'asc');
    }
  };

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return null;
    return sortDirection === 'asc' ? (
      <ArrowUp size={12} className="text-accent" />
    ) : (
      <ArrowDown size={12} className="text-accent" />
    );
  };

  if (tasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full py-20 animate-fade-in-up">
        <div className="w-16 h-16 rounded-2xl bg-bg-tertiary border border-border-subtle flex items-center justify-center mb-5">
          <Inbox size={32} className="text-text-muted" />
        </div>
        <p className="text-[16px] font-medium text-text-secondary mb-2">
          No Tasks Found
        </p>
        <p className="text-[13px] text-text-muted max-w-[280px] text-center leading-relaxed">
          Create a new task or adjust your filters to see tasks here
        </p>
      </div>
    );
  }

  return (
    <div className="bg-bg-secondary rounded-xl border border-border-subtle overflow-visible shadow-lg">
      <table className="w-full">
        <thead>
          <tr className="border-b border-border-subtle bg-bg-tertiary/60">
            {columns.map((col, index) => (
              <th
                key={`${col.key}-${index}`}
                className={`
                  px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-text-secondary
                  cursor-pointer hover:text-text-primary hover:bg-bg-hover/50 transition-colors
                  ${col.width}
                `}
                onClick={() => handleSort(col.key)}
              >
                <div className="flex items-center gap-1.5">
                  <span>{col.label}</span>
                  <SortIcon field={col.key} />
                </div>
              </th>
            ))}
            {/* Actions column - non-sortable */}
            <th className="px-4 py-3 w-12" />
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => (
            <TaskRow
              key={task.taskId}
              task={task}
              agents={agents}
              onClick={() => onTaskClick(task)}
              onStatusChange={onStatusChange}
              onPriorityChange={onPriorityChange}
              onAssigneeChange={onAssigneeChange}
              onDelete={onDelete}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
