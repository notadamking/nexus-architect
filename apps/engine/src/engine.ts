import { join } from 'path';
import { access } from 'fs/promises';
import { EventLog } from './ledger/event-log.js';
import { ViewManager } from './views/view-manager.js';
import { RunManager } from './runs/run-manager.js';
import { ConfigManager } from './config/config-manager.js';
import { createServer, type NexusServer } from './server/index.js';
import { LeaseManager } from './leases/lease-manager.js';
import { AgentManager } from './agents/agent-manager.js';
import { WorktreeManager } from './git/worktree-manager.js';
import { CheckpointManager } from './checkpoints/checkpoint-manager.js';
import { PlannerManager } from './planner/planner-manager.js';
import { Logger, setGlobalLogger } from './logging/logger.js';
import { Simulator } from './simulation/simulator.js';
import { DevToolsService } from './dev-tools/dev-tools-service.js';
import { LSPManager } from './lsp/lsp-manager.js';
import { setLSPManager } from './server/websocket.js';
import { SnapshotManager } from './snapshots/snapshot-manager.js';
import { EventIndexer } from './snapshots/event-indexer.js';
import { SeekManager } from './timeline/seek-manager.js';
import { MessageRouter } from './messaging/index.js';
import type { AnyNexusEvent, Actor } from '@nexus/shared';

export interface EngineOptions {
  port: number;
  host: string;
  simulate: boolean;
  cwd: string;
}

export class Engine {
  private options: EngineOptions;
  private server: NexusServer | null = null;
  private eventLog: EventLog | null = null;
  private viewManager: ViewManager | null = null;
  private runManager: RunManager | null = null;
  private configManager: ConfigManager | null = null;
  private leaseManager: LeaseManager | null = null;
  private agentManager: AgentManager | null = null;
  private worktreeManager: WorktreeManager | null = null;
  private checkpointManager: CheckpointManager | null = null;
  private plannerManager: PlannerManager | null = null;
  private devToolsService: DevToolsService | null = null;
  private lspManager: LSPManager | null = null;
  private snapshotManager: SnapshotManager | null = null;
  private eventIndexer: EventIndexer | null = null;
  private seekManager: SeekManager | null = null;
  private messageRouter: MessageRouter | null = null;
  private logger: Logger | null = null;
  private simulator: Simulator | null = null;
  private running = false;
  private startTime: Date | null = null;

  constructor(options: EngineOptions) {
    this.options = options;
  }

  get cwd(): string {
    return this.options.cwd;
  }

  get nexusDir(): string {
    return join(this.options.cwd, '.nexus');
  }

  get isRunning(): boolean {
    return this.running;
  }

  get uptime(): number {
    if (!this.startTime) return 0;
    return Date.now() - this.startTime.getTime();
  }

  get currentRunId(): string | null {
    return this.runManager?.currentRunId ?? null;
  }

  async start(): Promise<void> {
    if (this.running) {
      throw new Error('Engine is already running');
    }

    // Initialize logger first
    this.logger = new Logger(this.nexusDir);
    await this.logger.initialize();
    setGlobalLogger(this.logger);

    await this.logger.info('Starting Nexus Engine...', {
      cwd: this.options.cwd,
      nexusDir: this.nexusDir,
    });

    // Verify .nexus exists
    try {
      await access(this.nexusDir);
    } catch {
      throw new Error(
        `.nexus directory not found. Run 'nexus init' first.`
      );
    }

    // Initialize components
    this.configManager = new ConfigManager(this.nexusDir);
    await this.configManager.load();
    console.log('  ✓ Configuration loaded');

    // Check schema version compatibility
    const versionStatus = await this.configManager.checkSchemaVersion();
    if (!versionStatus.compatible) {
      console.error(`  ✗ Schema version incompatible: ${versionStatus.message}`);
      await this.logger.error('Schema version incompatible', {
        currentVersion: versionStatus.currentVersion,
        expectedVersion: versionStatus.expectedVersion,
        message: versionStatus.message,
      });
      throw new Error(`Schema version incompatible: ${versionStatus.message}`);
    } else if (versionStatus.currentVersion === 'unknown') {
      // First run or legacy - write VERSION file
      await this.configManager.writeSchemaVersion();
      console.log('  ✓ Schema version initialized');
    } else if (versionStatus.message !== 'Schema version is compatible.') {
      // Minor version difference - warn but continue
      console.warn(`  ⚠ ${versionStatus.message}`);
      await this.logger.warn('Schema version warning', {
        currentVersion: versionStatus.currentVersion,
        expectedVersion: versionStatus.expectedVersion,
        message: versionStatus.message,
      });
    } else {
      console.log('  ✓ Schema version compatible');
    }

    this.runManager = new RunManager(this.nexusDir, this.configManager);
    const { runId, isNew, lastSeq } = await this.runManager.initializeRun();
    console.log(`  ✓ Run ${isNew ? 'created' : 'resumed'}: ${runId}`);

    this.eventLog = new EventLog(this.runManager.currentRunPath!, lastSeq);
    await this.eventLog.open();
    console.log(`  ✓ Event log opened (seq: ${lastSeq})`);

    this.viewManager = new ViewManager(this.nexusDir, this.eventLog);
    await this.viewManager.initialize();
    console.log('  ✓ View manager initialized');

    this.leaseManager = new LeaseManager(this);
    this.leaseManager.start();
    console.log('  ✓ Lease manager started');

    // Initialize worktree and agent managers
    this.worktreeManager = new WorktreeManager(this.nexusDir);
    try {
      await this.worktreeManager.initialize();
      const gitMode = this.worktreeManager.gitMode;
      console.log(`  ✓ Worktree manager initialized (git mode: ${gitMode})`);
    } catch (err) {
      console.log('  ⚠ Worktree manager skipped (not a git repo)');
    }

    this.agentManager = new AgentManager(this, this.worktreeManager);
    this.agentManager.start();
    console.log('  ✓ Agent manager started');

    // Initialize message router for agent message delivery
    this.messageRouter = new MessageRouter({
      getAgentManager: () => this.agentManager,
    });
    console.log('  ✓ Message router initialized');

    // Initialize planner manager
    this.plannerManager = new PlannerManager(this);
    console.log('  ✓ Planner manager initialized');

    // Initialize checkpoint manager
    this.checkpointManager = new CheckpointManager(this, this.nexusDir, this.runManager.currentRunPath!);
    await this.checkpointManager.initialize();
    console.log('  ✓ Checkpoint manager initialized');

    // Initialize snapshot manager
    this.snapshotManager = new SnapshotManager(this.runManager.currentRunPath!, runId);
    await this.snapshotManager.initialize();
    console.log('  ✓ Snapshot manager initialized');

    // Initialize event indexer
    this.eventIndexer = new EventIndexer(this.runManager.currentRunPath!, runId);
    await this.eventIndexer.initialize();
    console.log('  ✓ Event indexer initialized');

    // Initialize seek manager
    this.seekManager = new SeekManager(this.snapshotManager, this.eventIndexer, this.eventLog);
    console.log('  ✓ Seek manager initialized');

    // Initialize dev tools service
    this.devToolsService = new DevToolsService(this.options.cwd);
    const tools = await this.devToolsService.detectTools();
    const availableTools = [
      tools.eslint ? 'ESLint' : null,
      tools.prettier ? 'Prettier' : null,
      tools.ruff ? 'Ruff' : null,
    ].filter(Boolean);
    if (availableTools.length > 0) {
      console.log(`  ✓ Dev tools detected: ${availableTools.join(', ')}`);
    }

    // Initialize LSP manager for IntelliSense support
    this.lspManager = new LSPManager(this.options.cwd);
    try {
      await this.lspManager.initialize();
      setLSPManager(this.lspManager);
      console.log('  ✓ LSP manager initialized');
    } catch (err) {
      console.log('  ⚠ LSP manager initialization failed:', err);
      this.lspManager = null;
    }

    // Create and start server
    this.server = await createServer(this, {
      port: this.options.port,
      host: this.options.host,
    });

    await this.server.start();
    const address = this.server.address;
    console.log(`  ✓ Server listening on ${address.host}:${address.port}`);

    // Emit RunStarted event if new run
    if (isNew) {
      await this.appendEvent('RunStarted', { kind: 'system', id: 'engine' }, {
        resumedFrom: lastSeq > 0 ? lastSeq : undefined,
      });
    }

    this.running = true;
    this.startTime = new Date();

    // Start simulation mode if enabled
    if (this.options.simulate) {
      this.simulator = new Simulator(this);
      await this.simulator.start();
      console.log('  ✓ Simulation mode enabled');
    }

    console.log('\nNexus Engine ready!');
    console.log(`  WebSocket: ws://${address.host}:${address.port}`);
    console.log(`  Health: http://${address.host}:${address.port}/health`);
  }

  async stop(): Promise<void> {
    if (!this.running) return;

    console.log('Stopping engine...');

    // Emit RunStopped event
    if (this.eventLog) {
      try {
        await this.appendEvent('RunStopped', { kind: 'system', id: 'engine' }, {
          reason: 'manual',
        });
      } catch {
        // Ignore errors during shutdown
      }
    }

    // Stop simulator if running
    this.simulator?.stop();

    // Stop planner manager
    this.plannerManager?.stop();

    // Stop agent manager
    this.agentManager?.stop();

    // Stop lease manager
    this.leaseManager?.stop();

    // Stop LSP manager
    if (this.lspManager) {
      await this.lspManager.shutdown();
      setLSPManager(null);
    }

    // Stop server
    if (this.server) {
      await this.server.stop();
    }

    // Close event log
    if (this.eventLog) {
      await this.eventLog.close();
    }

    this.running = false;
    console.log('Engine stopped');
  }

  async appendEvent<T extends AnyNexusEvent['type']>(
    type: T,
    actor: Actor,
    data: Extract<AnyNexusEvent, { type: T }>['data']
  ): Promise<AnyNexusEvent> {
    if (!this.eventLog || !this.runManager) {
      throw new Error('Engine not initialized');
    }

    const event = await this.eventLog.append(
      type,
      this.runManager.currentRunId!,
      actor,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      data as any
    );

    // Update views
    if (this.viewManager) {
      await this.viewManager.processEvent(event);
    }

    // Broadcast to clients
    if (this.server) {
      this.server.broadcast({
        type: 'event:broadcast',
        event,
      });
    }

    return event;
  }

  async getViews() {
    if (!this.viewManager) {
      throw new Error('Engine not initialized');
    }
    const snapshot = await this.viewManager.getSnapshot();
    // Include planner status (runtime state, not event-sourced)
    const plannerStatus = this.plannerManager?.getStatus() ?? null;
    return {
      ...snapshot,
      planner: plannerStatus,
    };
  }

  async getLastSeq(): Promise<number> {
    return this.eventLog?.lastSeq ?? 0;
  }

  getConfig() {
    return this.configManager?.getAll();
  }

  getLeaseManager(): LeaseManager | null {
    return this.leaseManager;
  }

  getAgentManager(): AgentManager | null {
    return this.agentManager;
  }

  getMessageRouter(): MessageRouter | null {
    return this.messageRouter;
  }

  getCheckpointManager(): CheckpointManager | null {
    return this.checkpointManager;
  }

  getPlannerManager(): PlannerManager | null {
    return this.plannerManager;
  }

  getDevToolsService(): DevToolsService | null {
    return this.devToolsService;
  }

  getLSPManager(): LSPManager | null {
    return this.lspManager;
  }

  getHealthInfo() {
    return {
      status: this.running ? 'healthy' : 'stopped',
      version: '0.1.0',
      uptime: this.uptime,
      runId: this.currentRunId,
      lastSeq: this.eventLog?.lastSeq ?? 0,
      connectedClients: this.server?.clientCount ?? 0,
      gitMode: this.worktreeManager?.gitMode ?? 'none',
    };
  }

  getConfigManager(): ConfigManager | null {
    return this.configManager;
  }

  async getSchemaVersionStatus() {
    if (!this.configManager) {
      return null;
    }
    return this.configManager.checkSchemaVersion();
  }

  getSnapshotManager(): SnapshotManager | null {
    return this.snapshotManager;
  }

  getEventIndexer(): EventIndexer | null {
    return this.eventIndexer;
  }

  getSeekManager(): SeekManager | null {
    return this.seekManager;
  }
}
