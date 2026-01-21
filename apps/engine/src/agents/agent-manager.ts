import { EventEmitter } from "events";
import type { Engine } from "../engine.js";
import { WorktreeManager } from "../git/worktree-manager.js";
import { PtyFactory } from "../pty/index.js";

export interface AgentConfig {
  id: string;
  type: string;
  role?: string;
  description?: string;
  command?: string;
  args?: string[];
}

export type AgentActivityState = "working" | "waiting" | "unknown";

export interface AgentStatus {
  agentId: string;
  agentType: string;
  status: "idle" | "running" | "error";
  currentTaskId?: string;
  worktreePath?: string;
  lastHeartbeat?: string;
  startedAt?: string;
  error?: string;
  cols: number;
  rows: number;
}

interface AgentState {
  agentId: string;
  agentType: string;
  taskId: string | null;
  worktreePath: string | null;
  startedAt: Date;
  lastHeartbeat: Date;
}

export class AgentManager extends EventEmitter {
  private engine: Engine;
  private worktreeManager: WorktreeManager;
  private agents: Map<string, AgentState> = new Map();
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private sessionLogIntervals: Map<string, NodeJS.Timeout> = new Map();
  private ptyFactory: PtyFactory;

  constructor(engine: Engine, worktreeManager: WorktreeManager) {
    super();
    this.engine = engine;
    this.worktreeManager = worktreeManager;

    // Initialize PtyFactory with policy config patterns
    const config = engine.getConfig();
    const patterns = config?.policy?.secrets?.redactPatterns || [];

    this.ptyFactory = new PtyFactory(
      patterns,
      (id, data) => this.handlePtyOutput(id, data),
      (id, exitCode, signal) => this.handlePtyExit(id, exitCode, signal)
    );
  }

  start(): void {
    // Check for stale agents every 30 seconds
    this.heartbeatInterval = setInterval(() => {
      this.checkHeartbeats();
    }, 30000);
  }

  stop(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }

    // Terminate all agents
    for (const [agentId] of this.agents) {
      this.terminateAgent(agentId, "engine_shutdown");
    }
  }

  async spawnAgent(
    agentId: string,
    agentType: string,
    taskId: string | null = null,
  ): Promise<void> {
    if (this.agents.has(agentId)) {
      throw new Error(`Agent ${agentId} is already running`);
    }

    let worktreePath: string | null = null;

    // Create worktree if task assigned
    if (taskId) {
      try {
        worktreePath = await this.worktreeManager.createWorktree(
          agentId,
          taskId,
        );
      } catch (err) {
        // Worktree creation may fail if git is not initialized
        console.warn(`Could not create worktree for ${agentId}:`, err);
      }
    }

    const cwd = worktreePath || this.engine.cwd;

    // Spawn PTY using factory
    const ptyProcess = this.ptyFactory.spawn({
      id: agentId,
      type: agentType,
      cwd,
      env: {
        NEXUS_AGENT_ID: agentId,
        NEXUS_TASK_ID: taskId || "",
        NEXUS_WORKTREE_PATH: worktreePath || "",
      },
    });

    const now = new Date();
    const agentState: AgentState = {
      agentId,
      agentType,
      taskId,
      worktreePath,
      startedAt: now,
      lastHeartbeat: now,
    };

    this.agents.set(agentId, agentState);

    // Emit spawn event
    await this.engine.appendEvent(
      "AgentSpawned",
      { kind: "system", id: "engine" },
      {
        agentId,
        agentType,
        taskId: taskId || undefined,
        workspacePath: worktreePath || undefined,
        pid: ptyProcess.pid,
      },
    );

    console.log(`Agent ${agentId} spawned with PID ${ptyProcess.pid}`);

    // Start session logging for this agent
    this.startSessionLogging(agentId);

    // Execute the agent command after a short delay
    this.ptyFactory.executeCommand(agentId);
  }

  async terminateAgent(agentId: string, reason: string): Promise<void> {
    const agent = this.agents.get(agentId);
    if (!agent) return;

    console.log(`Terminating agent ${agentId}: ${reason}`);

    // Stop session logging
    this.stopSessionLogging(agentId);

    // Kill the PTY process
    this.ptyFactory.kill(agentId);

    this.agents.delete(agentId);

    // Emit termination event
    const terminationReason =
      reason === "manual" ||
      reason === "completed" ||
      reason === "timeout" ||
      reason === "error"
        ? (reason as "manual" | "completed" | "timeout" | "error")
        : "manual";

    await this.engine.appendEvent(
      "AgentTerminated",
      { kind: "system", id: "engine" },
      {
        agentId,
        reason: terminationReason,
        exitCode: undefined,
      },
    );
  }

  /**
   * Write data to agent's PTY (for terminal input)
   * Also records human interventions for state consistency
   */
  async writeInput(agentId: string, data: string): Promise<void> {
    const agent = this.agents.get(agentId);
    if (!agent) {
      throw new Error(`Agent ${agentId} not found`);
    }

    // Record significant human interventions (commands, not just single keystrokes)
    // We detect "Enter" key (carriage return) as command submission
    const hasReturn = data.includes("\r") || data.includes("\n");
    if (hasReturn) {
      // This is likely a command being submitted
      await this.recordHumanIntervention(
        agentId,
        agent.taskId,
        "terminal_input",
      );
    }

    this.ptyFactory.writeInput(agentId, data);
    agent.lastHeartbeat = new Date(); // User input counts as activity
  }

  /**
   * Record a human intervention event
   */
  private async recordHumanIntervention(
    agentId: string,
    taskId: string | null,
    action: string,
  ): Promise<void> {
    await this.engine.appendEvent(
      "HumanInterventionRecorded",
      { kind: "human", id: "user" },
      {
        agentId,
        taskId: taskId || undefined,
        description: "User interacted with agent terminal",
        action,
      },
    );
  }

  /**
   * Resize agent's PTY
   */
  resize(agentId: string, cols: number, rows: number): void {
    if (!this.agents.has(agentId)) {
      throw new Error(`Agent ${agentId} not found`);
    }
    this.ptyFactory.resize(agentId, cols, rows);
  }

  /**
   * Get agent's output buffer for scrollback
   */
  getOutputBuffer(agentId: string): string[] {
    return this.ptyFactory.getOutputBuffer(agentId);
  }

  recordHeartbeat(agentId: string): void {
    const agent = this.agents.get(agentId);
    if (agent) {
      agent.lastHeartbeat = new Date();
    }
  }

  getAgentStatus(agentId: string): AgentStatus | null {
    const agent = this.agents.get(agentId);
    if (!agent) return null;

    const dimensions = this.ptyFactory.getDimensions(agentId);

    return {
      agentId,
      agentType: agent.agentType,
      status: "running",
      currentTaskId: agent.taskId || undefined,
      worktreePath: agent.worktreePath || undefined,
      lastHeartbeat: agent.lastHeartbeat.toISOString(),
      startedAt: agent.startedAt.toISOString(),
      cols: dimensions?.cols ?? 120,
      rows: dimensions?.rows ?? 30,
    };
  }

  getAllAgents(): AgentStatus[] {
    return Array.from(this.agents.values()).map((agent) => {
      const dimensions = this.ptyFactory.getDimensions(agent.agentId);
      return {
        agentId: agent.agentId,
        agentType: agent.agentType,
        status: "running" as const,
        currentTaskId: agent.taskId || undefined,
        worktreePath: agent.worktreePath || undefined,
        lastHeartbeat: agent.lastHeartbeat.toISOString(),
        startedAt: agent.startedAt.toISOString(),
        cols: dimensions?.cols ?? 120,
        rows: dimensions?.rows ?? 30,
      };
    });
  }

  hasAgent(agentId: string): boolean {
    return this.agents.has(agentId);
  }

  private handlePtyOutput(agentId: string, data: string): void {
    const agent = this.agents.get(agentId);
    if (!agent) return;

    // Emit redacted output event for WebSocket streaming
    this.emit("pty:output", { agentId, data });

    // Check for heartbeat signals
    if (data.includes("[NEXUS_HEARTBEAT]")) {
      this.recordHeartbeat(agentId);
    }
  }

  /**
   * Start periodic session logging for an agent
   */
  private startSessionLogging(agentId: string): void {
    // Log session activity every 30 seconds (high-level, not keystroke-by-keystroke)
    const interval = setInterval(async () => {
      const agent = this.agents.get(agentId);
      if (!agent) {
        this.stopSessionLogging(agentId);
        return;
      }

      // Get recent output summary (last few lines, redacted)
      const outputBuffer = this.ptyFactory.getOutputBuffer(agentId);
      const recentLines = outputBuffer.slice(-5).join("");
      const summary =
        recentLines.length > 200
          ? recentLines.slice(-200) + "..."
          : recentLines;

      // Determine activity state based on output patterns
      const activityState = this.detectActivityState(recentLines);

      // Only log if there's meaningful activity
      if (activityState !== "unknown" && summary.trim().length > 0) {
        await this.engine.appendEvent(
          "AgentHeartbeat",
          { kind: "agent", id: agentId },
          {
            agentId,
            status: "running",
            currentTask: agent.taskId || undefined,
          },
        );
      }
    }, 30000);

    this.sessionLogIntervals.set(agentId, interval);
  }

  /**
   * Stop session logging for an agent
   */
  private stopSessionLogging(agentId: string): void {
    const interval = this.sessionLogIntervals.get(agentId);
    if (interval) {
      clearInterval(interval);
      this.sessionLogIntervals.delete(agentId);
    }
  }

  /**
   * Detect agent activity state from output
   */
  private detectActivityState(output: string): AgentActivityState {
    // Look for common patterns indicating work vs waiting
    if (
      output.includes("Thinking") ||
      output.includes("Working") ||
      output.includes("Generating")
    ) {
      return "working";
    }
    if (output.includes("$") || output.includes(">") || output.includes("❯")) {
      return "waiting";
    }
    return "unknown";
  }

  private async handlePtyExit(
    agentId: string,
    exitCode: number,
    _signal?: number,
  ): Promise<void> {
    const agent = this.agents.get(agentId);
    if (!agent) return;

    console.log(
      `Agent ${agentId} exited with code ${exitCode}`,
    );

    // Stop session logging
    this.stopSessionLogging(agentId);

    this.agents.delete(agentId);

    // Emit termination event
    await this.engine.appendEvent(
      "AgentTerminated",
      { kind: "system", id: "engine" },
      {
        agentId,
        reason: exitCode === 0 ? "completed" : "error",
        exitCode: exitCode ?? undefined,
      },
    );
  }

  private async checkHeartbeats(): Promise<void> {
    const now = Date.now();
    const timeout = 300000; // 5 minutes (longer timeout for interactive agents)

    for (const [agentId, agent] of this.agents) {
      const elapsed = now - agent.lastHeartbeat.getTime();
      if (elapsed > timeout) {
        console.warn(`Agent ${agentId} heartbeat timeout (${elapsed}ms)`);
        await this.terminateAgent(agentId, "timeout");
      }
    }
  }
}
