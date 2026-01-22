import { z } from 'zod';
import {
  BaseEventSchema,
  EventTypeSchema,
  RunStartedDataSchema,
  RunStoppedDataSchema,
  TaskCreatedDataSchema,
  TaskAssignedDataSchema,
  TaskStatusChangedDataSchema,
  TaskPriorityChangedDataSchema,
  TaskPausedDataSchema,
  TaskCanceledDataSchema,
  TaskUpdatedDataSchema,
  TaskDeletedDataSchema,
  MessagePostedDataSchema,
  AgentSpawnedDataSchema,
  AgentTerminatedDataSchema,
  AgentHeartbeatDataSchema,
  CheckpointCreatedDataSchema,
  VerificationStartedDataSchema,
  VerificationFinishedDataSchema,
  PolicyDeniedDataSchema,
  LeaseAcquiredDataSchema,
  LeaseReclaimedDataSchema,
  IntegrationStartedDataSchema,
  IntegrationCompletedDataSchema,
  IntegrationBlockedDataSchema,
  PlanProposedDataSchema,
  PlanAcceptedDataSchema,
  PhaseAdvancedDataSchema,
  WipLimitExceededDataSchema,
  KnowledgeCreatedDataSchema,
  KnowledgeUpdatedDataSchema,
  KnowledgeDeletedDataSchema,
  KnowledgeMovedDataSchema,
  HumanInterventionRecordedDataSchema,
  PlannerSpawnedDataSchema,
  PlannerTerminatedDataSchema,
  FileChangedDataSchema,
  ToolInvokedDataSchema,
  TimelineMarkerDataSchema,
  type AnyNexusEvent,
  type EventType,
} from './types.js';

// Map event types to their data schemas
const eventDataSchemas: Record<EventType, z.ZodSchema> = {
  RunStarted: RunStartedDataSchema,
  RunStopped: RunStoppedDataSchema,
  TaskCreated: TaskCreatedDataSchema,
  TaskAssigned: TaskAssignedDataSchema,
  TaskStatusChanged: TaskStatusChangedDataSchema,
  TaskPriorityChanged: TaskPriorityChangedDataSchema,
  TaskPaused: TaskPausedDataSchema,
  TaskCanceled: TaskCanceledDataSchema,
  TaskUpdated: TaskUpdatedDataSchema,
  TaskDeleted: TaskDeletedDataSchema,
  MessagePosted: MessagePostedDataSchema,
  HumanMessagePosted: MessagePostedDataSchema,
  AgentSpawned: AgentSpawnedDataSchema,
  AgentTerminated: AgentTerminatedDataSchema,
  AgentHeartbeat: AgentHeartbeatDataSchema,
  CheckpointCreated: CheckpointCreatedDataSchema,
  VerificationStarted: VerificationStartedDataSchema,
  VerificationFinished: VerificationFinishedDataSchema,
  PolicyDenied: PolicyDeniedDataSchema,
  LeaseAcquired: LeaseAcquiredDataSchema,
  LeaseReclaimed: LeaseReclaimedDataSchema,
  IntegrationStarted: IntegrationStartedDataSchema,
  IntegrationCompleted: IntegrationCompletedDataSchema,
  IntegrationBlocked: IntegrationBlockedDataSchema,
  PlanProposed: PlanProposedDataSchema,
  PlanAccepted: PlanAcceptedDataSchema,
  PhaseAdvanced: PhaseAdvancedDataSchema,
  WipLimitExceeded: WipLimitExceededDataSchema,
  KnowledgeCreated: KnowledgeCreatedDataSchema,
  KnowledgeUpdated: KnowledgeUpdatedDataSchema,
  KnowledgeDeleted: KnowledgeDeletedDataSchema,
  KnowledgeMoved: KnowledgeMovedDataSchema,
  HumanInterventionRecorded: HumanInterventionRecordedDataSchema,
  PlannerSpawned: PlannerSpawnedDataSchema,
  PlannerTerminated: PlannerTerminatedDataSchema,
  FileChanged: FileChangedDataSchema,
  ToolInvoked: ToolInvokedDataSchema,
  TimelineMarker: TimelineMarkerDataSchema,
};

// Full event schema with dynamic data validation
export const NexusEventSchema = BaseEventSchema.extend({
  type: EventTypeSchema,
  data: z.unknown(),
}).refine(
  (event) => {
    const dataSchema = eventDataSchemas[event.type as EventType];
    if (!dataSchema) return false;
    const result = dataSchema.safeParse(event.data);
    return result.success;
  },
  {
    message: 'Event data does not match schema for event type',
  }
);

export function validateEvent(event: unknown): event is AnyNexusEvent {
  const result = NexusEventSchema.safeParse(event);
  return result.success;
}

export function parseEvent(event: unknown): AnyNexusEvent {
  const result = NexusEventSchema.safeParse(event);
  if (!result.success) {
    throw new Error(`Invalid event: ${result.error.message}`);
  }
  return event as AnyNexusEvent;
}

export function validateEventData<T extends EventType>(
  type: T,
  data: unknown
): boolean {
  const schema = eventDataSchemas[type];
  if (!schema) return false;
  return schema.safeParse(data).success;
}
