import { useState, useEffect, useRef, useCallback } from 'react';
import { Brain, Play, Square, ChevronDown, ChevronUp } from 'lucide-react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebLinksAddon } from '@xterm/addon-web-links';
import { useStore } from '../../store/index.js';
import type { PlannerType } from '@nexus/shared';
import '@xterm/xterm/css/xterm.css';

const PLANNER_TYPES: { value: PlannerType; label: string }[] = [
  { value: 'claude-code', label: 'Claude Code' },
  { value: 'codex', label: 'Codex' },
  { value: 'opencode', label: 'OpenCode' },
];

export function PlannerSection() {
  const planner = useStore((s) => s.views.planner);
  const sendCommand = useStore((s) => s.sendCommand);
  const ws = useStore((s) => s._ws);

  const [selectedType, setSelectedType] = useState<PlannerType>('claude-code');
  const [isLoading, setIsLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(true);
  const [isAttached, setIsAttached] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const terminalRef = useRef<HTMLDivElement>(null);
  const xtermRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);

  const isRunning = planner?.running ?? false;
  const plannerId = planner?.plannerId ?? null;

  // Initialize terminal when planner starts running
  useEffect(() => {
    if (!isRunning || !terminalRef.current || xtermRef.current) return;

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
      if (ws && ws.readyState === WebSocket.OPEN && plannerId) {
        ws.send(JSON.stringify({
          type: 'pty:input',
          agentId: plannerId,
          data,
        }));
      }
    });

    // Handle resize
    const resizeObserver = new ResizeObserver(() => {
      if (fitAddonRef.current && isExpanded) {
        fitAddonRef.current.fit();
        const dims = fitAddonRef.current.proposeDimensions();
        if (dims && ws && ws.readyState === WebSocket.OPEN && plannerId) {
          ws.send(JSON.stringify({
            type: 'pty:resize',
            agentId: plannerId,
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
  }, [isRunning, plannerId, ws, isExpanded]);

  // Attach to PTY stream
  useEffect(() => {
    if (!ws || ws.readyState !== WebSocket.OPEN || !isRunning || !plannerId) return;

    // Attach to get PTY output
    ws.send(JSON.stringify({
      type: 'pty:attach',
      agentId: plannerId,
    }));
    setIsAttached(true);

    // Handle PTY output
    const handleMessage = (event: MessageEvent) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === 'pty:output' && message.agentId === plannerId) {
          xtermRef.current?.write(message.data);
        }
      } catch {
        // Ignore parse errors
      }
    };

    ws.addEventListener('message', handleMessage);

    return () => {
      ws.removeEventListener('message', handleMessage);
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
          type: 'pty:detach',
          agentId: plannerId,
        }));
      }
      setIsAttached(false);
    };
  }, [ws, isRunning, plannerId]);

  // Re-fit terminal on expand
  useEffect(() => {
    if (isExpanded && isRunning && fitAddonRef.current) {
      setTimeout(() => {
        fitAddonRef.current?.fit();
      }, 100);
    }
  }, [isExpanded, isRunning]);

  const handleStart = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      await sendCommand({
        type: 'planner:spawn',
        plannerType: selectedType,
      });
    } catch (err) {
      setError(String(err));
    } finally {
      setIsLoading(false);
    }
  }, [sendCommand, selectedType]);

  const handleStop = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      await sendCommand({
        type: 'planner:terminate',
      });
    } catch (err) {
      setError(String(err));
    } finally {
      setIsLoading(false);
    }
  }, [sendCommand]);

  return (
    <div className="flex flex-col border-b border-border-subtle">
      {/* Header */}
      <div className="flex items-center gap-3 py-2 px-4">
        <h4 className="m-0 text-[12px] font-medium text-text-secondary flex items-center gap-2">
          <span className="w-[5px] h-[5px] bg-purple-500 rounded-full" />
          Planner
        </h4>
        <div className="flex items-center gap-2 ml-auto">
          {isRunning ? (
            <>
              <span className="text-[11px] font-medium py-1 px-2 rounded-full font-mono bg-[rgba(139,92,246,0.15)] text-purple-400 flex items-center gap-1">
                <span
                  className={`w-2 h-2 rounded-full ${
                    isAttached ? 'bg-success animate-pulse shadow-[0_0_6px_var(--color-success)]' : 'bg-purple-400'
                  }`}
                />
                {planner?.plannerType || 'running'}
              </span>
              <button
                className="p-1.5 bg-red-900/30 text-red-400 rounded transition-colors hover:bg-red-900/50 disabled:opacity-50"
                onClick={handleStop}
                disabled={isLoading}
                title="Stop planner"
              >
                <Square size={14} />
              </button>
              <button
                className="p-1 text-text-muted hover:text-text-primary transition-colors"
                onClick={() => setIsExpanded(!isExpanded)}
                title={isExpanded ? 'Collapse' : 'Expand'}
              >
                {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
            </>
          ) : (
            <>
              <select
                className="bg-bg-elevated border border-border-subtle rounded px-2 py-1 text-[11px] text-text-secondary focus:outline-none focus:border-accent"
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value as PlannerType)}
                disabled={isLoading}
              >
                {PLANNER_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
              <button
                className="py-1.5 px-3 bg-purple-600 hover:bg-purple-500 text-white rounded text-[11px] font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={handleStart}
                disabled={isLoading}
              >
                <Play size={12} />
                Start
              </button>
            </>
          )}
        </div>
      </div>

      {/* Error message */}
      {error && (
        <div className="px-4 py-2 text-[11px] text-red-400 bg-red-900/20">
          {error}
        </div>
      )}

      {/* Terminal */}
      {isRunning && isExpanded && (
        <div
          className="h-[300px] bg-[#0d1117] p-2 [&_.xterm]:h-full [&_.xterm-viewport]:!overflow-y-auto [&_.xterm-screen]:h-full [&_.xterm-viewport]:scrollbar-thin [&_.xterm-selection_div]:!bg-[rgba(38,79,120,0.5)]"
          ref={terminalRef}
        />
      )}
    </div>
  );
}
