import { useState } from 'react';
import type { KnowledgeEntry, KnowledgeType } from '@nexus/shared';
import { KnowledgeTreeItem } from './KnowledgeTreeItem';
import { Plus, FolderPlus, Search, BookOpen } from 'lucide-react';

interface KnowledgeSidebarProps {
  entries: KnowledgeEntry[];
  selectedId: string | null;
  onSelect: (entryId: string | null) => void;
  onCreate: (type: KnowledgeType, parentId?: string) => void;
  onDelete: (entryId: string) => void;
  onMove: (entryId: string) => void;
  onDragMove: (entryId: string, newParentId: string | null, newOrder: number) => void;
}

export function KnowledgeSidebar({
  entries,
  selectedId,
  onSelect,
  onCreate,
  onDelete,
  onMove,
  onDragMove,
}: KnowledgeSidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [draggedEntryId, setDraggedEntryId] = useState<string | null>(null);
  const [showRootDropZone, setShowRootDropZone] = useState(false);

  // Get root-level entries (no parent)
  const rootEntries = entries
    .filter((e) => !e.parentId)
    .sort((a, b) => a.order - b.order);

  // Filter entries by search
  const filteredEntries = searchQuery
    ? entries.filter((e) =>
        e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        e.content.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : rootEntries;

  // Build full path for an entry (e.g., "Section / Page")
  const getEntryPath = (entry: KnowledgeEntry): string => {
    const pathParts: string[] = [];
    let current: KnowledgeEntry | undefined = entry;
    while (current) {
      pathParts.unshift(current.title);
      current = current.parentId ? entries.find((e) => e.entryId === current!.parentId) : undefined;
    }
    return pathParts.join(' / ');
  };

  return (
    <div className="flex flex-col h-full w-64 border-r border-border-subtle bg-bg-secondary">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-border-subtle">
        <div className="flex items-center gap-2">
          <BookOpen size={16} className="text-accent" />
          <span className="text-[14px] font-semibold text-text-primary">Knowledge</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-bg-hover transition-all"
            onClick={() => onCreate('section')}
            title="New section"
          >
            <FolderPlus size={16} />
          </button>
          <button
            className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-bg-hover transition-all"
            onClick={() => onCreate('page')}
            title="New page"
          >
            <Plus size={16} />
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="px-3 py-2">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pr-3 py-2 bg-bg-tertiary border border-border-subtle rounded-lg text-[12px] text-text-primary placeholder:text-text-muted focus:border-accent focus:ring-1 focus:ring-accent/20 outline-none transition-all"
            style={{ paddingLeft: '32px' }}
          />
        </div>
      </div>

      {/* Tree */}
      <div
        className="flex-1 overflow-y-auto px-2 py-1 scrollbar-thin scrollbar-thumb-border-subtle scrollbar-track-transparent"
        onDragOver={(e) => {
          if (draggedEntryId) {
            e.preventDefault();
            // Check if dragging near the bottom of the list
            const rect = e.currentTarget.getBoundingClientRect();
            const y = e.clientY - rect.top;
            const scrollHeight = e.currentTarget.scrollHeight;
            const clientHeight = e.currentTarget.clientHeight;
            const scrollTop = e.currentTarget.scrollTop;

            // Show root drop zone if near the bottom (last 40px)
            if (y > clientHeight - 40 || scrollTop + y > scrollHeight - 40) {
              setShowRootDropZone(true);
            }
          }
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setShowRootDropZone(false);
          }
        }}
        onDrop={() => setShowRootDropZone(false)}
      >
        {filteredEntries.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 text-center">
            <p className="text-[12px] text-text-muted">
              {searchQuery ? 'No matches found' : 'No entries yet'}
            </p>
          </div>
        ) : (
          searchQuery ? (
            // Flat list when searching
            filteredEntries.map((entry) => (
              <div
                key={entry.entryId}
                className={`
                  flex flex-col gap-0.5 px-3 py-2 my-0.5 rounded-lg cursor-pointer
                  transition-all duration-150
                  ${selectedId === entry.entryId
                    ? 'bg-accent/15 text-accent'
                    : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'
                  }
                `}
                onClick={() => onSelect(entry.entryId)}
              >
                <div className="flex items-center gap-2">
                  {entry.icon && <span>{entry.icon}</span>}
                  <span className="text-[13px] font-medium truncate">{entry.title}</span>
                </div>
                {entry.parentId && (
                  <span className="text-[11px] text-text-muted truncate">{getEntryPath(entry)}</span>
                )}
              </div>
            ))
          ) : (
            <>
              {/* Hierarchical tree */}
              {rootEntries.map((entry) => (
                <KnowledgeTreeItem
                  key={entry.entryId}
                  entry={entry}
                  entries={entries}
                  depth={0}
                  isSelected={selectedId === entry.entryId}
                  onSelect={onSelect}
                  onDelete={onDelete}
                  onCreateInSection={(sectionId) => onCreate('page', sectionId)}
                  onMove={onMove}
                  onDragMove={onDragMove}
                  draggedEntryId={draggedEntryId}
                  onDragStart={setDraggedEntryId}
                  onDragEnd={() => {
                    setDraggedEntryId(null);
                    setShowRootDropZone(false);
                  }}
                />
              ))}

              {/* Root level drop zone */}
              {draggedEntryId && (
                <div
                  className={`
                    mt-2 py-3 px-3 border-2 border-dashed rounded-lg text-center text-[12px] transition-all
                    ${showRootDropZone
                      ? 'border-accent bg-accent/10 text-accent'
                      : 'border-border-subtle text-text-muted'
                    }
                  `}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setShowRootDropZone(true);
                  }}
                  onDragLeave={() => setShowRootDropZone(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    // Move to root level at the end
                    const maxOrder = Math.max(0, ...rootEntries.map((e) => e.order));
                    onDragMove(draggedEntryId, null, maxOrder + 1);
                    setDraggedEntryId(null);
                    setShowRootDropZone(false);
                  }}
                >
                  Drop here to move to root
                </div>
              )}
            </>
          )
        )}
      </div>
    </div>
  );
}
