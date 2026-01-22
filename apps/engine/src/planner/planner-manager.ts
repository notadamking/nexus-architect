import { EventEmitter } from 'events';
import type { Engine } from '../engine.js';
import type { PlannerType } from '@nexus/shared';
import { PtyFactory } from '../pty/index.js';

export interface PlannerStatus {
  running: boolean;
  plannerId: string | null;
  plannerType: PlannerType | null;
  startedAt: string | null;
  pid: number | null;
}

interface PlannerState {
  plannerId: string;
  plannerType: PlannerType;
  startedAt: Date;
}

/**
 * PlannerManager is a singleton manager for the privileged planner agent.
 * Unlike regular worker agents, there can only be one planner at a time.
 * The planner has access to CLI tools for spawning workers and managing tasks.
 */
export class PlannerManager extends EventEmitter {
  private engine: Engine;
  private planner: PlannerState | null = null;
  private ptyFactory: PtyFactory;

  constructor(engine: Engine) {
    super();
    this.engine = engine;

    // Initialize PtyFactory with policy config patterns
    const config = engine.getConfig();
    const patterns = config?.policy?.secrets?.redactPatterns || [];

    this.ptyFactory = new PtyFactory(
      patterns,
      (id, data) => this.handlePtyOutput(id, data),
      (id, exitCode, signal) => this.handlePtyExit(id, exitCode, signal)
    );
  }

  /**
   * Check if planner is currently running
   */
  isRunning(): boolean {
    return this.planner !== null;
  }

  /**
   * Get current planner status
   */
  getStatus(): PlannerStatus {
    if (!this.planner) {
      return {
        running: false,
        plannerId: null,
        plannerType: null,
        startedAt: null,
        pid: null,
      };
    }

    return {
      running: true,
      plannerId: this.planner.plannerId,
      plannerType: this.planner.plannerType,
      startedAt: this.planner.startedAt.toISOString(),
      pid: this.ptyFactory.getPid(this.planner.plannerId) ?? null,
    };
  }

  /**
   * Get the planner ID if running
   */
  getPlannerId(): string | null {
    return this.planner?.plannerId ?? null;
  }

  /**
   * Spawn the planner agent
   */
  async spawnPlanner(plannerType: string): Promise<void> {
    if (this.planner) {
      throw new Error('Planner is already running');
    }

    // Validate planner type
    if (!['claude-code', 'codex', 'opencode'].includes(plannerType)) {
      throw new Error(`Invalid planner type: ${plannerType}. Must be claude-code, codex, or opencode`);
    }

    const validPlannerType = plannerType as PlannerType;
    const plannerId = `planner_${Date.now()}`;
    const cwd = this.engine.cwd;

    // Spawn PTY using factory with isPlanner flag
    const ptyProcess = this.ptyFactory.spawn({
      id: plannerId,
      type: validPlannerType,
      cwd,
      isPlanner: true,
      env: {
        NEXUS_PLANNER_ID: plannerId,
        NEXUS_PLANNER_TYPE: validPlannerType,
        NEXUS_IS_PLANNER: 'true',
      },
    });

    const now = new Date();
    this.planner = {
      plannerId,
      plannerType: validPlannerType,
      startedAt: now,
    };

    // Emit PlannerSpawned event
    await this.engine.appendEvent('PlannerSpawned', { kind: 'system', id: 'engine' }, {
      plannerId,
      plannerType: validPlannerType,
      workspacePath: cwd,
      pid: ptyProcess.pid,
    });

    console.log(`Planner ${plannerId} spawned with PID ${ptyProcess.pid}`);

    // Execute the planner command after a short delay
    this.ptyFactory.executeCommand(plannerId);
  }

  /**
   * Terminate the planner agent
   */
  async terminatePlanner(reason: 'manual' | 'completed' | 'error' | 'timeout' = 'manual'): Promise<void> {
    if (!this.planner) {
      return;
    }

    const plannerId = this.planner.plannerId;
    console.log(`Terminating planner ${plannerId}: ${reason}`);

    // Kill the PTY process
    this.ptyFactory.kill(plannerId);
    this.planner = null;

    // Emit PlannerTerminated event
    await this.engine.appendEvent('PlannerTerminated', { kind: 'system', id: 'engine' }, {
      plannerId,
      reason,
    });
  }

  /**
   * Write data to planner's PTY (for terminal input)
   */
  async writeInput(data: string): Promise<void> {
    if (!this.planner) {
      throw new Error('Planner is not running');
    }
    this.ptyFactory.writeInput(this.planner.plannerId, data);
  }

  /**
   * Resize planner's PTY
   */
  resize(cols: number, rows: number): void {
    if (!this.planner) {
      throw new Error('Planner is not running');
    }
    this.ptyFactory.resize(this.planner.plannerId, cols, rows);
  }

  /**
   * Get planner's output buffer for scrollback
   */
  getOutputBuffer(): string[] {
    if (!this.planner) return [];
    return this.ptyFactory.getOutputBuffer(this.planner.plannerId);
  }

  private handlePtyOutput(id: string, data: string): void {
    if (!this.planner || this.planner.plannerId !== id) return;
    // Forward output event for WebSocket streaming
    this.emit('pty:output', { agentId: id, data });
  }

  private async handlePtyExit(id: string, exitCode: number, _signal?: number): Promise<void> {
    if (!this.planner || this.planner.plannerId !== id) return;

    const plannerId = this.planner.plannerId;
    this.planner = null;

    // Emit PlannerTerminated event
    await this.engine.appendEvent('PlannerTerminated', { kind: 'system', id: 'engine' }, {
      plannerId,
      reason: exitCode === 0 ? 'completed' : 'error',
      exitCode: exitCode ?? undefined,
    });
  }

  /**
   * Stop the planner manager (called during engine shutdown)
   */
  stop(): void {
    if (this.planner) {
      this.ptyFactory.kill(this.planner.plannerId);
      this.planner = null;
    }
  }
}
