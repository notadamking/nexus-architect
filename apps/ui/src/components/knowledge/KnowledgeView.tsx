import { useState } from 'react';
import type { KnowledgeType } from '@nexus/shared';
import { useStore } from '../../store';
import { KnowledgeSidebar } from './KnowledgeSidebar';
import { KnowledgeEditor } from './KnowledgeEditor';
import { BookOpen, Plus, FolderPlus } from 'lucide-react';

export function KnowledgeView() {
  const knowledge = useStore((s) => s.views.knowledge);
  const selectedKnowledgeId = useStore((s) => s.views.selectedKnowledgeId);
  const setSelectedKnowledge = useStore((s) => s.setSelectedKnowledge);
  const sendCommand = useStore((s) => s.sendCommand);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createType, setCreateType] = useState<KnowledgeType>('page');
  const [createParentId, setCreateParentId] = useState<string | undefined>();

  const selectedEntry = selectedKnowledgeId
    ? knowledge.find((k) => k.entryId === selectedKnowledgeId)
    : null;

  const handleCreate = async (type: KnowledgeType, parentId?: string) => {
    setCreateType(type);
    setCreateParentId(parentId);
    setShowCreateModal(true);
  };

  const handleCreateSubmit = async (title: string, content: string) => {
    try {
      const result = await sendCommand({
        type: 'knowledge:create',
        title,
        entryType: createType,
        parentId: createParentId,
        content,
      }) as { entryId?: string };

      setShowCreateModal(false);
      if (result.entryId) {
        setSelectedKnowledge(result.entryId);
      }
    } catch (error) {
      console.error('Failed to create knowledge entry:', error);
    }
  };

  const handleDelete = async (entryId: string) => {
    try {
      await sendCommand({
        type: 'knowledge:delete',
        entryId,
      });
      if (selectedKnowledgeId === entryId) {
        setSelectedKnowledge(null);
      }
    } catch (error) {
      console.error('Failed to delete knowledge entry:', error);
    }
  };

  const handleSave = async (entryId: string, title: string, content: string) => {
    try {
      await sendCommand({
        type: 'knowledge:update',
        entryId,
        title,
        content,
      });
    } catch (error) {
      console.error('Failed to save knowledge entry:', error);
    }
  };

  return (
    <div className="flex h-full bg-bg-secondary rounded-xl border border-border-subtle overflow-hidden shadow-lg">
      {/* Sidebar */}
      <KnowledgeSidebar
        entries={knowledge}
        selectedId={selectedKnowledgeId}
        onSelect={setSelectedKnowledge}
        onCreate={handleCreate}
        onDelete={handleDelete}
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {selectedEntry ? (
          <KnowledgeEditor
            entry={selectedEntry}
            allEntries={knowledge}
            onSave={handleSave}
            onNavigate={setSelectedKnowledge}
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center animate-fade-in-up">
            <div className="w-20 h-20 rounded-2xl bg-bg-tertiary border border-border-subtle flex items-center justify-center mb-6">
              <BookOpen size={36} className="text-text-muted" />
            </div>
            <h3 className="text-[18px] font-semibold text-text-primary mb-2">
              Knowledge Base
            </h3>
            <p className="text-[14px] text-text-muted max-w-[320px] leading-relaxed mb-8">
              Document decisions, learnings, and important information.
              Use [[Page Name]] to link between pages.
            </p>

            <div className="flex gap-3">
              <button
                className="flex items-center gap-2 px-5 py-2.5 bg-bg-tertiary border border-border-subtle rounded-xl text-[13px] font-medium text-text-secondary hover:text-text-primary hover:bg-bg-hover hover:border-border transition-all"
                onClick={() => handleCreate('section')}
              >
                <FolderPlus size={16} />
                New Section
              </button>
              <button
                className="flex items-center gap-2 px-5 py-2.5 bg-accent hover:bg-accent-light text-bg-base rounded-xl text-[13px] font-semibold transition-all shadow-md shadow-accent/20"
                onClick={() => handleCreate('page')}
              >
                <Plus size={16} />
                New Page
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <CreateKnowledgeModal
          type={createType}
          onSubmit={handleCreateSubmit}
          onCancel={() => setShowCreateModal(false)}
        />
      )}
    </div>
  );
}

interface CreateKnowledgeModalProps {
  type: KnowledgeType;
  onSubmit: (title: string, content: string) => void;
  onCancel: () => void;
}

function CreateKnowledgeModal({ type, onSubmit, onCancel }: CreateKnowledgeModalProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSubmit(title.trim(), content);
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-[1000] animate-fade-in"
      onClick={onCancel}
    >
      <div
        className="bg-bg-secondary border border-border-subtle rounded-2xl shadow-2xl shadow-black/40 w-full max-w-[520px] animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-4 px-6 py-5 border-b border-border-subtle">
          <div className="w-12 h-12 rounded-xl bg-accent/15 border border-accent/20 flex items-center justify-center">
            {type === 'section' ? (
              <FolderPlus size={22} className="text-accent" />
            ) : (
              <Plus size={22} className="text-accent" />
            )}
          </div>
          <div>
            <h3 className="text-[18px] font-semibold text-text-primary">
              New {type === 'section' ? 'Section' : 'Page'}
            </h3>
            <p className="text-[13px] text-text-muted mt-0.5">
              {type === 'section'
                ? 'Create a section to organize related pages'
                : 'Create a new knowledge page'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="p-6 space-y-5">
            <div>
              <label className="block text-[11px] font-bold text-text-secondary uppercase tracking-widest mb-2">
                Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={type === 'section' ? 'Section name' : 'Page title'}
                autoFocus
                className="w-full px-4 py-3 bg-bg-tertiary border border-border-subtle rounded-xl text-[14px] text-text-primary placeholder:text-text-muted focus:border-accent focus:ring-2 focus:ring-accent/20 outline-none transition-all"
              />
            </div>

            {type === 'page' && (
              <div>
                <label className="block text-[11px] font-bold text-text-secondary uppercase tracking-widest mb-2">
                  Content
                </label>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Start writing..."
                  rows={4}
                  className="w-full px-4 py-3 bg-bg-tertiary border border-border-subtle rounded-xl text-[14px] text-text-primary placeholder:text-text-muted focus:border-accent focus:ring-2 focus:ring-accent/20 outline-none transition-all resize-none"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 px-6 py-4 border-t border-border-subtle bg-bg-primary/40 rounded-b-2xl">
            <button
              type="button"
              className="px-5 py-2.5 text-[13px] font-medium bg-bg-tertiary border border-border-subtle text-text-secondary rounded-xl hover:bg-bg-hover hover:text-text-primary transition-all"
              onClick={onCancel}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 text-[13px] font-semibold bg-accent hover:bg-accent-light text-bg-base rounded-xl transition-all shadow-sm shadow-accent/20 disabled:opacity-40"
              disabled={!title.trim()}
            >
              Create {type === 'section' ? 'Section' : 'Page'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
