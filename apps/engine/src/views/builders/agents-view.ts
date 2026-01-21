import { writeFile, readFile } from 'fs/promises';
import type { AnyNexusEvent, AgentView } from '@nexus/shared';
import { ViewBuilder } from '../view-builder.js';

export class AgentsViewBuilder extends ViewBuilder {
  private agents: Map<string, AgentView> = new Map();

  get fileName(): string {
    return 'agents.json';
  }

  getAgents(): AgentView[] {
    return Array.from(this.agents.values());
  }

  getAgent(agentId: string): AgentView | undefined {
    return this.agents.get(agentId);
  }

  async processEvent(event: AnyNexusEvent): Promise<boolean> {
    switch (event.type) {
      case 'AgentSpawned': {
        const { agentId, agentType, taskId, workspacePath } = event.data;
        this.agents.set(agentId, {
          agentId,
          name: agentId,
          type: agentType,
          status: 'running',
          currentTask: taskId,
          workspacePath,
          lastHeartbeat: event.ts,
        });
        return true;
      }

      case 'AgentTerminated': {
        const { agentId } = event.data;
        // Remove terminated agents entirely - they no longer exist
        if (this.agents.has(agentId)) {
          this.agents.delete(agentId);
          return true;
        }
        return false;
      }

      case 'AgentHeartbeat': {
        const { agentId, status, currentTask } = event.data;
        const agent = this.agents.get(agentId);
        if (agent) {
          agent.status = status;
          agent.currentTask = currentTask;
          agent.lastHeartbeat = event.ts;
          return true;
        }
        return false;
      }

      case 'TaskAssigned': {
        const { agentId, taskId } = event.data;
        const agent = this.agents.get(agentId);
        if (agent) {
          agent.currentTask = taskId;
          return true;
        }
        return false;
      }

      default:
        return false;
    }
  }

  async save(): Promise<void> {
    const agents = this.getAgents();
    await writeFile(this.filePath, JSON.stringify(agents, null, 2));
  }

  async load(): Promise<void> {
    try {
      const content = await readFile(this.filePath, 'utf-8');
      const agents: AgentView[] = JSON.parse(content);
      this.agents.clear();
      for (const agent of agents) {
        this.agents.set(agent.agentId, agent);
      }
    } catch {
      this.reset();
    }
  }

  reset(): void {
    this.agents.clear();
  }
}
