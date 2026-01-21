import { writeFile, readFile } from 'fs/promises';
import type { AnyNexusEvent, PlanView, PlanNode, TaskStatus } from '@nexus/shared';
import { ViewBuilder } from '../view-builder.js';

export class PlanViewBuilder extends ViewBuilder {
  private plan: PlanView | null = null;
  private taskStatuses: Map<string, TaskStatus> = new Map();

  get fileName(): string {
    return 'plan.json';
  }

  getPlan(): PlanView | null {
    return this.plan;
  }

  async processEvent(event: AnyNexusEvent): Promise<boolean> {
    switch (event.type) {
      case 'PlanProposed': {
        const { planId, tasks, phases } = event.data;
        this.plan = {
          planId,
          nodes: tasks.map((t) => ({
            taskId: t.taskId,
            title: t.title,
            status: this.taskStatuses.get(t.taskId) || 'proposed',
            dependencies: t.dependencies || [],
          })),
          phases: phases || [],
          currentPhase: phases?.[0],
        };
        return true;
      }

      case 'PlanAccepted': {
        // Plan is already stored, no changes needed
        return false;
      }

      case 'PhaseAdvanced': {
        if (this.plan) {
          const { newPhase } = event.data;
          this.plan.currentPhase = newPhase;
          return true;
        }
        return false;
      }

      case 'TaskCreated': {
        const { taskId, title, dependencies } = event.data;
        this.taskStatuses.set(taskId, 'proposed');

        // Add to plan if it exists
        if (this.plan) {
          const exists = this.plan.nodes.find((n) => n.taskId === taskId);
          if (!exists) {
            this.plan.nodes.push({
              taskId,
              title,
              status: 'proposed',
              dependencies: dependencies || [],
            });
            return true;
          }
        }
        return false;
      }

      case 'TaskStatusChanged': {
        const { taskId, newStatus } = event.data;
        this.taskStatuses.set(taskId, newStatus);

        if (this.plan) {
          const node = this.plan.nodes.find((n) => n.taskId === taskId);
          if (node) {
            node.status = newStatus;
            return true;
          }
        }
        return false;
      }

      case 'TaskPaused': {
        const { taskId } = event.data;
        this.taskStatuses.set(taskId, 'paused');

        if (this.plan) {
          const node = this.plan.nodes.find((n) => n.taskId === taskId);
          if (node) {
            node.status = 'paused';
            return true;
          }
        }
        return false;
      }

      case 'TaskCanceled': {
        const { taskId } = event.data;
        this.taskStatuses.set(taskId, 'canceled');

        if (this.plan) {
          const node = this.plan.nodes.find((n) => n.taskId === taskId);
          if (node) {
            node.status = 'canceled';
            return true;
          }
        }
        return false;
      }

      default:
        return false;
    }
  }

  async save(): Promise<void> {
    await writeFile(this.filePath, JSON.stringify(this.plan, null, 2));
  }

  async load(): Promise<void> {
    try {
      const content = await readFile(this.filePath, 'utf-8');
      this.plan = JSON.parse(content);

      // Rebuild task statuses from plan
      if (this.plan) {
        for (const node of this.plan.nodes) {
          this.taskStatuses.set(node.taskId, node.status);
        }
      }
    } catch {
      this.reset();
    }
  }

  reset(): void {
    this.plan = null;
    this.taskStatuses.clear();
  }
}
