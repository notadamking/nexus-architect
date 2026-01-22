/**
 * API client for communicating with the Nexus Engine REST API.
 * Used by CLI commands to spawn agents, manage tasks, and send messages.
 */

const DEFAULT_HOST = '127.0.0.1';
const DEFAULT_PORT = 47800;

export interface ApiClientOptions {
  host?: string;
  port?: number;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export class ApiClient {
  private baseUrl: string;

  constructor(options: ApiClientOptions = {}) {
    const host = options.host || process.env.NEXUS_ENGINE_HOST || DEFAULT_HOST;
    const port = options.port || parseInt(process.env.NEXUS_ENGINE_PORT || String(DEFAULT_PORT), 10);
    this.baseUrl = `http://${host}:${port}`;
  }

  private async request<T>(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    body?: unknown
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseUrl}${path}`;

    try {
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({})) as { error?: string };
        return {
          success: false,
          error: errorData.error || `HTTP ${response.status}: ${response.statusText}`,
        };
      }

      const data = await response.json() as T;
      return { success: true, data };
    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes('ECONNREFUSED')) {
          return {
            success: false,
            error: `Cannot connect to Nexus Engine at ${this.baseUrl}. Is the engine running?`,
          };
        }
        // Handle 'fetch failed' errors which have more details in the cause
        if (error.message === 'fetch failed' && error.cause) {
          const causeMsg = error.cause instanceof Error ? error.cause.message : String(error.cause);
          return {
            success: false,
            error: `Cannot connect to Nexus Engine at ${this.baseUrl}: ${causeMsg}`,
          };
        }
        return { success: false, error: error.message };
      }
      return { success: false, error: String(error) };
    }
  }

  // ============================================================
  // Engine control endpoints
  // ============================================================

  async stopEngine() {
    // Send empty object body to avoid "Bad Request" from JSON parsing
    return this.request<{ success: boolean; message: string }>('POST', '/api/engine/stop', {});
  }

  async resetEngine() {
    // Send empty object body to avoid "Bad Request" from JSON parsing
    return this.request<{ success: boolean; message: string }>('POST', '/api/engine/reset', {});
  }

  // ============================================================
  // Status endpoints
  // ============================================================

  async getStatus() {
    return this.request<{
      status: string;
      engine: {
        status: string;
        version: string;
        uptime: number;
        runId: string | null;
        lastSeq: number;
        connectedClients: number;
        gitMode: string;
      };
      agents: { total: number; running: number };
      tasks: { total: number; byStatus: Record<string, number> };
    }>('GET', '/api/status');
  }

  async getViews() {
    return this.request('GET', '/api/views');
  }

  // ============================================================
  // Agent endpoints
  // ============================================================

  async listAgents() {
    return this.request<{
      agents: Array<{
        agentId: string;
        name: string;
        type: string;
        status: 'idle' | 'running' | 'error';
        currentTask?: string;
        workspacePath?: string;
        lastHeartbeat?: string;
        error?: string;
      }>;
    }>('GET', '/api/agents');
  }

  async getAgent(agentId: string) {
    return this.request<{
      agent: {
        agentId: string;
        name: string;
        type: string;
        status: 'idle' | 'running' | 'error';
        currentTask?: string;
        workspacePath?: string;
        lastHeartbeat?: string;
        error?: string;
      };
    }>('GET', `/api/agents/${encodeURIComponent(agentId)}`);
  }

  async spawnAgent(agentType: string, taskId?: string, agentId?: string) {
    return this.request<{ success: boolean; agentId: string; agentType: string }>(
      'POST',
      '/api/agents',
      { agentType, taskId, agentId }
    );
  }

  async terminateAgent(agentId: string, reason?: string) {
    const query = reason ? `?reason=${encodeURIComponent(reason)}` : '';
    return this.request<{ success: boolean; agentId: string }>(
      'DELETE',
      `/api/agents/${encodeURIComponent(agentId)}${query}`
    );
  }

  async sendTerminalInput(agentId: string, data: string) {
    return this.request<{ success: boolean }>(
      'POST',
      `/api/agents/${encodeURIComponent(agentId)}/terminal`,
      { data }
    );
  }

  // ============================================================
  // Task endpoints
  // ============================================================

  async listTasks() {
    return this.request<{
      tasks: Array<{
        taskId: string;
        title: string;
        description?: string;
        acceptanceCriteria?: string[];
        status: string;
        paused?: boolean;
        assignedTo?: string;
        dependencies?: string[];
        phase?: string;
        createdAt: string;
        updatedAt: string;
      }>;
    }>('GET', '/api/tasks');
  }

  async getTask(taskId: string) {
    return this.request<{
      task: {
        taskId: string;
        title: string;
        description?: string;
        acceptanceCriteria?: string[];
        status: string;
        paused?: boolean;
        assignedTo?: string;
        dependencies?: string[];
        phase?: string;
        createdAt: string;
        updatedAt: string;
      };
    }>('GET', `/api/tasks/${encodeURIComponent(taskId)}`);
  }

  async createTask(title: string, description?: string, phase?: string) {
    return this.request<{ success: boolean; taskId: string }>(
      'POST',
      '/api/tasks',
      { title, description, phase }
    );
  }

  async updateTask(taskId: string, updates: { status?: string; title?: string; description?: string }) {
    return this.request<{ success: boolean; taskId: string }>(
      'PATCH',
      `/api/tasks/${encodeURIComponent(taskId)}`,
      updates
    );
  }

  async assignTask(taskId: string, agentId: string) {
    return this.request<{ success: boolean; taskId: string; agentId: string }>(
      'POST',
      `/api/tasks/${encodeURIComponent(taskId)}/assign`,
      { agentId }
    );
  }

  // ============================================================
  // Message endpoints
  // ============================================================

  async sendMessage(
    content: string,
    target?: { kind: 'agent' | 'all' | 'human' | 'channel'; ids?: string[]; channel?: string },
    from?: { kind: 'human' | 'agent' | 'system'; id: string }
  ) {
    return this.request<{ success: boolean; messageId: string }>(
      'POST',
      '/api/messages',
      { content, target, from }
    );
  }

  async getMessages() {
    return this.request<{
      messages: Array<{
        messageId: string;
        content: string;
        sender: { kind: 'human' | 'agent' | 'system'; id: string };
        target?: { kind: 'agent' | 'all' | 'human' | 'channel'; ids?: string[]; channel?: string };
        timestamp: string;
        replyTo?: string;
      }>;
    }>('GET', '/api/messages');
  }

  // ============================================================
  // Planner endpoints
  // ============================================================

  async getPlannerStatus() {
    return this.request<{
      running: boolean;
      plannerId: string | null;
      plannerType: string | null;
      startedAt: string | null;
      pid: number | null;
    }>('GET', '/api/planner');
  }

  async spawnPlanner(plannerType: string) {
    return this.request<{
      success: boolean;
      running: boolean;
      plannerId: string;
      plannerType: string;
      startedAt: string;
      pid: number;
    }>('POST', '/api/planner', { plannerType });
  }

  async terminatePlanner() {
    return this.request<{ success: boolean }>('DELETE', '/api/planner');
  }

  // ============================================================
  // Timeline endpoints
  // ============================================================

  async getEvents(options: {
    from?: number;
    to?: number;
    types?: string;
    actorIds?: string;
    limit?: number;
    offset?: number;
  } = {}) {
    const params = new URLSearchParams();
    if (options.from !== undefined) params.set('from', String(options.from));
    if (options.to !== undefined) params.set('to', String(options.to));
    if (options.types) params.set('types', options.types);
    if (options.actorIds) params.set('actorIds', options.actorIds);
    if (options.limit !== undefined) params.set('limit', String(options.limit));
    if (options.offset !== undefined) params.set('offset', String(options.offset));

    return this.request<{
      events: Array<{
        seq: number;
        ts: string;
        type: string;
        runId: string;
        actor: { kind: 'human' | 'agent' | 'system'; id: string };
        data: unknown;
      }>;
      total: number;
    }>('GET', `/api/events?${params.toString()}`);
  }

  async getEvent(seq: number, context?: number) {
    const params = context ? `?context=${context}` : '';
    return this.request<{
      event?: {
        seq: number;
        ts: string;
        type: string;
        actor: { kind: string; id: string };
        data: unknown;
      };
      before?: unknown[];
      after?: unknown[];
    }>('GET', `/api/events/${seq}${params}`);
  }

  async getEventSummary() {
    return this.request<{
      totalEvents: number;
      byType: Record<string, number>;
      byActor: Record<string, number>;
      firstSeq: number;
      lastSeq: number;
      firstTimestamp: string | null;
      lastTimestamp: string | null;
      checkpoints: number;
    }>('GET', '/api/events/summary');
  }

  async seekToSeq(seq: number) {
    return this.request<{
      targetSeq: number;
      actualSeq: number;
      views: unknown;
      eventsReplayed: number;
      fromSnapshot: { id: string; eventSeq: number; timestamp: string } | null;
    }>('POST', '/api/timeline/seek', { seq });
  }

  async createTimelineMarker(options: {
    label: string;
    markerType?: 'milestone' | 'error' | 'decision' | 'rollback' | 'custom';
    description?: string;
    linkedEventSeq?: number;
  }) {
    return this.request<{ success: boolean; markerId: string }>(
      'POST',
      '/api/timeline/marker',
      options
    );
  }

  async getFileAtSeq(path: string, seq?: number) {
    const params = seq !== undefined ? `?seq=${seq}` : '';
    return this.request<unknown>('GET', `/api/timeline/file/${encodeURIComponent(path)}${params}`);
  }

  async getDiff(fromSeq: number, toSeq: number) {
    return this.request<unknown>('GET', `/api/timeline/diff?from=${fromSeq}&to=${toSeq}`);
  }

  // ============================================================
  // Checkpoint & Snapshot endpoints
  // ============================================================

  async getCheckpoints(options: { limit?: number; reason?: string } = {}) {
    const params = new URLSearchParams();
    if (options.limit !== undefined) params.set('limit', String(options.limit));
    if (options.reason) params.set('reason', options.reason);

    return this.request<{
      checkpoints: Array<{
        checkpointId: string;
        commitHash: string;
        timestamp: string;
        reason: string;
        taskId?: string;
        message?: string;
      }>;
    }>('GET', `/api/checkpoints?${params.toString()}`);
  }

  async getSnapshots() {
    return this.request<{
      snapshots: Array<{
        id: string;
        eventSeq: number;
        timestamp: string;
        reason: string;
        sizeBytes: number;
      }>;
    }>('GET', '/api/snapshots');
  }

  async createSnapshot() {
    return this.request<{
      success: boolean;
      snapshot: { id: string; eventSeq: number; timestamp: string };
    }>('POST', '/api/snapshots');
  }
}

// Singleton instance for convenience
let defaultClient: ApiClient | null = null;

export function getApiClient(options?: ApiClientOptions): ApiClient {
  if (!defaultClient || options) {
    defaultClient = new ApiClient(options);
  }
  return defaultClient;
}
