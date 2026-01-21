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
          className={`flex-1 min-h-[200px] bg-[#0d1117] p-2 ${!showHeader ? 'min-h-0 h-full' : ''} [&_.xterm]:h-full [&_.xterm-viewport]:!overflow-y-auto [&_.xterm-screen]:h-full [&_.xterm-viewport]:scrollbar-thin [&_.xterm-selection_div]:!bg-[rgba(38,79,120,0.5)]`}
          ref={terminalRef}
        />
      )}
    </div>
  );
}
