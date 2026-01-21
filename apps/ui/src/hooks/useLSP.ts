import { useEffect, useRef, useCallback, useState } from 'react';
import { useStore } from '../store';
import { lspClient } from '../services/lsp-client';
import type { Monaco } from '@monaco-editor/react';
import type { LSPJsonRpcMessage } from '@nexus/shared';

// Monaco editor type
type MonacoEditor = Parameters<import('@monaco-editor/react').OnMount>[0];

interface UseLSPOptions {
  filePath: string;
  languageId: string;
  content: string;
  monaco: Monaco | null;
  editor: MonacoEditor | null;
}

interface DiagnosticInfo {
  severity: 1 | 2 | 3 | 4; // Error, Warning, Info, Hint
  range: {
    start: { line: number; character: number };
    end: { line: number; character: number };
  };
  message: string;
  source?: string;
  code?: number | string;
}

/**
 * Hook to manage LSP connection for Monaco Editor
 */
export function useLSP({ filePath, languageId, content, monaco, editor }: UseLSPOptions) {
  const ws = useStore((s) => s._ws);
  const [isConnected, setIsConnected] = useState(false);
  const [diagnostics, setDiagnostics] = useState<DiagnosticInfo[]>([]);
  const documentVersionRef = useRef(0);
  const contentRef = useRef(content);
  const documentOpenRef = useRef(false);
  const unsubscribeRef = useRef<(() => void) | null>(null);

  // Get the file URI for LSP
  const getFileUri = useCallback((path: string) => {
    // Convert to file:// URI format
    if (path.startsWith('/')) {
      return `file://${path}`;
    }
    return `file:///${path}`;
  }, []);

  // Connect LSP client to the WebSocket
  useEffect(() => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      lspClient.connect(ws);
      setIsConnected(true);
    } else {
      setIsConnected(false);
    }
  }, [ws]);

  // Handle diagnostics from the language server
  useEffect(() => {
    if (!isConnected) return;

    const handleDiagnostics = (message: LSPJsonRpcMessage) => {
      if (message.method === 'textDocument/publishDiagnostics') {
        const params = message.params as {
          uri: string;
          diagnostics: DiagnosticInfo[];
        };

        // Only update if this is for our document
        const fileUri = getFileUri(filePath);
        if (params.uri === fileUri) {
          setDiagnostics(params.diagnostics || []);
        }
      }
    };

    // Subscribe to diagnostics
    const unsubscribe = lspClient.onMessage('textDocument/publishDiagnostics', handleDiagnostics);
    unsubscribeRef.current = unsubscribe;

    return () => {
      unsubscribe();
      unsubscribeRef.current = null;
    };
  }, [isConnected, filePath, getFileUri]);

  // Update Monaco markers when diagnostics change
  useEffect(() => {
    if (!monaco || !editor) return;

    const model = editor.getModel();
    if (!model) return;

    const markers = diagnostics.map((d) => ({
      severity: d.severity === 1 ? monaco.MarkerSeverity.Error :
                d.severity === 2 ? monaco.MarkerSeverity.Warning :
                d.severity === 3 ? monaco.MarkerSeverity.Info :
                monaco.MarkerSeverity.Hint,
      startLineNumber: d.range.start.line + 1,
      startColumn: d.range.start.character + 1,
      endLineNumber: d.range.end.line + 1,
      endColumn: d.range.end.character + 1,
      message: d.message,
      source: d.source || 'typescript',
      code: d.code?.toString(),
    }));

    monaco.editor.setModelMarkers(model, 'lsp', markers);
  }, [diagnostics, monaco, editor]);

  // Open document when component mounts or file changes
  useEffect(() => {
    if (!isConnected || !filePath || !languageId) return;

    const fileUri = getFileUri(filePath);

    // Close previous document if any
    if (documentOpenRef.current) {
      lspClient.closeDocument(languageId, fileUri);
    }

    // Reset version for new document
    documentVersionRef.current = 1;
    contentRef.current = content;
    documentOpenRef.current = true;

    // Open the document
    lspClient.openDocument(languageId, fileUri, content, documentVersionRef.current);

    return () => {
      // Close document on unmount
      if (documentOpenRef.current) {
        lspClient.closeDocument(languageId, fileUri);
        documentOpenRef.current = false;
      }
    };
  }, [isConnected, filePath, languageId, getFileUri]);

  // Sync content changes to language server
  const syncContent = useCallback(
    (newContent: string) => {
      if (!isConnected || !filePath || !languageId || !documentOpenRef.current) return;

      // Only sync if content actually changed
      if (newContent === contentRef.current) return;

      contentRef.current = newContent;
      documentVersionRef.current++;

      const fileUri = getFileUri(filePath);
      lspClient.changeDocument(languageId, fileUri, newContent, documentVersionRef.current);
    },
    [isConnected, filePath, languageId, getFileUri]
  );

  // Request completions
  const getCompletions = useCallback(
    async (line: number, character: number) => {
      if (!isConnected || !filePath || !languageId) return null;

      const fileUri = getFileUri(filePath);
      try {
        return await lspClient.getCompletions(languageId, fileUri, line, character);
      } catch (error) {
        console.error('[LSP] Completion error:', error);
        return null;
      }
    },
    [isConnected, filePath, languageId, getFileUri]
  );

  // Request hover information
  const getHover = useCallback(
    async (line: number, character: number) => {
      if (!isConnected || !filePath || !languageId) return null;

      const fileUri = getFileUri(filePath);
      try {
        return await lspClient.getHover(languageId, fileUri, line, character);
      } catch (error) {
        console.error('[LSP] Hover error:', error);
        return null;
      }
    },
    [isConnected, filePath, languageId, getFileUri]
  );

  // Request definition
  const getDefinition = useCallback(
    async (line: number, character: number) => {
      if (!isConnected || !filePath || !languageId) return null;

      const fileUri = getFileUri(filePath);
      try {
        return await lspClient.getDefinition(languageId, fileUri, line, character);
      } catch (error) {
        console.error('[LSP] Definition error:', error);
        return null;
      }
    },
    [isConnected, filePath, languageId, getFileUri]
  );

  // Request signature help
  const getSignatureHelp = useCallback(
    async (line: number, character: number) => {
      if (!isConnected || !filePath || !languageId) return null;

      const fileUri = getFileUri(filePath);
      try {
        return await lspClient.getSignatureHelp(languageId, fileUri, line, character);
      } catch (error) {
        console.error('[LSP] Signature help error:', error);
        return null;
      }
    },
    [isConnected, filePath, languageId, getFileUri]
  );

  return {
    isConnected,
    diagnostics,
    syncContent,
    getCompletions,
    getHover,
    getDefinition,
    getSignatureHelp,
  };
}

/**
 * Map file extension to LSP language ID
 */
export function getLanguageId(fileName: string): string {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  const languageMap: Record<string, string> = {
    ts: 'typescript',
    tsx: 'typescriptreact',
    js: 'javascript',
    jsx: 'javascriptreact',
    mjs: 'javascript',
    cjs: 'javascript',
    json: 'json',
    jsonc: 'json',
    md: 'markdown',
    mdx: 'markdown',
    css: 'css',
    scss: 'scss',
    less: 'less',
    html: 'html',
    htm: 'html',
    py: 'python',
    yml: 'yaml',
    yaml: 'yaml',
    go: 'go',
    rs: 'rust',
    java: 'java',
    c: 'c',
    cpp: 'cpp',
    h: 'c',
    hpp: 'cpp',
  };

  return languageMap[ext] || 'plaintext';
}
