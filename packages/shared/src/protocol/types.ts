import { z } from 'zod';
import type { AnyNexusEvent, PlannerType, TaskStatus, TaskPriority, KnowledgeType } from '../events/types.js';
import type { AllConfigs, UIConfig } from '../config/types.js';

// WebSocket message types
export const WsMessageTypeSchema = z.enum([
  'connection:ack',
  'hydrate:request',
  'hydrate:response',
  'event:broadcast',
  'command:request',
  'command:response',
  'error',
  'ping',
  'pong',
  // PTY messages
  'pty:attach',
  'pty:detach',
  'pty:output',
  'pty:input',
  'pty:resize',
  'pty:file-drop',
  // LSP messages
  'lsp:message',
  'lsp:status',
  // Timeline messages
  'timeline:subscribe',
  'timeline:unsubscribe',
  'timeline:events',
  'timeline:seek',
  'timeline:seekResponse',
]);
export type WsMessageType = z.infer<typeof WsMessageTypeSchema>;

// Connection acknowledgment
export interface ConnectionAckMessage {
  type: 'connection:ack';
  clientId: string;
  engineVersion: string;
  runId: string | null;
}

// Hydration request/response
export interface HydrationRequest {
  type: 'hydrate:request';
  requestId: string;
}

export interface ViewsSnapshot {
  tasks: TaskView[];
  agents: AgentView[];
  chat: ChatMessage[];
  plan: PlanView | null;
  locks: LeaseView[];
  knowledge: KnowledgeEntry[];
  planner: PlannerView | null;
  checkpoints: CheckpointView[];
}

export interface SchemaVersionStatus {
  currentVersion: string;
  expectedVersion: string;
  compatible: boolean;
  message: string;
}

export interface HydrationResponse {
  type: 'hydrate:response';
  requestId: string;
  runId: string | null;
  lastSeq: number;
  views: ViewsSnapshot;
  schemaVersion?: SchemaVersionStatus;
  config?: AllConfigs;
}

// Event broadcast
export interface EventBroadcast {
  type: 'event:broadcast';
  event: AnyNexusEvent;
}

// Commands
export type CommandType =
  | 'chat:post'
  | 'task:create'
  | 'task:update'
  | 'task:assign'
  | 'task:pause'
  | 'task:cancel'
  | 'task:delete'
  | 'agent:spawn'
  | 'agent:terminate'
  | 'checkpoint:create'
  | 'lease:acquire'
  | 'lease:release'
  | 'knowledge:update'
  | 'knowledge:create'
  | 'knowledge:delete'
  | 'knowledge:move'
  | 'files:list'
  | 'files:read'
  | 'files:write'
  | 'files:rename'
  | 'files:delete'
  | 'files:lint'
  | 'files:format'
  | 'files:tools'
  | 'run:start'
  | 'run:stop'
  | 'phase:advance'
  | 'planner:spawn'
  | 'planner:terminate'
  | 'config:updateUI';

export interface CommandRequest<T = unknown> {
  type: 'command:request';
  requestId: string;
  command: CommandType;
  payload: T;
}

export interface CommandResponse<T = unknown> {
  type: 'command:response';
  requestId: string;
  success: boolean;
  data?: T;
  error?: string;
}

// Error message
export interface ErrorMessage {
  type: 'error';
  code: string;
  message: string;
  details?: unknown;
}

// Ping/Pong
export interface PingMessage {
  type: 'ping';
  ts: number;
}

export interface PongMessage {
  type: 'pong';
  ts: number;
}

// PTY messages for terminal streaming
export interface PtyAttachMessage {
  type: 'pty:attach';
  agentId: string;
}

export interface PtyDetachMessage {
  type: 'pty:detach';
  agentId: string;
}

export interface PtyOutputMessage {
  type: 'pty:output';
  agentId: string;
  data: string; // Base64 encoded binary data
}

export interface PtyInputMessage {
  type: 'pty:input';
  agentId: string;
  data: string;
}

export interface PtyResizeMessage {
  type: 'pty:resize';
  agentId: string;
  cols: number;
  rows: number;
}

export interface PtyFileDropMessage {
  type: 'pty:file-drop';
  agentId: string;
  /** Array of absolute file paths that were dropped (when available) */
  paths?: string[];
  /** Array of files with content (fallback when paths not available) */
  files?: Array<{
    name: string;
    content: string; // Base64 encoded
    size: number;
  }>;
}

// LSP (Language Server Protocol) messages
export interface LSPJsonRpcMessage {
  jsonrpc: '2.0';
  id?: number | string;
  method?: string;
  params?: unknown;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

export interface LSPMessage {
  type: 'lsp:message';
  languageId: string;
  message: LSPJsonRpcMessage;
}

export interface LSPStatusRequest {
  type: 'lsp:status';
}

export interface LSPStatusResponse {
  type: 'lsp:status';
  initialized: boolean;
  servers: Array<{
    name: string;
    running: boolean;
    languages: string[];
  }>;
}

// Timeline messages for event streaming and seeking
export interface TimelineSubscribeMessage {
  type: 'timeline:subscribe';
  requestId: string;
  filters?: {
    types?: string[];
    actorKinds?: ('human' | 'agent' | 'system')[];
    actorIds?: string[];
    fromSeq?: number;
  };
}

export interface TimelineUnsubscribeMessage {
  type: 'timeline:unsubscribe';
  requestId: string;
}

export interface TimelineEventsMessage {
  type: 'timeline:events';
  events: AnyNexusEvent[];
  hasMore: boolean;
}

export interface TimelineSeekMessage {
  type: 'timeline:seek';
  requestId: string;
  targetSeq: number;
}

export interface TimelineSeekResponseMessage {
  type: 'timeline:seekResponse';
  requestId: string;
  success: boolean;
  targetSeq: number;
  actualSeq: number;
  views?: ViewsSnapshot;
  eventsReplayed?: number;
  error?: string;
}

// Union of all WebSocket messages
export type WsMessage =
  | ConnectionAckMessage
  | HydrationRequest
  | HydrationResponse
  | EventBroadcast
  | CommandRequest
  | CommandResponse
  | ErrorMessage
  | PingMessage
  | PongMessage
  | PtyAttachMessage
  | PtyDetachMessage
  | PtyOutputMessage
  | PtyInputMessage
  | PtyResizeMessage
  | PtyFileDropMessage
  | LSPMessage
  | LSPStatusRequest
  | LSPStatusResponse
  | TimelineSubscribeMessage
  | TimelineUnsubscribeMessage
  | TimelineEventsMessage
  | TimelineSeekMessage
  | TimelineSeekResponseMessage;

// View types for hydration
export interface TaskView {
  taskId: string;
  title: string;
  description?: string;
  acceptanceCriteria?: string[];
  status: TaskStatus;
  priority?: TaskPriority;
  paused?: boolean;
  assignedTo?: string;
  dependencies?: string[];
  phase?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AgentView {
  agentId: string;
  name: string;
  type: string;
  status: 'idle' | 'running' | 'error';
  currentTask?: string;
  workspacePath?: string;
  lastHeartbeat?: string;
  error?: string;
}

export interface ChatMessage {
  messageId: string;
  content: string;
  sender: {
    kind: 'human' | 'agent' | 'system';
    id: string;
  };
  target?: {
    kind: 'agent' | 'all' | 'human' | 'channel';
    ids?: string[];
    channel?: string;
  };
  timestamp: string;
  replyTo?: string;
}

export interface PlanNode {
  taskId: string;
  title: string;
  status: TaskStatus;
  dependencies: string[];
}

export interface PlanView {
  planId: string;
  nodes: PlanNode[];
  phases: string[];
  currentPhase?: string;
}

export interface LeaseView {
  leaseId: string;
  scope: {
    kind: 'port' | 'file' | 'resource';
    value: string | number;
  };
  owner: {
    agentId: string;
    taskId?: string;
  };
  expiresAt: string;
}

export interface KnowledgeEntry {
  entryId: string;
  title: string;
  content: string;
  tags?: string[];
  type: KnowledgeType;
  parentId?: string;
  order: number;
  icon?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlannerView {
  running: boolean;
  plannerId: string | null;
  plannerType: PlannerType | null;
  startedAt: string | null;
  pid: number | null;
}

export interface CheckpointView {
  checkpointId: string;
  commitHash: string;
  timestamp: string;
  reason: 'manual' | 'task_complete' | 'green' | 'time_based';
  description?: string;
  taskId?: string;
}

// Command payloads
export interface ChatPostPayload {
  content: string;
  target?: {
    kind: 'agent' | 'all' | 'human';
    ids?: string[];
  };
  replyTo?: string;
}

export interface TaskCreatePayload {
  title: string;
  description?: string;
  acceptanceCriteria?: string[];
  dependencies?: string[];
  phase?: string;
  priority?: TaskPriority;
}

export interface TaskUpdatePayload {
  taskId: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  title?: string;
  description?: string;
  acceptanceCriteria?: string[];
  assignedTo?: string | null;
}

export interface TaskAssignPayload {
  taskId: string;
  agentId: string;
}

export interface AgentSpawnPayload {
  agentType: string;
  agentId?: string; // Optional - will be auto-generated if not provided
  taskId?: string;
}

export interface AgentTerminatePayload {
  agentId: string;
  reason?: string;
}

export interface LeaseAcquirePayload {
  scope: {
    kind: 'port' | 'file' | 'resource';
    value: string | number;
  };
  agentId: string;
  taskId?: string;
  ttlSeconds?: number;
}

export interface LeaseReleasePayload {
  leaseId: string;
}

export interface KnowledgeUpdatePayload {
  entryId?: string; // Optional for new entries
  title: string;
  content: string;
  tags?: string[];
}

export interface KnowledgeCreatePayload {
  title: string;
  entryType: KnowledgeType; // Named entryType to avoid conflict with command 'type' field
  parentId?: string;
  order?: number;
  icon?: string;
  content?: string;
  tags?: string[];
}

export interface KnowledgeDeletePayload {
  entryId: string;
}

export interface KnowledgeMovePayload {
  entryId: string;
  newParentId?: string;
  newOrder: number;
}

export interface CheckpointCreatePayload {
  description?: string;
  reason?: 'manual' | 'task_complete' | 'green' | 'time_based';
  taskId?: string;
  force?: boolean;
}

export interface PhaseAdvancePayload {
  planId: string;
  newPhase: string;
  reason?: string;
}

export interface RunStartPayload {
  resume?: boolean;
}

export interface RunStopPayload {
  reason?: string;
}

export interface ConfigUpdateUIPayload {
  updates: Partial<UIConfig>;
}
