import { useState, useRef } from 'react';
import type { KnowledgeEntry } from '@nexus/shared';
import { ChevronRight, FileText, FolderOpen, Folder, MoreHorizontal, Trash2, Edit2, FilePlus, FolderInput } from 'lucide-react';
import { useStore } from '../../store';

interface KnowledgeTreeItemProps {
  entry: KnowledgeEntry;
  entries: KnowledgeEntry[];
  depth: number;
  isSelected: boolean;
  onSelect: (entryId: string) => void;
  onDelete: (entryId: string) => void;
  onCreateInSection?: (sectionId: string) => void;
  onMove?: (entryId: string) => void;
  onDragMove?: (entryId: string, newParentId: string | null, newOrder: number) => void;
  draggedEntryId?: string | null;
  onDragStart?: (entryId: string) => void;
  onDragEnd?: () => void;
}

export function KnowledgeTreeItem({
  entry,
  entries,
  depth,
  isSelected,
  onSelect,
  onDelete,
  onCreateInSection,
  onMove,
  onDragMove,
  draggedEntryId,
  onDragStart,
  onDragEnd,
}: KnowledgeTreeItemProps) {
  const expandedSections = useStore((s) => s.views.expandedSections);
  const toggleKnowledgeSection = useStore((s) => s.toggleKnowledgeSection);
  const [showMenu, setShowMenu] = useState(false);
  const [dropPosition, setDropPosition] = useState<'above' | 'inside' | 'below' | null>(null);
  const itemRef = useRef<HTMLDivElement>(null);

  const isSection = entry.type === 'section';
  const isExpanded = expandedSections.has(entry.entryId);
  const isDragging = draggedEntryId === entry.entryId;

  // Get children of this entry
  const children = entries
    .filter((e) => e.parentId === entry.entryId)
    .sort((a, b) => a.order - b.order);

  // Get siblings for order calculation
  const siblings = entries
    .filter((e) => e.parentId === entry.parentId)
    .sort((a, b) => a.order - b.order);
  const currentIndex = siblings.findIndex((s) => s.entryId === entry.entryId);

  // Check if an entry is a descendant of another
  const isDescendant = (parentId: string, childId: string): boolean => {
    let current = entries.find((e) => e.entryId === childId);
    while (current?.parentId) {
      if (current.parentId === parentId) return true;
      current = entries.find((e) => e.entryId === current!.parentId);
    }
    return false;
  };

  // Check if drop is valid (not dropping on self or descendants)
  const isValidDropTarget = draggedEntryId &&
    draggedEntryId !== entry.entryId &&
    !isDescendant(draggedEntryId, entry.entryId);

  const handleToggleExpand = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleKnowledgeSection(entry.entryId);
  };

  const handleSelect = () => {
    onSelect(entry.entryId);
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowMenu(false);
    onDelete(entry.entryId);
  };

  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', entry.entryId);
    onDragStart?.(entry.entryId);
  };

  const handleDragEnd = () => {
    onDragEnd?.();
    setDropPosition(null);
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (!isValidDropTarget || !itemRef.current) return;
    e.preventDefault();
    e.stopPropagation();

    const rect = itemRef.current.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const height = rect.height;

    // Determine drop position based on cursor location
    if (isSection) {
      if (y < height * 0.25) {
        setDropPosition('above');
      } else if (y > height * 0.75) {
        setDropPosition('below');
      } else {
        setDropPosition('inside');
      }
    } else {
      if (y < height * 0.5) {
        setDropPosition('above');
      } else {
        setDropPosition('below');
      }
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    // Only reset if we're leaving the item entirely
    if (!itemRef.current?.contains(e.relatedTarget as Node)) {
      setDropPosition(null);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isValidDropTarget || !dropPosition || !onDragMove || !draggedEntryId) {
      setDropPosition(null);
      return;
    }

    let newParentId: string | null;
    let newOrder: number;

    if (dropPosition === 'inside' && isSection) {
      // Drop inside section - becomes first child
      newParentId = entry.entryId;
      const sectionChildren = entries.filter((e) => e.parentId === entry.entryId);
      newOrder = sectionChildren.length > 0 ? Math.min(...sectionChildren.map((c) => c.order)) - 1 : 0;
      // Auto-expand the section
      if (!isExpanded) {
        toggleKnowledgeSection(entry.entryId);
      }
    } else if (dropPosition === 'above') {
      // Drop above this item
      newParentId = entry.parentId || null;
      const prevSibling = currentIndex > 0 ? siblings[currentIndex - 1] : null;
      newOrder = prevSibling ? (prevSibling.order + entry.order) / 2 : entry.order - 1;
    } else {
      // Drop below this item
      newParentId = entry.parentId || null;
      const nextSibling = currentIndex < siblings.length - 1 ? siblings[currentIndex + 1] : null;
      newOrder = nextSibling ? (entry.order + nextSibling.order) / 2 : entry.order + 1;
    }

    onDragMove(draggedEntryId, newParentId, newOrder);
    setDropPosition(null);
  };

  return (
    <div className="relative">
      {/* Drop indicator above */}
      {dropPosition === 'above' && (
        <div
          className="absolute left-0 right-0 h-0.5 bg-accent rounded-full z-10"
          style={{ top: 0, marginLeft: `${depth * 16 + 8}px` }}
        />
      )}

      <div
        ref={itemRef}
        draggable
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`
          group flex items-center gap-1.5 py-2 px-2 my-0.5 rounded-lg cursor-pointer
          transition-all duration-150
          ${isDragging ? 'opacity-50' : ''}
          ${dropPosition === 'inside' ? 'bg-accent/20 ring-2 ring-accent/50' : ''}
          ${isSelected
            ? 'bg-accent/15 text-accent'
            : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'
          }
        `}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        onClick={handleSelect}
      >
        {/* Expand/Collapse for sections */}
        {isSection ? (
          <button
            className="p-0.5 rounded hover:bg-bg-tertiary transition-colors"
            onClick={handleToggleExpand}
          >
            <ChevronRight
              size={14}
              className={`transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`}
            />
          </button>
        ) : (
          <span className="w-5" /> // Spacer for pages
        )}

        {/* Icon */}
        {isSection ? (
          isExpanded ? (
            <FolderOpen size={14} className="shrink-0 text-amber-400" />
          ) : (
            <Folder size={14} className="shrink-0 text-amber-400" />
          )
        ) : (
          <FileText size={14} className="shrink-0" />
        )}

        {/* Title with optional icon */}
        <span className="flex-1 text-[13px] font-medium truncate flex items-center gap-1.5">
          {entry.icon && <span>{entry.icon}</span>}
          <span>{entry.title}</span>
        </span>

        {/* Actions menu */}
        <div className="relative">
          <button
            className={`
              p-1 rounded hover:bg-bg-tertiary transition-all
              ${showMenu ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}
            `}
            onClick={(e) => {
              e.stopPropagation();
              setShowMenu(!showMenu);
            }}
          >
            <MoreHorizontal size={14} className="text-text-muted" />
          </button>

          {showMenu && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowMenu(false);
                }}
              />
              <div className="absolute right-0 top-full mt-1 w-36 bg-bg-elevated border border-border rounded-lg shadow-xl shadow-black/30 py-1 z-50 animate-fade-in">
                <button
                  className="w-full flex items-center gap-2 px-3 py-2 text-[12px] text-text-primary hover:bg-bg-hover transition-colors"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowMenu(false);
                    // Edit would be handled by selecting
                    onSelect(entry.entryId);
                  }}
                >
                  <Edit2 size={12} />
                  Edit
                </button>
                {isSection && onCreateInSection && (
                  <button
                    className="w-full flex items-center gap-2 px-3 py-2 text-[12px] text-text-primary hover:bg-bg-hover transition-colors"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowMenu(false);
                      onCreateInSection(entry.entryId);
                    }}
                  >
                    <FilePlus size={12} />
                    Create Page
                  </button>
                )}
                {onMove && (
                  <button
                    className="w-full flex items-center gap-2 px-3 py-2 text-[12px] text-text-primary hover:bg-bg-hover transition-colors"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowMenu(false);
                      onMove(entry.entryId);
                    }}
                  >
                    <FolderInput size={12} />
                    Move to...
                  </button>
                )}
                <button
                  className="w-full flex items-center gap-2 px-3 py-2 text-[12px] text-red-400 hover:bg-red-500/10 transition-colors"
                  onClick={handleDelete}
                >
                  <Trash2 size={12} />
                  Delete
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Drop indicator below */}
      {dropPosition === 'below' && (
        <div
          className="absolute left-0 right-0 h-0.5 bg-accent rounded-full z-10"
          style={{ bottom: 0, marginLeft: `${depth * 16 + 8}px` }}
        />
      )}

      {/* Children (if section is expanded) */}
      {isSection && isExpanded && children.length > 0 && (
        <div className="animate-fade-in">
          {children.map((child) => (
            <KnowledgeTreeItem
              key={child.entryId}
              entry={child}
              entries={entries}
              depth={depth + 1}
              isSelected={isSelected && child.entryId === entry.entryId}
              onSelect={onSelect}
              onDelete={onDelete}
              onCreateInSection={onCreateInSection}
              onMove={onMove}
              onDragMove={onDragMove}
              draggedEntryId={draggedEntryId}
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
            />
          ))}
        </div>
      )}
    </div>
  );
}
