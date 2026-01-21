import { useState } from 'react';
import { X, Plus, CheckCircle2, ListTodo } from 'lucide-react';

interface TaskCreateModalProps {
  onSubmit: (data: {
    title: string;
    description: string;
    acceptanceCriteria: string[];
  }) => void;
  onCancel: () => void;
}

export function TaskCreateModal({ onSubmit, onCancel }: TaskCreateModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [criteriaInput, setCriteriaInput] = useState('');
  const [criteria, setCriteria] = useState<string[]>([]);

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
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleAddCriteria();
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-[1000] animate-fade-in"
      onClick={onCancel}
    >
      <div
        className="bg-bg-secondary border border-border-subtle rounded-2xl shadow-2xl shadow-black/40 w-full max-w-[580px] animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ═══ Header ═══ */}
        <div className="flex items-center gap-5 border-b border-border-subtle bg-gradient-to-b from-bg-tertiary/50 to-transparent" style={{ padding: '28px 32px' }}>
          <div className="w-14 h-14 rounded-xl bg-accent/15 border border-accent/20 flex items-center justify-center shadow-lg shadow-accent/10">
            <ListTodo size={24} className="text-accent" />
          </div>
          <div className="flex-1">
            <h3 className="text-[20px] font-semibold text-text-primary tracking-tight">Create New Task</h3>
            <p className="text-[14px] text-text-muted" style={{ marginTop: '6px' }}>Add a new task to your backlog</p>
          </div>
          <button
            className="p-3 rounded-xl text-text-muted hover:text-text-primary hover:bg-bg-hover transition-all"
            onClick={onCancel}
          >
            <X size={22} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* ═══ Form Body ═══ */}
          <div style={{ padding: '32px' }}>
            {/* Title Field */}
            <div style={{ marginBottom: '32px' }}>
              <label
                htmlFor="title"
                className="block text-[11px] font-bold text-text-secondary uppercase tracking-widest"
                style={{ marginBottom: '12px' }}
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
                className="w-full bg-bg-tertiary border border-border-subtle rounded-xl text-[15px] text-text-primary placeholder:text-text-muted focus:border-accent focus:bg-bg-elevated focus:ring-2 focus:ring-accent/20 outline-none transition-all"
                style={{ padding: '16px 20px' }}
              />
            </div>

            {/* Description Field */}
            <div style={{ marginBottom: '32px' }}>
              <label
                htmlFor="description"
                className="block text-[11px] font-bold text-text-secondary uppercase tracking-widest"
                style={{ marginBottom: '12px' }}
              >
                Description
              </label>
              <textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detailed description of what needs to be done"
                rows={4}
                className="w-full bg-bg-tertiary border border-border-subtle rounded-xl text-[15px] text-text-primary placeholder:text-text-muted focus:border-accent focus:bg-bg-elevated focus:ring-2 focus:ring-accent/20 outline-none transition-all resize-none leading-relaxed"
                style={{ padding: '16px 20px' }}
              />
            </div>

            {/* Acceptance Criteria Field */}
            <div>
              <label
                className="block text-[11px] font-bold text-text-secondary uppercase tracking-widest"
                style={{ marginBottom: '12px' }}
              >
                Acceptance Criteria
              </label>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={criteriaInput}
                  onChange={(e) => setCriteriaInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Add a criterion and press Enter..."
                  className="flex-1 bg-bg-tertiary border border-border-subtle rounded-xl text-[15px] text-text-primary placeholder:text-text-muted focus:border-accent focus:bg-bg-elevated focus:ring-2 focus:ring-accent/20 outline-none transition-all"
                  style={{ padding: '16px 20px' }}
                />
                <button
                  type="button"
                  onClick={handleAddCriteria}
                  disabled={!criteriaInput.trim()}
                  className="bg-bg-tertiary border border-border-subtle rounded-xl text-text-secondary hover:bg-bg-hover hover:text-text-primary hover:border-border transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                  style={{ padding: '16px 20px' }}
                >
                  <Plus size={20} />
                </button>
              </div>

              {/* Criteria List */}
              {criteria.length > 0 && (
                <ul style={{ marginTop: '20px' }} className="space-y-3">
                  {criteria.map((criterion, index) => (
                    <li
                      key={index}
                      className="flex items-center gap-4 bg-emerald/5 border border-emerald/15 rounded-xl text-[14px] text-text-primary animate-fade-in-up"
                      style={{ padding: '16px 20px' }}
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
          </div>

          {/* ═══ Footer Actions ═══ */}
          <div className="flex justify-end gap-4 border-t border-border-subtle bg-bg-primary/40 rounded-b-2xl" style={{ padding: '24px 32px' }}>
            <button
              type="button"
              className="text-[14px] font-medium bg-bg-tertiary border border-border-subtle text-text-secondary rounded-xl hover:bg-bg-hover hover:text-text-primary hover:border-border transition-all"
              style={{ padding: '14px 24px' }}
              onClick={onCancel}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="text-[14px] font-semibold bg-accent hover:bg-accent-light text-bg-base rounded-xl transition-all disabled:opacity-30 disabled:cursor-not-allowed shadow-md shadow-accent/20 hover:shadow-lg hover:shadow-accent/30"
              style={{ padding: '14px 24px' }}
              disabled={!title.trim()}
            >
              Create Task
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
