import { useState, useRef, useEffect } from 'react';
import type { TaskStatus, TaskPriority } from '@nexus/shared';
import { useStore } from '../../store';
import {
  LayoutGrid,
  List,
  Search,
  X,
  Plus,
  Filter,
  ChevronDown,
  Check,
} from 'lucide-react';

interface TasksToolbarProps {
  onCreateTask: () => void;
  taskCount: number;
}

const statusOptions: { value: TaskStatus; label: string }[] = [
  { value: 'proposed', label: 'Proposed' },
  { value: 'ready', label: 'Ready' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'verify', label: 'Verify' },
  { value: 'done', label: 'Done' },
];

const priorityOptions: { value: TaskPriority; label: string }[] = [
  { value: 'urgent', label: 'Urgent' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

export function TasksToolbar({ onCreateTask, taskCount }: TasksToolbarProps) {
  const { viewMode, filters } = useStore((s) => s.views.tasksViewState);
  const setTasksViewMode = useStore((s) => s.setTasksViewMode);
  const setTasksFilters = useStore((s) => s.setTasksFilters);

  const [showStatusFilter, setShowStatusFilter] = useState(false);
  const [showPriorityFilter, setShowPriorityFilter] = useState(false);
  const statusFilterRef = useRef<HTMLDivElement>(null);
  const priorityFilterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (statusFilterRef.current && !statusFilterRef.current.contains(e.target as Node)) {
        setShowStatusFilter(false);
      }
      if (priorityFilterRef.current && !priorityFilterRef.current.contains(e.target as Node)) {
        setShowPriorityFilter(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleStatusFilter = (status: TaskStatus) => {
    const current = filters.status ?? [];
    const newFilters = current.includes(status)
      ? current.filter((s) => s !== status)
      : [...current, status];
    setTasksFilters({ status: newFilters.length > 0 ? newFilters : null });
  };

  const togglePriorityFilter = (priority: TaskPriority) => {
    const current = filters.priority ?? [];
    const newFilters = current.includes(priority)
      ? current.filter((p) => p !== priority)
      : [...current, priority];
    setTasksFilters({ priority: newFilters.length > 0 ? newFilters : null });
  };

  const clearFilters = () => {
    setTasksFilters({ status: null, priority: null, searchQuery: '' });
  };

  const hasActiveFilters = filters.status !== null || filters.priority !== null || filters.searchQuery !== '';

  return (
    <div className="flex items-center gap-4 px-1 py-1">
      {/* View Toggle */}
      <div className="flex items-center gap-1 bg-bg-tertiary rounded-xl p-1 border border-border-subtle">
        <button
          className={`
            flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-medium transition-all duration-200
            ${viewMode === 'table'
              ? 'bg-bg-elevated text-text-primary shadow-sm'
              : 'text-text-secondary hover:text-text-primary'
            }
          `}
          onClick={() => setTasksViewMode('table')}
        >
          <List size={15} />
          <span>Table</span>
        </button>
        <button
          className={`
            flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-medium transition-all duration-200
            ${viewMode === 'kanban'
              ? 'bg-bg-elevated text-text-primary shadow-sm'
              : 'text-text-secondary hover:text-text-primary'
            }
          `}
          onClick={() => setTasksViewMode('kanban')}
        >
          <LayoutGrid size={15} />
          <span>Board</span>
        </button>
      </div>

      {/* Search */}
      <div className="relative flex-1 max-w-sm">
        <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
        <input
          type="text"
          placeholder="Search tasks..."
          value={filters.searchQuery}
          onChange={(e) => setTasksFilters({ searchQuery: e.target.value })}
          className="w-full pr-4 py-2.5 bg-bg-tertiary border border-border-subtle rounded-xl text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:ring-2 focus:ring-accent/20 outline-none transition-all"
          style={{ paddingLeft: '40px' }}
        />
        {filters.searchQuery && (
          <button
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md hover:bg-bg-hover text-text-muted hover:text-text-primary transition-colors"
            onClick={() => setTasksFilters({ searchQuery: '' })}
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Status Filter */}
      <div className="relative" ref={statusFilterRef}>
        <button
          className={`
            flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-medium border transition-all
            ${filters.status
              ? 'bg-accent/10 border-accent/30 text-accent'
              : 'bg-bg-tertiary border-border-subtle text-text-secondary hover:text-text-primary hover:border-border'
            }
          `}
          onClick={() => setShowStatusFilter(!showStatusFilter)}
        >
          <Filter size={14} />
          <span>Status</span>
          {filters.status && (
            <span className="bg-accent/20 text-accent text-[10px] font-bold px-1.5 rounded-full">
              {filters.status.length}
            </span>
          )}
          <ChevronDown size={12} />
        </button>

        {showStatusFilter && (
          <div className="absolute z-50 top-full left-0 mt-2 w-48 bg-bg-elevated border border-border rounded-xl shadow-xl shadow-black/30 py-2 animate-fade-in">
            {statusOptions.map((option) => (
              <button
                key={option.value}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-[13px] hover:bg-bg-hover transition-colors"
                style={{ justifyContent: 'flex-start' }}
                onClick={() => toggleStatusFilter(option.value)}
              >
                <div className={`w-4 h-4 rounded border transition-all shrink-0 flex items-center justify-center ${
                  filters.status?.includes(option.value)
                    ? 'bg-accent border-accent'
                    : 'border-border-subtle'
                }`}>
                  {filters.status?.includes(option.value) && (
                    <Check size={12} className="text-bg-base" />
                  )}
                </div>
                <span className="text-text-primary">{option.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Priority Filter */}
      <div className="relative" ref={priorityFilterRef}>
        <button
          className={`
            flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-medium border transition-all
            ${filters.priority
              ? 'bg-accent/10 border-accent/30 text-accent'
              : 'bg-bg-tertiary border-border-subtle text-text-secondary hover:text-text-primary hover:border-border'
            }
          `}
          onClick={() => setShowPriorityFilter(!showPriorityFilter)}
        >
          <span>Priority</span>
          {filters.priority && (
            <span className="bg-accent/20 text-accent text-[10px] font-bold px-1.5 rounded-full">
              {filters.priority.length}
            </span>
          )}
          <ChevronDown size={12} />
        </button>

        {showPriorityFilter && (
          <div className="absolute z-50 top-full left-0 mt-2 w-40 bg-bg-elevated border border-border rounded-xl shadow-xl shadow-black/30 py-2 animate-fade-in">
            {priorityOptions.map((option) => (
              <button
                key={option.value}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-[13px] hover:bg-bg-hover transition-colors"
                style={{ justifyContent: 'flex-start' }}
                onClick={() => togglePriorityFilter(option.value)}
              >
                <div className={`w-4 h-4 rounded border transition-all shrink-0 flex items-center justify-center ${
                  filters.priority?.includes(option.value)
                    ? 'bg-accent border-accent'
                    : 'border-border-subtle'
                }`}>
                  {filters.priority?.includes(option.value) && (
                    <Check size={12} className="text-bg-base" />
                  )}
                </div>
                <span className="text-text-primary">{option.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Clear Filters */}
      {hasActiveFilters && (
        <button
          className="text-[12px] text-text-muted hover:text-text-primary transition-colors"
          onClick={clearFilters}
        >
          Clear filters
        </button>
      )}

      <div className="flex-1" />

      {/* Task Count */}
      <span className="text-[12px] text-text-muted">
        {taskCount} {taskCount === 1 ? 'task' : 'tasks'}
      </span>

      {/* Create Task Button */}
      <button
        className="flex items-center gap-2 px-5 py-2.5 bg-accent hover:bg-accent-light text-bg-base rounded-xl text-[13px] font-semibold transition-all shadow-md shadow-accent/20 hover:shadow-lg hover:shadow-accent/30"
        onClick={onCreateTask}
      >
        <Plus size={16} />
        <span>New Task</span>
      </button>
    </div>
  );
}
