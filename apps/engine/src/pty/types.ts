import type * as pty from 'node-pty';

/**
 * Configuration for spawning a PTY process
 */
export interface PtySpawnConfig {
  /** Unique identifier for the PTY process */
  id: string;
  /** Type of agent (claude-code, codex, opencode) */
  type: string;
  /** Working directory for the PTY */
  cwd: string;
  /** Additional environment variables */
  env?: Record<string, string>;
  /** Terminal columns (default: 120) */
  cols?: number;
  /** Terminal rows (default: 30) */
  rows?: number;
  /** Maximum output buffer size in lines (default: 10000) */
  maxBufferSize?: number;
  /** Whether this is a planner agent (uses different command) */
  isPlanner?: boolean;
}

/**
 * Internal state for a managed PTY process
 */
export interface ManagedPty {
  id: string;
  type: string;
  pty: pty.IPty;
  cols: number;
  rows: number;
  outputBuffer: string[];
  maxBufferSize: number;
  lastActivity: Date;
  isPlanner: boolean;
}

/**
 * Callback for PTY output events
 */
export type PtyOutputCallback = (id: string, data: string) => void;

/**
 * Callback for PTY exit events
 */
export type PtyExitCallback = (id: string, exitCode: number, signal?: number) => void;
