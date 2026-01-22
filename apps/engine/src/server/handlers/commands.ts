import type { Engine } from '../../engine.js';
import type {
  CommandRequest,
  CommandResponse,
  ChatPostPayload,
  TaskCreatePayload,
  TaskUpdatePayload,
  TaskAssignPayload,
  AgentSpawnPayload,
  AgentTerminatePayload,
  LeaseAcquirePayload,
  LeaseReleasePayload,
  KnowledgeUpdatePayload,
  KnowledgeCreatePayload,
  KnowledgeDeletePayload,
  KnowledgeMovePayload,
  CheckpointCreatePayload,
  PhaseAdvancePayload,
  ConfigUpdateUIPayload,
} from '@nexus/shared';
import {
  generateMessageId,
  generateTaskId,
  generateLeaseId,
  generateKnowledgeEntryId,
  generateAgentId,
} from '@nexus/shared';
import { readdir, stat, readFile, writeFile, rename, rm } from 'fs/promises';
import { join, relative, basename, dirname } from 'path';

export async function handleCommand(
  engine: Engine,
  request: CommandRequest<unknown>
): Promise<CommandResponse> {
  try {
    switch (request.command) {
      case 'chat:post':
        return handleChatPost(engine, request as CommandRequest<ChatPostPayload>);

      case 'task:create':
        return handleTaskCreate(engine, request as CommandRequest<TaskCreatePayload>);

      case 'task:update':
        return handleTaskUpdate(engine, request as CommandRequest<TaskUpdatePayload>);

      case 'task:assign':
        return handleTaskAssign(engine, request as CommandRequest<TaskAssignPayload>);

      case 'task:pause':
        return handleTaskPause(engine, request as CommandRequest<{ taskId: string; reason?: string }>);

      case 'task:cancel':
        return handleTaskCancel(engine, request as CommandRequest<{ taskId: string; reason?: string }>);

      case 'task:delete':
        return handleTaskDelete(engine, request as CommandRequest<{ taskId: string; reason?: string }>);

      case 'agent:spawn':
        return handleAgentSpawn(engine, request as CommandRequest<AgentSpawnPayload>);

      case 'agent:terminate':
        return handleAgentTerminate(engine, request as CommandRequest<AgentTerminatePayload>);

      case 'lease:acquire':
        return handleLeaseAcquire(engine, request as CommandRequest<LeaseAcquirePayload>);

      case 'lease:release':
        return handleLeaseRelease(engine, request as CommandRequest<LeaseReleasePayload>);

      case 'knowledge:update':
        return handleKnowledgeUpdate(engine, request as CommandRequest<KnowledgeUpdatePayload>);

      case 'knowledge:create':
        return handleKnowledgeCreate(engine, request as CommandRequest<KnowledgeCreatePayload>);

      case 'knowledge:delete':
        return handleKnowledgeDelete(engine, request as CommandRequest<KnowledgeDeletePayload>);

      case 'knowledge:move':
        return handleKnowledgeMove(engine, request as CommandRequest<KnowledgeMovePayload>);

      case 'checkpoint:create':
        return handleCheckpointCreate(engine, request as CommandRequest<CheckpointCreatePayload>);

      case 'files:list':
        return handleFilesList(engine, request as CommandRequest<{ path?: string }>);

      case 'files:read':
        return handleFilesRead(engine, request as CommandRequest<{ path: string }>);

      case 'files:write':
        return handleFilesWrite(engine, request as CommandRequest<{ path: string; content: string }>);

      case 'files:rename':
        return handleFilesRename(engine, request as CommandRequest<{ path: string; newName: string }>);

      case 'files:delete':
        return handleFilesDelete(engine, request as CommandRequest<{ path: string }>);

      case 'files:lint':
        return handleFilesLint(engine, request as CommandRequest<{ path: string }>);

      case 'files:format':
        return handleFilesFormat(engine, request as CommandRequest<{ path: string; content?: string }>);

      case 'files:tools':
        return handleFilesTools(engine, request);

      case 'phase:advance':
        return handlePhaseAdvance(engine, request as CommandRequest<PhaseAdvancePayload>);

      case 'planner:spawn':
        return handlePlannerSpawn(engine, request as CommandRequest<{ plannerType: string }>);

      case 'planner:terminate':
        return handlePlannerTerminate(engine, request);

      case 'config:updateUI':
        return handleConfigUpdateUI(engine, request as CommandRequest<ConfigUpdateUIPayload>);

      default:
        return {
          type: 'command:response',
          requestId: request.requestId,
          success: false,
          error: `Unknown command: ${request.command}`,
        };
    }
  } catch (error) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: String(error),
    };
  }
}

async function handleChatPost(
  engine: Engine,
  request: CommandRequest<ChatPostPayload>
): Promise<CommandResponse> {
  const { content, target, replyTo } = request.payload;
  const messageId = generateMessageId();

  const eventType = target ? 'MessagePosted' : 'HumanMessagePosted';
  const actor = { kind: 'human' as const, id: 'user' };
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

  return {
    type: 'command:response',
    requestId: request.requestId,
    success: true,
    data: { messageId },
  };
}

async function handleTaskCreate(
  engine: Engine,
  request: CommandRequest<TaskCreatePayload>
): Promise<CommandResponse> {
  const { title, description, acceptanceCriteria, dependencies, phase, priority } =
    request.payload;
  const taskId = generateTaskId();

  await engine.appendEvent('TaskCreated', { kind: 'human', id: 'user' }, {
    taskId,
    title,
    description,
    acceptanceCriteria,
    dependencies,
    phase,
    priority,
  });

  return {
    type: 'command:response',
    requestId: request.requestId,
    success: true,
    data: { taskId },
  };
}

async function handleTaskUpdate(
  engine: Engine,
  request: CommandRequest<TaskUpdatePayload>
): Promise<CommandResponse> {
  const { taskId, status, priority, title, description, acceptanceCriteria, assignedTo } = request.payload;

  // Get current task from views
  const views = await engine.getViews();
  const task = views.tasks.find((t) => t.taskId === taskId);
  if (!task) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: `Task not found: ${taskId}`,
    };
  }

  if (status) {
    // Check WIP limits before transitioning to in_progress
    if (status === 'in_progress' && task.status !== 'in_progress') {
      const config = engine.getConfig();
      const wipLimits = config?.nexus?.wipLimits;

      if (wipLimits?.enabled) {
        // Count current tasks in_progress
        const inProgressCount = views.tasks.filter(t => t.status === 'in_progress').length;

        // Check by status limit
        const statusLimit = wipLimits.byStatus?.in_progress ?? wipLimits.byPhase?.in_progress;
        if (statusLimit !== undefined && inProgressCount >= statusLimit) {
          // Emit WipLimitExceeded event
          await engine.appendEvent(
            'WipLimitExceeded',
            { kind: 'system', id: 'engine' },
            {
              phase: 'in_progress',
              limit: statusLimit,
              currentCount: inProgressCount,
              blockedTaskId: taskId,
            }
          );

          return {
            type: 'command:response',
            requestId: request.requestId,
            success: false,
            error: `WIP limit exceeded: ${inProgressCount}/${statusLimit} tasks in progress. Complete existing tasks first.`,
          };
        }

        // Check global limit if set
        if (wipLimits.global !== undefined && inProgressCount >= wipLimits.global) {
          await engine.appendEvent(
            'WipLimitExceeded',
            { kind: 'system', id: 'engine' },
            {
              phase: 'global',
              limit: wipLimits.global,
              currentCount: inProgressCount,
              blockedTaskId: taskId,
            }
          );

          return {
            type: 'command:response',
            requestId: request.requestId,
            success: false,
            error: `Global WIP limit exceeded: ${inProgressCount}/${wipLimits.global} tasks in progress.`,
          };
        }
      }
    }

    await engine.appendEvent(
      'TaskStatusChanged',
      { kind: 'human', id: 'user' },
      {
        taskId,
        previousStatus: task.status,
        newStatus: status,
      }
    );
  }

  // Handle priority change
  if (priority && priority !== task.priority) {
    await engine.appendEvent(
      'TaskPriorityChanged',
      { kind: 'human', id: 'user' },
      {
        taskId,
        previousPriority: task.priority,
        newPriority: priority,
      }
    );
  }

  // Handle title, description, and acceptanceCriteria changes
  if (title !== undefined || description !== undefined || acceptanceCriteria !== undefined) {
    await engine.appendEvent(
      'TaskUpdated',
      { kind: 'human', id: 'user' },
      {
        taskId,
        ...(title !== undefined && { title }),
        ...(description !== undefined && { description }),
        ...(acceptanceCriteria !== undefined && { acceptanceCriteria }),
      }
    );
  }

  // Handle assignee change
  if (assignedTo !== undefined && assignedTo !== task.assignedTo) {
    await engine.appendEvent('TaskAssigned', { kind: 'human', id: 'user' }, {
      taskId,
      agentId: assignedTo ?? '',
    });
  }

  return {
    type: 'command:response',
    requestId: request.requestId,
    success: true,
    data: { taskId },
  };
}

async function handleTaskAssign(
  engine: Engine,
  request: CommandRequest<TaskAssignPayload>
): Promise<CommandResponse> {
  const { taskId, agentId } = request.payload;

  await engine.appendEvent('TaskAssigned', { kind: 'human', id: 'user' }, {
    taskId,
    agentId,
  });

  // Notify the agent about the task assignment
  const agentManager = engine.getAgentManager();
  if (agentManager?.hasAgent(agentId)) {
    // Get task details for the notification
    const views = await engine.getViews();
    const task = views.tasks.find((t) => t.taskId === taskId);
    const taskTitle = task?.title || taskId;

    // Send notification to the agent's terminal
    const notification = `[NEXUS_TASK_ASSIGNED] Task "${taskTitle}" (${taskId}) has been assigned to you.\n`;
    try {
      await agentManager.writeInput(agentId, notification);
    } catch {
      // Ignore errors - agent may have terminated between check and write
    }
  }

  return {
    type: 'command:response',
    requestId: request.requestId,
    success: true,
    data: { taskId, agentId },
  };
}

async function handleTaskPause(
  engine: Engine,
  request: CommandRequest<{ taskId: string; reason?: string }>
): Promise<CommandResponse> {
  const { taskId, reason } = request.payload;

  await engine.appendEvent('TaskPaused', { kind: 'human', id: 'user' }, {
    taskId,
    reason,
  });

  return {
    type: 'command:response',
    requestId: request.requestId,
    success: true,
    data: { taskId },
  };
}

async function handleTaskCancel(
  engine: Engine,
  request: CommandRequest<{ taskId: string; reason?: string }>
): Promise<CommandResponse> {
  const { taskId, reason } = request.payload;

  await engine.appendEvent('TaskCanceled', { kind: 'human', id: 'user' }, {
    taskId,
    reason,
  });

  return {
    type: 'command:response',
    requestId: request.requestId,
    success: true,
    data: { taskId },
  };
}

async function handleTaskDelete(
  engine: Engine,
  request: CommandRequest<{ taskId: string; reason?: string }>
): Promise<CommandResponse> {
  const { taskId, reason } = request.payload;

  // Get current task from views to verify it exists
  const views = await engine.getViews();
  const task = views.tasks.find((t) => t.taskId === taskId);
  if (!task) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: `Task not found: ${taskId}`,
    };
  }

  await engine.appendEvent('TaskDeleted', { kind: 'human', id: 'user' }, {
    taskId,
    reason,
  });

  return {
    type: 'command:response',
    requestId: request.requestId,
    success: true,
    data: { taskId },
  };
}

async function handleAgentSpawn(
  engine: Engine,
  request: CommandRequest<AgentSpawnPayload>
): Promise<CommandResponse> {
  const { agentType, agentId: providedId, taskId } = request.payload;
  const agentId = providedId || generateAgentId();
  const agentManager = engine.getAgentManager();

  if (!agentManager) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Agent manager not available',
    };
  }

  try {
    // Spawn the agent process via AgentManager
    // This will emit the AgentSpawned event internally
    await agentManager.spawnAgent(agentId, agentType, taskId || null);

    return {
      type: 'command:response',
      requestId: request.requestId,
      success: true,
      data: { agentId, agentType },
    };
  } catch (error) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: String(error),
    };
  }
}

async function handleAgentTerminate(
  engine: Engine,
  request: CommandRequest<AgentTerminatePayload>
): Promise<CommandResponse> {
  const { agentId, reason = 'manual' } = request.payload;
  const agentManager = engine.getAgentManager();

  if (!agentManager) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Agent manager not available',
    };
  }

  try {
    // Check if agent is still in the manager's map
    if (agentManager.hasAgent(agentId)) {
      // Terminate via AgentManager - this emits the AgentTerminated event
      await agentManager.terminateAgent(agentId, reason);
    } else {
      // Agent already exited (PTY closed), but UI still shows it as running.
      // Emit AgentTerminated event directly to update the UI state.
      const terminationReason = reason === 'manual' || reason === 'completed' || reason === 'timeout' || reason === 'error'
        ? reason as 'manual' | 'completed' | 'timeout' | 'error'
        : 'manual';

      await engine.appendEvent('AgentTerminated', { kind: 'system', id: 'engine' }, {
        agentId,
        reason: terminationReason,
      });
    }

    return {
      type: 'command:response',
      requestId: request.requestId,
      success: true,
      data: { agentId },
    };
  } catch (error) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: String(error),
    };
  }
}

async function handleLeaseAcquire(
  engine: Engine,
  request: CommandRequest<LeaseAcquirePayload>
): Promise<CommandResponse> {
  const { scope, agentId, taskId, ttlSeconds = 60 } = request.payload;
  const leaseId = generateLeaseId();
  const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();

  const leaseManager = engine.getLeaseManager();
  if (leaseManager) {
    const existing = leaseManager.findLeaseByScope(scope);
    if (existing) {
      return {
        type: 'command:response',
        requestId: request.requestId,
        success: false,
        error: `Resource already leased by ${existing.owner.agentId}`,
      };
    }
  }

  await engine.appendEvent('LeaseAcquired', { kind: 'agent', id: agentId }, {
    leaseId,
    scope,
    agentId,
    taskId,
    expiresAt,
  });

  return {
    type: 'command:response',
    requestId: request.requestId,
    success: true,
    data: { leaseId, expiresAt },
  };
}

async function handleLeaseRelease(
  engine: Engine,
  request: CommandRequest<LeaseReleasePayload>
): Promise<CommandResponse> {
  const { leaseId } = request.payload;

  await engine.appendEvent('LeaseReclaimed', { kind: 'system', id: 'engine' }, {
    leaseId,
    reason: 'manual',
  });

  return {
    type: 'command:response',
    requestId: request.requestId,
    success: true,
    data: { leaseId },
  };
}

async function handleKnowledgeUpdate(
  engine: Engine,
  request: CommandRequest<KnowledgeUpdatePayload>
): Promise<CommandResponse> {
  const { entryId, title, content, tags } = request.payload;
  const id = entryId || generateKnowledgeEntryId();

  await engine.appendEvent('KnowledgeUpdated', { kind: 'human', id: 'user' }, {
    entryId: id,
    title,
    content,
    tags,
  });

  return {
    type: 'command:response',
    requestId: request.requestId,
    success: true,
    data: { entryId: id },
  };
}

async function handleKnowledgeCreate(
  engine: Engine,
  request: CommandRequest<KnowledgeCreatePayload>
): Promise<CommandResponse> {
  const { title, entryType, parentId, order, icon, content, tags } = request.payload;
  const entryId = generateKnowledgeEntryId();

  await engine.appendEvent('KnowledgeCreated', { kind: 'human', id: 'user' }, {
    entryId,
    title,
    type: entryType, // Map entryType from payload to type in event
    parentId,
    order: order ?? 0,
    icon,
    content,
    tags,
  });

  return {
    type: 'command:response',
    requestId: request.requestId,
    success: true,
    data: { entryId },
  };
}

async function handleKnowledgeDelete(
  engine: Engine,
  request: CommandRequest<KnowledgeDeletePayload>
): Promise<CommandResponse> {
  const { entryId } = request.payload;

  await engine.appendEvent('KnowledgeDeleted', { kind: 'human', id: 'user' }, {
    entryId,
  });

  return {
    type: 'command:response',
    requestId: request.requestId,
    success: true,
    data: { entryId },
  };
}

async function handleKnowledgeMove(
  engine: Engine,
  request: CommandRequest<KnowledgeMovePayload>
): Promise<CommandResponse> {
  const { entryId, newParentId, newOrder } = request.payload;

  await engine.appendEvent('KnowledgeMoved', { kind: 'human', id: 'user' }, {
    entryId,
    newParentId,
    newOrder,
  });

  return {
    type: 'command:response',
    requestId: request.requestId,
    success: true,
    data: { entryId },
  };
}

async function handleCheckpointCreate(
  engine: Engine,
  request: CommandRequest<CheckpointCreatePayload>
): Promise<CommandResponse> {
  const checkpointManager = engine.getCheckpointManager();
  if (!checkpointManager) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Checkpoint manager not available',
    };
  }

  const { description, reason = 'manual', taskId, force } = request.payload;

  try {
    const checkpoint = await checkpointManager.createCheckpoint({
      reason,
      message: description,
      taskId,
      force,
    });

    if (!checkpoint) {
      return {
        type: 'command:response',
        requestId: request.requestId,
        success: false,
        error: 'Checkpoint blocked - secrets detected in staged files. Use force=true to override.',
      };
    }

    return {
      type: 'command:response',
      requestId: request.requestId,
      success: true,
      data: {
        checkpointId: checkpoint.checkpointId,
        commitHash: checkpoint.commitHash,
      },
    };
  } catch (error) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: String(error),
    };
  }
}

async function handlePhaseAdvance(
  engine: Engine,
  request: CommandRequest<PhaseAdvancePayload>
): Promise<CommandResponse> {
  const { planId, newPhase, reason } = request.payload;

  // Get current plan to find previous phase
  const views = await engine.getViews();
  const previousPhase = views.plan?.currentPhase;

  await engine.appendEvent('PhaseAdvanced', { kind: 'human', id: 'user' }, {
    planId,
    previousPhase,
    newPhase,
    reason,
  });

  return {
    type: 'command:response',
    requestId: request.requestId,
    success: true,
    data: { planId, newPhase },
  };
}

interface FileNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  size?: number;
  children?: FileNode[];
  hasChildren?: boolean; // For lazy loading - indicates unloaded children exist
}

const IGNORED_PATTERNS = [
  'node_modules',
  '.git',
  'dist',
  '.DS_Store',
  'coverage',
  '.pnpm-store',
];

async function handleFilesList(
  engine: Engine,
  request: CommandRequest<{ path?: string; depth?: number }>
): Promise<CommandResponse> {
  const basePath = request.payload?.path || '.';
  const absoluteBase = join(engine.cwd, basePath);
  // Default depth of 4, but allow override for lazy loading deeper directories
  const maxDepth = request.payload?.depth ?? 4;

  try {
    const tree = await buildFileTree(engine.cwd, absoluteBase, maxDepth);
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: true,
      data: { tree },
    };
  } catch (error) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: `Failed to list files: ${error}`,
    };
  }
}

function isIgnored(name: string): boolean {
  if (name === '.nexus') return false; // Allow .nexus
  return IGNORED_PATTERNS.some((p) => name === p || name.startsWith('.'));
}

async function hasNonIgnoredChildren(dirPath: string): Promise<boolean> {
  try {
    const entries = await readdir(dirPath, { withFileTypes: true });
    return entries.some((entry) => !isIgnored(entry.name));
  } catch {
    return false;
  }
}

async function buildFileTree(
  rootDir: string,
  dirPath: string,
  maxDepth: number,
  currentDepth: number = 0
): Promise<FileNode[]> {
  const entries = await readdir(dirPath, { withFileTypes: true });
  const nodes: FileNode[] = [];

  // Sort: directories first, then files, alphabetically
  const sortedEntries = entries.sort((a, b) => {
    if (a.isDirectory() && !b.isDirectory()) return -1;
    if (!a.isDirectory() && b.isDirectory()) return 1;
    return a.name.localeCompare(b.name);
  });

  for (const entry of sortedEntries) {
    // Skip ignored patterns
    if (isIgnored(entry.name)) {
      continue;
    }

    const fullPath = join(dirPath, entry.name);
    const relativePath = relative(rootDir, fullPath);

    if (entry.isDirectory()) {
      // At depth limit, check if directory has children for lazy loading indicator
      if (currentDepth >= maxDepth) {
        const hasChildren = await hasNonIgnoredChildren(fullPath);
        nodes.push({
          name: entry.name,
          path: relativePath,
          type: 'directory',
          children: [],
          hasChildren,
        });
      } else {
        const children = await buildFileTree(rootDir, fullPath, maxDepth, currentDepth + 1);
        nodes.push({
          name: entry.name,
          path: relativePath,
          type: 'directory',
          children,
        });
      }
    } else {
      const stats = await stat(fullPath);
      nodes.push({
        name: entry.name,
        path: relativePath,
        type: 'file',
        size: stats.size,
      });
    }
  }

  return nodes;
}

async function handleFilesRead(
  engine: Engine,
  request: CommandRequest<{ path: string }>
): Promise<CommandResponse> {
  const { path: filePath } = request.payload;

  // Security: prevent path traversal
  if (filePath.includes('..')) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Path traversal not allowed',
    };
  }

  const absolutePath = join(engine.cwd, filePath);

  // Ensure path is within the working directory
  if (!absolutePath.startsWith(engine.cwd)) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Access denied: path outside working directory',
    };
  }

  try {
    const stats = await stat(absolutePath);

    // Limit file size to prevent memory issues (1MB max)
    if (stats.size > 1024 * 1024) {
      return {
        type: 'command:response',
        requestId: request.requestId,
        success: false,
        error: 'File too large (max 1MB)',
      };
    }

    const content = await readFile(absolutePath, 'utf-8');

    return {
      type: 'command:response',
      requestId: request.requestId,
      success: true,
      data: {
        path: filePath,
        content,
        size: stats.size,
        name: basename(absolutePath),
      },
    };
  } catch (error) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: `Failed to read file: ${error}`,
    };
  }
}

async function handleFilesWrite(
  engine: Engine,
  request: CommandRequest<{ path: string; content: string }>
): Promise<CommandResponse> {
  const { path: filePath, content } = request.payload;

  // Security: prevent path traversal
  if (filePath.includes('..')) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Path traversal not allowed',
    };
  }

  const absolutePath = join(engine.cwd, filePath);

  // Ensure path is within the working directory
  if (!absolutePath.startsWith(engine.cwd)) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Access denied: path outside working directory',
    };
  }

  // Prevent writing to sensitive files
  const sensitivePatterns = ['.env', '.git/', 'node_modules/', '.nexus/'];
  if (sensitivePatterns.some((p) => filePath.includes(p))) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Cannot write to sensitive files',
    };
  }

  try {
    await writeFile(absolutePath, content, 'utf-8');
    const stats = await stat(absolutePath);

    return {
      type: 'command:response',
      requestId: request.requestId,
      success: true,
      data: {
        path: filePath,
        size: stats.size,
        name: basename(absolutePath),
      },
    };
  } catch (error) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: `Failed to write file: ${error}`,
    };
  }
}

async function handleFilesLint(
  engine: Engine,
  request: CommandRequest<{ path: string }>
): Promise<CommandResponse> {
  const { path: filePath } = request.payload;
  const devTools = engine.getDevToolsService();

  if (!devTools) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Dev tools service not available',
    };
  }

  // Security: prevent path traversal
  if (filePath.includes('..')) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Path traversal not allowed',
    };
  }

  try {
    const result = await devTools.lintFile(filePath);
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: result.success,
      data: {
        diagnostics: result.diagnostics,
        toolUsed: result.toolUsed,
      },
      error: result.error,
    };
  } catch (error) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: `Lint failed: ${error}`,
    };
  }
}

async function handleFilesFormat(
  engine: Engine,
  request: CommandRequest<{ path: string; content?: string }>
): Promise<CommandResponse> {
  const { path: filePath, content } = request.payload;
  const devTools = engine.getDevToolsService();

  if (!devTools) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Dev tools service not available',
    };
  }

  // Security: prevent path traversal
  if (filePath.includes('..')) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Path traversal not allowed',
    };
  }

  try {
    const result = await devTools.formatFile(filePath, content);
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: result.success,
      data: {
        content: result.content,
        toolUsed: result.toolUsed,
      },
      error: result.error,
    };
  } catch (error) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: `Format failed: ${error}`,
    };
  }
}

async function handleFilesTools(
  engine: Engine,
  request: CommandRequest<unknown>
): Promise<CommandResponse> {
  const devTools = engine.getDevToolsService();

  if (!devTools) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Dev tools service not available',
    };
  }

  try {
    const tools = await devTools.detectTools();
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: true,
      data: tools,
    };
  } catch (error) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: `Failed to detect tools: ${error}`,
    };
  }
}

async function handleFilesRename(
  engine: Engine,
  request: CommandRequest<{ path: string; newName: string }>
): Promise<CommandResponse> {
  const { path: filePath, newName } = request.payload;

  // Security: prevent path traversal
  if (filePath.includes('..') || newName.includes('..') || newName.includes('/')) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Path traversal not allowed',
    };
  }

  const absolutePath = join(engine.cwd, filePath);
  const parentDir = dirname(absolutePath);
  const newPath = join(parentDir, newName);

  // Ensure paths are within the working directory
  if (!absolutePath.startsWith(engine.cwd) || !newPath.startsWith(engine.cwd)) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Access denied: path outside working directory',
    };
  }

  // Prevent renaming sensitive files/directories
  const sensitivePatterns = ['.env', '.git', 'node_modules', '.nexus'];
  if (sensitivePatterns.some((p) => filePath.includes(p) || newName.includes(p))) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Cannot rename sensitive files or directories',
    };
  }

  try {
    await rename(absolutePath, newPath);
    const newRelativePath = relative(engine.cwd, newPath);

    return {
      type: 'command:response',
      requestId: request.requestId,
      success: true,
      data: {
        oldPath: filePath,
        newPath: newRelativePath,
        newName,
      },
    };
  } catch (error) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: `Failed to rename: ${error}`,
    };
  }
}

async function handleFilesDelete(
  engine: Engine,
  request: CommandRequest<{ path: string }>
): Promise<CommandResponse> {
  const { path: filePath } = request.payload;

  // Security: prevent path traversal
  if (filePath.includes('..')) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Path traversal not allowed',
    };
  }

  const absolutePath = join(engine.cwd, filePath);

  // Ensure path is within the working directory
  if (!absolutePath.startsWith(engine.cwd)) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Access denied: path outside working directory',
    };
  }

  // Prevent deleting the root directory
  if (absolutePath === engine.cwd) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Cannot delete the root directory',
    };
  }

  // Prevent deleting sensitive files/directories
  const sensitivePatterns = ['.env', '.git', 'node_modules', '.nexus'];
  if (sensitivePatterns.some((p) => filePath.includes(p))) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Cannot delete sensitive files or directories',
    };
  }

  try {
    const stats = await stat(absolutePath);
    const isDirectory = stats.isDirectory();

    // Use recursive option for directories
    await rm(absolutePath, { recursive: isDirectory });

    return {
      type: 'command:response',
      requestId: request.requestId,
      success: true,
      data: {
        path: filePath,
        type: isDirectory ? 'directory' : 'file',
      },
    };
  } catch (error) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: `Failed to delete: ${error}`,
    };
  }
}

async function handlePlannerSpawn(
  engine: Engine,
  request: CommandRequest<{ plannerType: string }>
): Promise<CommandResponse> {
  const { plannerType } = request.payload;
  const plannerManager = engine.getPlannerManager();

  if (!plannerManager) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Planner manager not available',
    };
  }

  try {
    await plannerManager.spawnPlanner(plannerType);
    const status = plannerManager.getStatus();

    return {
      type: 'command:response',
      requestId: request.requestId,
      success: true,
      data: status,
    };
  } catch (error) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: String(error),
    };
  }
}

async function handlePlannerTerminate(
  engine: Engine,
  request: CommandRequest<unknown>
): Promise<CommandResponse> {
  const plannerManager = engine.getPlannerManager();

  if (!plannerManager) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Planner manager not available',
    };
  }

  if (!plannerManager.isRunning()) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Planner is not running',
    };
  }

  try {
    await plannerManager.terminatePlanner();

    return {
      type: 'command:response',
      requestId: request.requestId,
      success: true,
      data: { success: true },
    };
  } catch (error) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: String(error),
    };
  }
}

async function handleConfigUpdateUI(
  engine: Engine,
  request: CommandRequest<ConfigUpdateUIPayload>
): Promise<CommandResponse> {
  const configManager = engine.getConfigManager();
  if (!configManager) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: 'Config manager not available',
    };
  }

  try {
    const updated = await configManager.updateUIConfig(request.payload.updates);
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: true,
      data: { config: updated },
    };
  } catch (error) {
    return {
      type: 'command:response',
      requestId: request.requestId,
      success: false,
      error: `Failed to update UI config: ${error}`,
    };
  }
}
