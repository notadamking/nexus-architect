import type { LSPJsonRpcMessage } from '@nexus/shared';

const ENGINE_URL = import.meta.env.VITE_ENGINE_URL || 'ws://127.0.0.1:47800/ws';

/**
 * LSP Client manages the WebSocket connection to the backend LSP server
 * and provides language services to Monaco Editor.
 */
export class LSPClient {
  private ws: WebSocket | null = null;
  private messageHandlers: Map<string, ((message: LSPJsonRpcMessage) => void)[]> = new Map();
  private pendingRequests: Map<number | string, {
    resolve: (result: unknown) => void;
    reject: (error: Error) => void;
    languageId: string;
  }> = new Map();
  private requestId = 0;
  private connected = false;
  private reconnectTimeout: NodeJS.Timeout | null = null;
  private currentLanguageId: string | null = null;

  constructor() {
    // Bind methods
    this.handleMessage = this.handleMessage.bind(this);
    this.handleClose = this.handleClose.bind(this);
    this.handleError = this.handleError.bind(this);
  }

  /**
   * Connect to the LSP server via the existing WebSocket
   */
  connect(existingWs?: WebSocket): void {
    if (existingWs) {
      // Skip if already connected with this WebSocket
      if (this.ws === existingWs && this.connected) {
        return;
      }
      this.ws = existingWs;
      this.setupMessageHandler();
      this.connected = true;
      console.log('[LSP Client] Connected using existing WebSocket');
      return;
    }

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return;
    }

    console.log('[LSP Client] Connecting to', ENGINE_URL);

    try {
      this.ws = new WebSocket(ENGINE_URL);

      this.ws.onopen = () => {
        console.log('[LSP Client] Connected');
        this.connected = true;
        this.clearReconnectTimeout();
      };

      this.ws.onmessage = this.handleMessage;
      this.ws.onclose = this.handleClose;
      this.ws.onerror = this.handleError;
    } catch (error) {
      console.error('[LSP Client] Connection error:', error);
      this.scheduleReconnect();
    }
  }

  /**
   * Setup message handler for an existing WebSocket
   */
  private setupMessageHandler(): void {
    if (!this.ws) return;

    const originalOnMessage = this.ws.onmessage;
    const ws = this.ws;
    this.ws.onmessage = (event: MessageEvent) => {
      // Call original handler if exists
      if (originalOnMessage) {
        originalOnMessage.call(ws, event);
      }

      // Handle LSP messages
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'lsp:message') {
          this.handleLSPMessage(data.message);
        }
      } catch {
        // Not JSON or not LSP message, ignore
      }
    };
  }

  /**
   * Handle incoming WebSocket message
   */
  private handleMessage(event: MessageEvent): void {
    try {
      const data = JSON.parse(event.data);
      if (data.type === 'lsp:message') {
        this.handleLSPMessage(data.message);
      }
    } catch {
      // Not JSON or not LSP message, ignore
    }
  }

  /**
   * Handle LSP message from server
   */
  private handleLSPMessage(message: LSPJsonRpcMessage): void {
    // Handle response to our request
    if (message.id !== undefined && (message.result !== undefined || message.error !== undefined)) {
      const pending = this.pendingRequests.get(message.id);
      if (pending) {
        this.pendingRequests.delete(message.id);
        if (message.error) {
          pending.reject(new Error(message.error.message));
        } else {
          pending.resolve(message.result);
        }
        return;
      }
    }

    // Handle notification or server request
    if (message.method) {
      const handlers = this.messageHandlers.get(message.method);
      if (handlers) {
        handlers.forEach(handler => handler(message));
      }

      // Also notify all '*' handlers
      const wildcardHandlers = this.messageHandlers.get('*');
      if (wildcardHandlers) {
        wildcardHandlers.forEach(handler => handler(message));
      }
    }
  }

  /**
   * Handle WebSocket close
   */
  private handleClose(): void {
    console.log('[LSP Client] Disconnected');
    this.connected = false;
    this.scheduleReconnect();
  }

  /**
   * Handle WebSocket error
   */
  private handleError(error: Event): void {
    console.error('[LSP Client] Error:', error);
  }

  /**
   * Schedule a reconnection attempt
   */
  private scheduleReconnect(): void {
    this.clearReconnectTimeout();
    this.reconnectTimeout = setTimeout(() => {
      console.log('[LSP Client] Attempting to reconnect...');
      this.connect();
    }, 3000);
  }

  /**
   * Clear the reconnection timeout
   */
  private clearReconnectTimeout(): void {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
  }

  /**
   * Disconnect from the LSP server
   */
  disconnect(): void {
    this.clearReconnectTimeout();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.connected = false;
    this.pendingRequests.clear();
    this.messageHandlers.clear();
  }

  /**
   * Send an LSP message to the server
   */
  sendMessage(languageId: string, message: LSPJsonRpcMessage): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.error('[LSP Client] Cannot send message: not connected');
      return;
    }

    const wrappedMessage = {
      type: 'lsp:message',
      languageId,
      message,
    };

    this.ws.send(JSON.stringify(wrappedMessage));
  }

  /**
   * Send an LSP request and wait for response
   */
  async sendRequest<T>(languageId: string, method: string, params?: unknown): Promise<T> {
    return new Promise((resolve, reject) => {
      const id = ++this.requestId;

      this.pendingRequests.set(id, { resolve: resolve as (result: unknown) => void, reject, languageId });

      const message: LSPJsonRpcMessage = {
        jsonrpc: '2.0',
        id,
        method,
        params,
      };

      this.sendMessage(languageId, message);

      // Timeout after 30 seconds
      setTimeout(() => {
        if (this.pendingRequests.has(id)) {
          this.pendingRequests.delete(id);
          reject(new Error(`Request ${method} timed out`));
        }
      }, 30000);
    });
  }

  /**
   * Send an LSP notification (no response expected)
   */
  sendNotification(languageId: string, method: string, params?: unknown): void {
    const message: LSPJsonRpcMessage = {
      jsonrpc: '2.0',
      method,
      params,
    };
    this.sendMessage(languageId, message);
  }

  /**
   * Register a handler for LSP messages
   */
  onMessage(method: string, handler: (message: LSPJsonRpcMessage) => void): () => void {
    if (!this.messageHandlers.has(method)) {
      this.messageHandlers.set(method, []);
    }
    this.messageHandlers.get(method)!.push(handler);

    // Return unsubscribe function
    return () => {
      const handlers = this.messageHandlers.get(method);
      if (handlers) {
        const index = handlers.indexOf(handler);
        if (index !== -1) {
          handlers.splice(index, 1);
        }
      }
    };
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.connected && this.ws?.readyState === WebSocket.OPEN;
  }

  /**
   * Get the current language ID
   */
  getCurrentLanguageId(): string | null {
    return this.currentLanguageId;
  }

  /**
   * Set the current language ID
   */
  setCurrentLanguageId(languageId: string): void {
    this.currentLanguageId = languageId;
  }

  /**
   * Open a document on the language server
   */
  openDocument(languageId: string, uri: string, content: string, version = 1): void {
    this.setCurrentLanguageId(languageId);
    this.sendNotification(languageId, 'textDocument/didOpen', {
      textDocument: {
        uri,
        languageId,
        version,
        text: content,
      },
    });
  }

  /**
   * Notify the language server of document changes
   */
  changeDocument(languageId: string, uri: string, content: string, version: number): void {
    this.sendNotification(languageId, 'textDocument/didChange', {
      textDocument: {
        uri,
        version,
      },
      contentChanges: [
        {
          text: content,
        },
      ],
    });
  }

  /**
   * Close a document on the language server
   */
  closeDocument(languageId: string, uri: string): void {
    this.sendNotification(languageId, 'textDocument/didClose', {
      textDocument: {
        uri,
      },
    });
  }

  /**
   * Request completions at a position
   */
  async getCompletions(
    languageId: string,
    uri: string,
    line: number,
    character: number
  ): Promise<unknown> {
    return this.sendRequest(languageId, 'textDocument/completion', {
      textDocument: { uri },
      position: { line, character },
    });
  }

  /**
   * Request hover information at a position
   */
  async getHover(
    languageId: string,
    uri: string,
    line: number,
    character: number
  ): Promise<unknown> {
    return this.sendRequest(languageId, 'textDocument/hover', {
      textDocument: { uri },
      position: { line, character },
    });
  }

  /**
   * Request definition at a position
   */
  async getDefinition(
    languageId: string,
    uri: string,
    line: number,
    character: number
  ): Promise<unknown> {
    return this.sendRequest(languageId, 'textDocument/definition', {
      textDocument: { uri },
      position: { line, character },
    });
  }

  /**
   * Request signature help at a position
   */
  async getSignatureHelp(
    languageId: string,
    uri: string,
    line: number,
    character: number
  ): Promise<unknown> {
    return this.sendRequest(languageId, 'textDocument/signatureHelp', {
      textDocument: { uri },
      position: { line, character },
    });
  }

  /**
   * Request references at a position
   */
  async getReferences(
    languageId: string,
    uri: string,
    line: number,
    character: number,
    includeDeclaration = true
  ): Promise<unknown> {
    return this.sendRequest(languageId, 'textDocument/references', {
      textDocument: { uri },
      position: { line, character },
      context: { includeDeclaration },
    });
  }
}

// Singleton instance
export const lspClient = new LSPClient();
