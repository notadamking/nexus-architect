import type { WebSocket } from 'ws';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import type { Engine } from '../engine.js';
import type {
  WsMessage,
  ConnectionAckMessage,
  HydrationResponse,
  CommandRequest,
  PtyAttachMessage,
  PtyDetachMessage,
  PtyInputMessage,
  PtyResizeMessage,
  PtyOutputMessage,
  PtyFileDropMessage,
  LSPMessage,
  LSPStatusResponse,
} from '@nexus/shared';
import { generateId } from '@nexus/shared';
import { handleCommand } from './handlers/commands.js';
import type { LSPManager } from '../lsp/lsp-manager.js';

// Track which clients are attached to which agents
const clientAgentSubscriptions = new Map<WebSocket, Set<string>>();

// Reference to the LSP manager (set via setLSPManager)
let lspManager: LSPManager | null = null;

/**
 * Set the LSP manager for WebSocket connections
 */
export function setLSPManager(manager: LSPManager | null): void {
  lspManager = manager;
}

/**
 * PTY handler interface for unified planner/agent operations
 */
interface PtyHandler {
  type: 'planner' | 'agent';
  writeInput: (data: string) => Promise<void>;
  resize: (cols: number, rows: number) => void;
  getOutputBuffer: () => string[];
}

/**
 * Get the appropriate PTY handler for an agentId (planner or regular agent)
 */
function getPtyHandler(
  engine: Engine,
  agentId: string
): PtyHandler | null {
  const plannerManager = engine.getPlannerManager();
  const agentManager = engine.getAgentManager();

  // Check if this is the planner
  const plannerId = plannerManager?.getPlannerId();
  if (plannerId && agentId === plannerId) {
    return {
      type: 'planner',
      writeInput: (data) => plannerManager!.writeInput(data),
      resize: (cols, rows) => plannerManager!.resize(cols, rows),
      getOutputBuffer: () => plannerManager!.getOutputBuffer(),
    };
  }

  // Check if this is a regular agent
  if (agentManager?.hasAgent(agentId)) {
    return {
      type: 'agent',
      writeInput: (data) => agentManager.writeInput(agentId, data),
      resize: (cols, rows) => agentManager.resize(agentId, cols, rows),
      getOutputBuffer: () => agentManager.getOutputBuffer(agentId),
    };
  }

  return null;
}

export function handleConnection(
  socket: WebSocket,
  engine: Engine,
  onClose: () => void
): void {
  const clientId = generateId('client');

  // Initialize subscription set for this client
  clientAgentSubscriptions.set(socket, new Set());

  // Register client with LSP manager
  if (lspManager) {
    lspManager.registerClient(socket);
  }

  // Send connection acknowledgment
  const ackMessage: ConnectionAckMessage = {
    type: 'connection:ack',
    clientId,
    engineVersion: '0.1.0',
    runId: engine.currentRunId,
  };
  socket.send(JSON.stringify(ackMessage));

  // Set up PTY output forwarding for this client
  const agentManager = engine.getAgentManager();
  const ptyOutputHandler = ({ agentId, data }: { agentId: string; data: string }) => {
    const subscriptions = clientAgentSubscriptions.get(socket);
    if (subscriptions?.has(agentId) && socket.readyState === socket.OPEN) {
      const message: PtyOutputMessage = {
        type: 'pty:output',
        agentId,
        data,
      };
      socket.send(JSON.stringify(message));
    }
  };

  if (agentManager) {
    agentManager.on('pty:output', ptyOutputHandler);
  }

  // Also set up PTY output forwarding for planner
  const plannerManager = engine.getPlannerManager();
  if (plannerManager) {
    plannerManager.on('pty:output', ptyOutputHandler);
  }

  socket.on('message', async (data) => {
    try {
      const message = JSON.parse(data.toString()) as WsMessage;
      await handleMessage(socket, engine, message);
    } catch (error) {
      console.error('Error handling message:', error);
      socket.send(
        JSON.stringify({
          type: 'error',
          code: 'PARSE_ERROR',
          message: 'Failed to parse message',
        })
      );
    }
  });

  socket.on('close', () => {
    // Clean up LSP subscriptions
    if (lspManager) {
      lspManager.unregisterClient(socket);
    }
    // Clean up PTY subscriptions
    clientAgentSubscriptions.delete(socket);
    if (agentManager) {
      agentManager.off('pty:output', ptyOutputHandler);
    }
    if (plannerManager) {
      plannerManager.off('pty:output', ptyOutputHandler);
    }
    onClose();
  });

  socket.on('error', (error) => {
    console.error('WebSocket error:', error);
    // Clean up LSP subscriptions
    if (lspManager) {
      lspManager.unregisterClient(socket);
    }
    clientAgentSubscriptions.delete(socket);
    if (agentManager) {
      agentManager.off('pty:output', ptyOutputHandler);
    }
    if (plannerManager) {
      plannerManager.off('pty:output', ptyOutputHandler);
    }
    onClose();
  });
}

async function handleMessage(
  socket: WebSocket,
  engine: Engine,
  message: WsMessage
): Promise<void> {
  switch (message.type) {
    case 'hydrate:request': {
      const views = await engine.getViews();
      const lastSeq = await engine.getLastSeq();
      const schemaVersion = await engine.getSchemaVersionStatus();
      const configManager = engine.getConfigManager();
      const config = configManager?.getAll();
      const response: HydrationResponse = {
        type: 'hydrate:response',
        requestId: message.requestId,
        runId: engine.currentRunId,
        lastSeq,
        views,
        schemaVersion: schemaVersion ?? undefined,
        config,
      };
      socket.send(JSON.stringify(response));
      break;
    }

    case 'command:request': {
      const response = await handleCommand(engine, message as CommandRequest);
      socket.send(JSON.stringify(response));
      break;
    }

    case 'ping': {
      socket.send(JSON.stringify({ type: 'pong', ts: message.ts }));
      break;
    }

    case 'pty:attach': {
      handlePtyAttach(socket, engine, message as PtyAttachMessage);
      break;
    }

    case 'pty:detach': {
      handlePtyDetach(socket, message as PtyDetachMessage);
      break;
    }

    case 'pty:input': {
      handlePtyInput(socket, engine, message as PtyInputMessage);
      break;
    }

    case 'pty:resize': {
      handlePtyResize(socket, engine, message as PtyResizeMessage);
      break;
    }

    case 'pty:file-drop': {
      handlePtyFileDrop(socket, engine, message as PtyFileDropMessage);
      break;
    }

    case 'lsp:message': {
      handleLSPMessage(socket, message as LSPMessage);
      break;
    }

    case 'lsp:status': {
      handleLSPStatus(socket);
      break;
    }

    default:
      socket.send(
        JSON.stringify({
          type: 'error',
          code: 'UNKNOWN_MESSAGE',
          message: `Unknown message type: ${(message as WsMessage).type}`,
        })
      );
  }
}

function handlePtyAttach(
  socket: WebSocket,
  engine: Engine,
  message: PtyAttachMessage
): void {
  const { agentId } = message;

  const handler = getPtyHandler(engine, agentId);
  if (!handler) {
    socket.send(JSON.stringify({
      type: 'error',
      code: 'AGENT_NOT_FOUND',
      message: `Agent or planner ${agentId} not found`,
    }));
    return;
  }

  // IMPORTANT: Get buffer BEFORE adding to subscriptions to avoid race condition
  // where new output arrives after subscription but before buffer read,
  // causing it to be sent both via live stream AND in the buffer catchup
  const buffer = handler.getOutputBuffer();

  // Add to subscriptions
  const subscriptions = clientAgentSubscriptions.get(socket);
  if (subscriptions) {
    subscriptions.add(agentId);
  }

  // Send buffered output to catch up
  if (buffer.length > 0) {
    const catchupMessage: PtyOutputMessage = {
      type: 'pty:output',
      agentId,
      data: buffer.join(''),
    };
    socket.send(JSON.stringify(catchupMessage));
  }

  console.log(`Client attached to PTY for ${handler.type} ${agentId}`);
}

function handlePtyDetach(
  socket: WebSocket,
  message: PtyDetachMessage
): void {
  const { agentId } = message;
  const subscriptions = clientAgentSubscriptions.get(socket);
  if (subscriptions) {
    subscriptions.delete(agentId);
  }
  console.log(`Client detached from PTY for agent ${agentId}`);
}

async function handlePtyInput(
  socket: WebSocket,
  engine: Engine,
  message: PtyInputMessage
): Promise<void> {
  const { agentId, data } = message;

  const handler = getPtyHandler(engine, agentId);
  if (!handler) {
    socket.send(JSON.stringify({
      type: 'error',
      code: 'AGENT_NOT_FOUND',
      message: `Agent or planner ${agentId} not found`,
    }));
    return;
  }

  try {
    await handler.writeInput(data);
  } catch (error) {
    socket.send(JSON.stringify({
      type: 'error',
      code: 'PTY_INPUT_ERROR',
      message: String(error),
    }));
  }
}

function handlePtyResize(
  socket: WebSocket,
  engine: Engine,
  message: PtyResizeMessage
): void {
  const { agentId, cols, rows } = message;

  const handler = getPtyHandler(engine, agentId);
  if (!handler) {
    socket.send(JSON.stringify({
      type: 'error',
      code: 'AGENT_NOT_FOUND',
      message: `Agent or planner ${agentId} not found`,
    }));
    return;
  }

  try {
    handler.resize(cols, rows);
  } catch (error) {
    socket.send(JSON.stringify({
      type: 'error',
      code: 'PTY_RESIZE_ERROR',
      message: String(error),
    }));
  }
}

// Directory for saving dropped files
const DROPS_DIR = path.join(os.tmpdir(), 'nexus-drops');

// Ensure drops directory exists
function ensureDropsDir(): void {
  if (!fs.existsSync(DROPS_DIR)) {
    fs.mkdirSync(DROPS_DIR, { recursive: true });
  }
}

/**
 * Handle file drop into PTY terminal.
 * Either writes existing file paths or saves uploaded files and writes their paths.
 */
async function handlePtyFileDrop(
  socket: WebSocket,
  engine: Engine,
  message: PtyFileDropMessage
): Promise<void> {
  const { agentId, paths, files } = message;

  const handler = getPtyHandler(engine, agentId);
  if (!handler) {
    socket.send(JSON.stringify({
      type: 'error',
      code: 'AGENT_NOT_FOUND',
      message: `Agent or planner ${agentId} not found`,
    }));
    return;
  }

  const finalPaths: string[] = [];

  // Handle direct paths (from Electron or text drops)
  if (paths && paths.length > 0) {
    finalPaths.push(...paths);
  }

  // Handle uploaded file content (browser fallback)
  if (files && files.length > 0) {
    ensureDropsDir();

    for (const file of files) {
      try {
        // Generate unique filename to avoid collisions
        const timestamp = Date.now();
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const filePath = path.join(DROPS_DIR, `${timestamp}-${safeName}`);

        // Decode base64 and write file
        const buffer = Buffer.from(file.content, 'base64');
        fs.writeFileSync(filePath, buffer);

        finalPaths.push(filePath);
        console.log(`[pty:file-drop] Saved dropped file: ${filePath} (${file.size} bytes)`);
      } catch (err) {
        console.error(`[pty:file-drop] Failed to save file ${file.name}:`, err);
      }
    }
  }

  if (finalPaths.length === 0) {
    return;
  }

  try {
    // Quote paths that contain spaces and join with space
    const quotedPaths = finalPaths.map((p: string) => {
      if (p.includes(' ') || p.includes('\t')) {
        // Use double quotes and escape any existing double quotes
        return `"${p.replace(/"/g, '\\"')}"`;
      }
      return p;
    });

    // Write the paths to the terminal (space-separated)
    await handler.writeInput(quotedPaths.join(' '));
  } catch (error) {
    socket.send(JSON.stringify({
      type: 'error',
      code: 'PTY_FILE_DROP_ERROR',
      message: String(error),
    }));
  }
}

/**
 * Handle LSP message from client
 */
function handleLSPMessage(
  socket: WebSocket,
  message: LSPMessage
): void {
  if (!lspManager) {
    socket.send(JSON.stringify({
      type: 'error',
      code: 'NO_LSP_MANAGER',
      message: 'LSP manager not available',
    }));
    return;
  }

  const { languageId, message: lspMessage } = message;
  lspManager.routeMessage(socket, languageId, lspMessage);
}

/**
 * Handle LSP status request
 */
function handleLSPStatus(socket: WebSocket): void {
  if (!lspManager) {
    const response: LSPStatusResponse = {
      type: 'lsp:status',
      initialized: false,
      servers: [],
    };
    socket.send(JSON.stringify(response));
    return;
  }

  const status = lspManager.getStatus();
  const response: LSPStatusResponse = {
    type: 'lsp:status',
    ...status,
  };
  socket.send(JSON.stringify(response));
}
