import { minimatch } from 'minimatch';
import type { Engine } from '../engine.js';
import type { PolicyConfig } from '@nexus/shared';
import { createRedactor } from '@nexus/shared';

export interface PolicyCheckResult {
  allowed: boolean;
  reason?: string;
  rule?: string;
}

interface PolicyRule {
  allowPaths: string[];
  denyPaths: string[];
  allowCommands: string[];
  denyCommands: string[];
}

export class PolicyEnforcer {
  private engine: Engine;
  private config: PolicyConfig;
  private redactor: (text: string) => string;

  constructor(engine: Engine, config: PolicyConfig) {
    this.engine = engine;
    this.config = config;
    this.redactor = createRedactor(config.secrets?.redactPatterns || []);
  }

  updateConfig(config: PolicyConfig): void {
    this.config = config;
    this.redactor = createRedactor(config.secrets?.redactPatterns || []);
  }

  async checkPath(
    agentId: string,
    path: string,
    _operation: 'read' | 'write' | 'execute'
  ): Promise<PolicyCheckResult> {
    const agentRules = this.getAgentRules(agentId);

    // Check deny paths first
    for (const pattern of agentRules.denyPaths) {
      if (minimatch(path, pattern)) {
        const reason = `Path '${path}' denied by pattern '${pattern}'`;
        await this.emitDenied(agentId, 'path', reason, pattern);
        return { allowed: false, reason, rule: pattern };
      }
    }

    // Check allow paths if specified
    if (agentRules.allowPaths.length > 0) {
      const isAllowed = agentRules.allowPaths.some((pattern) =>
        minimatch(path, pattern)
      );
      if (!isAllowed) {
        const reason = `Path '${path}' not in allowed paths`;
        await this.emitDenied(agentId, 'path', reason, 'allowPaths');
        return { allowed: false, reason, rule: 'allowPaths' };
      }
    }

    return { allowed: true };
  }

  async checkCommand(
    agentId: string,
    command: string
  ): Promise<PolicyCheckResult> {
    const agentRules = this.getAgentRules(agentId);

    // Extract base command
    const baseCommand = command.split(/\s+/)[0];

    // Check deny commands
    for (const pattern of agentRules.denyCommands) {
      if (this.matchCommand(command, pattern) || this.matchCommand(baseCommand, pattern)) {
        const reason = `Command '${baseCommand}' denied by pattern '${pattern}'`;
        await this.emitDenied(agentId, 'command', reason, pattern);
        return { allowed: false, reason, rule: pattern };
      }
    }

    // Check allow commands if specified
    if (agentRules.allowCommands.length > 0) {
      const isAllowed = agentRules.allowCommands.some(
        (pattern) =>
          this.matchCommand(command, pattern) ||
          this.matchCommand(baseCommand, pattern)
      );
      if (!isAllowed) {
        const reason = `Command '${baseCommand}' not in allowed commands`;
        await this.emitDenied(agentId, 'command', reason, 'allowCommands');
        return { allowed: false, reason, rule: 'allowCommands' };
      }
    }

    return { allowed: true };
  }

  redactSecrets(text: string): string {
    return this.redactor(text);
  }

  containsSecrets(text: string): boolean {
    return this.redactor(text) !== text;
  }

  private getAgentRules(agentId: string): PolicyRule {
    // Look for agent-specific rules first
    const agentRules = this.config.agents?.[agentId];
    const defaultPolicy = this.config.defaultAgentPolicy;

    if (agentRules) {
      return {
        allowPaths: agentRules.allowPaths || defaultPolicy?.allowPaths || [],
        denyPaths: [
          ...(defaultPolicy?.denyPaths || []),
          ...(agentRules.denyPaths || []),
        ],
        allowCommands: agentRules.allowCommands || defaultPolicy?.allowCommands || [],
        denyCommands: [
          ...(defaultPolicy?.denyCommands || []),
          ...(agentRules.denyCommands || []),
        ],
      };
    }

    // Fall back to default policy
    return {
      allowPaths: defaultPolicy?.allowPaths || [],
      denyPaths: defaultPolicy?.denyPaths || [],
      allowCommands: defaultPolicy?.allowCommands || [],
      denyCommands: defaultPolicy?.denyCommands || [],
    };
  }

  private matchCommand(command: string, pattern: string): boolean {
    // Exact match
    if (command === pattern) return true;

    // Glob match
    if (minimatch(command, pattern)) return true;

    // Regex match (if pattern starts with ^)
    if (pattern.startsWith('^')) {
      try {
        const regex = new RegExp(pattern);
        return regex.test(command);
      } catch {
        return false;
      }
    }

    return false;
  }

  private async emitDenied(
    agentId: string,
    actionType: 'path' | 'command',
    reason: string,
    rule: string
  ): Promise<void> {
    await this.engine.appendEvent('PolicyDenied', { kind: 'system', id: 'policy-enforcer' }, {
      agentId,
      action: actionType,
      resource: reason,
      rule,
    });
  }
}
