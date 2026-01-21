import { Bot, X, Circle, Pause, XCircle } from 'lucide-react';
import type { TaskView, TaskStatus } from '@nexus/shared';

interface TaskDetailModalProps {
  task: TaskView;
  onClose: () => void;
  onStatusChange: (taskId: string, status: TaskStatus) => void;
  onPause: (taskId: string) => void;
  onCancel: (taskId: string) => void;
}

const STATUS_OPTIONS: { value: TaskStatus; label: string; color: string }[] = [
  { value: 'proposed', label: 'Proposed', color: 'bg-text-muted' },
  { value: 'ready', label: 'Ready', color: 'bg-cyan' },
  { value: 'in_progress', label: 'In Progress', color: 'bg-accent' },
  { value: 'verify', label: 'Verify', color: 'bg-amber' },
  { value: 'done', label: 'Done', color: 'bg-emerald' },
];

const statusColorMap: Record<string, string> = {
  proposed: 'bg-text-muted/20 text-text-muted border-text-muted/30',
  ready: 'bg-cyan/20 text-cyan border-cyan/30',
  in_progress: 'bg-accent/20 text-accent border-accent/30',
  verify: 'bg-amber/20 text-amber border-amber/30',
  done: 'bg-emerald/20 text-emerald border-emerald/30',
  canceled: 'bg-error/20 text-error border-error/30',
};

export function TaskDetailModal({
  task,
  onClose,
  onStatusChange,
  onPause,
  onCancel,
}: TaskDetailModalProps) {
  const canPause = task.status === 'in_progress';
  const canCancel = task.status !== 'done' && task.status !== 'canceled';

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-[4px] flex items-center justify-center z-[1000] animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-bg-secondary border border-border rounded-lg shadow-lg w-full max-w-[520px] max-h-[80vh] overflow-auto animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-border-subtle sticky top-0 bg-bg-secondary z-10">
          <span className="text-[11px] font-mono text-text-muted px-2 py-1 bg-bg-tertiary rounded">
            {task.taskId.slice(0, 8)}
          </span>
          <span className={`text-[11px] font-medium px-2.5 py-1 rounded border ${statusColorMap[task.status] || ''}`}>
            {task.status.replace('_', ' ')}
          </span>
          <div className="flex-1" />
          <button
            className="p-1.5 rounded-md text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Title */}
          <h3 className="text-[16px] font-semibold text-text-primary leading-tight">{task.title}</h3>

          {/* Description */}
          {task.description && (
            <div>
              <h4 className="text-[12px] font-semibold text-text-muted uppercase tracking-wide mb-2">
                Description
              </h4>
              <p className="text-[13px] text-text-secondary leading-relaxed">{task.description}</p>
            </div>
          )}

          {/* Acceptance Criteria */}
          {task.acceptanceCriteria && task.acceptanceCriteria.length > 0 && (
            <div>
              <h4 className="text-[12px] font-semibold text-text-muted uppercase tracking-wide mb-3">
                Acceptance Criteria
              </h4>
              <ul className="space-y-2">
                {task.acceptanceCriteria.map((criterion, index) => (
                  <li key={index} className="flex items-start gap-3 text-[13px] text-text-primary">
                    <Circle size={8} className="text-text-muted mt-1.5 shrink-0" />
                    <span>{criterion}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Assigned To */}
          {task.assignedTo && (
            <div>
              <h4 className="text-[12px] font-semibold text-text-muted uppercase tracking-wide mb-2">
                Assigned To
              </h4>
              <div className="flex items-center gap-2 text-[13px] text-text-primary">
                <Bot size={16} className="text-accent" />
                <span className="font-medium">{task.assignedTo}</span>
              </div>
            </div>
          )}

          {/* Dependencies */}
          {task.dependencies && task.dependencies.length > 0 && (
            <div>
              <h4 className="text-[12px] font-semibold text-text-muted uppercase tracking-wide mb-3">
                Dependencies
              </h4>
              <ul className="flex flex-wrap gap-2">
                {task.dependencies.map((dep) => (
                  <li key={dep} className="text-[11px] font-mono text-text-muted px-2 py-1 bg-bg-tertiary rounded">
                    {dep}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Change Status */}
          <div>
            <h4 className="text-[12px] font-semibold text-text-muted uppercase tracking-wide mb-3">
              Change Status
            </h4>
            <div className="flex flex-wrap gap-2">
              {STATUS_OPTIONS.map(({ value, label }) => (
                <button
                  key={value}
                  className={`px-3 py-1.5 text-[12px] font-medium rounded-md transition-all ${
                    value === task.status
                      ? 'bg-accent text-white'
                      : 'bg-bg-tertiary text-text-secondary hover:bg-bg-hover hover:text-text-primary'
                  } disabled:opacity-40 disabled:cursor-not-allowed`}
                  onClick={() => onStatusChange(task.taskId, value)}
                  disabled={value === task.status}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Actions */}
          {(canPause || canCancel) && (
            <div className="flex gap-3 pt-2">
              {canPause && (
                <button
                  className="flex items-center gap-2 px-4 py-2 text-[13px] font-medium bg-amber/10 text-amber border border-amber/30 rounded-lg hover:bg-amber/20 transition-colors"
                  onClick={() => onPause(task.taskId)}
                >
                  <Pause size={14} />
                  Pause Task
                </button>
              )}
              {canCancel && (
                <button
                  className="flex items-center gap-2 px-4 py-2 text-[13px] font-medium bg-error/10 text-error border border-error/30 rounded-lg hover:bg-error/20 transition-colors"
                  onClick={() => onCancel(task.taskId)}
                >
                  <XCircle size={14} />
                  Cancel Task
                </button>
              )}
            </div>
          )}
        </div>

        {/* Meta */}
        <div className="flex gap-4 px-5 py-3 border-t border-border-subtle bg-bg-tertiary rounded-b-lg text-[11px] text-text-muted">
          <span>Created: {new Date(task.createdAt).toLocaleString()}</span>
          {task.updatedAt && (
            <span>Updated: {new Date(task.updatedAt).toLocaleString()}</span>
          )}
        </div>
      </div>
    </div>
  );
}
