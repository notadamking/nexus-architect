import { useState } from 'react';
import type { TaskView, TaskStatus, TaskPriority, AgentView } from '@nexus/shared';
import {
  X,
  Plus,
  CheckCircle2,
  ListTodo,
  Bot,
  Clock,
  ChevronDown,
  Check,
  UserX,
} from 'lucide-react';
import { PriorityBadge } from './PriorityBadge';

interface TaskEditModalProps {
  task?: TaskView | null;
  agents?: AgentView[];
  onSubmit: (data: {
    title: string;
    description: string;
    acceptanceCriteria: string[];
    priority: TaskPriority;
  }) => void;
  onCancel: () => void;
  onStatusChange?: (taskId: string, status: TaskStatus) => void;
  onPriorityChange?: (taskId: string, priority: TaskPriority) => void;
  onAssigneeChange?: (taskId: string, assignedTo: string | null) => void;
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
  agents = [],
  onSubmit,
  onCancel,
  onStatusChange,
  onPriorityChange,
  onAssigneeChange,
}: TaskEditModalProps) {
  const isEditing = !!task;

  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [criteriaInput, setCriteriaInput] = useState('');
  const [criteria, setCriteria] = useState<string[]>(task?.acceptanceCriteria ?? []);
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? 'medium');
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? 'proposed');
  const [assignee, setAssignee] = useState<string | null>(task?.assignedTo ?? null);
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [showAssigneeDropdown, setShowAssigneeDropdown] = useState(false);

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

  const currentStatus = statusOptions.find(s => s.value === status);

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
        <div className="flex items-center gap-4 border-b border-border-subtle bg-gradient-to-b from-bg-tertiary/50 to-transparent shrink-0 px-6 py-4">
          <div className="w-10 h-10 rounded-lg bg-accent/15 border border-accent/20 flex items-center justify-center">
            <ListTodo size={18} className="text-accent" />
          </div>
          <div className="flex-1">
            <h3 className="text-[17px] font-semibold text-text-primary tracking-tight">
              {isEditing ? 'Edit Task' : 'Create New Task'}
            </h3>
            {isEditing && task && (
              <p className="text-[12px] text-text-muted mt-0.5 font-mono">
                #{task.taskId.slice(0, 8)}
              </p>
            )}
          </div>
          <button
            className="p-2 rounded-lg text-text-muted hover:text-text-primary hover:bg-bg-hover transition-all"
            onClick={onCancel}
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          {/* Form Body */}
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {/* Status (only in edit mode) */}
            {isEditing && task && onStatusChange && (
              <div className="flex items-center gap-3">
                <label className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider w-20 shrink-0">
                  Status
                </label>
                <div className="relative">
                  <button
                    type="button"
                    className="flex items-center gap-2 px-3 py-2 bg-bg-tertiary border border-border-subtle rounded-lg hover:border-border transition-all"
                    onClick={() => setShowStatusDropdown(!showStatusDropdown)}
                  >
                    <span className={`w-2 h-2 rounded-full ${currentStatus?.dotColor}`} />
                    <span className="text-[13px] text-text-primary font-medium">{currentStatus?.label}</span>
                    <ChevronDown size={12} className="text-text-muted" />
                  </button>

                  {showStatusDropdown && (
                    <div className="absolute z-50 top-full left-0 mt-1 w-44 bg-bg-elevated border border-border rounded-lg shadow-xl shadow-black/30 py-1 animate-fade-in">
                      {statusOptions.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          className="w-full flex items-center justify-start gap-2 px-3 py-2 text-left text-[13px] hover:bg-bg-hover transition-colors"
                          onClick={() => {
                            setStatus(option.value);
                            onStatusChange(task.taskId, option.value);
                            setShowStatusDropdown(false);
                          }}
                        >
                          <span className={`w-2 h-2 rounded-full shrink-0 ${option.dotColor}`} />
                          <span className="flex-1 text-text-primary text-left">{option.label}</span>
                          {option.value === status && (
                            <Check size={12} className="text-accent shrink-0" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Priority */}
            <div className="flex items-center gap-3">
              <label className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider w-20 shrink-0">
                Priority
              </label>
              <div className="flex gap-1.5">
                {priorityOptions.map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`
                      transition-all rounded-md
                      ${priority === p ? 'ring-2 ring-accent ring-offset-1 ring-offset-bg-secondary' : ''}
                    `}
                    onClick={() => {
                      setPriority(p);
                      if (isEditing && task && onPriorityChange) {
                        onPriorityChange(task.taskId, p);
                      }
                    }}
                  >
                    <PriorityBadge priority={p} size="sm" />
                  </button>
                ))}
              </div>
            </div>

            {/* Assignee */}
            <div className="flex items-center gap-3">
              <label className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider w-20 shrink-0">
                Assignee
              </label>
              <div className="relative">
                <button
                  type="button"
                  className="flex items-center gap-2 px-3 py-2 bg-bg-tertiary border border-border-subtle rounded-lg hover:border-border transition-all"
                  onClick={() => setShowAssigneeDropdown(!showAssigneeDropdown)}
                >
                  {assignee ? (
                    <>
                      <Bot size={14} className="text-emerald" />
                      <span className="text-[13px] text-text-primary font-medium">{assignee.slice(0, 12)}</span>
                    </>
                  ) : (
                    <>
                      <UserX size={14} className="text-text-muted" />
                      <span className="text-[13px] text-text-muted font-medium">Unassigned</span>
                    </>
                  )}
                  <ChevronDown size={12} className="text-text-muted" />
                </button>

                {showAssigneeDropdown && (
                  <div className="absolute z-50 top-full left-0 mt-1 w-44 bg-bg-elevated border border-border rounded-lg shadow-xl shadow-black/30 py-1 animate-fade-in max-h-48 overflow-y-auto">
                    {/* Unassigned option */}
                    <button
                      type="button"
                      className="w-full flex items-center justify-start gap-2 px-3 py-2 text-left text-[13px] hover:bg-bg-hover transition-colors"
                      onClick={() => {
                        setAssignee(null);
                        if (isEditing && task && onAssigneeChange) {
                          onAssigneeChange(task.taskId, null);
                        }
                        setShowAssigneeDropdown(false);
                      }}
                    >
                      <UserX size={14} className="text-text-muted shrink-0" />
                      <span className="flex-1 text-text-muted text-left">Unassigned</span>
                      {!assignee && (
                        <Check size={12} className="text-accent shrink-0" />
                      )}
                    </button>
                    {/* Agent options */}
                    {agents.map((agent) => (
                      <button
                        key={agent.agentId}
                        type="button"
                        className="w-full flex items-center justify-start gap-2 px-3 py-2 text-left text-[13px] hover:bg-bg-hover transition-colors"
                        onClick={() => {
                          setAssignee(agent.agentId);
                          if (isEditing && task && onAssigneeChange) {
                            onAssigneeChange(task.taskId, agent.agentId);
                          }
                          setShowAssigneeDropdown(false);
                        }}
                      >
                        <Bot size={14} className="text-emerald shrink-0" />
                        <span className="flex-1 text-text-primary text-left">{agent.agentId.slice(0, 12)}</span>
                        {assignee === agent.agentId && (
                          <Check size={12} className="text-accent shrink-0" />
                        )}
                      </button>
                    ))}
                    {agents.length === 0 && (
                      <div className="px-3 py-2 text-[13px] text-text-muted">
                        No agents available
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Title Field */}
            <div>
              <label
                htmlFor="title"
                className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-2"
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
                className="w-full bg-bg-tertiary border border-border-subtle rounded-lg text-[14px] text-text-primary placeholder:text-text-muted focus:border-accent focus:bg-bg-elevated focus:ring-2 focus:ring-accent/20 outline-none transition-all px-4 py-2.5"
              />
            </div>

            {/* Description Field */}
            <div>
              <label
                htmlFor="description"
                className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-2"
              >
                Description
              </label>
              <textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detailed description of what needs to be done"
                rows={3}
                className="w-full bg-bg-tertiary border border-border-subtle rounded-lg text-[14px] text-text-primary placeholder:text-text-muted focus:border-accent focus:bg-bg-elevated focus:ring-2 focus:ring-accent/20 outline-none transition-all resize-none leading-relaxed px-4 py-2.5"
              />
            </div>

            {/* Acceptance Criteria Field */}
            <div>
              <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-2">
                Acceptance Criteria
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={criteriaInput}
                  onChange={(e) => setCriteriaInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Add a criterion and press Enter..."
                  className="flex-1 bg-bg-tertiary border border-border-subtle rounded-lg text-[14px] text-text-primary placeholder:text-text-muted focus:border-accent focus:bg-bg-elevated focus:ring-2 focus:ring-accent/20 outline-none transition-all px-4 py-2.5"
                />
                <button
                  type="button"
                  onClick={handleAddCriteria}
                  disabled={!criteriaInput.trim()}
                  className="bg-bg-tertiary border border-border-subtle rounded-lg text-text-secondary hover:bg-bg-hover hover:text-text-primary hover:border-border transition-all disabled:opacity-30 disabled:cursor-not-allowed px-3 py-2.5"
                >
                  <Plus size={18} />
                </button>
              </div>

              {/* Criteria List */}
              {criteria.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {criteria.map((criterion, index) => (
                    <li
                      key={index}
                      className="flex items-center gap-3 bg-emerald/5 border border-emerald/15 rounded-lg text-[13px] text-text-primary animate-fade-in-up px-3 py-2.5"
                    >
                      <CheckCircle2 size={14} className="text-emerald shrink-0" />
                      <span className="flex-1 leading-snug">{criterion}</span>
                      <button
                        type="button"
                        className="p-1.5 rounded-md text-text-muted hover:text-error hover:bg-error/10 transition-all"
                        onClick={() => handleRemoveCriteria(index)}
                      >
                        <X size={12} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Metadata (only in edit mode) */}
            {isEditing && task && (
              <div className="flex items-center gap-4 pt-3 border-t border-border-subtle text-[11px] text-text-muted">
                <div className="flex items-center gap-1.5">
                  <Clock size={12} />
                  <span>Created {new Date(task.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex justify-end gap-3 border-t border-border-subtle bg-bg-primary/40 shrink-0 px-6 py-4">
            <button
              type="button"
              className="text-[13px] font-medium bg-bg-tertiary border border-border-subtle text-text-secondary rounded-lg hover:bg-bg-hover hover:text-text-primary hover:border-border transition-all px-4 py-2"
              onClick={onCancel}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="text-[13px] font-semibold bg-accent hover:bg-accent-light text-bg-base rounded-lg transition-all disabled:opacity-30 disabled:cursor-not-allowed shadow-sm shadow-accent/20 hover:shadow-md hover:shadow-accent/30 px-4 py-2"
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
