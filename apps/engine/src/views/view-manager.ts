import { join } from 'path';
import { mkdir, access, rm } from 'fs/promises';
import type { AnyNexusEvent, ViewsSnapshot } from '@nexus/shared';
import { EventLog } from '../ledger/event-log.js';
import { TasksViewBuilder } from './builders/tasks-view.js';
import { ChatViewBuilder } from './builders/chat-view.js';
import { AgentsViewBuilder } from './builders/agents-view.js';
import { LocksViewBuilder } from './builders/locks-view.js';
import { PlanViewBuilder } from './builders/plan-view.js';
import { KnowledgeViewBuilder } from './builders/knowledge-view.js';
import { CheckpointsViewBuilder } from './builders/checkpoints-view.js';
import type { ViewBuilder } from './view-builder.js';

export class ViewManager {
  private nexusDir: string;
  private eventLog: EventLog;
  private builders: ViewBuilder[];
  private initialized = false;

  constructor(nexusDir: string, eventLog: EventLog) {
    this.nexusDir = nexusDir;
    this.eventLog = eventLog;

    const viewsDir = join(nexusDir, 'views');
    this.builders = [
      new TasksViewBuilder(viewsDir),
      new ChatViewBuilder(viewsDir),
      new AgentsViewBuilder(viewsDir),
      new LocksViewBuilder(viewsDir),
      new PlanViewBuilder(viewsDir),
      new KnowledgeViewBuilder(viewsDir),
      new CheckpointsViewBuilder(viewsDir),
    ];
  }

  get viewsDir(): string {
    return join(this.nexusDir, 'views');
  }

  async initialize(): Promise<void> {
    // Ensure views directory exists
    await mkdir(this.viewsDir, { recursive: true });

    // Check if views need to be rebuilt
    const needsRebuild = await this.checkNeedsRebuild();

    if (needsRebuild) {
      console.log('  Rebuilding views from event log...');
      await this.rebuildFromEvents();
    } else {
      // Load existing views
      for (const builder of this.builders) {
        await builder.load();
      }
    }

    this.initialized = true;
  }

  private async checkNeedsRebuild(): Promise<boolean> {
    // Check if any view file is missing
    for (const builder of this.builders) {
      try {
        await access(builder.filePath);
      } catch {
        return true;
      }
    }
    return false;
  }

  async rebuildFromEvents(): Promise<void> {
    // Reset all builders
    for (const builder of this.builders) {
      builder.reset();
    }

    // Replay all events
    for await (const event of this.eventLog.replay()) {
      for (const builder of this.builders) {
        await builder.processEvent(event);
      }
    }

    // Save all views
    for (const builder of this.builders) {
      await builder.save();
    }
  }

  async processEvent(event: AnyNexusEvent): Promise<void> {
    if (!this.initialized) {
      throw new Error('ViewManager not initialized');
    }

    // Process event through all builders
    for (const builder of this.builders) {
      const changed = await builder.processEvent(event);
      if (changed) {
        await builder.save();
      }
    }
  }

  async getSnapshot(): Promise<ViewsSnapshot> {
    const tasksBuilder = this.builders.find(
      (b) => b instanceof TasksViewBuilder
    ) as TasksViewBuilder;
    const chatBuilder = this.builders.find(
      (b) => b instanceof ChatViewBuilder
    ) as ChatViewBuilder;
    const agentsBuilder = this.builders.find(
      (b) => b instanceof AgentsViewBuilder
    ) as AgentsViewBuilder;
    const locksBuilder = this.builders.find(
      (b) => b instanceof LocksViewBuilder
    ) as LocksViewBuilder;
    const planBuilder = this.builders.find(
      (b) => b instanceof PlanViewBuilder
    ) as PlanViewBuilder;
    const knowledgeBuilder = this.builders.find(
      (b) => b instanceof KnowledgeViewBuilder
    ) as KnowledgeViewBuilder;
    const checkpointsBuilder = this.builders.find(
      (b) => b instanceof CheckpointsViewBuilder
    ) as CheckpointsViewBuilder;

    return {
      tasks: tasksBuilder?.getTasks() ?? [],
      agents: agentsBuilder?.getAgents() ?? [],
      chat: chatBuilder?.getMessages() ?? [],
      plan: planBuilder?.getPlan() ?? null,
      locks: locksBuilder?.getLeases() ?? [],
      knowledge: knowledgeBuilder?.getEntries() ?? [],
      planner: null, // Planner is runtime state, populated by Engine.getViews()
      checkpoints: checkpointsBuilder?.getCheckpoints() ?? [],
    };
  }

  async forceRebuild(): Promise<void> {
    // Delete all view files
    for (const builder of this.builders) {
      try {
        await rm(builder.filePath);
      } catch {
        // Ignore if file doesn't exist
      }
    }
    await this.rebuildFromEvents();
  }
}
