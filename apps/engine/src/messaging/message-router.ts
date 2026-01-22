import type { MessageTarget, Actor } from '@nexus/shared';
import type { AgentManager } from '../agents/agent-manager.js';

export interface DeliveryResult {
  agentId: string;
  success: boolean;
  error?: string;
}

export interface MessageRouterOptions {
  getAgentManager: () => AgentManager | null;
}

/**
 * MessageRouter handles forwarding messages to agent terminals when targeted.
 *
 * When a message is posted with a target of 'agent', 'all', or 'channel',
 * this service delivers the message content to the agent's PTY as input.
 */
export class MessageRouter {
  private options: MessageRouterOptions;

  constructor(options: MessageRouterOptions) {
    this.options = options;
  }

  /**
   * Route a message to the appropriate agent(s) based on the target.
   *
   * @param content - The message content to deliver
   * @param target - The message target (agent, all, human, channel)
   * @param sender - The actor who sent the message
   * @returns Array of delivery results for each targeted agent
   */
  async routeMessage(
    content: string,
    target: MessageTarget | undefined,
    sender: Actor
  ): Promise<DeliveryResult[]> {
    // No target or human targets don't get routed to agents
    if (!target || target.kind === 'human') {
      return [];
    }

    const agentManager = this.options.getAgentManager();
    if (!agentManager) {
      return [];
    }

    const results: DeliveryResult[] = [];

    if (target.kind === 'agent' && target.ids) {
      // Send to specific agent(s)
      for (const agentId of target.ids) {
        const result = await this.deliverToAgent(
          agentManager,
          agentId,
          content,
          sender
        );
        results.push(result);
      }
    } else if (target.kind === 'all' || target.kind === 'channel') {
      // Send to all running agents
      // Channel messages are broadcast to all agents for coordination
      const allAgents = agentManager.getAllAgents();
      for (const agent of allAgents) {
        const result = await this.deliverToAgent(
          agentManager,
          agent.agentId,
          content,
          sender
        );
        results.push(result);
      }
    }

    return results;
  }

  /**
   * Deliver a message to a specific agent's terminal.
   *
   * Uses a two-step submission strategy that works with CLIs like Claude Code:
   * 1. Send the message text (without Enter)
   * 2. Send Enter key after 50ms delay
   *
   * This matches the frontend RightSidebar.tsx approach for reliable submission.
   */
  private async deliverToAgent(
    agentManager: AgentManager,
    agentId: string,
    content: string,
    _sender: Actor
  ): Promise<DeliveryResult> {
    if (!agentManager.hasAgent(agentId)) {
      return {
        agentId,
        success: false,
        error: `Agent ${agentId} not found or not running`,
      };
    }

    try {
      // Two-step submission strategy (matches frontend RightSidebar.tsx)
      // Step 1: Send the message text (without Enter)
      await agentManager.writeInput(agentId, content);

      // Step 2: Send Enter key after 50ms delay
      await new Promise((resolve) => setTimeout(resolve, 50));
      await agentManager.writeInput(agentId, '\r');

      return { agentId, success: true };
    } catch (error) {
      return {
        agentId,
        success: false,
        error: String(error),
      };
    }
  }
}
