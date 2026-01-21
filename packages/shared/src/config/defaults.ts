import type {
  NexusConfig,
  FleetConfig,
  UIConfig,
  PolicyConfig,
  PlannerConfig,
} from './types.js';

export const DEFAULT_NEXUS_CONFIG: NexusConfig = {
  version: '1.0.0',
  run: {
    autoResume: true,
    checkpointOnTaskComplete: true,
    timeBasedCheckpoint: false,
    timeBasedCheckpointIntervalMinutes: 15,
  },
  branches: {
    integration: 'nexus/integration',
    agentPrefix: 'nexus/agent',
  },
  engine: {
    port: 47800,
    host: '127.0.0.1',
  },
  wipLimits: {
    enabled: true,
    byPhase: {
      in_progress: 3,
    },
    byStatus: {},
    global: undefined,
  },
};

export const DEFAULT_FLEET_CONFIG: FleetConfig = {
  agents: [
    {
      id: 'PlanningAgent',
      name: 'Planning Agent',
      type: 'planner',
      command: 'claude',
      args: [],
      capabilities: ['planning', 'task-creation', 'coordination'],
      description: 'Produces and updates the Plan DAG, assigns tasks',
    },
    {
      id: 'CodeWorker',
      name: 'Code Worker',
      type: 'worker',
      command: 'claude',
      args: [],
      capabilities: ['coding', 'debugging', 'testing'],
      description: 'Implements tasks in isolated worktrees',
    },
    {
      id: 'Verifier',
      name: 'Verifier Agent',
      type: 'verifier',
      command: 'pnpm',
      args: ['test'],
      capabilities: ['testing', 'linting', 'verification'],
      description: 'Runs tests and verifies code quality',
    },
  ],
  defaults: {
    workerCommand: 'claude',
    verifierCommand: 'pnpm test',
  },
};

export const DEFAULT_UI_CONFIG: UIConfig = {
  defaultFocusMode: 'execute',
  focusModes: {
    plan: {
      name: 'Plan',
      centerPanel: 'map',
      leftPanelCollapsed: false,
      rightPanelCollapsed: false,
      bottomPanelExpanded: false,
      emphasis: ['tasks', 'plan'],
    },
    execute: {
      name: 'Execute',
      centerPanel: 'workspace',
      leftPanelCollapsed: false,
      rightPanelCollapsed: false,
      bottomPanelExpanded: false,
      emphasis: ['agents', 'tasks'],
    },
    debug: {
      name: 'Debug',
      centerPanel: 'workspace',
      leftPanelCollapsed: true,
      rightPanelCollapsed: true,
      bottomPanelExpanded: true,
      emphasis: ['timeline', 'diffs'],
    },
  },
  atAllThreshold: 2,
  layout: {
    leftPanelWidth: 250,
    rightPanelWidth: 350,
    bottomPanelHeight: 150,
  },
};

export const DEFAULT_POLICY_CONFIG: PolicyConfig = {
  secrets: {
    redactPatterns: [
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
    ],
    blockCheckpointOnSecret: true,
  },
  agents: {},
  defaultAgentPolicy: {
    allowPaths: ['**/*'],
    denyPaths: ['.nexus/**', '.env', '.env.*'],
    allowCommands: ['*'],
    denyCommands: [],
    network: {
      mode: 'prompt',
    },
  },
};

export const DEFAULT_PLANNER_CONFIG: PlannerConfig = {
  defaultType: 'claude-code',
  autoStart: false,
};

export const SCHEMA_VERSION = '1.0.0';
