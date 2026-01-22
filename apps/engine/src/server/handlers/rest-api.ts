import type { FastifyInstance } from 'fastify';
import type { Engine } from '../../engine.js';
import type {
  TaskCreatePayload,
  TaskUpdatePayload,
  AgentSpawnPayload,
  ChatPostPayload,
} from '@nexus/shared';
import { generateTaskId, generateMessageId, generateAgentId } from '@nexus/shared';

/**
 * REST API endpoints for the Nexus CLI control commands.
 * These endpoints wrap existing command handlers and provide
 * synchronous request-response semantics for CLI tools.
 */
export function registerRestApi(fastify: FastifyInstance, engine: Engine): void {
  // ============================================================
  // Engine control endpoints
  // ============================================================

  // Graceful shutdown - stops the engine and exits
  fastify.post('/api/engine/stop', async () => {
    // Schedule shutdown after response is sent
    setImmediate(() => {
      engine.stop().then(() => {
        console.log('Engine stopped via API request');
        process.exit(0);
      }).catch((err) => {
        console.error('Error during shutdown:', err);
        process.exit(1);
      });
    });

    return { success: true, message: 'Engine shutdown initiated' };
  });

  // Reset engine - terminates all agents/planner, clears runtime state, and exits
  // The user must restart the engine manually after reset
  fastify.post('/api/engine/reset', async () => {
    const agentManager = engine.getAgentManager();
    const plannerManager = engine.getPlannerManager();

    // Terminate all agents
    if (agentManager) {
      const agents = agentManager.getAllAgents();
      for (const agent of agents) {
        try {
          await agentManager.terminateAgent(agent.agentId, 'reset');
        } catch (err) {
          console.warn(`Failed to terminate agent ${agent.agentId}:`, err);
        }
      }
    }

    // Terminate planner if running
    if (plannerManager?.isRunning()) {
      try {
        await plannerManager.terminatePlanner();
      } catch (err) {
        console.warn('Failed to terminate planner:', err);
      }
    }

    // Schedule exit after response is sent
    setImmediate(() => {
      console.log('Engine reset via API request - exiting with code 2');
      process.exit(2); // Exit code 2 indicates intentional reset
    });

    return {
      success: true,
      message: 'Engine reset initiated. The engine will exit and must be manually restarted.',
    };
  });

  // ============================================================
  // Status endpoints
  // ============================================================

  // System status
  fastify.get('/api/status', async () => {
    const health = engine.getHealthInfo();
    const views = await engine.getViews();

    return {
      status: 'ok',
      engine: health,
      agents: {
        total: views.agents.length,
        running: views.agents.filter((a) => a.status === 'running').length,
      },
      tasks: {
        total: views.tasks.length,
        byStatus: views.tasks.reduce(
          (acc, t) => {
            acc[t.status] = (acc[t.status] || 0) + 1;
            return acc;
          },
          {} as Record<string, number>
        ),
      },
    };
  });

  // Get current views snapshot
  fastify.get('/api/views', async () => {
    const views = await engine.getViews();
    return views;
  });

  // ============================================================
  // Agent endpoints
  // ============================================================

  // List agents
  fastify.get('/api/agents', async () => {
    const views = await engine.getViews();
    return { agents: views.agents };
  });

  // Get agent details
  fastify.get<{ Params: { id: string } }>('/api/agents/:id', async (request, reply) => {
    const { id } = request.params;
    const views = await engine.getViews();
    const agent = views.agents.find((a) => a.agentId === id);

    if (!agent) {
      return reply.status(404).send({ error: `Agent not found: ${id}` });
    }

    return { agent };
  });

  // Spawn agent
  fastify.post<{ Body: AgentSpawnPayload }>('/api/agents', async (request, reply) => {
    const { agentType, agentId: providedId, taskId } = request.body;
    const agentId = providedId || generateAgentId();
    const agentManager = engine.getAgentManager();

    if (!agentManager) {
      return reply.status(500).send({ error: 'Agent manager not available' });
    }

    try {
      await agentManager.spawnAgent(agentId, agentType, taskId || null);

      // If task was provided, also emit TaskAssigned event
      if (taskId) {
        const views = await engine.getViews();
        const task = views.tasks.find((t) => t.taskId === taskId);

        if (task) {
          await engine.appendEvent('TaskAssigned', { kind: 'system', id: 'engine' }, {
            taskId,
            agentId,
          });

          // Notify the agent about the task assignment
          const notification = `[NEXUS_TASK_ASSIGNED] Task "${task.title}" (${taskId}) has been assigned to you.\n`;
          try {
            await agentManager.writeInput(agentId, notification);
          } catch {
            // Ignore errors - agent may not be ready yet
          }
        }
      }

      return { success: true, agentId, agentType, taskId: taskId || undefined };
    } catch (error) {
      return reply.status(500).send({ error: String(error) });
    }
  });

  // Terminate agent
  fastify.delete<{ Params: { id: string }; Querystring: { reason?: string } }>(
    '/api/agents/:id',
    async (request, reply) => {
      const { id } = request.params;
      const reason = request.query.reason || 'manual';
      const agentManager = engine.getAgentManager();

      if (!agentManager) {
        return reply.status(500).send({ error: 'Agent manager not available' });
      }

      try {
        if (agentManager.hasAgent(id)) {
          await agentManager.terminateAgent(id, reason);
        } else {
          // Agent already exited, emit event directly
          const terminationReason =
            reason === 'manual' || reason === 'completed' || reason === 'timeout' || reason === 'error'
              ? (reason as 'manual' | 'completed' | 'timeout' | 'error')
              : 'manual';

          await engine.appendEvent('AgentTerminated', { kind: 'system', id: 'engine' }, {
            agentId: id,
            reason: terminationReason,
          });
        }

        return { success: true, agentId: id };
      } catch (error) {
        return reply.status(500).send({ error: String(error) });
      }
    }
  );

  // Send input to agent terminal
  fastify.post<{ Params: { id: string }; Body: { data: string } }>(
    '/api/agents/:id/terminal',
    async (request, reply) => {
      const { id } = request.params;
      const { data } = request.body;
      const agentManager = engine.getAgentManager();

      if (!agentManager) {
        return reply.status(500).send({ error: 'Agent manager not available' });
      }

      if (!agentManager.hasAgent(id)) {
        return reply.status(404).send({ error: `Agent ${id} not found` });
      }

      try {
        await agentManager.writeInput(id, data);
        return { success: true };
      } catch (error) {
        return reply.status(500).send({ error: String(error) });
      }
    }
  );

  // ============================================================
  // Task endpoints
  // ============================================================

  // List tasks
  fastify.get('/api/tasks', async () => {
    const views = await engine.getViews();
    return { tasks: views.tasks };
  });

  // Get task details
  fastify.get<{ Params: { id: string } }>('/api/tasks/:id', async (request, reply) => {
    const { id } = request.params;
    const views = await engine.getViews();
    const task = views.tasks.find((t) => t.taskId === id);

    if (!task) {
      return reply.status(404).send({ error: `Task not found: ${id}` });
    }

    return { task };
  });

  // Create task
  fastify.post<{ Body: TaskCreatePayload }>('/api/tasks', async (request) => {
    const { title, description, acceptanceCriteria, dependencies, phase } = request.body;
    const taskId = generateTaskId();

    await engine.appendEvent('TaskCreated', { kind: 'human', id: 'cli' }, {
      taskId,
      title,
      description,
      acceptanceCriteria,
      dependencies,
      phase,
    });

    return { success: true, taskId };
  });

  // Update task
  fastify.patch<{ Params: { id: string }; Body: Partial<TaskUpdatePayload> }>(
    '/api/tasks/:id',
    async (request, reply) => {
      const { id } = request.params;
      const { status } = request.body;

      const views = await engine.getViews();
      const task = views.tasks.find((t) => t.taskId === id);

      if (!task) {
        return reply.status(404).send({ error: `Task not found: ${id}` });
      }

      if (status && status !== task.status) {
        await engine.appendEvent('TaskStatusChanged', { kind: 'human', id: 'cli' }, {
          taskId: id,
          previousStatus: task.status,
          newStatus: status,
        });
      }

      return { success: true, taskId: id };
    }
  );

  // Assign task to agent
  fastify.post<{ Params: { id: string }; Body: { agentId: string } }>(
    '/api/tasks/:id/assign',
    async (request, reply) => {
      const { id } = request.params;
      const { agentId } = request.body;

      const views = await engine.getViews();
      const task = views.tasks.find((t) => t.taskId === id);

      if (!task) {
        return reply.status(404).send({ error: `Task not found: ${id}` });
      }

      const agent = views.agents.find((a) => a.agentId === agentId);
      if (!agent) {
        return reply.status(404).send({ error: `Agent not found: ${agentId}` });
      }

      await engine.appendEvent('TaskAssigned', { kind: 'human', id: 'cli' }, {
        taskId: id,
        agentId,
      });

      // Notify the agent about the task assignment
      const agentManager = engine.getAgentManager();
      if (agentManager?.hasAgent(agentId)) {
        const notification = `[NEXUS_TASK_ASSIGNED] Task "${task.title}" (${id}) has been assigned to you.\n`;
        try {
          await agentManager.writeInput(agentId, notification);
        } catch {
          // Ignore errors - agent may have terminated
        }
      }

      return { success: true, taskId: id, agentId };
    }
  );

  // ============================================================
  // Message endpoints
  // ============================================================

  // Post message
  fastify.post<{ Body: ChatPostPayload & { from?: { kind: 'human' | 'agent' | 'system'; id: string } } }>('/api/messages', async (request) => {
    const { content, target, replyTo, from } = request.body;
    const messageId = generateMessageId();

    // Use provided 'from' actor or default to human/cli
    const actor = from || { kind: 'human' as const, id: 'cli' };
    const eventType = actor.kind === 'agent' ? 'MessagePosted' : (target ? 'MessagePosted' : 'HumanMessagePosted');

    await engine.appendEvent(eventType, actor, {
      messageId,
      content,
      target,
      replyTo,
    });

    // Route message to agents if targeted
    const messageRouter = engine.getMessageRouter();
    if (messageRouter && target) {
      await messageRouter.routeMessage(content, target, actor);
    }

    return { success: true, messageId };
  });

  // Get chat messages
  fastify.get('/api/messages', async () => {
    const views = await engine.getViews();
    return { messages: views.chat };
  });

  // ============================================================
  // Planner endpoints
  // ============================================================

  // Get planner status
  fastify.get('/api/planner', async () => {
    const plannerManager = engine.getPlannerManager();
    if (!plannerManager) {
      return { running: false, plannerId: null, plannerType: null };
    }

    const status = plannerManager.getStatus();
    return status;
  });

  // Spawn planner
  fastify.post<{ Body: { plannerType: string } }>('/api/planner', async (request, reply) => {
    const { plannerType } = request.body;
    const plannerManager = engine.getPlannerManager();

    if (!plannerManager) {
      return reply.status(500).send({ error: 'Planner manager not available' });
    }

    try {
      await plannerManager.spawnPlanner(plannerType);
      const status = plannerManager.getStatus();
      return { success: true, ...status };
    } catch (error) {
      return reply.status(500).send({ error: String(error) });
    }
  });

  // Terminate planner
  fastify.delete('/api/planner', async (_request, reply) => {
    const plannerManager = engine.getPlannerManager();

    if (!plannerManager) {
      return reply.status(500).send({ error: 'Planner manager not available' });
    }

    if (!plannerManager.isRunning()) {
      return reply.status(400).send({ error: 'Planner is not running' });
    }

    try {
      await plannerManager.terminatePlanner();
      return { success: true };
    } catch (error) {
      return reply.status(500).send({ error: String(error) });
    }
  });

  // ============================================================
  // Timeline & Events endpoints
  // ============================================================

  // Query events with filters
  fastify.get<{
    Querystring: {
      from?: string;
      to?: string;
      types?: string;
      actorKinds?: string;
      actorIds?: string;
      limit?: string;
      offset?: string;
    };
  }>('/api/events', async (request) => {
    const seekManager = engine.getSeekManager();
    if (!seekManager) {
      return { events: [], total: 0 };
    }

    const {
      from,
      to,
      types,
      actorKinds,
      actorIds,
      limit = '100',
      offset = '0',
    } = request.query;

    const events = await seekManager.queryEvents({
      fromSeq: from ? parseInt(from, 10) : undefined,
      toSeq: to ? parseInt(to, 10) : undefined,
      types: types ? types.split(',') : undefined,
      actorKinds: actorKinds
        ? (actorKinds.split(',') as ('human' | 'agent' | 'system')[])
        : undefined,
      actorIds: actorIds ? actorIds.split(',') : undefined,
      limit: parseInt(limit, 10),
      offset: parseInt(offset, 10),
    });

    return { events, total: events.length };
  });

  // Get a single event by sequence number
  fastify.get<{ Params: { seq: string }; Querystring: { context?: string } }>(
    '/api/events/:seq',
    async (request, reply) => {
      const seekManager = engine.getSeekManager();
      if (!seekManager) {
        return reply.status(500).send({ error: 'Seek manager not available' });
      }

      const seq = parseInt(request.params.seq, 10);
      const contextSize = request.query.context ? parseInt(request.query.context, 10) : 0;

      if (contextSize > 0) {
        const result = await seekManager.getEventContext(seq, contextSize, contextSize);
        return result;
      }

      const event = await seekManager.getEventBySeq(seq);
      if (!event) {
        return reply.status(404).send({ error: `Event not found: ${seq}` });
      }

      return { event };
    }
  );

  // Get aggregated event summary
  fastify.get<{ Querystring: { from?: string; to?: string } }>(
    '/api/events/summary',
    async (request) => {
      const seekManager = engine.getSeekManager();
      if (!seekManager) {
        return {
          totalEvents: 0,
          byType: {},
          byActor: {},
          firstSeq: 0,
          lastSeq: 0,
          firstTimestamp: null,
          lastTimestamp: null,
          checkpoints: 0,
        };
      }

      const { from, to } = request.query;
      const summary = await seekManager.getEventSummary(
        from ? parseInt(from, 10) : undefined,
        to ? parseInt(to, 10) : undefined
      );

      return summary;
    }
  );

  // Seek to a specific event sequence and get reconstructed state
  fastify.post<{ Body: { seq: number } }>('/api/timeline/seek', async (request, reply) => {
    const seekManager = engine.getSeekManager();
    if (!seekManager) {
      return reply.status(500).send({ error: 'Seek manager not available' });
    }

    const { seq } = request.body;
    if (typeof seq !== 'number' || seq < 1) {
      return reply.status(400).send({ error: 'Invalid sequence number' });
    }

    try {
      const result = await seekManager.seekToSeq(seq);
      return {
        targetSeq: result.targetSeq,
        actualSeq: result.actualSeq,
        views: result.views,
        eventsReplayed: result.eventsReplayed,
        fromSnapshot: result.fromSnapshot
          ? {
              id: result.fromSnapshot.id,
              eventSeq: result.fromSnapshot.eventSeq,
              timestamp: result.fromSnapshot.timestamp,
            }
          : null,
      };
    } catch (error) {
      return reply.status(500).send({ error: String(error) });
    }
  });

  // Get file content at a specific event sequence
  fastify.get<{ Params: { '*': string }; Querystring: { seq?: string } }>(
    '/api/timeline/file/*',
    async (request, reply) => {
      const path = request.params['*'];
      const seq = request.query.seq ? parseInt(request.query.seq, 10) : undefined;

      // For now, return current file content
      // TODO: Integrate with FileReconstructor when implemented
      return reply.status(501).send({
        error: 'Historical file reconstruction not yet implemented',
        path,
        seq,
      });
    }
  );

  // Get diff between two event sequences
  fastify.get<{ Querystring: { from: string; to: string } }>(
    '/api/timeline/diff',
    async (request, reply) => {
      const from = parseInt(request.query.from, 10);
      const to = parseInt(request.query.to, 10);

      // TODO: Implement diffing between two sequences
      return reply.status(501).send({
        error: 'Timeline diff not yet implemented',
        from,
        to,
      });
    }
  );

  // Get checkpoints list
  fastify.get<{ Querystring: { limit?: string; reason?: string } }>(
    '/api/checkpoints',
    async (request) => {
      const checkpointManager = engine.getCheckpointManager();
      if (!checkpointManager) {
        return { checkpoints: [] };
      }

      const checkpoints = await checkpointManager.getCheckpoints();
      let filtered = checkpoints;

      if (request.query.reason) {
        filtered = filtered.filter((c) => c.reason === request.query.reason);
      }

      if (request.query.limit) {
        const limit = parseInt(request.query.limit, 10);
        filtered = filtered.slice(-limit);
      }

      return { checkpoints: filtered };
    }
  );

  // Get snapshots list
  fastify.get('/api/snapshots', async () => {
    const snapshotManager = engine.getSnapshotManager();
    if (!snapshotManager) {
      return { snapshots: [] };
    }

    const snapshots = await snapshotManager.getSnapshots();
    return { snapshots };
  });

  // Create a manual snapshot
  fastify.post('/api/snapshots', async (_request, reply) => {
    const snapshotManager = engine.getSnapshotManager();
    if (!snapshotManager) {
      return reply.status(500).send({ error: 'Snapshot manager not available' });
    }

    try {
      const views = await engine.getViews();
      const lastSeq = await engine.getLastSeq();
      const snapshot = await snapshotManager.createSnapshot(views, lastSeq, 'manual');

      return {
        success: true,
        snapshot: {
          id: snapshot.id,
          eventSeq: snapshot.eventSeq,
          timestamp: snapshot.timestamp,
        },
      };
    } catch (error) {
      return reply.status(500).send({ error: String(error) });
    }
  });

  // Create a timeline marker
  fastify.post<{
    Body: {
      label: string;
      markerType?: 'milestone' | 'error' | 'decision' | 'rollback' | 'custom';
      linkedEventSeq?: number;
      description?: string;
    };
  }>('/api/timeline/marker', async (request) => {
    const { label, markerType = 'custom', linkedEventSeq, description } = request.body;
    const markerId = `marker-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    await engine.appendEvent('TimelineMarker', { kind: 'human', id: 'cli' }, {
      markerId,
      label,
      markerType,
      linkedEventSeq,
      description,
    });

    return { success: true, markerId };
  });
}
