import { z } from 'zod';

// Actor types
export const ActorKindSchema = z.enum(['human', 'agent', 'system']);
export type ActorKind = z.infer<typeof ActorKindSchema>;

export const ActorSchema = z.object({
  kind: ActorKindSchema,
  id: z.string(),
});
export type Actor = z.infer<typeof ActorSchema>;

// Task status
export const TaskStatusSchema = z.enum([
  'proposed',
  'ready',
  'in_progress',
  'verify',
  'done',
  'paused',
  'canceled',
]);
export type TaskStatus = z.infer<typeof TaskStatusSchema>;

// Task priority
export const TaskPrioritySchema = z.enum(['low', 'medium', 'high', 'urgent']);
export type TaskPriority = z.infer<typeof TaskPrioritySchema>;

// Base event structure
export const BaseEventSchema = z.object({
  seq: z.number().int().positive(),
  ts: z.string().datetime(),
  runId: z.string(),
  actor: ActorSchema,
});

// Run Events
export const RunStartedDataSchema = z.object({
  config: z.record(z.unknown()).optional(),
  resumedFrom: z.number().optional(),
});
export type RunStartedData = z.infer<typeof RunStartedDataSchema>;

export const RunStoppedDataSchema = z.object({
  reason: z.enum(['manual', 'error', 'completed']),
  error: z.string().optional(),
});
export type RunStoppedData = z.infer<typeof RunStoppedDataSchema>;

// Task Events
export const TaskCreatedDataSchema = z.object({
  taskId: z.string(),
  title: z.string(),
  description: z.string().optional(),
  acceptanceCriteria: z.array(z.string()).optional(),
  dependencies: z.array(z.string()).optional(),
  phase: z.string().optional(),
  priority: TaskPrioritySchema.optional(),
});
export type TaskCreatedData = z.infer<typeof TaskCreatedDataSchema>;

export const TaskPriorityChangedDataSchema = z.object({
  taskId: z.string(),
  previousPriority: TaskPrioritySchema.optional(),
  newPriority: TaskPrioritySchema,
});
export type TaskPriorityChangedData = z.infer<typeof TaskPriorityChangedDataSchema>;

export const TaskAssignedDataSchema = z.object({
  taskId: z.string(),
  agentId: z.string(),
});
export type TaskAssignedData = z.infer<typeof TaskAssignedDataSchema>;

export const TaskStatusChangedDataSchema = z.object({
  taskId: z.string(),
  previousStatus: TaskStatusSchema,
  newStatus: TaskStatusSchema,
  reason: z.string().optional(),
});
export type TaskStatusChangedData = z.infer<typeof TaskStatusChangedDataSchema>;

export const TaskPausedDataSchema = z.object({
  taskId: z.string(),
  reason: z.string().optional(),
});
export type TaskPausedData = z.infer<typeof TaskPausedDataSchema>;

export const TaskCanceledDataSchema = z.object({
  taskId: z.string(),
  reason: z.string().optional(),
});
export type TaskCanceledData = z.infer<typeof TaskCanceledDataSchema>;

export const TaskUpdatedDataSchema = z.object({
  taskId: z.string(),
  title: z.string().optional(),
  description: z.string().optional(),
  acceptanceCriteria: z.array(z.string()).optional(),
});
export type TaskUpdatedData = z.infer<typeof TaskUpdatedDataSchema>;

export const TaskDeletedDataSchema = z.object({
  taskId: z.string(),
  reason: z.string().optional(),
});
export type TaskDeletedData = z.infer<typeof TaskDeletedDataSchema>;

// Message Events
export const MessageTargetSchema = z.object({
  kind: z.enum(['agent', 'all', 'human', 'channel']),
  ids: z.array(z.string()).optional(),
  channel: z.string().optional(),
});
export type MessageTarget = z.infer<typeof MessageTargetSchema>;

export const MessagePostedDataSchema = z.object({
  messageId: z.string(),
  content: z.string(),
  target: MessageTargetSchema.optional(),
  replyTo: z.string().optional(),
});
export type MessagePostedData = z.infer<typeof MessagePostedDataSchema>;

export const HumanMessagePostedDataSchema = MessagePostedDataSchema;
export type HumanMessagePostedData = z.infer<typeof HumanMessagePostedDataSchema>;

// Agent Events
export const AgentSpawnedDataSchema = z.object({
  agentId: z.string(),
  agentType: z.string(),
  taskId: z.string().optional(),
  workspacePath: z.string().optional(),
  pid: z.number().optional(),
});
export type AgentSpawnedData = z.infer<typeof AgentSpawnedDataSchema>;

export const AgentTerminatedDataSchema = z.object({
  agentId: z.string(),
  reason: z.enum(['completed', 'error', 'manual', 'timeout']),
  exitCode: z.number().optional(),
  error: z.string().optional(),
});
export type AgentTerminatedData = z.infer<typeof AgentTerminatedDataSchema>;

export const AgentHeartbeatDataSchema = z.object({
  agentId: z.string(),
  status: z.enum(['idle', 'running', 'error']),
  currentTask: z.string().optional(),
});
export type AgentHeartbeatData = z.infer<typeof AgentHeartbeatDataSchema>;

// Checkpoint Events
export const CheckpointCreatedDataSchema = z.object({
  checkpointId: z.string(),
  commitHash: z.string(),
  reason: z.enum(['manual', 'task_complete', 'green', 'time_based']),
  eventOffset: z.number(),
  description: z.string().optional(),
});
export type CheckpointCreatedData = z.infer<typeof CheckpointCreatedDataSchema>;

// Verification Events
export const VerificationStartedDataSchema = z.object({
  verificationId: z.string(),
  taskId: z.string().optional(),
  branch: z.string(),
  commands: z.array(z.string()),
});
export type VerificationStartedData = z.infer<typeof VerificationStartedDataSchema>;

export const VerificationFinishedDataSchema = z.object({
  verificationId: z.string(),
  passed: z.boolean(),
  summary: z.string().optional(),
  artifactPath: z.string().optional(),
});
export type VerificationFinishedData = z.infer<typeof VerificationFinishedDataSchema>;

// Policy Events
export const PolicyDeniedDataSchema = z.object({
  agentId: z.string(),
  action: z.string(),
  resource: z.string(),
  rule: z.string(),
  details: z.string().optional(),
});
export type PolicyDeniedData = z.infer<typeof PolicyDeniedDataSchema>;

// Lease Events
export const LeaseScope = z.object({
  kind: z.enum(['port', 'file', 'resource']),
  value: z.union([z.string(), z.number()]),
});
export type LeaseScopeType = z.infer<typeof LeaseScope>;

export const LeaseAcquiredDataSchema = z.object({
  leaseId: z.string(),
  scope: LeaseScope,
  agentId: z.string(),
  taskId: z.string().optional(),
  expiresAt: z.string().datetime(),
});
export type LeaseAcquiredData = z.infer<typeof LeaseAcquiredDataSchema>;

export const LeaseReclaimedDataSchema = z.object({
  leaseId: z.string(),
  reason: z.enum(['expired', 'manual', 'agent_terminated']),
});
export type LeaseReclaimedData = z.infer<typeof LeaseReclaimedDataSchema>;

// Integration Events
export const IntegrationStartedDataSchema = z.object({
  integrationId: z.string(),
  taskId: z.string(),
  sourceBranch: z.string(),
  targetBranch: z.string(),
});
export type IntegrationStartedData = z.infer<typeof IntegrationStartedDataSchema>;

export const IntegrationCompletedDataSchema = z.object({
  integrationId: z.string(),
  commitHash: z.string(),
});
export type IntegrationCompletedData = z.infer<typeof IntegrationCompletedDataSchema>;

export const IntegrationBlockedDataSchema = z.object({
  integrationId: z.string(),
  reason: z.string(),
  conflicts: z.array(z.string()).optional(),
  recommendedAction: z.string().optional(),
});
export type IntegrationBlockedData = z.infer<typeof IntegrationBlockedDataSchema>;

// Plan Events
export const PlanProposedDataSchema = z.object({
  planId: z.string(),
  tasks: z.array(z.object({
    taskId: z.string(),
    title: z.string(),
    dependencies: z.array(z.string()).optional(),
  })),
  phases: z.array(z.string()).optional(),
});
export type PlanProposedData = z.infer<typeof PlanProposedDataSchema>;

export const PlanAcceptedDataSchema = z.object({
  planId: z.string(),
});
export type PlanAcceptedData = z.infer<typeof PlanAcceptedDataSchema>;

export const PhaseAdvancedDataSchema = z.object({
  planId: z.string(),
  previousPhase: z.string().optional(),
  newPhase: z.string(),
  reason: z.string().optional(),
});
export type PhaseAdvancedData = z.infer<typeof PhaseAdvancedDataSchema>;

// WIP Events
export const WipLimitExceededDataSchema = z.object({
  phase: z.string(),
  limit: z.number(),
  currentCount: z.number(),
  blockedTaskId: z.string(),
});
export type WipLimitExceededData = z.infer<typeof WipLimitExceededDataSchema>;

// Knowledge Events
export const KnowledgeTypeSchema = z.enum(['section', 'page']);
export type KnowledgeType = z.infer<typeof KnowledgeTypeSchema>;

export const KnowledgeUpdatedDataSchema = z.object({
  entryId: z.string(),
  title: z.string(),
  content: z.string(),
  tags: z.array(z.string()).optional(),
});
export type KnowledgeUpdatedData = z.infer<typeof KnowledgeUpdatedDataSchema>;

export const KnowledgeCreatedDataSchema = z.object({
  entryId: z.string(),
  title: z.string(),
  type: KnowledgeTypeSchema,
  parentId: z.string().optional(),
  order: z.number(),
  icon: z.string().optional(),
  content: z.string().optional(),
  tags: z.array(z.string()).optional(),
});
export type KnowledgeCreatedData = z.infer<typeof KnowledgeCreatedDataSchema>;

export const KnowledgeDeletedDataSchema = z.object({
  entryId: z.string(),
});
export type KnowledgeDeletedData = z.infer<typeof KnowledgeDeletedDataSchema>;

export const KnowledgeMovedDataSchema = z.object({
  entryId: z.string(),
  newParentId: z.string().optional(),
  newOrder: z.number(),
});
export type KnowledgeMovedData = z.infer<typeof KnowledgeMovedDataSchema>;

// Human Intervention Events
export const HumanInterventionRecordedDataSchema = z.object({
  taskId: z.string().optional(),
  agentId: z.string().optional(),
  description: z.string(),
  action: z.string(),
});
export type HumanInterventionRecordedData = z.infer<typeof HumanInterventionRecordedDataSchema>;

// Planner Events
export const PlannerTypeSchema = z.enum(['claude-code', 'codex', 'opencode']);
export type PlannerType = z.infer<typeof PlannerTypeSchema>;

export const PlannerSpawnedDataSchema = z.object({
  plannerId: z.string(),
  plannerType: PlannerTypeSchema,
  workspacePath: z.string().optional(),
  pid: z.number().optional(),
});
export type PlannerSpawnedData = z.infer<typeof PlannerSpawnedDataSchema>;

export const PlannerTerminatedDataSchema = z.object({
  plannerId: z.string(),
  reason: z.enum(['completed', 'error', 'manual', 'timeout']),
  exitCode: z.number().optional(),
  error: z.string().optional(),
});
export type PlannerTerminatedData = z.infer<typeof PlannerTerminatedDataSchema>;

// File Change Events - Track file modifications
export const FileOperationSchema = z.enum(['create', 'modify', 'delete', 'rename']);
export type FileOperation = z.infer<typeof FileOperationSchema>;

export const FileChangedDataSchema = z.object({
  fileId: z.string(),
  path: z.string(),
  operation: FileOperationSchema,
  previousPath: z.string().optional(),
  agentId: z.string().optional(),
  taskId: z.string().optional(),
  contentHash: z.string().optional(),
  diffSummary: z.object({
    linesAdded: z.number(),
    linesRemoved: z.number(),
  }).optional(),
});
export type FileChangedData = z.infer<typeof FileChangedDataSchema>;

// Tool Invoked Events - Track tool/command execution
export const ToolTypeSchema = z.enum([
  'bash',
  'read',
  'write',
  'edit',
  'search',
  'git',
  'test',
  'lint',
  'format',
]);
export type ToolType = z.infer<typeof ToolTypeSchema>;

export const ToolInvocationStatusSchema = z.enum(['started', 'completed', 'failed']);
export type ToolInvocationStatus = z.infer<typeof ToolInvocationStatusSchema>;

export const ToolInvokedDataSchema = z.object({
  invocationId: z.string(),
  toolType: ToolTypeSchema,
  toolName: z.string(),
  agentId: z.string().optional(),
  taskId: z.string().optional(),
  status: ToolInvocationStatusSchema,
  durationMs: z.number().optional(),
  input: z.string().optional(),
  output: z.string().optional(),
  error: z.string().optional(),
});
export type ToolInvokedData = z.infer<typeof ToolInvokedDataSchema>;

// Timeline Marker Events - User annotations
export const MarkerTypeSchema = z.enum(['milestone', 'error', 'decision', 'rollback', 'custom']);
export type MarkerType = z.infer<typeof MarkerTypeSchema>;

export const TimelineMarkerDataSchema = z.object({
  markerId: z.string(),
  label: z.string(),
  markerType: MarkerTypeSchema,
  color: z.string().optional(),
  linkedEventSeq: z.number().optional(),
  description: z.string().optional(),
});
export type TimelineMarkerData = z.infer<typeof TimelineMarkerDataSchema>;

// Event type discriminated union
export const EventTypeSchema = z.enum([
  'RunStarted',
  'RunStopped',
  'TaskCreated',
  'TaskAssigned',
  'TaskStatusChanged',
  'TaskPriorityChanged',
  'TaskPaused',
  'TaskCanceled',
  'TaskUpdated',
  'TaskDeleted',
  'MessagePosted',
  'HumanMessagePosted',
  'AgentSpawned',
  'AgentTerminated',
  'AgentHeartbeat',
  'CheckpointCreated',
  'VerificationStarted',
  'VerificationFinished',
  'PolicyDenied',
  'LeaseAcquired',
  'LeaseReclaimed',
  'IntegrationStarted',
  'IntegrationCompleted',
  'IntegrationBlocked',
  'PlanProposed',
  'PlanAccepted',
  'PhaseAdvanced',
  'WipLimitExceeded',
  'KnowledgeUpdated',
  'KnowledgeCreated',
  'KnowledgeDeleted',
  'KnowledgeMoved',
  'HumanInterventionRecorded',
  'PlannerSpawned',
  'PlannerTerminated',
  'FileChanged',
  'ToolInvoked',
  'TimelineMarker',
]);
export type EventType = z.infer<typeof EventTypeSchema>;

// Full event types
export interface NexusEvent<T extends EventType = EventType, D = unknown> {
  seq: number;
  ts: string;
  type: T;
  runId: string;
  actor: Actor;
  data: D;
}

// Specific event types
export type RunStartedEvent = NexusEvent<'RunStarted', RunStartedData>;
export type RunStoppedEvent = NexusEvent<'RunStopped', RunStoppedData>;
export type TaskCreatedEvent = NexusEvent<'TaskCreated', TaskCreatedData>;
export type TaskAssignedEvent = NexusEvent<'TaskAssigned', TaskAssignedData>;
export type TaskStatusChangedEvent = NexusEvent<'TaskStatusChanged', TaskStatusChangedData>;
export type TaskPriorityChangedEvent = NexusEvent<'TaskPriorityChanged', TaskPriorityChangedData>;
export type TaskPausedEvent = NexusEvent<'TaskPaused', TaskPausedData>;
export type TaskCanceledEvent = NexusEvent<'TaskCanceled', TaskCanceledData>;
export type TaskUpdatedEvent = NexusEvent<'TaskUpdated', TaskUpdatedData>;
export type TaskDeletedEvent = NexusEvent<'TaskDeleted', TaskDeletedData>;
export type MessagePostedEvent = NexusEvent<'MessagePosted', MessagePostedData>;
export type HumanMessagePostedEvent = NexusEvent<'HumanMessagePosted', HumanMessagePostedData>;
export type AgentSpawnedEvent = NexusEvent<'AgentSpawned', AgentSpawnedData>;
export type AgentTerminatedEvent = NexusEvent<'AgentTerminated', AgentTerminatedData>;
export type AgentHeartbeatEvent = NexusEvent<'AgentHeartbeat', AgentHeartbeatData>;
export type CheckpointCreatedEvent = NexusEvent<'CheckpointCreated', CheckpointCreatedData>;
export type VerificationStartedEvent = NexusEvent<'VerificationStarted', VerificationStartedData>;
export type VerificationFinishedEvent = NexusEvent<'VerificationFinished', VerificationFinishedData>;
export type PolicyDeniedEvent = NexusEvent<'PolicyDenied', PolicyDeniedData>;
export type LeaseAcquiredEvent = NexusEvent<'LeaseAcquired', LeaseAcquiredData>;
export type LeaseReclaimedEvent = NexusEvent<'LeaseReclaimed', LeaseReclaimedData>;
export type IntegrationStartedEvent = NexusEvent<'IntegrationStarted', IntegrationStartedData>;
export type IntegrationCompletedEvent = NexusEvent<'IntegrationCompleted', IntegrationCompletedData>;
export type IntegrationBlockedEvent = NexusEvent<'IntegrationBlocked', IntegrationBlockedData>;
export type PlanProposedEvent = NexusEvent<'PlanProposed', PlanProposedData>;
export type PlanAcceptedEvent = NexusEvent<'PlanAccepted', PlanAcceptedData>;
export type PhaseAdvancedEvent = NexusEvent<'PhaseAdvanced', PhaseAdvancedData>;
export type WipLimitExceededEvent = NexusEvent<'WipLimitExceeded', WipLimitExceededData>;
export type KnowledgeUpdatedEvent = NexusEvent<'KnowledgeUpdated', KnowledgeUpdatedData>;
export type KnowledgeCreatedEvent = NexusEvent<'KnowledgeCreated', KnowledgeCreatedData>;
export type KnowledgeDeletedEvent = NexusEvent<'KnowledgeDeleted', KnowledgeDeletedData>;
export type KnowledgeMovedEvent = NexusEvent<'KnowledgeMoved', KnowledgeMovedData>;
export type HumanInterventionRecordedEvent = NexusEvent<'HumanInterventionRecorded', HumanInterventionRecordedData>;
export type PlannerSpawnedEvent = NexusEvent<'PlannerSpawned', PlannerSpawnedData>;
export type PlannerTerminatedEvent = NexusEvent<'PlannerTerminated', PlannerTerminatedData>;
export type FileChangedEvent = NexusEvent<'FileChanged', FileChangedData>;
export type ToolInvokedEvent = NexusEvent<'ToolInvoked', ToolInvokedData>;
export type TimelineMarkerEvent = NexusEvent<'TimelineMarker', TimelineMarkerData>;

// Union of all events
export type AnyNexusEvent =
  | RunStartedEvent
  | RunStoppedEvent
  | TaskCreatedEvent
  | TaskAssignedEvent
  | TaskStatusChangedEvent
  | TaskPriorityChangedEvent
  | TaskPausedEvent
  | TaskCanceledEvent
  | TaskUpdatedEvent
  | TaskDeletedEvent
  | MessagePostedEvent
  | HumanMessagePostedEvent
  | AgentSpawnedEvent
  | AgentTerminatedEvent
  | AgentHeartbeatEvent
  | CheckpointCreatedEvent
  | VerificationStartedEvent
  | VerificationFinishedEvent
  | PolicyDeniedEvent
  | LeaseAcquiredEvent
  | LeaseReclaimedEvent
  | IntegrationStartedEvent
  | IntegrationCompletedEvent
  | IntegrationBlockedEvent
  | PlanProposedEvent
  | PlanAcceptedEvent
  | PhaseAdvancedEvent
  | WipLimitExceededEvent
  | KnowledgeUpdatedEvent
  | KnowledgeCreatedEvent
  | KnowledgeDeletedEvent
  | KnowledgeMovedEvent
  | HumanInterventionRecordedEvent
  | PlannerSpawnedEvent
  | PlannerTerminatedEvent
  | FileChangedEvent
  | ToolInvokedEvent
  | TimelineMarkerEvent;
