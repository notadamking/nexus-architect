import { useState } from 'react';
import type { TaskView, TaskStatus, TaskPriority } from '@nexus/shared';
import {
  X,
  Plus,
  CheckCircle2,
  ListTodo,
  Bot,
  Clock,
  ChevronDown,
  Check,
} from 'lucide-react';
import { PriorityBadge } from './PriorityBadge';

interface TaskEditModalProps {
  task?: TaskView | null;
  onSubmit: (data: {
    title: string;
    description: string;
    acceptanceCriteria: string[];
    priority: TaskPriority;
  }) => void;
  onCancel: () => void;
  onStatusChange?: (taskId: string, status: TaskStatus) => void;
  onPriorityChange?: (taskId: string, priority: TaskPriority) => void;
}

const statusOptions: { value: TaskStatus; label: string; dotColor: string }[] = [
  { value: 'proposed', label: 'Proposed', dotColor: 'bg-slate-500' },
  { value: 'ready', label: 'Ready', dotColor: 'bg-sky-500' },
  { value: 'in_progress', label: 'In Progress', dotColor: 'bg-accent' },
  { value: 'verify', label: 'Verify', dotColor: 'bg-amber-500' },
  { value: 'done', label: 'Done', dotColor: 'bg-emerald-500' },
  { value: 'paused', label: 'Paused', dotColor: 'bg-violet-500' },
  { value: 'canceled', label: 'Canceled', dotColor: 'bg-red-500' },
];

const priorityOptions: TaskPriority[] = ['urgent', 'high', 'medium', 'low'];

export function TaskEditModal({
  task,
  onSubmit,
  onCancel,
  onStatusChange,
  onPriorityChange,
}: TaskEditModalProps) {
  const isEditing = !!task;

  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [criteriaInput, setCriteriaInput] = useState('');
  const [criteria, setCriteria] = useState<string[]>(task?.acceptanceCriteria ?? []);
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? 'medium');
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);

  const handleAddCriteria = () => {
    if (criteriaInput.trim()) {
      setCriteria([...criteria, criteriaInput.trim()]);
      setCriteriaInput('');
    }
  };

  const handleRemoveCriteria = (index: number) => {
    setCriteria(criteria.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    onSubmit({
      title: title.trim(),
      description: description.trim(),
      acceptanceCriteria: criteria,
      priority,
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleAddCriteria();
    }
  };

  const currentStatus = statusOptions.find(s => s.value === task?.status);

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-[1000] animate-fade-in"
      onClick={onCancel}
    >
      <div
        className="bg-bg-secondary border border-border-subtle rounded-2xl shadow-2xl shadow-black/40 w-full max-w-[640px] max-h-[90vh] overflow-hidden flex flex-col animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-5 border-b border-border-subtle bg-gradient-to-b from-bg-tertiary/50 to-transparent shrink-0 px-8 py-7">
          <div className="w-14 h-14 rounded-xl bg-accent/15 border border-accent/20 flex items-center justify-center shadow-lg shadow-accent/10">
            <ListTodo size={24} className="text-accent" />
          </div>
          <div className="flex-1">
            <h3 className="text-[20px] font-semibold text-text-primary tracking-tight">
              {isEditing ? 'Edit Task' : 'Create New Task'}
            </h3>
            {isEditing && task && (
              <p className="text-[13px] text-text-muted mt-1.5 font-mono">
                #{task.taskId.slice(0, 8)}
              </p>
            )}
          </div>
          <button
            className="p-3 rounded-xl text-text-muted hover:text-text-primary hover:bg-bg-hover transition-all"
            onClick={onCancel}
          >
            <X size={22} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          {/* Form Body */}
          <div className="flex-1 overflow-y-auto p-8 space-y-7">
            {/* Status (only in edit mode) */}
            {isEditing && task && onStatusChange && (
              <div className="flex items-center gap-4">
                <label className="text-[11px] font-bold text-text-secondary uppercase tracking-widest w-24">
                  Status
                </label>
                <div className="relative">
                  <button
                    type="button"
                    className="flex items-center gap-2.5 px-4 py-2.5 bg-bg-tertiary border border-border-subtle rounded-xl hover:border-border transition-all"
                    onClick={() => setShowStatusDropdown(!showStatusDropdown)}
                  >
                    <span className={`w-2.5 h-2.5 rounded-full ${currentStatus?.dotColor}`} />
                    <span className="text-[13px] text-text-primary font-medium">{currentStatus?.label}</span>
                    <ChevronDown size={14} className="text-text-muted" />
                  </button>

                  {showStatusDropdown && (
                    <div className="absolute z-50 top-full left-0 mt-2 w-48 bg-bg-elevated border border-border rounded-xl shadow-xl shadow-black/30 py-2 animate-fade-in">
                      {statusOptions.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-[13px] hover:bg-bg-hover transition-colors"
                          onClick={() => {
                            onStatusChange(task.taskId, option.value);
                            setShowStatusDropdown(false);
                          }}
                        >
                          <span className={`w-2.5 h-2.5 rounded-full ${option.dotColor}`} />
                          <span className="text-text-primary">{option.label}</span>
                          {option.value === task.status && (
                            <Check size={14} className="ml-auto text-accent" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Priority */}
            <div className="flex items-center gap-4">
              <label className="text-[11px] font-bold text-text-secondary uppercase tracking-widest w-24">
                Priority
              </label>
              <div className="flex gap-2">
                {priorityOptions.map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`
                      transition-all rounded-lg
                      ${priority === p ? 'ring-2 ring-accent ring-offset-2 ring-offset-bg-secondary' : ''}
                    `}
                    onClick={() => {
                      setPriority(p);
                      if (isEditing && task && onPriorityChange) {
                        onPriorityChange(task.taskId, p);
                      }
                    }}
                  >
                    <PriorityBadge priority={p} size="md" />
                  </button>
                ))}
              </div>
            </div>

            {/* Title Field */}
            <div>
              <label
                htmlFor="title"
                className="block text-[11px] font-bold text-text-secondary uppercase tracking-widest mb-3"
              >
                Title <span className="text-error">*</span>
              </label>
              <input
                id="title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Brief task title"
                autoFocus
                className="w-full bg-bg-tertiary border border-border-subtle rounded-xl text-[15px] text-text-primary placeholder:text-text-muted focus:border-accent focus:bg-bg-elevated focus:ring-2 focus:ring-accent/20 outline-none transition-all px-5 py-4"
              />
            </div>

            {/* Description Field */}
            <div>
              <label
                htmlFor="description"
                className="block text-[11px] font-bold text-text-secondary uppercase tracking-widest mb-3"
              >
                Description
              </label>
              <textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detailed description of what needs to be done"
                rows={4}
                className="w-full bg-bg-tertiary border border-border-subtle rounded-xl text-[15px] text-text-primary placeholder:text-text-muted focus:border-accent focus:bg-bg-elevated focus:ring-2 focus:ring-accent/20 outline-none transition-all resize-none leading-relaxed px-5 py-4"
              />
            </div>

            {/* Acceptance Criteria Field */}
            <div>
              <label className="block text-[11px] font-bold text-text-secondary uppercase tracking-widest mb-3">
                Acceptance Criteria
              </label>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={criteriaInput}
                  onChange={(e) => setCriteriaInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Add a criterion and press Enter..."
                  className="flex-1 bg-bg-tertiary border border-border-subtle rounded-xl text-[15px] text-text-primary placeholder:text-text-muted focus:border-accent focus:bg-bg-elevated focus:ring-2 focus:ring-accent/20 outline-none transition-all px-5 py-4"
                />
                <button
                  type="button"
                  onClick={handleAddCriteria}
                  disabled={!criteriaInput.trim()}
                  className="bg-bg-tertiary border border-border-subtle rounded-xl text-text-secondary hover:bg-bg-hover hover:text-text-primary hover:border-border transition-all disabled:opacity-30 disabled:cursor-not-allowed px-5 py-4"
                >
                  <Plus size={20} />
                </button>
              </div>

              {/* Criteria List */}
              {criteria.length > 0 && (
                <ul className="mt-5 space-y-3">
                  {criteria.map((criterion, index) => (
                    <li
                      key={index}
                      className="flex items-center gap-4 bg-emerald/5 border border-emerald/15 rounded-xl text-[14px] text-text-primary animate-fade-in-up px-5 py-4"
                    >
                      <CheckCircle2 size={16} className="text-emerald shrink-0" />
                      <span className="flex-1 leading-snug">{criterion}</span>
                      <button
                        type="button"
                        className="p-2 rounded-lg text-text-muted hover:text-error hover:bg-error/10 transition-all"
                        onClick={() => handleRemoveCriteria(index)}
                      >
                        <X size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Metadata (only in edit mode) */}
            {isEditing && task && (
              <div className="flex items-center gap-6 pt-4 border-t border-border-subtle text-[12px] text-text-muted">
                {task.assignedTo && (
                  <div className="flex items-center gap-2">
                    <Bot size={14} className="text-emerald" />
                    <span>Assigned to {task.assignedTo}</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Clock size={14} />
                  <span>Created {new Date(task.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex justify-end gap-4 border-t border-border-subtle bg-bg-primary/40 shrink-0 px-8 py-6">
            <button
              type="button"
              className="text-[14px] font-medium bg-bg-tertiary border border-border-subtle text-text-secondary rounded-xl hover:bg-bg-hover hover:text-text-primary hover:border-border transition-all px-6 py-3.5"
              onClick={onCancel}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="text-[14px] font-semibold bg-accent hover:bg-accent-light text-bg-base rounded-xl transition-all disabled:opacity-30 disabled:cursor-not-allowed shadow-md shadow-accent/20 hover:shadow-lg hover:shadow-accent/30 px-6 py-3.5"
              disabled={!title.trim()}
            >
              {isEditing ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
