import { spawn, type ChildProcess } from 'child_process';
import { EventEmitter } from 'events';
import { createRequire } from 'module';
import { join, basename, dirname } from 'path';
import { existsSync, readFileSync, readdirSync } from 'fs';
import type { LanguageServer, LSPMessage } from './lsp-manager.js';

const require = createRequire(import.meta.url);

/**
 * Content-Length header parser for LSP messages
 */
class LSPMessageParser {
  private buffer = '';
  private contentLength = -1;
  private messageEmitter: EventEmitter;

  constructor() {
    this.messageEmitter = new EventEmitter();
  }

  onMessage(handler: (message: LSPMessage) => void): void {
    this.messageEmitter.on('message', handler);
  }

  offMessage(handler: (message: LSPMessage) => void): void {
    this.messageEmitter.off('message', handler);
  }

  /**
   * Parse incoming data from the language server
   */
  parse(data: string): void {
    this.buffer += data;

    while (true) {
      if (this.contentLength === -1) {
        // Look for Content-Length header
        const headerEnd = this.buffer.indexOf('\r\n\r\n');
        if (headerEnd === -1) {
          break; // Wait for more data
        }

        const headers = this.buffer.substring(0, headerEnd);
        const match = headers.match(/Content-Length:\s*(\d+)/i);
        if (match) {
          this.contentLength = parseInt(match[1], 10);
          this.buffer = this.buffer.substring(headerEnd + 4);
        } else {
          // Invalid header, try to recover
          console.error('[LSP] Invalid headers:', headers);
          this.buffer = this.buffer.substring(headerEnd + 4);
          continue;
        }
      }

      if (this.contentLength !== -1) {
        if (this.buffer.length >= this.contentLength) {
          const content = this.buffer.substring(0, this.contentLength);
          this.buffer = this.buffer.substring(this.contentLength);
          this.contentLength = -1;

          try {
            const message = JSON.parse(content) as LSPMessage;
            this.messageEmitter.emit('message', message);
          } catch (error) {
            console.error('[LSP] Failed to parse message:', error);
          }
        } else {
          break; // Wait for more data
        }
      }
    }
  }

  /**
   * Clear the buffer
   */
  clear(): void {
    this.buffer = '';
    this.contentLength = -1;
  }
}

/**
 * TypeScript Language Server wrapper
 * Manages the typescript-language-server process and handles LSP communication
 */
export class TypeScriptLanguageServer implements LanguageServer {
  readonly name = 'typescript';
  readonly languageIds = ['typescript', 'javascript', 'typescriptreact', 'javascriptreact'];
  readonly fileExtensions = ['ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs'];

  private process: ChildProcess | null = null;
  private parser: LSPMessageParser;
  private rootPath: string | null = null;
  private monorepoRoot: string | null = null;
  private workspaceFolders: Array<{ uri: string; name: string }> = [];
  private initializeRequestId: number | null = null;
  private requestId = 0;
  private _isRunning = false;
  private restartAttempts = 0;
  private maxRestartAttempts = 3;

  constructor() {
    this.parser = new LSPMessageParser();
  }

  get isRunning(): boolean {
    return this._isRunning && this.process !== null;
  }

  /**
   * Start the TypeScript language server
   */
  async start(rootPath: string): Promise<void> {
    if (this.isRunning) {
      return;
    }

    this.rootPath = rootPath;

    // Detect monorepo structure and workspace folders
    const monorepoInfo = this.findMonorepoRoot();
    this.monorepoRoot = monorepoInfo.root;
    this.workspaceFolders = monorepoInfo.workspaceFolders;

    await this.spawnProcess();
  }

  /**
   * Spawn the language server process
   */
  private async spawnProcess(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        // Find the typescript-language-server binary
        let tslsPath: string;
        try {
          tslsPath = require.resolve('typescript-language-server/lib/cli.mjs');
        } catch {
          // Try alternative path
          tslsPath = 'typescript-language-server';
        }

        // Use monorepo root for cwd to ensure proper module resolution
        const workingDir = this.monorepoRoot || this.rootPath!;
        console.log(`[LSP] Starting TypeScript server with: ${tslsPath}`);
        console.log(`[LSP] Working directory: ${workingDir}`);

        // Build NODE_PATH to include node_modules from both monorepo root and the original rootPath
        // Also include .pnpm node_modules for proper module resolution with pnpm
        const nodePaths = [
          join(workingDir, 'node_modules'),
          join(workingDir, 'node_modules', '.pnpm', 'node_modules'),
          ...(this.rootPath !== workingDir ? [
            join(this.rootPath!, 'node_modules'),
            join(this.rootPath!, 'node_modules', '.pnpm', 'node_modules'),
          ] : []),
        ].filter(p => existsSync(p));

        // Spawn the process with stdio mode
        this.process = spawn('node', [tslsPath, '--stdio'], {
          cwd: workingDir,
          env: {
            ...process.env,
            // Ensure TypeScript can find node_modules from all relevant locations
            NODE_PATH: nodePaths.join(':'),
          },
          stdio: ['pipe', 'pipe', 'pipe'],
        });

        // Handle stdout (LSP messages)
        this.process.stdout?.on('data', (data: Buffer) => {
          this.parser.parse(data.toString());
        });

        // Handle stderr (log messages)
        this.process.stderr?.on('data', (data: Buffer) => {
          const msg = data.toString().trim();
          if (msg) {
            console.log(`[LSP/TS stderr] ${msg}`);
          }
        });

        // Handle process events
        this.process.on('error', (error) => {
          console.error('[LSP] TypeScript server process error:', error);
          this._isRunning = false;
          reject(error);
        });

        this.process.on('exit', (code, signal) => {
          console.log(`[LSP] TypeScript server exited (code: ${code}, signal: ${signal})`);
          this._isRunning = false;
          this.process = null;

          // Attempt to restart if it crashed unexpectedly
          if (code !== 0 && this.restartAttempts < this.maxRestartAttempts) {
            this.restartAttempts++;
            console.log(`[LSP] Attempting to restart TypeScript server (attempt ${this.restartAttempts}/${this.maxRestartAttempts})`);
            setTimeout(() => this.spawnProcess(), 1000);
          }
        });

        // Mark as running once process starts
        this._isRunning = true;
        this.restartAttempts = 0;

        // Send initialize request
        this.sendInitialize();

        resolve();
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Find the monorepo root by looking for pnpm-workspace.yaml or package.json with workspaces
   * Returns the root path and workspace info
   */
  private findMonorepoRoot(): { root: string; workspaceFolders: Array<{ uri: string; name: string }> } {
    if (!this.rootPath) {
      return { root: this.rootPath || '', workspaceFolders: [] };
    }

    let currentDir = this.rootPath;
    let monorepoRoot: string | null = null;

    // Walk up to find pnpm-workspace.yaml or package.json with workspaces
    while (currentDir !== dirname(currentDir)) {
      const pnpmWorkspace = join(currentDir, 'pnpm-workspace.yaml');
      const packageJson = join(currentDir, 'package.json');

      if (existsSync(pnpmWorkspace)) {
        monorepoRoot = currentDir;
        console.log(`[LSP] Found pnpm monorepo root at: ${monorepoRoot}`);
        break;
      }

      if (existsSync(packageJson)) {
        try {
          const pkg = JSON.parse(readFileSync(packageJson, 'utf-8'));
          if (pkg.workspaces) {
            monorepoRoot = currentDir;
            console.log(`[LSP] Found npm/yarn monorepo root at: ${monorepoRoot}`);
            break;
          }
        } catch {
          // Continue searching
        }
      }

      currentDir = dirname(currentDir);
    }

    // Use the found monorepo root or fall back to the original rootPath
    const root = monorepoRoot || this.rootPath;
    const workspaceFolders: Array<{ uri: string; name: string }> = [];

    // Always include the root
    workspaceFolders.push({
      uri: `file://${root}`,
      name: basename(root),
    });

    // If we found a monorepo root, discover workspace packages
    if (monorepoRoot) {
      const pnpmWorkspace = join(monorepoRoot, 'pnpm-workspace.yaml');
      if (existsSync(pnpmWorkspace)) {
        try {
          const content = readFileSync(pnpmWorkspace, 'utf-8');
          // Simple YAML parsing for packages field
          const packagesMatch = content.match(/packages:\s*\n((?:\s*-\s*.+\n?)*)/);
          if (packagesMatch) {
            const packageLines = packagesMatch[1].match(/-\s*["']?([^"'\n]+)["']?/g);
            if (packageLines) {
              for (const line of packageLines) {
                const pattern = line.replace(/^-\s*["']?/, '').replace(/["']?$/, '').trim();
                // Expand glob patterns like "apps/*" or "packages/*"
                if (pattern.endsWith('/*')) {
                  const baseDir = join(monorepoRoot, pattern.slice(0, -2));
                  if (existsSync(baseDir)) {
                    try {
                      const entries = readdirSync(baseDir, { withFileTypes: true });
                      for (const entry of entries) {
                        if (entry.isDirectory() && !entry.name.startsWith('.')) {
                          const pkgPath = join(baseDir, entry.name);
                          if (existsSync(join(pkgPath, 'package.json'))) {
                            workspaceFolders.push({
                              uri: `file://${pkgPath}`,
                              name: entry.name,
                            });
                          }
                        }
                      }
                    } catch {
                      // Skip if we can't read directory
                    }
                  }
                } else {
                  // Direct path
                  const pkgPath = join(monorepoRoot, pattern);
                  if (existsSync(join(pkgPath, 'package.json'))) {
                    workspaceFolders.push({
                      uri: `file://${pkgPath}`,
                      name: basename(pkgPath),
                    });
                  }
                }
              }
            }
          }
        } catch (err) {
          console.error('[LSP] Error parsing pnpm-workspace.yaml:', err);
        }
      }
    }

    console.log(`[LSP] Workspace folders: ${workspaceFolders.map(f => f.name).join(', ')}`);
    return { root, workspaceFolders };
  }

  /**
   * Find the TypeScript SDK path by searching node_modules
   * Returns the path to the 'lib' directory containing the TypeScript library files
   */
  private findTypeScriptSdk(searchRoot?: string): string | null {
    const root = searchRoot || this.rootPath;
    if (!root) return null;

    // Common locations for TypeScript in a project
    const possiblePaths = [
      // Direct dependency
      join(root, 'node_modules', 'typescript', 'lib'),
      // pnpm structure
      join(root, 'node_modules', '.pnpm', 'node_modules', 'typescript', 'lib'),
    ];

    // Also try to resolve using require.resolve
    try {
      const tsPath = require.resolve('typescript', { paths: [root] });
      // tsPath will be something like .../typescript/lib/typescript.js
      // We want the lib directory
      const libPath = join(tsPath, '..', '..');
      const normalizedLibPath = join(libPath, 'lib');
      if (existsSync(normalizedLibPath)) {
        console.log(`[LSP] Found TypeScript SDK at: ${normalizedLibPath}`);
        return normalizedLibPath;
      }
    } catch {
      // Could not resolve, try fallback paths
    }

    for (const possiblePath of possiblePaths) {
      if (existsSync(possiblePath)) {
        console.log(`[LSP] Found TypeScript SDK at: ${possiblePath}`);
        return possiblePath;
      }
    }

    console.log('[LSP] TypeScript SDK not found, using bundled version');
    return null;
  }

  /**
   * Send the initialize request to the language server
   */
  private sendInitialize(): void {
    this.initializeRequestId = ++this.requestId;

    // Use the monorepo root for rootUri so TypeScript can find all workspace packages
    const effectiveRoot = this.monorepoRoot || this.rootPath || '';

    // Find TypeScript SDK path - search in monorepo root first for pnpm hoisting
    const tssdkPath = this.findTypeScriptSdk(effectiveRoot || undefined);

    console.log(`[LSP] Initialize with rootUri: file://${effectiveRoot}`);
    console.log(`[LSP] Workspace folders count: ${this.workspaceFolders.length}`);

    const initializeParams = {
      processId: process.pid,
      rootUri: `file://${effectiveRoot}`,
      rootPath: effectiveRoot,
      capabilities: {
        textDocument: {
          synchronization: {
            dynamicRegistration: true,
            willSave: true,
            willSaveWaitUntil: true,
            didSave: true,
          },
          completion: {
            dynamicRegistration: true,
            completionItem: {
              snippetSupport: true,
              commitCharactersSupport: true,
              documentationFormat: ['markdown', 'plaintext'],
              deprecatedSupport: true,
              preselectSupport: true,
              insertReplaceSupport: true,
              labelDetailsSupport: true,
              resolveSupport: {
                properties: ['documentation', 'detail', 'additionalTextEdits'],
              },
            },
            contextSupport: true,
          },
          hover: {
            dynamicRegistration: true,
            contentFormat: ['markdown', 'plaintext'],
          },
          signatureHelp: {
            dynamicRegistration: true,
            signatureInformation: {
              documentationFormat: ['markdown', 'plaintext'],
              parameterInformation: {
                labelOffsetSupport: true,
              },
              activeParameterSupport: true,
            },
            contextSupport: true,
          },
          declaration: {
            dynamicRegistration: true,
            linkSupport: true,
          },
          definition: {
            dynamicRegistration: true,
            linkSupport: true,
          },
          typeDefinition: {
            dynamicRegistration: true,
            linkSupport: true,
          },
          implementation: {
            dynamicRegistration: true,
            linkSupport: true,
          },
          references: {
            dynamicRegistration: true,
          },
          documentHighlight: {
            dynamicRegistration: true,
          },
          documentSymbol: {
            dynamicRegistration: true,
            symbolKind: {
              valueSet: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26],
            },
            hierarchicalDocumentSymbolSupport: true,
          },
          codeAction: {
            dynamicRegistration: true,
            codeActionLiteralSupport: {
              codeActionKind: {
                valueSet: ['', 'quickfix', 'refactor', 'refactor.extract', 'refactor.inline', 'refactor.rewrite', 'source', 'source.organizeImports'],
              },
            },
            isPreferredSupport: true,
            resolveSupport: {
              properties: ['edit'],
            },
          },
          codeLens: {
            dynamicRegistration: true,
          },
          formatting: {
            dynamicRegistration: true,
          },
          rangeFormatting: {
            dynamicRegistration: true,
          },
          onTypeFormatting: {
            dynamicRegistration: true,
          },
          rename: {
            dynamicRegistration: true,
            prepareSupport: true,
          },
          publishDiagnostics: {
            relatedInformation: true,
            tagSupport: {
              valueSet: [1, 2],
            },
            versionSupport: true,
            codeDescriptionSupport: true,
            dataSupport: true,
          },
          foldingRange: {
            dynamicRegistration: true,
            rangeLimit: 5000,
            lineFoldingOnly: true,
          },
          selectionRange: {
            dynamicRegistration: true,
          },
          semanticTokens: {
            dynamicRegistration: true,
            requests: {
              range: true,
              full: {
                delta: true,
              },
            },
            tokenTypes: [
              'namespace', 'type', 'class', 'enum', 'interface', 'struct', 'typeParameter',
              'parameter', 'variable', 'property', 'enumMember', 'event', 'function',
              'method', 'macro', 'keyword', 'modifier', 'comment', 'string', 'number',
              'regexp', 'operator',
            ],
            tokenModifiers: [
              'declaration', 'definition', 'readonly', 'static', 'deprecated',
              'abstract', 'async', 'modification', 'documentation', 'defaultLibrary',
            ],
            formats: ['relative'],
            overlappingTokenSupport: false,
            multilineTokenSupport: false,
          },
          inlayHint: {
            dynamicRegistration: true,
            resolveSupport: {
              properties: ['tooltip', 'textEdits', 'label.tooltip', 'label.location', 'label.command'],
            },
          },
        },
        workspace: {
          applyEdit: true,
          workspaceEdit: {
            documentChanges: true,
            resourceOperations: ['create', 'rename', 'delete'],
          },
          didChangeConfiguration: {
            dynamicRegistration: true,
          },
          didChangeWatchedFiles: {
            dynamicRegistration: true,
          },
          symbol: {
            dynamicRegistration: true,
            symbolKind: {
              valueSet: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26],
            },
          },
          executeCommand: {
            dynamicRegistration: true,
          },
          configuration: true,
          workspaceFolders: true,
        },
        window: {
          workDoneProgress: true,
          showMessage: {
            messageActionItem: {
              additionalPropertiesSupport: true,
            },
          },
          showDocument: {
            support: true,
          },
        },
      },
      // Use discovered workspace folders for monorepo support, or default to rootPath
      workspaceFolders: this.workspaceFolders.length > 0
        ? this.workspaceFolders
        : [{ uri: `file://${effectiveRoot}`, name: 'workspace' }],
      initializationOptions: {
        preferences: {
          includeInlayParameterNameHints: 'all',
          includeInlayParameterNameHintsWhenArgumentMatchesName: true,
          includeInlayFunctionParameterTypeHints: true,
          includeInlayVariableTypeHints: true,
          includeInlayVariableTypeHintsWhenTypeMatchesName: true,
          includeInlayPropertyDeclarationTypeHints: true,
          includeInlayFunctionLikeReturnTypeHints: true,
          includeInlayEnumMemberValueHints: true,
        },
        tsserver: {
          logVerbosity: 'off',
          // Tell tsserver where to find the TypeScript SDK
          ...(tssdkPath && { path: tssdkPath }),
        },
        // TypeScript SDK location for module resolution
        ...(tssdkPath && { typescript: { tsdk: tssdkPath } }),
        // Host info helps with module resolution
        hostInfo: 'nexus-lsp',
      },
    };

    this.sendMessage({
      jsonrpc: '2.0',
      id: this.initializeRequestId,
      method: 'initialize',
      params: initializeParams,
    });

    // Set up handler for initialize response
    const initHandler = (message: LSPMessage) => {
      if (message.id === this.initializeRequestId) {
        console.log('[LSP] TypeScript server initialized');
        this.parser.offMessage(initHandler);

        // Send initialized notification
        this.sendMessage({
          jsonrpc: '2.0',
          method: 'initialized',
          params: {},
        });

        // Send workspace/didChangeConfiguration to set up TypeScript properly
        // This is important for module resolution
        this.sendMessage({
          jsonrpc: '2.0',
          method: 'workspace/didChangeConfiguration',
          params: {
            settings: {
              typescript: {
                ...(tssdkPath && { tsdk: tssdkPath }),
                // Enable completions from other modules
                suggest: {
                  autoImports: true,
                  completeFunctionCalls: true,
                },
                // Enable inlay hints
                inlayHints: {
                  parameterNames: { enabled: 'all' },
                  parameterTypes: { enabled: true },
                  variableTypes: { enabled: true },
                  propertyDeclarationTypes: { enabled: true },
                  functionLikeReturnTypes: { enabled: true },
                  enumMemberValues: { enabled: true },
                },
              },
              javascript: {
                ...(tssdkPath && { tsdk: tssdkPath }),
                suggest: {
                  autoImports: true,
                  completeFunctionCalls: true,
                },
              },
            },
          },
        });
        console.log('[LSP] TypeScript configuration sent');
      }
    };
    this.parser.onMessage(initHandler);
  }

  /**
   * Stop the TypeScript language server
   */
  async stop(): Promise<void> {
    if (!this.process) {
      return;
    }

    return new Promise((resolve) => {
      // Send shutdown request
      const shutdownId = ++this.requestId;
      this.sendMessage({
        jsonrpc: '2.0',
        id: shutdownId,
        method: 'shutdown',
        params: null,
      });

      // Send exit notification after a brief delay
      setTimeout(() => {
        this.sendMessage({
          jsonrpc: '2.0',
          method: 'exit',
          params: null,
        });

        // Force kill after timeout
        setTimeout(() => {
          if (this.process) {
            this.process.kill('SIGKILL');
            this.process = null;
          }
          this._isRunning = false;
          this.parser.clear();
          resolve();
        }, 1000);
      }, 100);
    });
  }

  /**
   * Send a message to the language server
   */
  sendMessage(message: LSPMessage): void {
    if (!this.process || !this.process.stdin) {
      console.error('[LSP] Cannot send message: process not running');
      return;
    }

    const content = JSON.stringify(message);
    const header = `Content-Length: ${Buffer.byteLength(content)}\r\n\r\n`;

    try {
      this.process.stdin.write(header + content);
    } catch (error) {
      console.error('[LSP] Failed to send message:', error);
    }
  }

  /**
   * Register a message handler
   */
  onMessage(handler: (message: LSPMessage) => void): void {
    this.parser.onMessage(handler);
  }

  /**
   * Unregister a message handler
   */
  offMessage(handler: (message: LSPMessage) => void): void {
    this.parser.offMessage(handler);
  }
}
