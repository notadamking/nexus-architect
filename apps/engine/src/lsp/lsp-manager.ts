import { EventEmitter } from 'events';
import type { ChildProcess } from 'child_process';
import type { WebSocket } from 'ws';
import { TypeScriptLanguageServer } from './typescript-server.js';

export interface LSPServerConfig {
  name: string;
  languageIds: string[];
  fileExtensions: string[];
}

export interface LSPMessage {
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

export interface LanguageServer {
  readonly name: string;
  readonly languageIds: string[];
  readonly fileExtensions: string[];
  readonly isRunning: boolean;

  start(rootPath: string): Promise<void>;
  stop(): Promise<void>;
  sendMessage(message: LSPMessage): void;
  onMessage(handler: (message: LSPMessage) => void): void;
  offMessage(handler: (message: LSPMessage) => void): void;
}

/**
 * LSPManager handles the lifecycle and routing of language server processes.
 * It manages multiple language servers and routes messages between WebSocket
 * clients and the appropriate language server based on file type.
 */
export class LSPManager extends EventEmitter {
  private servers: Map<string, LanguageServer> = new Map();
  private clientSessions: Map<WebSocket, LSPClientSession> = new Map();
  private rootPath: string;
  private initialized = false;

  constructor(rootPath: string) {
    super();
    this.rootPath = rootPath;
  }

  /**
   * Initialize the LSP manager and start configured language servers
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    console.log('[LSP] Initializing LSP Manager...');

    // Register TypeScript/JavaScript language server
    const tsServer = new TypeScriptLanguageServer();
    this.servers.set('typescript', tsServer);

    // Start TypeScript server
    try {
      await tsServer.start(this.rootPath);
      console.log('[LSP] TypeScript language server started');
    } catch (error) {
      console.error('[LSP] Failed to start TypeScript language server:', error);
    }

    this.initialized = true;
    console.log('[LSP] LSP Manager initialized');
  }

  /**
   * Shutdown all language servers
   */
  async shutdown(): Promise<void> {
    console.log('[LSP] Shutting down LSP Manager...');

    // Stop all servers
    for (const [name, server] of this.servers) {
      try {
        await server.stop();
        console.log(`[LSP] ${name} server stopped`);
      } catch (error) {
        console.error(`[LSP] Failed to stop ${name} server:`, error);
      }
    }

    // Clean up client sessions
    this.clientSessions.clear();
    this.servers.clear();
    this.initialized = false;

    console.log('[LSP] LSP Manager shut down');
  }

  /**
   * Register a WebSocket client for LSP communication
   */
  registerClient(socket: WebSocket): void {
    const session = new LSPClientSession(socket, this);
    this.clientSessions.set(socket, session);
    console.log('[LSP] Client registered');
  }

  /**
   * Unregister a WebSocket client
   */
  unregisterClient(socket: WebSocket): void {
    const session = this.clientSessions.get(socket);
    if (session) {
      session.cleanup();
      this.clientSessions.delete(socket);
      console.log('[LSP] Client unregistered');
    }
  }

  /**
   * Route an LSP message from a client to the appropriate language server
   */
  routeMessage(socket: WebSocket, languageId: string, message: LSPMessage): void {
    const session = this.clientSessions.get(socket);
    if (!session) {
      console.error('[LSP] No session found for client');
      return;
    }

    const server = this.getServerForLanguage(languageId);
    if (!server) {
      console.error(`[LSP] No server found for language: ${languageId}`);
      this.sendError(socket, message.id, -32601, `No language server for: ${languageId}`);
      return;
    }

    if (!server.isRunning) {
      console.error(`[LSP] Server for ${languageId} is not running`);
      this.sendError(socket, message.id, -32002, `Language server not running: ${languageId}`);
      return;
    }

    // Track message if it has an ID (expecting response)
    if (message.id !== undefined) {
      session.trackRequest(message.id, languageId);
    }

    // Translate relative URIs to absolute URIs before forwarding
    const translatedMessage = this.translateUris(message);

    // Forward message to server
    server.sendMessage(translatedMessage);
  }

  /**
   * Translate relative file:// URIs to absolute URIs using the rootPath.
   * Frontend sends URIs like file:///apps/engine/src/index.ts (relative to project)
   * TypeScript Language Server expects file:///absolute/path/to/file.ts
   */
  private translateUris(message: LSPMessage): LSPMessage {
    if (!message.params) {
      return message;
    }

    // Deep clone to avoid mutating the original
    const translated = JSON.parse(JSON.stringify(message)) as LSPMessage;

    // Handle different message types that contain URIs
    const params = translated.params as Record<string, unknown>;

    // textDocument/didOpen, textDocument/didClose
    if (params.textDocument && typeof params.textDocument === 'object') {
      const textDoc = params.textDocument as { uri?: string };
      if (textDoc.uri) {
        textDoc.uri = this.translateUri(textDoc.uri);
      }
    }

    // textDocument/didChange
    if (params.textDocument && params.contentChanges) {
      const textDoc = params.textDocument as { uri?: string };
      if (textDoc.uri) {
        textDoc.uri = this.translateUri(textDoc.uri);
      }
    }

    // textDocument/completion, textDocument/hover, textDocument/definition, etc.
    if (params.textDocument && params.position) {
      const textDoc = params.textDocument as { uri?: string };
      if (textDoc.uri) {
        textDoc.uri = this.translateUri(textDoc.uri);
      }
    }

    return translated;
  }

  /**
   * Translate a single URI from relative to absolute.
   * Converts file:///relative/path to file:///absolute/path
   */
  private translateUri(uri: string): string {
    // Only translate file:// URIs
    if (!uri.startsWith('file://')) {
      return uri;
    }

    // Extract the path from the URI
    // file:///apps/engine/src/index.ts -> /apps/engine/src/index.ts
    const filePath = uri.slice(7); // Remove 'file://'

    // Check if it's already an absolute path (starts with the rootPath)
    if (filePath.startsWith(this.rootPath)) {
      return uri;
    }

    // Check if the path starts with / but is actually relative (doesn't exist on filesystem)
    // file:///apps/engine/src/index.ts is really a relative path
    if (filePath.startsWith('/')) {
      const relPath = filePath.slice(1); // Remove leading /
      const absolutePath = `${this.rootPath}/${relPath}`;
      const translatedUri = `file://${absolutePath}`;
      console.log(`[LSP] Translated URI: ${uri} -> ${translatedUri}`);
      return translatedUri;
    }

    // Handle paths without leading slash
    const absolutePath = `${this.rootPath}/${filePath}`;
    const translatedUri = `file://${absolutePath}`;
    console.log(`[LSP] Translated URI: ${uri} -> ${translatedUri}`);
    return translatedUri;
  }

  /**
   * Translate absolute file:// URIs back to relative URIs for the frontend.
   * TypeScript Language Server sends URIs like file:///absolute/path/to/file.ts
   * Frontend expects file:///apps/engine/src/index.ts (relative to project)
   * @internal Used by LSPClientSession
   */
  public translateUrisToRelative(message: LSPMessage): LSPMessage {
    if (!message.params) {
      return message;
    }

    // Deep clone to avoid mutating the original
    const translated = JSON.parse(JSON.stringify(message)) as LSPMessage;
    const params = translated.params as Record<string, unknown>;

    // textDocument/publishDiagnostics
    if (message.method === 'textDocument/publishDiagnostics' && params.uri) {
      params.uri = this.translateUriToRelative(params.uri as string);
    }

    // Other notifications with uri field
    if (params.uri && typeof params.uri === 'string') {
      params.uri = this.translateUriToRelative(params.uri);
    }

    return translated;
  }

  /**
   * Translate a single absolute URI back to relative.
   * Converts file:///absolute/path to file:///relative/path
   */
  private translateUriToRelative(uri: string): string {
    // Only translate file:// URIs
    if (!uri.startsWith('file://')) {
      return uri;
    }

    // Extract the path from the URI
    const filePath = uri.slice(7); // Remove 'file://'

    // Check if it starts with the rootPath
    if (filePath.startsWith(this.rootPath)) {
      // Convert to relative path
      const relativePath = filePath.slice(this.rootPath.length);
      // Ensure it starts with /
      const relativeUri = `file://${relativePath.startsWith('/') ? relativePath : '/' + relativePath}`;
      return relativeUri;
    }

    return uri;
  }

  /**
   * Get the appropriate language server for a language ID
   */
  getServerForLanguage(languageId: string): LanguageServer | undefined {
    // Check TypeScript server for JS/TS languages
    const tsServer = this.servers.get('typescript');
    if (tsServer && tsServer.languageIds.includes(languageId)) {
      return tsServer;
    }

    // Add more language server mappings here as needed
    return undefined;
  }

  /**
   * Get the language ID for a file path
   */
  getLanguageIdForFile(filePath: string): string | undefined {
    const ext = filePath.split('.').pop()?.toLowerCase();
    if (!ext) return undefined;

    for (const server of this.servers.values()) {
      if (server.fileExtensions.includes(ext)) {
        return server.languageIds[0];
      }
    }

    return undefined;
  }

  /**
   * Send a message to a specific client
   */
  sendToClient(socket: WebSocket, message: LSPMessage): void {
    if (socket.readyState === socket.OPEN) {
      const wrapper = {
        type: 'lsp:message',
        message,
      };
      socket.send(JSON.stringify(wrapper));
    }
  }

  /**
   * Send an error response to a client
   */
  private sendError(socket: WebSocket, id: number | string | undefined, code: number, message: string): void {
    if (id === undefined) return;

    this.sendToClient(socket, {
      jsonrpc: '2.0',
      id,
      error: { code, message },
    });
  }

  /**
   * Broadcast a message to all connected clients
   */
  broadcast(message: LSPMessage): void {
    for (const [socket] of this.clientSessions) {
      this.sendToClient(socket, message);
    }
  }

  /**
   * Get status information about the LSP manager
   */
  getStatus(): { initialized: boolean; servers: Array<{ name: string; running: boolean; languages: string[] }> } {
    const servers = Array.from(this.servers.entries()).map(([name, server]) => ({
      name,
      running: server.isRunning,
      languages: server.languageIds,
    }));

    return {
      initialized: this.initialized,
      servers,
    };
  }
}

/**
 * Tracks the state of an LSP client session
 */
class LSPClientSession {
  private socket: WebSocket;
  private manager: LSPManager;
  private pendingRequests: Map<number | string, string> = new Map(); // id -> languageId
  private messageHandlers: Map<string, (message: LSPMessage) => void> = new Map();

  constructor(socket: WebSocket, manager: LSPManager) {
    this.socket = socket;
    this.manager = manager;

    // Set up message handlers for each registered server
    for (const [name, server] of manager['servers']) {
      const handler = (message: LSPMessage) => {
        this.handleServerMessage(name, message);
      };
      server.onMessage(handler);
      this.messageHandlers.set(name, handler);
    }
  }

  /**
   * Track a request for response routing
   */
  trackRequest(id: number | string, languageId: string): void {
    this.pendingRequests.set(id, languageId);
  }

  /**
   * Handle a message from a language server
   */
  private handleServerMessage(_serverName: string, message: LSPMessage): void {
    // Translate absolute URIs back to relative URIs for the frontend
    const translatedMessage = this.manager.translateUrisToRelative(message);

    // For responses, check if this client sent the request
    if (translatedMessage.id !== undefined && (translatedMessage.result !== undefined || translatedMessage.error !== undefined)) {
      // This is a response
      if (this.pendingRequests.has(translatedMessage.id)) {
        this.pendingRequests.delete(translatedMessage.id);
        this.manager.sendToClient(this.socket, translatedMessage);
      }
    } else if (translatedMessage.method !== undefined) {
      // This is a notification or request from server to client
      this.manager.sendToClient(this.socket, translatedMessage);
    }
  }

  /**
   * Clean up the session
   */
  cleanup(): void {
    // Remove message handlers
    for (const [name, handler] of this.messageHandlers) {
      const server = this.manager['servers'].get(name);
      if (server) {
        server.offMessage(handler);
      }
    }
    this.messageHandlers.clear();
    this.pendingRequests.clear();
  }
}
