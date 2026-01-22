import { useState, useRef, useEffect, useCallback } from 'react';
import type { KnowledgeEntry } from '@nexus/shared';
import { Save, X, Eye, Edit3 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';

interface KnowledgeEditorProps {
  entry: KnowledgeEntry;
  allEntries: KnowledgeEntry[];
  onSave: (entryId: string, title: string, content: string) => void;
  onNavigate: (entryId: string) => void;
}

export function KnowledgeEditor({ entry, allEntries, onSave, onNavigate: _onNavigate }: KnowledgeEditorProps) {
  // Note: onNavigate is available for future use when rendering [[wiki links]] as clickable
  void _onNavigate;
  const [title, setTitle] = useState(entry.title);
  const [content, setContent] = useState(entry.content);
  const [isDirty, setIsDirty] = useState(false);
  const [showLinkPopover, setShowLinkPopover] = useState(false);
  const [linkQuery, setLinkQuery] = useState('');
  const [linkPosition, setLinkPosition] = useState({ top: 0, left: 0 });
  const [selectedLinkIndex, setSelectedLinkIndex] = useState(0);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Reset state when entry changes
  useEffect(() => {
    setTitle(entry.title);
    setContent(entry.content);
    setIsDirty(false);
  }, [entry.entryId, entry.title, entry.content]);

  // Filter entries for link autocomplete
  const linkSuggestions = allEntries
    .filter((e) =>
      e.entryId !== entry.entryId &&
      e.title.toLowerCase().includes(linkQuery.toLowerCase())
    )
    .slice(0, 5);

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTitle(e.target.value);
    setIsDirty(true);
  };

  const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newContent = e.target.value;
    const cursorPos = e.target.selectionStart;
    setContent(newContent);
    setIsDirty(true);

    // Check for [[ trigger
    const beforeCursor = newContent.slice(0, cursorPos);
    const linkMatch = beforeCursor.match(/\[\[([^\]]*?)$/);

    if (linkMatch) {
      setLinkQuery(linkMatch[1]);
      setShowLinkPopover(true);
      setSelectedLinkIndex(0);

      // Calculate position for popover
      if (textareaRef.current) {
        const textarea = textareaRef.current;
        const rect = textarea.getBoundingClientRect();
        // Simple position calculation (could be improved with actual cursor position)
        setLinkPosition({
          top: rect.top + 100,
          left: rect.left + 50,
        });
      }
    } else {
      setShowLinkPopover(false);
    }
  };

  const insertLink = useCallback((targetEntry: KnowledgeEntry) => {
    if (!textareaRef.current) return;

    const textarea = textareaRef.current;
    const cursorPos = textarea.selectionStart;
    const beforeCursor = content.slice(0, cursorPos);
    const afterCursor = content.slice(cursorPos);

    // Find the [[ and replace with [[Title]]
    const linkStart = beforeCursor.lastIndexOf('[[');
    if (linkStart === -1) return;

    const newContent =
      beforeCursor.slice(0, linkStart) +
      `[[${targetEntry.title}]]` +
      afterCursor;

    setContent(newContent);
    setIsDirty(true);
    setShowLinkPopover(false);

    // Focus back on textarea
    setTimeout(() => {
      textarea.focus();
      const newCursorPos = linkStart + targetEntry.title.length + 4;
      textarea.setSelectionRange(newCursorPos, newCursorPos);
    }, 0);
  }, [content]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showLinkPopover && linkSuggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedLinkIndex((i) => Math.min(i + 1, linkSuggestions.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedLinkIndex((i) => Math.max(i - 1, 0));
      } else if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        insertLink(linkSuggestions[selectedLinkIndex]);
      } else if (e.key === 'Escape') {
        setShowLinkPopover(false);
      }
    }

    // Cmd/Ctrl + S to save
    if ((e.metaKey || e.ctrlKey) && e.key === 's') {
      e.preventDefault();
      handleSave();
    }
  };

  const handleSave = () => {
    if (!title.trim()) return;
    onSave(entry.entryId, title.trim(), content);
    setIsDirty(false);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Title */}
      <div className="px-6 py-4 border-b border-border-subtle">
        <div className="flex items-start justify-between gap-4">
          <input
            type="text"
            value={title}
            onChange={handleTitleChange}
            placeholder="Untitled"
            disabled={isPreviewMode}
            className="flex-1 text-[24px] font-semibold text-text-primary bg-transparent border-none outline-none placeholder:text-text-muted disabled:cursor-default"
          />
          <div className="flex items-center gap-1 shrink-0">
            <button
              className={`
                p-2 rounded-lg transition-all
                ${!isPreviewMode
                  ? 'bg-accent/15 text-accent'
                  : 'text-text-muted hover:text-text-primary hover:bg-bg-hover'
                }
              `}
              onClick={() => setIsPreviewMode(false)}
              title="Edit"
            >
              <Edit3 size={16} />
            </button>
            <button
              className={`
                p-2 rounded-lg transition-all
                ${isPreviewMode
                  ? 'bg-accent/15 text-accent'
                  : 'text-text-muted hover:text-text-primary hover:bg-bg-hover'
                }
              `}
              onClick={() => setIsPreviewMode(true)}
              title="Preview"
            >
              <Eye size={16} />
            </button>
          </div>
        </div>
        <div className="flex items-center gap-3 mt-2 text-[11px] text-text-muted">
          <span>Updated {new Date(entry.updatedAt).toLocaleString()}</span>
          {isDirty && (
            <span className="flex items-center gap-1 text-amber-400">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              Unsaved changes
            </span>
          )}
        </div>
      </div>

      {/* Editor / Preview */}
      <div className="flex-1 relative overflow-hidden">
        {isPreviewMode ? (
          /* Markdown Preview */
          <div className="w-full h-full px-6 py-4 overflow-y-auto">
            <div className="prose prose-invert prose-sm max-w-none
              prose-headings:text-text-primary prose-headings:font-semibold
              prose-h1:text-[24px] prose-h1:mt-6 prose-h1:mb-4
              prose-h2:text-[20px] prose-h2:mt-5 prose-h2:mb-3
              prose-h3:text-[16px] prose-h3:mt-4 prose-h3:mb-2
              prose-p:text-text-primary prose-p:text-[14px] prose-p:leading-relaxed prose-p:my-3
              prose-a:text-accent prose-a:no-underline hover:prose-a:underline
              prose-strong:text-text-primary prose-strong:font-semibold
              prose-em:text-text-secondary
              prose-code:text-accent prose-code:bg-bg-tertiary prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:text-[13px] prose-code:font-normal prose-code:before:content-none prose-code:after:content-none
              prose-pre:bg-bg-tertiary prose-pre:border prose-pre:border-border-subtle prose-pre:rounded-xl
              prose-blockquote:border-l-accent prose-blockquote:border-l-2 prose-blockquote:pl-4 prose-blockquote:italic prose-blockquote:text-text-secondary
              prose-ul:my-3 prose-ol:my-3 prose-li:text-text-primary prose-li:text-[14px] prose-li:my-1
              prose-hr:border-border-subtle prose-hr:my-6
            ">
              {content ? (
                <ReactMarkdown remarkPlugins={[remarkBreaks, remarkGfm]}>{content}</ReactMarkdown>
              ) : (
                <p className="text-text-muted italic">No content yet. Switch to edit mode to add content.</p>
              )}
            </div>
          </div>
        ) : (
          /* Editor */
          <>
            <textarea
              ref={textareaRef}
              value={content}
              onChange={handleContentChange}
              onKeyDown={handleKeyDown}
              placeholder="Start writing... Use [[Page Name]] to link to other pages."
              className="w-full h-full px-6 py-4 bg-transparent text-[14px] text-text-primary leading-relaxed placeholder:text-text-muted resize-none outline-none"
            />

            {/* Link Autocomplete Popover */}
            {showLinkPopover && linkSuggestions.length > 0 && (
              <div
                className="fixed z-50 w-64 bg-bg-elevated border border-border rounded-xl shadow-xl shadow-black/30 py-1 animate-fade-in"
                style={{ top: linkPosition.top, left: linkPosition.left }}
              >
                <div className="px-3 py-1.5 text-[10px] font-bold text-text-muted uppercase tracking-wider">
                  Link to page
                </div>
                {linkSuggestions.map((suggestion, index) => (
                  <button
                    key={suggestion.entryId}
                    className={`
                      w-full flex items-center gap-2 px-3 py-2 text-left text-[13px]
                      transition-colors
                      ${index === selectedLinkIndex ? 'bg-accent/15 text-accent' : 'text-text-primary hover:bg-bg-hover'}
                    `}
                    onClick={() => insertLink(suggestion)}
                  >
                    {suggestion.icon && <span>{suggestion.icon}</span>}
                    <span className="truncate">{suggestion.title}</span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Save Button */}
      {isDirty && (
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border-subtle bg-bg-tertiary/50">
          <button
            className="flex items-center gap-2 px-4 py-2 text-[13px] font-medium text-text-secondary hover:text-text-primary bg-bg-tertiary border border-border-subtle rounded-lg hover:bg-bg-hover transition-all"
            onClick={() => {
              setTitle(entry.title);
              setContent(entry.content);
              setIsDirty(false);
            }}
          >
            <X size={14} />
            Discard
          </button>
          <button
            className="flex items-center gap-2 px-5 py-2 text-[13px] font-semibold bg-accent hover:bg-accent-light text-bg-base rounded-lg transition-all shadow-sm shadow-accent/20"
            onClick={handleSave}
          >
            <Save size={14} />
            Save
          </button>
        </div>
      )}
    </div>
  );
}
