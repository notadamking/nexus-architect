import { useState } from 'react';
import type { KnowledgeEntry } from '@nexus/shared';
import { ChevronRight, FileText, FolderOpen, Folder, MoreHorizontal, Trash2, Edit2 } from 'lucide-react';
import { useStore } from '../../store';

interface KnowledgeTreeItemProps {
  entry: KnowledgeEntry;
  entries: KnowledgeEntry[];
  depth: number;
  isSelected: boolean;
  onSelect: (entryId: string) => void;
  onDelete: (entryId: string) => void;
}

export function KnowledgeTreeItem({
  entry,
  entries,
  depth,
  isSelected,
  onSelect,
  onDelete,
}: KnowledgeTreeItemProps) {
  const expandedSections = useStore((s) => s.views.expandedSections);
  const toggleKnowledgeSection = useStore((s) => s.toggleKnowledgeSection);
  const [showMenu, setShowMenu] = useState(false);

  const isSection = entry.type === 'section';
  const isExpanded = expandedSections.has(entry.entryId);

  // Get children of this entry
  const children = entries
    .filter((e) => e.parentId === entry.entryId)
    .sort((a, b) => a.order - b.order);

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

  return (
    <div>
      <div
        className={`
          group flex items-center gap-1.5 py-1.5 px-2 rounded-lg cursor-pointer
          transition-all duration-150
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
              <div className="absolute right-0 top-full mt-1 w-32 bg-bg-elevated border border-border rounded-lg shadow-xl shadow-black/30 py-1 z-50 animate-fade-in">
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
            />
          ))}
        </div>
      )}
    </div>
  );
}
