import * as pty from "node-pty";
import { EventEmitter } from "events";
import { createRedactor } from "@nexus/shared";
import type {
  ManagedPty,
  PtySpawnConfig,
  PtyOutputCallback,
  PtyExitCallback,
} from "./types.js";

/**
 * Worker agent type to command mapping
 */
const WORKER_COMMANDS: Record<string, string> = {
  "claude-code": "claude --append-system-prompt-file prompts/WORKER.md",
  codex: "codex .",
  opencode: "opencode .",
};

/**
 * Planner agent type to command mapping
 */
const PLANNER_COMMANDS: Record<string, string> = {
  "claude-code": "claude --append-system-prompt-file prompts/PLANNER.md",
  codex: "codex .",
  opencode: "opencode .",
};

/**
 * Get the platform-appropriate shell
 */
export function getShell(): string {
  if (process.platform === "win32") {
    return "powershell.exe";
  }
  const envShell = process.env.SHELL;
  if (envShell && envShell.startsWith("/")) {
    return envShell;
  }
  return "/bin/bash";
}

/**
 * Get the command for an agent type
 */
export function getAgentCommand(
  type: string,
  isPlanner: boolean = false
): string | undefined {
  const commands = isPlanner ? PLANNER_COMMANDS : WORKER_COMMANDS;
  return commands[type];
}

/**
 * PtyFactory manages PTY process spawning and lifecycle.
 * Used by both PlannerManager and AgentManager.
 */
export class PtyFactory extends EventEmitter {
  private processes: Map<string, ManagedPty> = new Map();
  private redactor: (text: string) => string;
  private onOutput: PtyOutputCallback;
  private onExit: PtyExitCallback;

  constructor(
    redactPatterns: string[],
    onOutput: PtyOutputCallback,
    onExit: PtyExitCallback
  ) {
    super();
    this.redactor = createRedactor(redactPatterns);
    this.onOutput = onOutput;
    this.onExit = onExit;
  }

  /**
   * Spawn a new PTY process
   */
  spawn(config: PtySpawnConfig): pty.IPty {
    if (this.processes.has(config.id)) {
      throw new Error(`PTY ${config.id} already exists`);
    }

    const shell = getShell();
    const cols = config.cols ?? 120;
    const rows = config.rows ?? 30;
    const maxBufferSize = config.maxBufferSize ?? 10000;

    console.log(
      `Spawning PTY ${config.id} (${config.type}) with shell: ${shell}, cwd: ${config.cwd}`
    );

    let ptyProcess: pty.IPty;
    try {
      ptyProcess = pty.spawn(shell, [], {
        name: "xterm-256color",
        cols,
        rows,
        cwd: config.cwd,
        env: {
          ...process.env,
          ...config.env,
          TERM: "xterm-256color",
          COLORTERM: "truecolor",
        },
      });
    } catch (spawnError) {
      console.error(`Failed to spawn PTY ${config.id}:`, spawnError);
      throw new Error(`Failed to spawn terminal: ${spawnError}`);
    }

    const managedPty: ManagedPty = {
      id: config.id,
      type: config.type,
      pty: ptyProcess,
      cols,
      rows,
      outputBuffer: [],
      maxBufferSize,
      lastActivity: new Date(),
      isPlanner: config.isPlanner ?? false,
    };

    this.processes.set(config.id, managedPty);

    // Handle PTY output
    ptyProcess.onData((data: string) => {
      this.handleOutput(config.id, data);
    });

    // Handle PTY exit
    ptyProcess.onExit(({ exitCode, signal }) => {
      this.handleExit(config.id, exitCode, signal);
    });

    console.log(`PTY ${config.id} spawned with PID ${ptyProcess.pid}`);

    return ptyProcess;
  }

  /**
   * Execute the agent command after spawn
   */
  executeCommand(id: string, delayMs: number = 500): void {
    const managed = this.processes.get(id);
    if (!managed) {
      console.warn(`Cannot execute command: PTY ${id} not found`);
      return;
    }

    const command = getAgentCommand(managed.type, managed.isPlanner);
    if (!command) {
      return;
    }

    setTimeout(() => {
      // Check if PTY still exists
      if (this.processes.has(id)) {
        console.log(`Executing command for PTY ${id}: ${command}`);
        managed.pty.write(`${command}\r`);
      }
    }, delayMs);
  }

  /**
   * Write input to a PTY
   */
  writeInput(id: string, data: string): void {
    const managed = this.processes.get(id);
    if (!managed) {
      throw new Error(`PTY ${id} not found`);
    }
    managed.pty.write(data);
    managed.lastActivity = new Date();
  }

  /**
   * Resize a PTY
   */
  resize(id: string, cols: number, rows: number): void {
    const managed = this.processes.get(id);
    if (!managed) {
      throw new Error(`PTY ${id} not found`);
    }
    managed.pty.resize(cols, rows);
    managed.cols = cols;
    managed.rows = rows;
  }

  /**
   * Get the output buffer for a PTY
   */
  getOutputBuffer(id: string): string[] {
    const managed = this.processes.get(id);
    if (!managed) return [];
    return [...managed.outputBuffer];
  }

  /**
   * Get dimensions for a PTY
   */
  getDimensions(id: string): { cols: number; rows: number } | null {
    const managed = this.processes.get(id);
    if (!managed) return null;
    return { cols: managed.cols, rows: managed.rows };
  }

  /**
   * Get last activity time for a PTY
   */
  getLastActivity(id: string): Date | null {
    const managed = this.processes.get(id);
    return managed?.lastActivity ?? null;
  }

  /**
   * Update last activity time for a PTY
   */
  updateActivity(id: string): void {
    const managed = this.processes.get(id);
    if (managed) {
      managed.lastActivity = new Date();
    }
  }

  /**
   * Kill a PTY process
   */
  kill(id: string): void {
    const managed = this.processes.get(id);
    if (!managed) return;

    console.log(`Killing PTY ${id}`);
    try {
      managed.pty.kill();
    } catch (err) {
      console.warn(`Error killing PTY ${id}:`, err);
    }
    this.processes.delete(id);
  }

  /**
   * Check if a PTY exists
   */
  has(id: string): boolean {
    return this.processes.has(id);
  }

  /**
   * Get PID for a PTY
   */
  getPid(id: string): number | undefined {
    return this.processes.get(id)?.pty.pid;
  }

  /**
   * Kill all PTY processes
   */
  killAll(): void {
    for (const [id] of this.processes) {
      this.kill(id);
    }
  }

  private handleOutput(id: string, data: string): void {
    const managed = this.processes.get(id);
    if (!managed) return;

    // Apply redaction to protect secrets
    const redactedData = this.redactor(data);

    // Add redacted output to buffer
    managed.outputBuffer.push(redactedData);
    if (managed.outputBuffer.length > managed.maxBufferSize) {
      managed.outputBuffer.shift();
    }

    // Notify via callback and event
    this.onOutput(id, redactedData);
    this.emit("pty:output", { agentId: id, data: redactedData });
  }

  private handleExit(id: string, exitCode: number, signal?: number): void {
    console.log(`PTY ${id} exited with code ${exitCode}, signal ${signal}`);
    this.processes.delete(id);
    this.onExit(id, exitCode, signal);
  }
}
