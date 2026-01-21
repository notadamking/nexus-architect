import { describe, it, expect, beforeEach } from 'vitest';
import { TasksViewBuilder } from '../views/builders/tasks-view.js';
import { ChatViewBuilder } from '../views/builders/chat-view.js';
import { LocksViewBuilder } from '../views/builders/locks-view.js';
import type { AnyNexusEvent } from '@nexus/shared';

// Helper to create events
function createEvent<T extends AnyNexusEvent['type']>(
  type: T,
  data: Extract<AnyNexusEvent, { type: T }>['data'],
  seq: number = 1
): AnyNexusEvent {
  return {
    seq,
    ts: new Date().toISOString(),
    type,
    runId: 'test-run',
    actor: { kind: 'system', id: 'test' },
    data,
  } as AnyNexusEvent;
}

describe('TasksViewBuilder', () => {
  let builder: TasksViewBuilder;

  beforeEach(() => {
    builder = new TasksViewBuilder('/tmp/test/.nexus');
  });

  describe('processEvent', () => {
    it('should add task on TaskCreated', async () => {
      const event = createEvent('TaskCreated', {
        taskId: 'task-1',
        title: 'Test Task',
        description: 'A test task',
        acceptanceCriteria: [{ description: 'Works', met: false }],
      });

      const processed = await builder.processEvent(event);
      expect(processed).toBe(true);

      const tasks = builder.getTasks();
      expect(tasks).toHaveLength(1);
      expect(tasks[0].taskId).toBe('task-1');
      expect(tasks[0].title).toBe('Test Task');
      expect(tasks[0].status).toBe('proposed');
    });

    it('should update status on TaskStatusChanged', async () => {
      await builder.processEvent(createEvent('TaskCreated', {
        taskId: 'task-1',
        title: 'Test Task',
      }, 1));

      await builder.processEvent(createEvent('TaskStatusChanged', {
        taskId: 'task-1',
        previousStatus: 'proposed',
        newStatus: 'in_progress',
      }, 2));

      const task = builder.getTask('task-1');
      expect(task?.status).toBe('in_progress');
    });

    it('should assign agent on TaskAssigned', async () => {
      await builder.processEvent(createEvent('TaskCreated', {
        taskId: 'task-1',
        title: 'Test Task',
      }, 1));

      await builder.processEvent(createEvent('TaskAssigned', {
        taskId: 'task-1',
        agentId: 'worker-1',
      }, 2));

      const task = builder.getTask('task-1');
      expect(task?.assignedTo).toBe('worker-1');
    });

    it('should pause task on TaskPaused', async () => {
      await builder.processEvent(createEvent('TaskCreated', {
        taskId: 'task-1',
        title: 'Test Task',
      }, 1));

      await builder.processEvent(createEvent('TaskPaused', {
        taskId: 'task-1',
        reason: 'user request',
      }, 2));

      const task = builder.getTask('task-1');
      expect(task?.paused).toBe(true);
    });

    it('should cancel task on TaskCanceled', async () => {
      await builder.processEvent(createEvent('TaskCreated', {
        taskId: 'task-1',
        title: 'Test Task',
      }, 1));

      await builder.processEvent(createEvent('TaskCanceled', {
        taskId: 'task-1',
        reason: 'no longer needed',
      }, 2));

      const task = builder.getTask('task-1');
      expect(task?.status).toBe('canceled');
    });

    it('should ignore unrelated events', async () => {
      const processed = await builder.processEvent(createEvent('MessagePosted', {
        messageId: 'msg-1',
        content: 'Hello',
      }));

      expect(processed).toBe(false);
      expect(builder.getTasks()).toHaveLength(0);
    });
  });

  describe('deterministic rebuild', () => {
    it('should produce same state when replaying events', async () => {
      const events = [
        createEvent('TaskCreated', { taskId: 'task-1', title: 'Task 1' }, 1),
        createEvent('TaskCreated', { taskId: 'task-2', title: 'Task 2' }, 2),
        createEvent('TaskStatusChanged', { taskId: 'task-1', previousStatus: 'proposed', newStatus: 'in_progress' }, 3),
        createEvent('TaskAssigned', { taskId: 'task-1', agentId: 'worker-1' }, 4),
      ];

      // First build
      for (const event of events) {
        await builder.processEvent(event);
      }
      const state1 = JSON.stringify(builder.getTasks());

      // Reset and rebuild
      builder.reset();
      for (const event of events) {
        await builder.processEvent(event);
      }
      const state2 = JSON.stringify(builder.getTasks());

      expect(state1).toBe(state2);
    });
  });
});

describe('ChatViewBuilder', () => {
  let builder: ChatViewBuilder;

  beforeEach(() => {
    builder = new ChatViewBuilder('/tmp/test/.nexus');
  });

  it('should add message on MessagePosted', async () => {
    const event = createEvent('MessagePosted', {
      messageId: 'msg-1',
      content: 'Hello world',
      targets: ['@all'],
    });

    const processed = await builder.processEvent(event);
    expect(processed).toBe(true);

    const messages = builder.getMessages();
    expect(messages).toHaveLength(1);
    expect(messages[0].content).toBe('Hello world');
  });

  it('should preserve message order', async () => {
    await builder.processEvent(createEvent('MessagePosted', {
      messageId: 'msg-1',
      content: 'First',
    }, 1));

    await builder.processEvent(createEvent('MessagePosted', {
      messageId: 'msg-2',
      content: 'Second',
    }, 2));

    await builder.processEvent(createEvent('MessagePosted', {
      messageId: 'msg-3',
      content: 'Third',
    }, 3));

    const messages = builder.getMessages();
    expect(messages.map((m) => m.content)).toEqual(['First', 'Second', 'Third']);
  });
});

describe('LocksViewBuilder', () => {
  let builder: LocksViewBuilder;

  beforeEach(() => {
    builder = new LocksViewBuilder('/tmp/test/.nexus');
  });

  it('should add lease on LeaseAcquired', async () => {
    const expiresAt = new Date(Date.now() + 60000).toISOString();
    const event = createEvent('LeaseAcquired', {
      leaseId: 'lease-1',
      scope: { kind: 'port', value: 5173 },
      agentId: 'worker-1',
      taskId: 'task-1',
      expiresAt,
    });

    const processed = await builder.processEvent(event);
    expect(processed).toBe(true);

    const locks = builder.getLocks();
    expect(locks).toHaveLength(1);
    expect(locks[0].leaseId).toBe('lease-1');
  });

  it('should remove lease on LeaseReclaimed', async () => {
    await builder.processEvent(createEvent('LeaseAcquired', {
      leaseId: 'lease-1',
      scope: { kind: 'port', value: 5173 },
      agentId: 'worker-1',
      expiresAt: new Date(Date.now() + 60000).toISOString(),
    }, 1));

    await builder.processEvent(createEvent('LeaseReclaimed', {
      leaseId: 'lease-1',
      reason: 'expired',
    }, 2));

    const locks = builder.getLocks();
    expect(locks).toHaveLength(0);
  });

  it('should update lease on re-acquire', async () => {
    const expires1 = new Date(Date.now() + 60000).toISOString();
    const expires2 = new Date(Date.now() + 120000).toISOString();

    await builder.processEvent(createEvent('LeaseAcquired', {
      leaseId: 'lease-1',
      scope: { kind: 'port', value: 5173 },
      agentId: 'worker-1',
      expiresAt: expires1,
    }, 1));

    await builder.processEvent(createEvent('LeaseAcquired', {
      leaseId: 'lease-1',
      scope: { kind: 'port', value: 5173 },
      agentId: 'worker-1',
      expiresAt: expires2,
    }, 2));

    const locks = builder.getLocks();
    expect(locks).toHaveLength(1);
    expect(locks[0].expiresAt).toBe(expires2);
  });
});
