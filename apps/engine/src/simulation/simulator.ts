import type { Engine } from '../engine.js';
import { generateTaskId, generateAgentId } from '@nexus/shared';

export interface SimulatorOptions {
  autoGenerateTasks: boolean;
  autoGenerateAgents: boolean;
  taskCount: number;
  agentCount: number;
  eventIntervalMs: number;
}

const DEFAULT_OPTIONS: SimulatorOptions = {
  autoGenerateTasks: true,
  autoGenerateAgents: true,
  taskCount: 3,
  agentCount: 2,
  eventIntervalMs: 5000,
};

export class Simulator {
  private engine: Engine;
  private options: SimulatorOptions;
  private running = false;
  private intervalId: NodeJS.Timeout | null = null;
  private simulatedAgents: string[] = [];
  private simulatedTasks: string[] = [];

  constructor(engine: Engine, options?: Partial<SimulatorOptions>) {
    this.engine = engine;
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  async start(): Promise<void> {
    if (this.running) return;
    this.running = true;

    console.log('[Simulator] Starting simulation mode...');

    // Generate initial simulated tasks
    if (this.options.autoGenerateTasks) {
      await this.generateInitialTasks();
    }

    // Generate initial simulated agents
    if (this.options.autoGenerateAgents) {
      await this.generateInitialAgents();
    }

    // Start periodic event generation
    this.intervalId = setInterval(() => {
      this.generateRandomEvent().catch(console.error);
    }, this.options.eventIntervalMs);

    console.log('[Simulator] Simulation started');
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;

    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    console.log('[Simulator] Simulation stopped');
  }

  private async generateInitialTasks(): Promise<void> {
    const taskNames = [
      'Implement user authentication',
      'Add search functionality',
      'Fix performance issues',
      'Update documentation',
      'Write unit tests',
    ];

    for (let i = 0; i < this.options.taskCount && i < taskNames.length; i++) {
      const taskId = generateTaskId();
      this.simulatedTasks.push(taskId);

      await this.engine.appendEvent('TaskCreated', { kind: 'system', id: 'simulator' }, {
        taskId,
        title: taskNames[i],
        description: `Simulated task for testing: ${taskNames[i]}`,
        acceptanceCriteria: ['Complete implementation', 'Add tests', 'Update docs'],
      });
    }

    console.log(`[Simulator] Created ${this.simulatedTasks.length} simulated tasks`);
  }

  private async generateInitialAgents(): Promise<void> {
    const agentTypes = ['worker', 'verifier'];

    for (let i = 0; i < this.options.agentCount; i++) {
      const agentId = `sim-${generateAgentId()}`;
      this.simulatedAgents.push(agentId);
      const agentType = agentTypes[i % agentTypes.length];

      await this.engine.appendEvent('AgentSpawned', { kind: 'system', id: 'simulator' }, {
        agentId,
        agentType,
        taskId: this.simulatedTasks[i] || undefined,
      });
    }

    console.log(`[Simulator] Created ${this.simulatedAgents.length} simulated agents`);
  }

  private async generateRandomEvent(): Promise<void> {
    if (!this.running) return;

    const eventTypes = [
      'heartbeat',
      'progress',
      'message',
      'status_change',
    ];

    const eventType = eventTypes[Math.floor(Math.random() * eventTypes.length)];

    switch (eventType) {
      case 'heartbeat':
        await this.generateHeartbeat();
        break;
      case 'progress':
        await this.generateProgressMessage();
        break;
      case 'message':
        await this.generateChatMessage();
        break;
      case 'status_change':
        await this.generateStatusChange();
        break;
    }
  }

  private async generateHeartbeat(): Promise<void> {
    if (this.simulatedAgents.length === 0) return;

    const agentId = this.simulatedAgents[Math.floor(Math.random() * this.simulatedAgents.length)];
    const statuses: ('idle' | 'running' | 'error')[] = ['idle', 'running', 'running', 'running'];
    const status = statuses[Math.floor(Math.random() * statuses.length)];

    await this.engine.appendEvent('AgentHeartbeat', { kind: 'agent', id: agentId }, {
      agentId,
      status,
      currentTask: status === 'running' && this.simulatedTasks.length > 0
        ? this.simulatedTasks[Math.floor(Math.random() * this.simulatedTasks.length)]
        : undefined,
    });
  }

  private async generateProgressMessage(): Promise<void> {
    if (this.simulatedAgents.length === 0) return;

    const messages = [
      'Working on implementation...',
      'Running tests...',
      'Analyzing code structure...',
      'Checking dependencies...',
      'Building project...',
    ];

    const agentId = this.simulatedAgents[Math.floor(Math.random() * this.simulatedAgents.length)];
    const message = messages[Math.floor(Math.random() * messages.length)];

    await this.engine.appendEvent('MessagePosted', { kind: 'agent', id: agentId }, {
      messageId: `sim-msg-${Date.now()}`,
      content: message,
    });
  }

  private async generateChatMessage(): Promise<void> {
    const messages = [
      'Simulation is running smoothly',
      'All systems operational',
      'Checking status of tasks...',
      'Agents are working on assigned tasks',
    ];

    const message = messages[Math.floor(Math.random() * messages.length)];

    await this.engine.appendEvent('MessagePosted', { kind: 'system', id: 'simulator' }, {
      messageId: `sim-sys-${Date.now()}`,
      content: `[Simulation] ${message}`,
    });
  }

  private async generateStatusChange(): Promise<void> {
    // Occasionally change task status for demonstration
    if (this.simulatedTasks.length === 0) return;

    const views = await this.engine.getViews();
    const eligibleTasks = views.tasks.filter(t =>
      this.simulatedTasks.includes(t.taskId) &&
      ['proposed', 'ready', 'in_progress'].includes(t.status)
    );

    if (eligibleTasks.length === 0) return;

    const task = eligibleTasks[Math.floor(Math.random() * eligibleTasks.length)];
    const transitions: Record<string, string[]> = {
      proposed: ['ready'],
      ready: ['in_progress'],
      in_progress: ['verify', 'done'],
    };

    const possibleNext = transitions[task.status];
    if (!possibleNext) return;

    const newStatus = possibleNext[Math.floor(Math.random() * possibleNext.length)];

    await this.engine.appendEvent('TaskStatusChanged', { kind: 'system', id: 'simulator' }, {
      taskId: task.taskId,
      previousStatus: task.status,
      newStatus: newStatus as 'ready' | 'in_progress' | 'verify' | 'done',
    });
  }
}
