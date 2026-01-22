import { writeFile, readFile } from 'fs/promises';
import type { AnyNexusEvent, TaskView } from '@nexus/shared';
import { ViewBuilder } from '../view-builder.js';

export class TasksViewBuilder extends ViewBuilder {
  private tasks: Map<string, TaskView> = new Map();

  get fileName(): string {
    return 'tasks.json';
  }

  getTasks(): TaskView[] {
    return Array.from(this.tasks.values());
  }

  getTask(taskId: string): TaskView | undefined {
    return this.tasks.get(taskId);
  }

  async processEvent(event: AnyNexusEvent): Promise<boolean> {
    switch (event.type) {
      case 'TaskCreated': {
        const { taskId, title, description, acceptanceCriteria, dependencies, phase, priority } = event.data;
        this.tasks.set(taskId, {
          taskId,
          title,
          description,
          acceptanceCriteria,
          status: 'proposed',
          priority: priority ?? 'medium',
          dependencies,
          phase,
          createdAt: event.ts,
          updatedAt: event.ts,
        });
        return true;
      }

      case 'TaskAssigned': {
        const { taskId, agentId } = event.data;
        const task = this.tasks.get(taskId);
        if (task) {
          task.assignedTo = agentId;
          task.updatedAt = event.ts;
          return true;
        }
        return false;
      }

      case 'TaskStatusChanged': {
        const { taskId, newStatus } = event.data;
        const task = this.tasks.get(taskId);
        if (task) {
          task.status = newStatus;
          task.updatedAt = event.ts;
          return true;
        }
        return false;
      }

      case 'TaskPriorityChanged': {
        const { taskId, newPriority } = event.data;
        const task = this.tasks.get(taskId);
        if (task) {
          task.priority = newPriority;
          task.updatedAt = event.ts;
          return true;
        }
        return false;
      }

      case 'TaskPaused': {
        const { taskId } = event.data;
        const task = this.tasks.get(taskId);
        if (task) {
          task.paused = true;
          task.updatedAt = event.ts;
          return true;
        }
        return false;
      }

      case 'TaskCanceled': {
        const { taskId } = event.data;
        const task = this.tasks.get(taskId);
        if (task) {
          task.status = 'canceled';
          task.updatedAt = event.ts;
          return true;
        }
        return false;
      }

      case 'TaskUpdated': {
        const { taskId, title, description, acceptanceCriteria } = event.data;
        const task = this.tasks.get(taskId);
        if (task) {
          if (title !== undefined) task.title = title;
          if (description !== undefined) task.description = description;
          if (acceptanceCriteria !== undefined) task.acceptanceCriteria = acceptanceCriteria;
          task.updatedAt = event.ts;
          return true;
        }
        return false;
      }

      case 'TaskDeleted': {
        const { taskId } = event.data;
        if (this.tasks.has(taskId)) {
          this.tasks.delete(taskId);
          return true;
        }
        return false;
      }

      default:
        return false;
    }
  }

  async save(): Promise<void> {
    const tasks = this.getTasks();
    await writeFile(this.filePath, JSON.stringify(tasks, null, 2));
  }

  async load(): Promise<void> {
    try {
      const content = await readFile(this.filePath, 'utf-8');
      const tasks: TaskView[] = JSON.parse(content);
      this.tasks.clear();
      for (const task of tasks) {
        this.tasks.set(task.taskId, task);
      }
    } catch {
      // File doesn't exist or is invalid, start fresh
      this.reset();
    }
  }

  reset(): void {
    this.tasks.clear();
  }
}
