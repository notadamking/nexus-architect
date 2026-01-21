import { useState, useEffect, useCallback, useRef } from 'react';
import {
  RefreshCw,
  ChevronRight,
  ChevronDown,
  FileCode2,
  FileJson,
  FileText,
  Palette,
  File,
  Folder,
  FolderOpen,
  Loader2,
  Copy,
  Pencil,
  Trash2,
  FolderTree as FolderTreeIcon,
} from 'lucide-react';
import { useStore } from '../../store/index.js';
import { ConfirmDialog } from '../common/ConfirmDialog';

interface FileNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  size?: number;
  children?: FileNode[];
  hasChildren?: boolean; // For lazy loading - indicates unloaded children exist
}

export function FileTree() {
  const sendCommand = useStore((s) => s.sendCommand);
  const connectionState = useStore((s) => s.connection.state);
  const isHydrated = useStore((s) => s.views.isHydrated);
  const openFileInTab = useStore((s) => s.openFileInTab);
  const openFiles = useStore((s) => s.views.openFiles);
  const activeFilePath = useStore((s) => s.views.activeFilePath);
  const closeFileTab = useStore((s) => s.closeFileTab);

  const [tree, setTree] = useState<FileNode[]>([]);
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set(['.']));
  const [loading, setLoading] = useState(true);
  const [loadingPaths, setLoadingPaths] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  // Context menu state
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    node: FileNode;
  } | null>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);

  // Rename dialog state
  const [renameDialog, setRenameDialog] = useState<{
    isOpen: boolean;
    node: FileNode | null;
    newName: string;
  }>({ isOpen: false, node: null, newName: '' });
  const renameInputRef = useRef<HTMLInputElement>(null);

  // Delete confirmation state
  const [deleteConfirm, setDeleteConfirm] = useState<{
    isOpen: boolean;
    node: FileNode | null;
  }>({ isOpen: false, node: null });

  // Close context menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(event.target as Node)) {
        setContextMenu(null);
      }
    };

    if (contextMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [contextMenu]);

  // Focus rename input when dialog opens
  useEffect(() => {
    if (renameDialog.isOpen && renameInputRef.current) {
      renameInputRef.current.focus();
      // Select just the name without extension
      const lastDot = renameDialog.newName.lastIndexOf('.');
      if (lastDot > 0) {
        renameInputRef.current.setSelectionRange(0, lastDot);
      } else {
        renameInputRef.current.select();
      }
    }
  }, [renameDialog.isOpen, renameDialog.newName]);

  const fetchFileTree = useCallback(async () => {
    if (connectionState !== 'connected') {
      return; // Wait for WebSocket connection
    }
    setLoading(true);
    setError(null);
    try {
      const response = await sendCommand({
        type: 'files:list',
        path: '.',
      }) as { tree?: FileNode[] };

      if (response?.tree) {
        setTree(response.tree);
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }, [sendCommand, connectionState]);

  // Fetch file tree when WebSocket is connected and hydrated
  useEffect(() => {
    if (connectionState === 'connected' && isHydrated) {
      fetchFileTree();
    }
  }, [connectionState, isHydrated, fetchFileTree]);

  // Helper to update a node's children in the tree
  const updateNodeChildren = useCallback((nodes: FileNode[], targetPath: string, children: FileNode[]): FileNode[] => {
    return nodes.map((node) => {
      if (node.path === targetPath) {
        return { ...node, children, hasChildren: false };
      }
      if (node.children && node.children.length > 0) {
        return { ...node, children: updateNodeChildren(node.children, targetPath, children) };
      }
      return node;
    });
  }, []);

  // Lazy load children for a directory
  const loadChildren = useCallback(async (path: string) => {
    if (loadingPaths.has(path)) return;

    setLoadingPaths((prev) => new Set(prev).add(path));
    try {
      const response = await sendCommand({
        type: 'files:list',
        path,
        depth: 4, // Load next 4 levels from this path
      }) as { tree?: FileNode[] };

      if (response?.tree) {
        setTree((prevTree) => updateNodeChildren(prevTree, path, response.tree!));
      }
    } catch (err) {
      console.error('Failed to load children:', err);
    } finally {
      setLoadingPaths((prev) => {
        const next = new Set(prev);
        next.delete(path);
        return next;
      });
    }
  }, [sendCommand, loadingPaths, updateNodeChildren]);

  const toggleExpanded = (path: string) => {
    const newExpanded = new Set(expandedPaths);
    if (newExpanded.has(path)) {
      newExpanded.delete(path);
    } else {
      newExpanded.add(path);
    }
    setExpandedPaths(newExpanded);
  };

  const handleFileOpen = async (path: string, name: string) => {
    // Set loading state in store
    openFileInTab({
      path,
      name,
      content: '',
      originalContent: '',
      size: 0,
      loading: true,
      isDirty: false,
      isPinned: false,
    });

    try {
      const response = await sendCommand({
        type: 'files:read',
        path,
      }) as { content?: string; size?: number; name?: string; error?: string };

      if (response?.content !== undefined) {
        openFileInTab({
          path,
          name: response.name || name,
          content: response.content,
          originalContent: response.content,
          size: response.size || 0,
          loading: false,
          isDirty: false,
          isPinned: false,
        });
      } else {
        openFileInTab({
          path,
          name,
          content: '',
          originalContent: '',
          size: 0,
          loading: false,
          isDirty: false,
          isPinned: false,
          error: response?.error || 'Failed to load file',
        });
      }
    } catch (err) {
      openFileInTab({
        path,
        name,
        content: '',
        originalContent: '',
        size: 0,
        loading: false,
        isDirty: false,
        isPinned: false,
        error: String(err),
      });
    }
  };

  const handleSelect = (node: FileNode) => {
    if (node.type === 'directory') {
      const isExpanded = expandedPaths.has(node.path);
      // If expanding and has unloaded children, lazy load them
      if (!isExpanded && node.hasChildren && (!node.children || node.children.length === 0)) {
        loadChildren(node.path);
      }
      toggleExpanded(node.path);
    } else {
      handleFileOpen(node.path, node.name);
    }
  };

  // Context menu handlers
  const handleContextMenu = useCallback((e: React.MouseEvent, node: FileNode) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY, node });
  }, []);

  const handleCopyPath = useCallback(async () => {
    if (!contextMenu) return;
    try {
      await navigator.clipboard.writeText(contextMenu.node.path);
    } catch (err) {
      console.error('Failed to copy path:', err);
    }
    setContextMenu(null);
  }, [contextMenu]);

  const handleCopyRelativePath = useCallback(async () => {
    if (!contextMenu) return;
    try {
      // Path is already relative from the project root
      await navigator.clipboard.writeText(contextMenu.node.path);
    } catch (err) {
      console.error('Failed to copy path:', err);
    }
    setContextMenu(null);
  }, [contextMenu]);

  const handleRenameClick = useCallback(() => {
    if (!contextMenu) return;
    setRenameDialog({
      isOpen: true,
      node: contextMenu.node,
      newName: contextMenu.node.name,
    });
    setContextMenu(null);
  }, [contextMenu]);

  const handleRenameConfirm = useCallback(async () => {
    if (!renameDialog.node || !renameDialog.newName.trim()) return;

    const oldPath = renameDialog.node.path;
    const newName = renameDialog.newName.trim();

    // Don't rename if name hasn't changed
    if (newName === renameDialog.node.name) {
      setRenameDialog({ isOpen: false, node: null, newName: '' });
      return;
    }

    try {
      await sendCommand({
        type: 'files:rename',
        path: oldPath,
        newName,
      });

      // Refresh file tree
      await fetchFileTree();

      // If the renamed file was open, close its tab (path has changed)
      if (openFiles.some(f => f.path === oldPath)) {
        closeFileTab(oldPath);
      }
    } catch (err) {
      console.error('Failed to rename:', err);
    }

    setRenameDialog({ isOpen: false, node: null, newName: '' });
  }, [renameDialog, sendCommand, fetchFileTree, openFiles, closeFileTab]);

  const handleDeleteClick = useCallback(() => {
    if (!contextMenu) return;
    setDeleteConfirm({
      isOpen: true,
      node: contextMenu.node,
    });
    setContextMenu(null);
  }, [contextMenu]);

  const handleDeleteConfirm = useCallback(async () => {
    if (!deleteConfirm.node) return;

    const path = deleteConfirm.node.path;

    try {
      await sendCommand({
        type: 'files:delete',
        path,
      });

      // Refresh file tree
      await fetchFileTree();

      // If the deleted file was open, close its tab
      if (openFiles.some(f => f.path === path)) {
        closeFileTab(path);
      }
    } catch (err) {
      console.error('Failed to delete:', err);
    }

    setDeleteConfirm({ isOpen: false, node: null });
  }, [deleteConfirm, sendCommand, fetchFileTree, openFiles, closeFileTab]);

  const getFileIcon = (name: string) => {
    if (name.endsWith('.ts') || name.endsWith('.tsx')) return <FileCode2 size={18} className="text-cyan shrink-0" />;
    if (name.endsWith('.js') || name.endsWith('.jsx')) return <FileCode2 size={18} className="text-amber shrink-0" />;
    if (name.endsWith('.json')) return <FileJson size={18} className="text-amber shrink-0" />;
    if (name.endsWith('.md')) return <FileText size={18} className="text-text-secondary shrink-0" />;
    if (name.endsWith('.css')) return <Palette size={18} className="text-accent shrink-0" />;
    return <File size={18} className="text-text-muted shrink-0" />;
  };

  const formatSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const renderNode = (node: FileNode, depth: number = 0) => {
    const isExpanded = expandedPaths.has(node.path);
    const isSelected = activeFilePath === node.path;
    const isNexusPath = node.path.startsWith('.nexus');
    const isLoading = loadingPaths.has(node.path);
    const canExpand = node.type === 'directory' && (node.hasChildren || (node.children && node.children.length > 0));

    return (
      <div key={node.path}>
        <div
          className={`group flex items-center gap-2.5 py-2 px-2.5 cursor-pointer transition-all duration-150 text-[13px] rounded-lg mx-1.5 ${
            isSelected
              ? 'bg-accent/15 text-text-primary border border-accent/20'
              : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary border border-transparent'
          } ${isNexusPath ? 'opacity-50' : ''}`}
          style={{ paddingLeft: `${depth * 16 + 8}px` }}
          onClick={() => handleSelect(node)}
          onContextMenu={(e) => handleContextMenu(e, node)}
          data-testid={`file-tree-node-${node.name}`}
          data-path={node.path}
          data-type={node.type}
        >
          {node.type === 'directory' ? (
            <>
              <span className="w-4 h-4 flex items-center justify-center shrink-0">
                {isLoading ? (
                  <Loader2 size={12} className="animate-spin text-text-muted" />
                ) : canExpand ? (
                  isExpanded ? <ChevronDown size={14} className="text-text-muted" /> : <ChevronRight size={14} className="text-text-muted" />
                ) : <span className="w-3" />}
              </span>
              <span className="shrink-0">
                {isExpanded ? <FolderOpen size={16} className="text-amber" /> : <Folder size={16} className="text-amber" />}
              </span>
            </>
          ) : (
            <>
              <span className="w-4" />
              {getFileIcon(node.name)}
            </>
          )}
          <span className="flex-1 truncate font-medium">{node.name}</span>
          {isNexusPath && (
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-accent/15 text-accent font-bold uppercase tracking-wider">.nexus</span>
          )}
          {node.type === 'file' && node.size !== undefined && (
            <span className="text-[11px] text-text-muted ml-auto tabular-nums font-mono opacity-0 group-hover:opacity-100 transition-opacity">{formatSize(node.size)}</span>
          )}
        </div>

        {node.type === 'directory' && isExpanded && node.children && (
          <div>
            {node.children.length > 0 ? (
              node.children.map((child) => renderNode(child, depth + 1))
            ) : isLoading ? (
              <div
                className="flex items-center gap-2.5 py-2 px-2.5 text-[12px] text-text-muted"
                style={{ paddingLeft: `${(depth + 1) * 16 + 8}px` }}
              >
                <Loader2 size={12} className="animate-spin" />
                <span>Loading...</span>
              </div>
            ) : null}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full" data-testid="file-tree">
      {/* ═══ Header ═══ */}
      <div className="px-4 py-4 border-b border-border-subtle bg-bg-primary/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-2.5 h-2.5 rounded-full bg-accent shadow-sm shadow-accent/50" />
            <h3 className="text-[15px] font-semibold text-text-primary tracking-tight">Files</h3>
          </div>
          <button
            className="p-2.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors disabled:opacity-35"
            title="Refresh file tree"
            onClick={fetchFileTree}
            disabled={loading}
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* ═══ Content ═══ */}
      <div className="flex-1 overflow-auto p-3">
        {loading && tree.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 py-16 text-center animate-fade-in">
            <Loader2 size={28} className="animate-spin text-accent" />
            <span className="text-[14px] text-text-muted">Loading files...</span>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-5 py-16 px-6 text-center animate-fade-in">
            <div className="w-14 h-14 rounded-xl bg-error/10 border border-error/20 flex items-center justify-center">
              <FolderTreeIcon size={28} className="text-error" />
            </div>
            <div>
              <p className="text-[15px] font-medium text-error mb-2">Failed to Load</p>
              <p className="text-[13px] text-text-muted max-w-[220px]">{error}</p>
            </div>
            <button
              className="text-[13px] font-medium px-5 py-2.5 bg-bg-tertiary border border-border-subtle hover:bg-bg-hover hover:border-border rounded-xl transition-colors"
              onClick={fetchFileTree}
            >
              Retry
            </button>
          </div>
        ) : tree.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center animate-fade-in">
            <div className="w-14 h-14 rounded-xl bg-bg-tertiary border border-border-subtle flex items-center justify-center mb-5">
              <Folder size={28} className="text-text-muted" />
            </div>
            <p className="text-[14px] text-text-muted">No files found</p>
          </div>
        ) : (
          <div className="space-y-0.5">
            {tree.map((node) => renderNode(node))}
          </div>
        )}
      </div>

      {/* ═══ Context Menu ═══ */}
      {contextMenu && (
        <div
          ref={contextMenuRef}
          className="fixed z-[1000] min-w-[180px] py-1.5 bg-bg-elevated border border-border-subtle rounded-xl shadow-xl animate-scale-in"
          style={{ top: contextMenu.y, left: contextMenu.x }}
        >
          <button
            className="flex items-center gap-3 w-full px-4 py-2.5 text-[13px] text-text-secondary hover:bg-bg-hover hover:text-text-primary transition-colors text-left"
            onClick={handleCopyPath}
          >
            <Copy size={14} />
            <span>Copy Path</span>
          </button>
          <button
            className="flex items-center gap-3 w-full px-4 py-2.5 text-[13px] text-text-secondary hover:bg-bg-hover hover:text-text-primary transition-colors text-left"
            onClick={handleCopyRelativePath}
          >
            <Copy size={14} />
            <span>Copy Relative Path</span>
          </button>
          <div className="my-1.5 mx-3 border-t border-border-subtle" />
          <button
            className="flex items-center gap-3 w-full px-4 py-2.5 text-[13px] text-text-secondary hover:bg-bg-hover hover:text-text-primary transition-colors text-left"
            onClick={handleRenameClick}
          >
            <Pencil size={14} />
            <span>Rename</span>
          </button>
          <button
            className="flex items-center gap-3 w-full px-4 py-2.5 text-[13px] text-error hover:bg-error/10 transition-colors text-left"
            onClick={handleDeleteClick}
          >
            <Trash2 size={14} />
            <span>Delete</span>
          </button>
        </div>
      )}

      {/* ═══ Rename Dialog ═══ */}
      {renameDialog.isOpen && renameDialog.node && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[1000] animate-fade-in"
          onClick={() => setRenameDialog({ isOpen: false, node: null, newName: '' })}
        >
          <div
            className="bg-bg-secondary border border-border-subtle rounded-2xl shadow-xl min-w-[360px] animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-border-subtle">
              <h4 className="text-[15px] font-semibold text-text-primary">
                Rename {renameDialog.node.type === 'directory' ? 'Folder' : 'File'}
              </h4>
              <p className="text-[12px] text-text-muted mt-1">Enter a new name for this {renameDialog.node.type}</p>
            </div>
            <div className="p-5">
              <input
                ref={renameInputRef}
                type="text"
                value={renameDialog.newName}
                onChange={(e) => setRenameDialog({ ...renameDialog, newName: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleRenameConfirm();
                  if (e.key === 'Escape') setRenameDialog({ isOpen: false, node: null, newName: '' });
                }}
                className="w-full px-4 py-3 bg-bg-tertiary border border-border-subtle rounded-xl text-[14px] text-text-primary focus:border-accent focus:bg-bg-elevated focus:ring-2 focus:ring-accent/20 outline-none transition-all"
              />
            </div>
            <div className="flex justify-end gap-2.5 px-5 py-4 bg-bg-primary/30 border-t border-border-subtle rounded-b-2xl">
              <button
                className="px-4 py-2.5 text-[13px] font-medium bg-bg-tertiary border border-border-subtle text-text-secondary rounded-xl hover:bg-bg-hover hover:text-text-primary hover:border-border transition-colors"
                onClick={() => setRenameDialog({ isOpen: false, node: null, newName: '' })}
              >
                Cancel
              </button>
              <button
                className="px-4 py-2.5 text-[13px] font-medium bg-accent text-bg-base rounded-xl hover:bg-accent-light transition-colors shadow-sm"
                onClick={handleRenameConfirm}
              >
                Rename
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        title={`Delete ${deleteConfirm.node?.type === 'directory' ? 'Folder' : 'File'}`}
        message={`Are you sure you want to delete "${deleteConfirm.node?.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteConfirm({ isOpen: false, node: null })}
      />
    </div>
  );
}
