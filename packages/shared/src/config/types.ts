import { z } from 'zod';
import { PlannerTypeSchema } from '../events/types.js';

// Git mode type
export const GitModeSchema = z.enum(['native', 'shadow', 'none']);
export type GitMode = z.infer<typeof GitModeSchema>;

// Nexus configuration schema
export const NexusConfigSchema = z.object({
  version: z.string().default('1.0.0'),
  gitMode: GitModeSchema.optional(),
  run: z.object({
    autoResume: z.boolean().default(true),
    checkpointOnTaskComplete: z.boolean().default(true),
    timeBasedCheckpoint: z.boolean().default(false),
    timeBasedCheckpointIntervalMinutes: z.number().default(15),
  }).default({}),
  branches: z.object({
    integration: z.string().default('nexus/integration'),
    agentPrefix: z.string().default('nexus/agent'),
  }).default({}),
  engine: z.object({
    port: z.number().default(47800),
    host: z.string().default('127.0.0.1'),
  }).default({}),
  wipLimits: z.object({
    enabled: z.boolean().default(true),
    byPhase: z.record(z.number()).default({
      in_progress: 3,
    }),
    byStatus: z.record(z.number()).default({}),
    global: z.number().optional(),
  }).default({}),
});
export type NexusConfig = z.infer<typeof NexusConfigSchema>;

// Fleet configuration schema
export const AgentDefinitionSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(['planner', 'worker', 'verifier', 'resolver']),
  command: z.string(),
  args: z.array(z.string()).default([]),
  env: z.record(z.string()).optional(),
  capabilities: z.array(z.string()).optional(),
  description: z.string().optional(),
});
export type AgentDefinition = z.infer<typeof AgentDefinitionSchema>;

export const FleetConfigSchema = z.object({
  agents: z.array(AgentDefinitionSchema).default([]),
  defaults: z.object({
    workerCommand: z.string().default('claude'),
    verifierCommand: z.string().default('pnpm test'),
  }).default({}),
});
export type FleetConfig = z.infer<typeof FleetConfigSchema>;

// UI configuration schema
export const FocusModeConfigSchema = z.object({
  name: z.string(),
  centerPanel: z.enum(['map', 'workspace', 'timeline']),
  leftPanelCollapsed: z.boolean().default(false),
  rightPanelCollapsed: z.boolean().default(false),
  bottomPanelExpanded: z.boolean().default(false),
  emphasis: z.array(z.string()).default([]),
});
export type FocusModeConfig = z.infer<typeof FocusModeConfigSchema>;

export const UIConfigSchema = z.object({
  defaultFocusMode: z.enum(['plan', 'execute', 'debug']).default('execute'),
  focusModes: z.object({
    plan: FocusModeConfigSchema.default({
      name: 'Plan',
      centerPanel: 'map',
      leftPanelCollapsed: false,
      rightPanelCollapsed: false,
      bottomPanelExpanded: false,
      emphasis: ['tasks', 'plan'],
    }),
    execute: FocusModeConfigSchema.default({
      name: 'Execute',
      centerPanel: 'workspace',
      leftPanelCollapsed: false,
      rightPanelCollapsed: false,
      bottomPanelExpanded: false,
      emphasis: ['agents', 'tasks'],
    }),
    debug: FocusModeConfigSchema.default({
      name: 'Debug',
      centerPanel: 'workspace',
      leftPanelCollapsed: true,
      rightPanelCollapsed: true,
      bottomPanelExpanded: true,
      emphasis: ['timeline', 'diffs'],
    }),
  }).default({}),
  atAllThreshold: z.number().default(2),
  layout: z.object({
    leftPanelWidth: z.number().default(250),
    rightPanelWidth: z.number().default(350),
    bottomPanelHeight: z.number().default(150),
  }).default({}),
});
export type UIConfig = z.infer<typeof UIConfigSchema>;

// Policy configuration schema
export const AgentPolicySchema = z.object({
  allowPaths: z.array(z.string()).default(['**/*']),
  denyPaths: z.array(z.string()).default(['.nexus/**', '.env', '.env.*']),
  allowCommands: z.array(z.string()).default(['*']),
  denyCommands: z.array(z.string()).default([]),
  network: z.object({
    mode: z.enum(['allow', 'deny', 'prompt']).default('prompt'),
    allowedHosts: z.array(z.string()).optional(),
  }).default({}),
});
export type AgentPolicy = z.infer<typeof AgentPolicySchema>;

export const PolicyConfigSchema = z.object({
  secrets: z.object({
    redactPatterns: z.array(z.string()).default([
      'AWS_SECRET_ACCESS_KEY',
      'AWS_ACCESS_KEY_ID',
      'GITHUB_TOKEN',
      'OPENAI_API_KEY',
      'ANTHROPIC_API_KEY',
      'BEGIN PRIVATE KEY',
      'BEGIN RSA PRIVATE KEY',
      'password\\s*[:=]\\s*["\']?[^"\'\\s]+',
      'secret\\s*[:=]\\s*["\']?[^"\'\\s]+',
      'token\\s*[:=]\\s*["\']?[^"\'\\s]+',
      'api[_-]?key\\s*[:=]\\s*["\']?[^"\'\\s]+',
    ]),
    blockCheckpointOnSecret: z.boolean().default(true),
  }).default({}),
  agents: z.record(AgentPolicySchema).default({}),
  defaultAgentPolicy: AgentPolicySchema.default({}),
});
export type PolicyConfig = z.infer<typeof PolicyConfigSchema>;

// Planner configuration schema
// Note: PlannerType and PlannerTypeSchema are exported from events/types.ts
// to avoid duplicate exports
export const PlannerConfigSchema = z.object({
  defaultType: PlannerTypeSchema.default('claude-code'),
  autoStart: z.boolean().default(false),
});
export type PlannerConfig = z.infer<typeof PlannerConfigSchema>;

// Combined config type
export interface AllConfigs {
  nexus: NexusConfig;
  fleet: FleetConfig;
  ui: UIConfig;
  policy: PolicyConfig;
  planner?: PlannerConfig;
}
