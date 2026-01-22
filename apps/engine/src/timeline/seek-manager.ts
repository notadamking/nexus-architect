import type { AnyNexusEvent, ViewsSnapshot, TaskView, AgentView, ChatMessage, LeaseView, KnowledgeEntry, CheckpointView } from '@nexus/shared';
import type { SnapshotManager, SnapshotEntry } from '../snapshots/snapshot-manager.js';
import type { EventIndexer } from '../snapshots/event-indexer.js';
import type { EventLog } from '../ledger/event-log.js';

/**
 * Result of a seek operation
 */
export interface SeekResult {
  targetSeq: number;
  actualSeq: number;
  views: ViewsSnapshot;
  fromSnapshot: SnapshotEntry | null;
  eventsReplayed: number;
}

/**
 * Filter options for querying events
 */
export interface EventQueryOptions {
  fromSeq?: number;
  toSeq?: number;
  types?: string[];
  actorKinds?: ('human' | 'agent' | 'system')[];
  actorIds?: string[];
  limit?: number;
  offset?: number;
}

/**
 * Aggregated event summary
 */
export interface EventSummary {
  totalEvents: number;
  byType: Record<string, number>;
  byActor: Record<string, number>;
  firstSeq: number;
  lastSeq: number;
  firstTimestamp: string | null;
  lastTimestamp: string | null;
  checkpoints: number;
}

/**
 * Manages seeking to specific event sequences and reconstructing state
 */
export class SeekManager {
  private snapshotManager: SnapshotManager;
  private eventIndexer: EventIndexer;
  private eventLog: EventLog;

  constructor(
    snapshotManager: SnapshotManager,
    eventIndexer: EventIndexer,
    eventLog: EventLog
  ) {
    this.snapshotManager = snapshotManager;
    this.eventIndexer = eventIndexer;
    this.eventLog = eventLog;
  }

  /**
   * Seek to a specific event sequence and reconstruct the view state
   */
  async seekToSeq(targetSeq: number): Promise<SeekResult> {
    // Find the nearest snapshot <= targetSeq
    const snapshotResult = await this.snapshotManager.loadSnapshot(targetSeq);

    let views: ViewsSnapshot;
    let snapshotEntry: SnapshotEntry | null = null;
    let startSeq = 0;

    if (snapshotResult) {
      views = snapshotResult.views;
      snapshotEntry = snapshotResult.entry;
      startSeq = snapshotEntry.eventSeq;
    } else {
      // No snapshot, start from beginning
      views = this.createEmptyViews();
    }

    // Replay events from snapshot to target
    let eventsReplayed = 0;
    if (startSeq < targetSeq) {
      const events = await this.eventIndexer.readEventsInRange(startSeq + 1, targetSeq);
      for (const event of events) {
        this.applyEventToViews(views, event);
        eventsReplayed++;
      }
    }

    return {
      targetSeq,
      actualSeq: Math.min(targetSeq, this.eventLog.lastSeq),
      views,
      fromSnapshot: snapshotEntry,
      eventsReplayed,
    };
  }

  /**
   * Query events with filters
   */
  async queryEvents(options: EventQueryOptions = {}): Promise<AnyNexusEvent[]> {
    const {
      fromSeq = 1,
      toSeq = this.eventLog.lastSeq,
      types,
      actorKinds,
      actorIds,
      limit = 1000,
      offset = 0,
    } = options;

    const events = await this.eventIndexer.readEventsInRange(fromSeq, toSeq);

    // Apply filters
    let filtered = events;

    if (types && types.length > 0) {
      filtered = filtered.filter(e => types.includes(e.type));
    }

    if (actorKinds && actorKinds.length > 0) {
      filtered = filtered.filter(e => actorKinds.includes(e.actor.kind));
    }

    if (actorIds && actorIds.length > 0) {
      filtered = filtered.filter(e => actorIds.includes(e.actor.id));
    }

    // Apply pagination
    return filtered.slice(offset, offset + limit);
  }

  /**
   * Get aggregated summary of events
   */
  async getEventSummary(fromSeq?: number, toSeq?: number): Promise<EventSummary> {
    const from = fromSeq ?? 1;
    const to = toSeq ?? this.eventLog.lastSeq;

    const events = await this.eventIndexer.readEventsInRange(from, to);

    const summary: EventSummary = {
      totalEvents: events.length,
      byType: {},
      byActor: {},
      firstSeq: events[0]?.seq ?? 0,
      lastSeq: events[events.length - 1]?.seq ?? 0,
      firstTimestamp: events[0]?.ts ?? null,
      lastTimestamp: events[events.length - 1]?.ts ?? null,
      checkpoints: 0,
    };

    for (const event of events) {
      // Count by type
      summary.byType[event.type] = (summary.byType[event.type] ?? 0) + 1;

      // Count by actor
      const actorKey = `${event.actor.kind}:${event.actor.id}`;
      summary.byActor[actorKey] = (summary.byActor[actorKey] ?? 0) + 1;

      // Count checkpoints
      if (event.type === 'CheckpointCreated') {
        summary.checkpoints++;
      }
    }

    return summary;
  }

  /**
   * Get a specific event by sequence number
   */
  async getEventBySeq(seq: number): Promise<AnyNexusEvent | null> {
    const events = await this.eventIndexer.readEventsInRange(seq, seq);
    return events[0] ?? null;
  }

  /**
   * Get events around a specific sequence (context)
   */
  async getEventContext(seq: number, before = 5, after = 5): Promise<{
    event: AnyNexusEvent | null;
    before: AnyNexusEvent[];
    after: AnyNexusEvent[];
  }> {
    const fromSeq = Math.max(1, seq - before);
    const toSeq = Math.min(this.eventLog.lastSeq, seq + after);

    const events = await this.eventIndexer.readEventsInRange(fromSeq, toSeq);

    const eventIndex = events.findIndex(e => e.seq === seq);
    const targetEvent = eventIndex >= 0 ? events[eventIndex] : null;

    return {
      event: targetEvent,
      before: eventIndex > 0 ? events.slice(0, eventIndex) : [],
      after: eventIndex >= 0 && eventIndex < events.length - 1
        ? events.slice(eventIndex + 1)
        : [],
    };
  }

  private createEmptyViews(): ViewsSnapshot {
    return {
      tasks: [],
      agents: [],
      chat: [],
      plan: null,
      locks: [],
      knowledge: [],
      planner: null,
      checkpoints: [],
    };
  }

  /**
   * Apply a single event to the views snapshot
   * This mirrors the logic in the UI store's processEvent but operates on plain objects
   */
  private applyEventToViews(views: ViewsSnapshot, event: AnyNexusEvent): void {
    switch (event.type) {
      case 'MessagePosted':
      case 'HumanMessagePosted': {
        // Deduplicate by messageId
        if (views.chat.some(m => m.messageId === event.data.messageId)) {
          return;
        }
        const msg: ChatMessage = {
          messageId: event.data.messageId,
          content: event.data.content,
          sender: event.actor,
          target: event.data.target,
          timestamp: event.ts,
          replyTo: event.data.replyTo,
        };
        views.chat.push(msg);
        break;
      }

      case 'TaskCreated': {
        // Deduplicate by taskId
        if (views.tasks.some(t => t.taskId === event.data.taskId)) {
          return;
        }
        const task: TaskView = {
          taskId: event.data.taskId,
          title: event.data.title,
          description: event.data.description,
          acceptanceCriteria: event.data.acceptanceCriteria,
          status: 'proposed',
          dependencies: event.data.dependencies,
          phase: event.data.phase,
          createdAt: event.ts,
          updatedAt: event.ts,
        };
        views.tasks.push(task);
        break;
      }

      case 'TaskStatusChanged': {
        const taskIndex = views.tasks.findIndex(t => t.taskId === event.data.taskId);
        if (taskIndex >= 0) {
          views.tasks[taskIndex] = {
            ...views.tasks[taskIndex],
            status: event.data.newStatus,
            updatedAt: event.ts,
          };
        }
        break;
      }

      case 'TaskAssigned': {
        const taskIndex = views.tasks.findIndex(t => t.taskId === event.data.taskId);
        if (taskIndex >= 0) {
          views.tasks[taskIndex] = {
            ...views.tasks[taskIndex],
            assignedTo: event.data.agentId,
            updatedAt: event.ts,
          };
        }
        break;
      }

      case 'AgentSpawned': {
        // Deduplicate by agentId
        if (views.agents.some(a => a.agentId === event.data.agentId)) {
          return;
        }
        const agent: AgentView = {
          agentId: event.data.agentId,
          name: `Agent ${views.agents.length + 1}`,
          type: event.data.agentType,
          status: 'running',
          currentTask: event.data.taskId,
          workspacePath: event.data.workspacePath,
          lastHeartbeat: event.ts,
        };
        views.agents.push(agent);
        break;
      }

      case 'AgentTerminated': {
        views.agents = views.agents.filter(a => a.agentId !== event.data.agentId);
        break;
      }

      case 'LeaseAcquired': {
        const lease: LeaseView = {
          leaseId: event.data.leaseId,
          scope: event.data.scope,
          owner: {
            agentId: event.data.agentId,
            taskId: event.data.taskId,
          },
          expiresAt: event.data.expiresAt,
        };
        views.locks.push(lease);
        break;
      }

      case 'LeaseReclaimed': {
        views.locks = views.locks.filter(l => l.leaseId !== event.data.leaseId);
        break;
      }

      case 'KnowledgeUpdated': {
        const existingIndex = views.knowledge.findIndex(k => k.entryId === event.data.entryId);
        const existingEntry = existingIndex >= 0 ? views.knowledge[existingIndex] : null;
        const entry: KnowledgeEntry = {
          entryId: event.data.entryId,
          title: event.data.title,
          content: event.data.content,
          tags: event.data.tags,
          type: existingEntry?.type ?? 'page',
          order: existingEntry?.order ?? 0,
          parentId: existingEntry?.parentId,
          icon: existingEntry?.icon,
          createdAt: existingEntry?.createdAt ?? event.ts,
          updatedAt: event.ts,
        };
        if (existingIndex >= 0) {
          views.knowledge[existingIndex] = entry;
        } else {
          views.knowledge.push(entry);
        }
        break;
      }

      case 'PlanProposed': {
        views.plan = {
          planId: event.data.planId,
          nodes: event.data.tasks.map(t => ({
            taskId: t.taskId,
            title: t.title,
            status: 'proposed' as const,
            dependencies: t.dependencies ?? [],
          })),
          phases: event.data.phases ?? [],
        };
        break;
      }

      case 'PlanAccepted': {
        // Plan accepted - no status field on PlanView, just keep as-is
        break;
      }

      case 'PhaseAdvanced': {
        if (views.plan) {
          views.plan.currentPhase = event.data.newPhase;
        }
        break;
      }

      case 'PlannerSpawned': {
        views.planner = {
          running: true,
          plannerId: event.data.plannerId,
          plannerType: event.data.plannerType,
          startedAt: event.ts,
          pid: event.data.pid ?? null,
        };
        break;
      }

      case 'PlannerTerminated': {
        views.planner = null;
        break;
      }

      case 'CheckpointCreated': {
        // Deduplicate by checkpointId
        if (views.checkpoints.some(c => c.checkpointId === event.data.checkpointId)) {
          return;
        }
        const checkpoint: CheckpointView = {
          checkpointId: event.data.checkpointId,
          commitHash: event.data.commitHash,
          timestamp: event.ts,
          reason: event.data.reason,
          description: event.data.description,
        };
        views.checkpoints.push(checkpoint);
        break;
      }

      // Ignore events that don't affect views
      case 'RunStarted':
      case 'RunStopped':
      case 'TaskPaused':
      case 'TaskCanceled':
      case 'AgentHeartbeat':
      case 'VerificationStarted':
      case 'VerificationFinished':
      case 'PolicyDenied':
      case 'IntegrationStarted':
      case 'IntegrationCompleted':
      case 'IntegrationBlocked':
      case 'WipLimitExceeded':
      case 'HumanInterventionRecorded':
        break;

      default:
        // Handle new event types (FileChanged, ToolInvoked, TimelineMarker, etc.)
        // These don't affect view state directly
        break;
    }
  }
}
