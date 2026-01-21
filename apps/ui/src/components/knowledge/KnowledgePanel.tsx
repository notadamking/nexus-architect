import { useState } from 'react';
import { BookOpen, X, Plus, Pencil } from 'lucide-react';
import { useStore } from '../../store/index.js';
import type { KnowledgeEntry } from '@nexus/shared';

export function KnowledgePanel() {
  const knowledge = useStore((s) => s.views.knowledge || []);
  const sendCommand = useStore((s) => s.sendCommand);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<KnowledgeEntry | null>(null);

  const handleAddEntry = async (data: {
    title: string;
    content: string;
    tags: string[];
  }) => {
    await sendCommand({
      type: 'knowledge:update',
      ...data,
    });
    setShowAddModal(false);
  };

  const handleEditEntry = async (entry: KnowledgeEntry, updates: Partial<KnowledgeEntry>) => {
    // Extract the fields we care about, excluding 'type' which conflicts with CommandType
    const { title, content, tags } = updates;
    await sendCommand({
      type: 'knowledge:update',
      entryId: entry.entryId,
      ...(title !== undefined && { title }),
      ...(content !== undefined && { content }),
      ...(tags !== undefined && { tags }),
    });
    setSelectedEntry(null);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-4 border-b border-border-subtle">
        <h3 className="text-[14px] font-semibold text-text-primary">Knowledge Base</h3>
        <button
          className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-accent hover:bg-accent/10 rounded-md transition-colors"
          onClick={() => setShowAddModal(true)}
        >
          <Plus size={14} />
          Add Note
        </button>
      </div>

      <div className="flex-1 overflow-auto p-4">
        {knowledge.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-8">
            <BookOpen size={32} className="text-text-muted mb-4" />
            <p className="text-[13px] text-text-muted mb-1">No knowledge entries yet.</p>
            <p className="text-[12px] text-text-muted">Add notes, decisions, and learnings here.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {knowledge.map((entry) => (
              <KnowledgeCard
                key={entry.entryId}
                entry={entry}
                onClick={() => setSelectedEntry(entry)}
              />
            ))}
          </div>
        )}
      </div>

      {showAddModal && (
        <KnowledgeEditModal
          onSave={handleAddEntry}
          onCancel={() => setShowAddModal(false)}
        />
      )}

      {selectedEntry && (
        <KnowledgeDetailModal
          entry={selectedEntry}
          onSave={(updates) => handleEditEntry(selectedEntry, updates)}
          onClose={() => setSelectedEntry(null)}
        />
      )}
    </div>
  );
}

interface KnowledgeCardProps {
  entry: KnowledgeEntry;
  onClick: () => void;
}

function KnowledgeCard({ entry, onClick }: KnowledgeCardProps) {
  return (
    <div
      className="p-4 rounded-lg bg-bg-tertiary hover:bg-bg-hover cursor-pointer transition-colors"
      onClick={onClick}
    >
      <h4 className="text-[14px] font-medium text-text-primary mb-2">{entry.title}</h4>

      <p className="text-[13px] text-text-secondary leading-relaxed mb-3">
        {entry.content.slice(0, 150)}
        {entry.content.length > 150 ? '...' : ''}
      </p>

      {entry.tags && entry.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {entry.tags.map((tag) => (
            <span
              key={tag}
              className="text-[11px] font-medium text-accent px-2 py-0.5 bg-accent/10 rounded"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      <div className="text-[11px] text-text-muted">
        Updated {new Date(entry.updatedAt).toLocaleDateString()}
      </div>
    </div>
  );
}

interface KnowledgeEditModalProps {
  entry?: KnowledgeEntry;
  onSave: (data: { title: string; content: string; tags: string[] }) => void;
  onCancel: () => void;
}

function KnowledgeEditModal({ entry, onSave, onCancel }: KnowledgeEditModalProps) {
  const [title, setTitle] = useState(entry?.title || '');
  const [content, setContent] = useState(entry?.content || '');
  const [tagsInput, setTagsInput] = useState(entry?.tags?.join(', ') || '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    onSave({ title: title.trim(), content: content.trim(), tags });
  };

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-[4px] flex items-center justify-center z-[1000] animate-fade-in"
      onClick={onCancel}
    >
      <div
        className="bg-bg-secondary border border-border rounded-lg shadow-lg w-full max-w-[520px] animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle">
          <h3 className="text-[15px] font-semibold text-text-primary">
            {entry ? 'Edit Note' : 'Add Note'}
          </h3>
          <button
            className="p-1.5 rounded-md text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors"
            onClick={onCancel}
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="p-5 space-y-5">
            <div className="space-y-2">
              <label htmlFor="title" className="block text-[13px] font-medium text-text-secondary">
                Title
              </label>
              <input
                id="title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Note title"
                autoFocus
                className="w-full px-4 py-2.5 bg-bg-tertiary border border-border rounded-lg text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:ring-2 focus:ring-accent/30 outline-none transition-all"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="content" className="block text-[13px] font-medium text-text-secondary">
                Content
              </label>
              <textarea
                id="content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write your note here... (Markdown supported)"
                rows={8}
                className="w-full px-4 py-2.5 bg-bg-tertiary border border-border rounded-lg text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:ring-2 focus:ring-accent/30 outline-none transition-all resize-none"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="tags" className="block text-[13px] font-medium text-text-secondary">
                Tags (comma separated)
              </label>
              <input
                id="tags"
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="architecture, decision, todo"
                className="w-full px-4 py-2.5 bg-bg-tertiary border border-border rounded-lg text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:ring-2 focus:ring-accent/30 outline-none transition-all"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 px-5 py-4 border-t border-border-subtle bg-bg-tertiary rounded-b-lg">
            <button
              type="button"
              className="px-4 py-2.5 text-[13px] font-medium bg-bg-secondary border border-border text-text-secondary rounded-lg hover:bg-bg-primary hover:text-text-primary transition-colors"
              onClick={onCancel}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2.5 text-[13px] font-medium bg-accent hover:bg-accent-dark text-white rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              disabled={!title.trim() || !content.trim()}
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface KnowledgeDetailModalProps {
  entry: KnowledgeEntry;
  onSave: (updates: Partial<KnowledgeEntry>) => void;
  onClose: () => void;
}

function KnowledgeDetailModal({ entry, onSave, onClose }: KnowledgeDetailModalProps) {
  const [isEditing, setIsEditing] = useState(false);

  if (isEditing) {
    return (
      <KnowledgeEditModal
        entry={entry}
        onSave={(data) => {
          onSave(data);
          setIsEditing(false);
        }}
        onCancel={() => setIsEditing(false)}
      />
    );
  }

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-[4px] flex items-center justify-center z-[1000] animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-bg-secondary border border-border rounded-lg shadow-lg w-full max-w-[600px] max-h-[80vh] overflow-auto animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle sticky top-0 bg-bg-secondary z-10">
          <h3 className="text-[15px] font-semibold text-text-primary">{entry.title}</h3>
          <button
            className="p-1.5 rounded-md text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {entry.tags && entry.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {entry.tags.map((tag) => (
                <span
                  key={tag}
                  className="text-[11px] font-medium text-accent px-2 py-0.5 bg-accent/10 rounded"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          <div className="text-[13px] text-text-primary leading-relaxed whitespace-pre-wrap">
            {entry.content}
          </div>
        </div>

        <div className="flex items-center justify-between px-5 py-3 border-t border-border-subtle bg-bg-tertiary rounded-b-lg">
          <div className="text-[11px] text-text-muted space-x-4">
            <span>Created: {new Date(entry.createdAt).toLocaleString()}</span>
            <span>Updated: {new Date(entry.updatedAt).toLocaleString()}</span>
          </div>
          <div className="flex gap-2">
            <button
              className="flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium bg-accent/10 text-accent rounded-lg hover:bg-accent/20 transition-colors"
              onClick={() => setIsEditing(true)}
            >
              <Pencil size={14} />
              Edit
            </button>
            <button
              className="px-4 py-2 text-[13px] font-medium bg-bg-secondary border border-border text-text-secondary rounded-lg hover:bg-bg-primary hover:text-text-primary transition-colors"
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
