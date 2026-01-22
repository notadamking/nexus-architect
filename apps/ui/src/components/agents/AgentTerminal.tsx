import { useEffect, useRef, useState, useCallback } from 'react';
import { Terminal as TerminalIcon, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebLinksAddon } from '@xterm/addon-web-links';
import type { AgentView } from '@nexus/shared';
import { useStore } from '../../store';
import '@xterm/xterm/css/xterm.css';

interface AgentTerminalProps {
  agent: AgentView;
  onClose?: () => void;
  showHeader?: boolean;
}

export function AgentTerminal({ agent, onClose, showHeader = true }: AgentTerminalProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [isAttached, setIsAttached] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const terminalRef = useRef<HTMLDivElement>(null);
  const xtermRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const ws = useStore((s) => s._ws);

  // Initialize xterm
  useEffect(() => {
    if (!terminalRef.current || xtermRef.current) return;

    const terminal = new Terminal({
      cursorBlink: true,
      cursorStyle: 'bar',
      fontSize: 13,
      fontFamily: 'JetBrains Mono, Menlo, Monaco, Consolas, monospace',
      theme: {
        background: '#0d1117',
        foreground: '#c9d1d9',
        cursor: '#58a6ff',
        cursorAccent: '#0d1117',
        selectionBackground: '#264f78',
        selectionForeground: '#ffffff',
        black: '#484f58',
        red: '#ff7b72',
        green: '#3fb950',
        yellow: '#d29922',
        blue: '#58a6ff',
        magenta: '#bc8cff',
        cyan: '#39c5cf',
        white: '#b1bac4',
        brightBlack: '#6e7681',
        brightRed: '#ffa198',
        brightGreen: '#56d364',
        brightYellow: '#e3b341',
        brightBlue: '#79c0ff',
        brightMagenta: '#d2a8ff',
        brightCyan: '#56d4dd',
        brightWhite: '#f0f6fc',
      },
      allowProposedApi: true,
      scrollback: 10000,
    });

    const fitAddon = new FitAddon();
    const webLinksAddon = new WebLinksAddon();

    terminal.loadAddon(fitAddon);
    terminal.loadAddon(webLinksAddon);

    terminal.open(terminalRef.current);
    fitAddon.fit();

    xtermRef.current = terminal;
    fitAddonRef.current = fitAddon;

    // Handle terminal input
    terminal.onData((data) => {
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
          type: 'pty:input',
          agentId: agent.agentId,
          data,
        }));
      }
    });

    // Handle resize
    const resizeObserver = new ResizeObserver(() => {
      if (fitAddonRef.current && isExpanded) {
        fitAddonRef.current.fit();
        const dims = fitAddonRef.current.proposeDimensions();
        if (dims && ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({
            type: 'pty:resize',
            agentId: agent.agentId,
            cols: dims.cols,
            rows: dims.rows,
          }));
        }
      }
    });

    if (terminalRef.current) {
      resizeObserver.observe(terminalRef.current);
    }

    return () => {
      resizeObserver.disconnect();
      terminal.dispose();
      xtermRef.current = null;
      fitAddonRef.current = null;
    };
  }, [agent.agentId]);

  // Listen to PTY stream
  useEffect(() => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;

    wsRef.current = ws;

    // Clear terminal before attaching to prevent duplicates from buffer replay
    // This handles React Strict Mode double-execution and real reconnections
    if (xtermRef.current) {
      xtermRef.current.clear();
    }

    // Attach to get buffered content from server
    ws.send(JSON.stringify({
      type: 'pty:attach',
      agentId: agent.agentId,
    }));
    setIsAttached(true);

    // Handle PTY output
    const handleMessage = (event: MessageEvent) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === 'pty:output' && message.agentId === agent.agentId) {
          xtermRef.current?.write(message.data);
        }
      } catch {
        // Ignore parse errors
      }
    };

    ws.addEventListener('message', handleMessage);

    return () => {
      ws.removeEventListener('message', handleMessage);
      // Detach from PTY when unmounting
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
          type: 'pty:detach',
          agentId: agent.agentId,
        }));
      }
      setIsAttached(false);
    };
  }, [ws, agent.agentId]);

  // Re-fit on expand/collapse
  useEffect(() => {
    if (isExpanded && fitAddonRef.current) {
      // Small delay to allow DOM to update
      setTimeout(() => {
        fitAddonRef.current?.fit();
      }, 100);
    }
  }, [isExpanded]);

  const handleClose = useCallback(() => {
    onClose?.();
  }, [onClose]);

  // Drag and drop handlers for file path insertion
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    if (!ws || ws.readyState !== WebSocket.OPEN) return;

    const paths: string[] = [];
    const droppedFiles = e.dataTransfer.files;

    // Debug: log available data types
    console.log('[AgentTerminal] Drop event - available types:', Array.from(e.dataTransfer.types));
    console.log('[AgentTerminal] Files count:', droppedFiles.length);

    // Try to get file paths from different sources
    // 1. Check for File objects with path property (Electron environment)
    for (let i = 0; i < droppedFiles.length; i++) {
      const file = droppedFiles[i] as File & { path?: string };
      console.log('[AgentTerminal] File:', file.name, 'path:', file.path);
      if (file.path) {
        paths.push(file.path);
      }
    }

    // 2. Try text/uri-list (file:// URIs from Finder/Explorer)
    if (paths.length === 0) {
      const uriList = e.dataTransfer.getData('text/uri-list');
      console.log('[AgentTerminal] text/uri-list:', uriList);
      if (uriList) {
        const uris = uriList.split(/[\r\n]+/).filter((line) => line && !line.startsWith('#'));
        for (const uri of uris) {
          const trimmedUri = uri.trim();
          if (trimmedUri.startsWith('file://')) {
            try {
              const url = new URL(trimmedUri);
              paths.push(decodeURIComponent(url.pathname));
            } catch {
              // Invalid URI, skip
            }
          }
        }
      }
    }

    // 3. Try text/plain as fallback (might contain file paths)
    if (paths.length === 0) {
      const plainText = e.dataTransfer.getData('text/plain');
      console.log('[AgentTerminal] text/plain:', plainText);
      if (plainText) {
        const lines = plainText.split(/[\r\n]+/).map((l) => l.trim()).filter(Boolean);
        for (const line of lines) {
          if (line.startsWith('/') || /^[a-zA-Z]:[/\\]/.test(line)) {
            paths.push(line);
          } else if (line.startsWith('file://')) {
            try {
              const url = new URL(line);
              paths.push(decodeURIComponent(url.pathname));
            } catch {
              // Invalid URL
            }
          }
        }
      }
    }

    console.log('[AgentTerminal] Extracted paths:', paths);

    // If we have paths, send them directly
    if (paths.length > 0) {
      ws.send(JSON.stringify({
        type: 'pty:file-drop',
        agentId: agent.agentId,
        paths,
      }));
      return;
    }

    // Fallback: read file content and upload to backend
    // This works when browser doesn't provide file paths (security restriction)
    if (droppedFiles.length > 0) {
      console.log('[AgentTerminal] No paths available, uploading file content...');

      const fileData: Array<{ name: string; content: string; size: number }> = [];

      for (let i = 0; i < droppedFiles.length; i++) {
        const file = droppedFiles[i];
        try {
          // Read file as ArrayBuffer and convert to base64
          const buffer = await file.arrayBuffer();
          const base64 = btoa(
            new Uint8Array(buffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
          );
          fileData.push({
            name: file.name,
            content: base64,
            size: file.size,
          });
          console.log(`[AgentTerminal] Read file: ${file.name} (${file.size} bytes)`);
        } catch (err) {
          console.error(`[AgentTerminal] Failed to read file ${file.name}:`, err);
        }
      }

      if (fileData.length > 0) {
        ws.send(JSON.stringify({
          type: 'pty:file-drop',
          agentId: agent.agentId,
          files: fileData,
        }));
      }
    } else {
      console.warn('[AgentTerminal] No files or paths to send');
    }
  }, [ws, agent.agentId]);

  return (
    <div
      className={`flex flex-col bg-bg-primary border border-border-subtle rounded-lg overflow-hidden font-mono shadow-lg ${
        isExpanded ? 'h-full min-h-[300px]' : 'h-auto'
      } ${!showHeader ? 'border-none rounded-none shadow-none' : ''}`}
    >
      {showHeader && (
        <div className="flex justify-between items-center py-3 px-4 bg-gradient-to-b from-bg-tertiary to-bg-secondary border-b border-border-subtle shrink-0">
          <div className="flex items-center gap-2.5 text-[13px] text-text-secondary">
            <TerminalIcon size={16} className="text-accent-light" />
            <span>{agent.name || agent.agentId}</span>
            <span
              className={`w-2 h-2 rounded-full ml-1 ${
                isAttached ? 'bg-success shadow-[0_0_6px_var(--color-success)]' : 'bg-text-muted'
              }`}
            />
            {agent.currentTask && (
              <span className="text-text-muted text-[11px] bg-bg-elevated py-1 px-2 rounded-sm">
                ({agent.currentTask.slice(0, 8)})
              </span>
            )}
          </div>
          <div className="flex gap-1">
            <button
              className="p-1 px-2 bg-transparent text-[13px] text-text-muted rounded-sm flex items-center justify-center hover:bg-bg-elevated hover:text-text-primary"
              onClick={() => setIsExpanded(!isExpanded)}
              title={isExpanded ? 'Collapse' : 'Expand'}
            >
              {isExpanded ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
            </button>
            {onClose && (
              <button
                className="p-1 px-2 bg-transparent text-[13px] text-text-muted rounded-sm flex items-center justify-center hover:bg-[rgba(239,68,68,0.2)] hover:text-error"
                onClick={handleClose}
                title="Terminate agent"
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      {isExpanded && (
        <div
          className={`flex-1 min-h-[200px] bg-[#0d1117] p-2 relative ${!showHeader ? 'min-h-0 h-full' : ''} [&_.xterm]:h-full [&_.xterm-viewport]:!overflow-y-auto [&_.xterm-screen]:h-full [&_.xterm-viewport]:scrollbar-thin [&_.xterm-selection_div]:!bg-[rgba(38,79,120,0.5)]`}
          ref={terminalRef}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {/* Drop zone overlay */}
          {isDragOver && (
            <div className="absolute inset-0 bg-accent/20 border-2 border-dashed border-accent rounded-sm flex items-center justify-center z-10 pointer-events-none">
              <span className="text-accent-light text-sm font-medium px-3 py-1.5 bg-bg-elevated/90 rounded">
                Drop files to insert path
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
