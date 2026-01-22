import { useState } from 'react';
import type { KnowledgeEntry, KnowledgeType } from '@nexus/shared';
import { useStore } from '../../store';
import { KnowledgeSidebar } from './KnowledgeSidebar';
import { KnowledgeEditor } from './KnowledgeEditor';
import { BookOpen, Plus, FolderPlus, FolderOpen, Folder, Home, ChevronRight, Check } from 'lucide-react';

export function KnowledgeView() {
  const knowledge = useStore((s) => s.views.knowledge);
  const selectedKnowledgeId = useStore((s) => s.views.selectedKnowledgeId);
  const setSelectedKnowledge = useStore((s) => s.setSelectedKnowledge);
  const sendCommand = useStore((s) => s.sendCommand);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createType, setCreateType] = useState<KnowledgeType>('page');
  const [createParentId, setCreateParentId] = useState<string | undefined>();
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [moveEntryId, setMoveEntryId] = useState<string | null>(null);

  const selectedEntry = selectedKnowledgeId
    ? knowledge.find((k) => k.entryId === selectedKnowledgeId)
    : null;

  const moveEntry = moveEntryId
    ? knowledge.find((k) => k.entryId === moveEntryId)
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

  const handleMoveStart = (entryId: string) => {
    setMoveEntryId(entryId);
    setShowMoveModal(true);
  };

  const handleMove = async (newParentId: string | null) => {
    if (!moveEntryId) return;
    try {
      // Calculate new order - append to end of target parent's children
      const siblings = knowledge.filter((k) =>
        newParentId ? k.parentId === newParentId : !k.parentId
      );
      const maxOrder = Math.max(0, ...siblings.map((s) => s.order));

      await sendCommand({
        type: 'knowledge:move',
        entryId: moveEntryId,
        newParentId: newParentId || undefined,
        newOrder: maxOrder + 1,
      });
      setShowMoveModal(false);
      setMoveEntryId(null);
    } catch (error) {
      console.error('Failed to move knowledge entry:', error);
    }
  };

  const handleDragMove = async (entryId: string, newParentId: string | null, newOrder: number) => {
    try {
      await sendCommand({
        type: 'knowledge:move',
        entryId,
        newParentId: newParentId || undefined,
        newOrder,
      });
    } catch (error) {
      console.error('Failed to move knowledge entry via drag:', error);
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
        onMove={handleMoveStart}
        onDragMove={handleDragMove}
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

      {/* Move Modal */}
      {showMoveModal && moveEntry && (
        <MoveToModal
          entry={moveEntry}
          entries={knowledge}
          onMove={handleMove}
          onCancel={() => {
            setShowMoveModal(false);
            setMoveEntryId(null);
          }}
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

interface MoveToModalProps {
  entry: KnowledgeEntry;
  entries: KnowledgeEntry[];
  onMove: (newParentId: string | null) => void;
  onCancel: () => void;
}

function MoveToModal({ entry, entries, onMove, onCancel }: MoveToModalProps) {
  const [selectedParentId, setSelectedParentId] = useState<string | null>(entry.parentId || null);

  // Get all sections that are valid move targets (not the entry itself or its descendants)
  const getDescendantIds = (parentId: string): Set<string> => {
    const descendants = new Set<string>();
    const addDescendants = (id: string) => {
      entries.filter((e) => e.parentId === id).forEach((child) => {
        descendants.add(child.entryId);
        addDescendants(child.entryId);
      });
    };
    addDescendants(parentId);
    return descendants;
  };

  const invalidTargets = new Set([entry.entryId, ...getDescendantIds(entry.entryId)]);
  const sections = entries.filter(
    (e) => e.type === 'section' && !invalidTargets.has(e.entryId)
  );

  // Build path for display
  const getPath = (entryId: string): string[] => {
    const path: string[] = [];
    let current = entries.find((e) => e.entryId === entryId);
    while (current) {
      path.unshift(current.title);
      current = current.parentId ? entries.find((e) => e.entryId === current!.parentId) : undefined;
    }
    return path;
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-[1000] animate-fade-in"
      onClick={onCancel}
    >
      <div
        className="bg-bg-secondary border border-border-subtle rounded-2xl shadow-2xl shadow-black/40 w-full max-w-[480px] animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-4 px-6 py-5 border-b border-border-subtle">
          <div className="w-12 h-12 rounded-xl bg-accent/15 border border-accent/20 flex items-center justify-center">
            <FolderOpen size={22} className="text-accent" />
          </div>
          <div>
            <h3 className="text-[18px] font-semibold text-text-primary">
              Move "{entry.title}"
            </h3>
            <p className="text-[13px] text-text-muted mt-0.5">
              Select a destination section
            </p>
          </div>
        </div>

        <div className="p-4 max-h-[400px] overflow-y-auto">
          {/* Root level option */}
          <button
            className={`
              w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all mb-2
              ${selectedParentId === null
                ? 'bg-accent/15 border border-accent/30'
                : 'bg-bg-tertiary border border-border-subtle hover:bg-bg-hover'
              }
            `}
            onClick={() => setSelectedParentId(null)}
          >
            <Home size={18} className={selectedParentId === null ? 'text-accent' : 'text-text-muted'} />
            <div className="flex-1">
              <span className={`text-[14px] font-medium ${selectedParentId === null ? 'text-accent' : 'text-text-primary'}`}>
                Root Level
              </span>
              <p className="text-[12px] text-text-muted">No parent section</p>
            </div>
            {selectedParentId === null && <Check size={18} className="text-accent" />}
          </button>

          {/* Section options */}
          {sections.map((section) => {
            const path = getPath(section.entryId);
            const isSelected = selectedParentId === section.entryId;
            return (
              <button
                key={section.entryId}
                className={`
                  w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all mb-2
                  ${isSelected
                    ? 'bg-accent/15 border border-accent/30'
                    : 'bg-bg-tertiary border border-border-subtle hover:bg-bg-hover'
                  }
                `}
                onClick={() => setSelectedParentId(section.entryId)}
              >
                <Folder size={18} className={isSelected ? 'text-accent' : 'text-amber-400'} />
                <div className="flex-1 min-w-0">
                  <span className={`text-[14px] font-medium ${isSelected ? 'text-accent' : 'text-text-primary'}`}>
                    {section.icon && <span className="mr-1">{section.icon}</span>}
                    {section.title}
                  </span>
                  {path.length > 1 && (
                    <p className="text-[11px] text-text-muted truncate flex items-center gap-1">
                      {path.slice(0, -1).map((p, i) => (
                        <span key={i} className="flex items-center gap-1">
                          {i > 0 && <ChevronRight size={10} />}
                          {p}
                        </span>
                      ))}
                    </p>
                  )}
                </div>
                {isSelected && <Check size={18} className="text-accent" />}
              </button>
            );
          })}

          {sections.length === 0 && (
            <p className="text-center text-[13px] text-text-muted py-4">
              No other sections available
            </p>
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
            type="button"
            className="px-5 py-2.5 text-[13px] font-semibold bg-accent hover:bg-accent-light text-bg-base rounded-xl transition-all shadow-sm shadow-accent/20 disabled:opacity-40"
            onClick={() => onMove(selectedParentId)}
            disabled={selectedParentId === (entry.parentId || null)}
          >
            Move Here
          </button>
        </div>
      </div>
    </div>
  );
}
