import { useState, useRef, useEffect } from 'react';
import type { TaskView, TaskStatus, TaskPriority } from '@nexus/shared';
import { Bot, ChevronDown, Check } from 'lucide-react';
import { PriorityBadge } from './PriorityBadge';

interface TaskRowProps {
  task: TaskView;
  onClick: () => void;
  onStatusChange: (taskId: string, status: TaskStatus) => void;
  onPriorityChange: (taskId: string, priority: TaskPriority) => void;
}

const statusOptions: { value: TaskStatus; label: string; color: string; dotColor: string }[] = [
  { value: 'proposed', label: 'Proposed', color: 'text-slate-400', dotColor: 'bg-slate-500' },
  { value: 'ready', label: 'Ready', color: 'text-sky-400', dotColor: 'bg-sky-500' },
  { value: 'in_progress', label: 'In Progress', color: 'text-accent', dotColor: 'bg-accent' },
  { value: 'verify', label: 'Verify', color: 'text-amber-400', dotColor: 'bg-amber-500' },
  { value: 'done', label: 'Done', color: 'text-emerald-400', dotColor: 'bg-emerald-500' },
  { value: 'paused', label: 'Paused', color: 'text-violet-400', dotColor: 'bg-violet-500' },
  { value: 'canceled', label: 'Canceled', color: 'text-red-400', dotColor: 'bg-red-500' },
];

const priorityOptions: { value: TaskPriority; label: string }[] = [
  { value: 'urgent', label: 'Urgent' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

function InlineDropdown<T extends string, O extends { value: T; label: string }>({
  value,
  options,
  onChange,
  renderValue,
  renderOption,
}: {
  value: T;
  options: O[];
  onChange: (value: T) => void;
  renderValue: (value: T) => React.ReactNode;
  renderOption: (option: O) => React.ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        className="flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-bg-hover transition-all group"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
      >
        {renderValue(value)}
        <ChevronDown size={12} className="text-text-muted group-hover:text-text-secondary transition-colors" />
      </button>

      {isOpen && (
        <div className="absolute z-50 top-full left-0 mt-1 w-36 bg-bg-elevated border border-border rounded-lg shadow-xl shadow-black/30 py-1 animate-fade-in">
          {options.map((option) => (
            <button
              key={option.value}
              className={`
                w-full flex items-center gap-2 px-3 py-2 text-left text-[12px]
                hover:bg-bg-hover transition-colors
                ${option.value === value ? 'bg-accent/10' : ''}
              `}
              onClick={(e) => {
                e.stopPropagation();
                onChange(option.value);
                setIsOpen(false);
              }}
            >
              {renderOption(option)}
              {option.value === value && (
                <Check size={12} className="ml-auto text-accent" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function TaskRow({ task, onClick, onStatusChange, onPriorityChange }: TaskRowProps) {
  const priority = task.priority ?? 'medium';

  const formattedDate = new Date(task.createdAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });

  return (
    <tr
      className="group border-b border-border-subtle hover:bg-bg-tertiary/50 cursor-pointer transition-colors"
      onClick={onClick}
    >
      {/* ID */}
      <td className="px-4 py-3.5">
        <span className="text-[11px] font-mono text-text-muted uppercase tracking-wide">
          #{task.taskId.slice(0, 8)}
        </span>
      </td>

      {/* Title */}
      <td className="px-4 py-3.5">
        <div className="flex flex-col gap-0.5">
          <span className="text-[13px] font-medium text-text-primary leading-snug line-clamp-1">
            {task.title}
          </span>
          {task.description && (
            <span className="text-[11px] text-text-muted line-clamp-1">
              {task.description}
            </span>
          )}
        </div>
      </td>

      {/* Status */}
      <td className="px-4 py-3.5">
        <InlineDropdown
          value={task.status}
          options={statusOptions}
          onChange={(newStatus) => onStatusChange(task.taskId, newStatus)}
          renderValue={(val) => {
            const status = statusOptions.find(s => s.value === val)!;
            return (
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${status.dotColor}`} />
                <span className={`text-[12px] font-medium ${status.color}`}>{status.label}</span>
              </div>
            );
          }}
          renderOption={(option) => (
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${option.dotColor}`} />
              <span className={`text-text-primary ${option.color}`}>{option.label}</span>
            </div>
          )}
        />
      </td>

      {/* Priority */}
      <td className="px-4 py-3.5">
        <InlineDropdown
          value={priority}
          options={priorityOptions}
          onChange={(newPriority) => onPriorityChange(task.taskId, newPriority)}
          renderValue={(val) => <PriorityBadge priority={val} size="sm" />}
          renderOption={(option) => <PriorityBadge priority={option.value} size="sm" />}
        />
      </td>

      {/* Assignee */}
      <td className="px-4 py-3.5">
        {task.assignedTo ? (
          <div className="flex items-center gap-2 text-[12px] text-text-secondary">
            <Bot size={14} className="text-emerald" />
            <span className="truncate max-w-[100px]">{task.assignedTo.slice(0, 12)}</span>
          </div>
        ) : (
          <span className="text-[12px] text-text-muted">—</span>
        )}
      </td>

      {/* Created */}
      <td className="px-4 py-3.5">
        <span className="text-[12px] text-text-muted">{formattedDate}</span>
      </td>
    </tr>
  );
}
