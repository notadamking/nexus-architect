import { useRef, useEffect, useCallback, useState } from 'react';
import Editor, { OnMount, BeforeMount, Monaco, loader } from '@monaco-editor/react';
import { Loader2, AlertTriangle, CheckCircle, Info, XCircle, Plug, PlugZap } from 'lucide-react';
import { useLSP, getLanguageId } from '../../hooks/useLSP';

// Global state to track Monaco configuration status
let monacoConfigured = false;
let monacoInstance: Monaco | null = null;
let configPromise: Promise<Monaco> | null = null;

/**
 * Configure Monaco to disable built-in TypeScript validation.
 *
 * CRITICAL: This MUST run BEFORE any TypeScript/JavaScript model is created.
 * Monaco registers language features (including DiagnosticsAdapter) when a language
 * is first used. The modeConfiguration.diagnostics setting only affects whether
 * the DiagnosticsAdapter is registered - it cannot be unregistered afterward.
 *
 * We disable Monaco's built-in TypeScript because:
 * - Monaco's TypeScript runs in a browser web worker without access to node_modules
 * - This causes false "Cannot find module" errors for valid imports
 * - We use a server-side LSP (typescript-language-server) that has full project access
 */
function configureMonacoTypeScript(monaco: Monaco): void {
  // CRITICAL: Set modeConfiguration FIRST with diagnostics: false
  // This prevents DiagnosticsAdapter from being registered when TS language activates
  monaco.languages.typescript.typescriptDefaults.setModeConfiguration({
    completionItems: true,  // Keep basic completions
    hovers: false,          // Disable Monaco TS hover (shows false errors) - will use LSP instead
    documentSymbols: true,
    definitions: false,     // Disable - Monaco can't resolve external modules
    references: false,      // Disable - Monaco can't resolve external modules
    documentHighlights: true,
    rename: true,
    diagnostics: false,     // CRITICAL: Prevents DiagnosticsAdapter registration
    documentRangeFormattingEdits: true,
    signatureHelp: false,   // Disable - Monaco can't resolve external types
    onTypeFormattingEdits: true,
    codeActions: false,     // Disable - Monaco shows incorrect quick fixes
    inlayHints: false,      // Disable - Monaco can't infer types from external modules
  });
  monaco.languages.typescript.javascriptDefaults.setModeConfiguration({
    completionItems: true,
    hovers: false,
    documentSymbols: true,
    definitions: false,
    references: false,
    documentHighlights: true,
    rename: true,
    diagnostics: false,
    documentRangeFormattingEdits: true,
    signatureHelp: false,
    onTypeFormattingEdits: true,
    codeActions: false,
    inlayHints: false,
  });

  // Also disable via diagnostics options (belt and suspenders)
  monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions({
    noSemanticValidation: true,
    noSyntaxValidation: true,
  });
  monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({
    noSemanticValidation: true,
    noSyntaxValidation: true,
  });

  // Disable eager model sync to prevent TypeScript worker from pre-processing files
  monaco.languages.typescript.typescriptDefaults.setEagerModelSync(false);
  monaco.languages.typescript.javascriptDefaults.setEagerModelSync(false);
}

/**
 * Ensure Monaco is loaded and configured before use.
 * Returns a promise that resolves when Monaco is ready.
 */
function ensureMonacoConfigured(): Promise<Monaco> {
  if (monacoConfigured && monacoInstance) {
    return Promise.resolve(monacoInstance);
  }

  if (configPromise) {
    return configPromise;
  }

  configPromise = loader.init().then((monaco) => {
    // Configure TypeScript BEFORE any editor uses it
    configureMonacoTypeScript(monaco);
    monacoInstance = monaco;
    monacoConfigured = true;
    console.log('[Monaco Config] TypeScript configuration applied successfully');
    return monaco;
  });

  return configPromise;
}

// Start loading Monaco immediately at module load time
// This ensures Monaco is configured as early as possible
ensureMonacoConfigured();

// Type for Monaco editor instance - extracted from OnMount callback
type MonacoEditor = Parameters<OnMount>[0];

export interface Diagnostic {
  line: number;
  column: number;
  endLine?: number;
  endColumn?: number;
  message: string;
  severity: 'error' | 'warning' | 'info' | 'hint';
  source?: string;
  code?: string | number;
}

export interface CodeEditorProps {
  content: string;
  filePath: string;
  fileName: string;
  language?: string;
  readOnly?: boolean;
  diagnostics?: Diagnostic[];
  onContentChange?: (content: string) => void;
  onFormat?: () => void;
  onSave?: (content: string) => void;
}

// Map file extensions to Monaco Editor language identifiers
function getMonacoLanguage(fileName: string): string {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  const languageMap: Record<string, string> = {
    ts: 'typescript',
    tsx: 'typescript',
    js: 'javascript',
    jsx: 'javascript',
    mjs: 'javascript',
    cjs: 'javascript',
    json: 'json',
    jsonc: 'json',
    md: 'markdown',
    mdx: 'markdown',
    css: 'css',
    scss: 'scss',
    sass: 'scss',
    less: 'less',
    html: 'html',
    htm: 'html',
    xml: 'xml',
    svg: 'xml',
    py: 'python',
    pyw: 'python',
    pyi: 'python',
    sh: 'shell',
    bash: 'shell',
    zsh: 'shell',
    fish: 'shell',
    yml: 'yaml',
    yaml: 'yaml',
    toml: 'ini',
    ini: 'ini',
    cfg: 'ini',
    sql: 'sql',
    go: 'go',
    rs: 'rust',
    java: 'java',
    c: 'c',
    cpp: 'cpp',
    cc: 'cpp',
    cxx: 'cpp',
    h: 'c',
    hpp: 'cpp',
    hxx: 'cpp',
    rb: 'ruby',
    php: 'php',
    swift: 'swift',
    kt: 'kotlin',
    kts: 'kotlin',
    scala: 'scala',
    r: 'r',
    graphql: 'graphql',
    gql: 'graphql',
    dockerfile: 'dockerfile',
    makefile: 'makefile',
    cmake: 'cmake',
    lua: 'lua',
    perl: 'perl',
    vue: 'vue',
    svelte: 'html',
  };

  // Handle special filenames
  const lowerName = fileName.toLowerCase();
  if (lowerName === 'dockerfile' || lowerName.startsWith('dockerfile.')) return 'dockerfile';
  if (lowerName === 'makefile' || lowerName === 'gnumakefile') return 'makefile';
  if (lowerName === 'cmakelists.txt') return 'cmake';
  if (lowerName === '.env' || lowerName.startsWith('.env.')) return 'ini';
  if (lowerName === '.gitignore' || lowerName === '.dockerignore') return 'ignore';

  return languageMap[ext] || 'plaintext';
}

// Map severity to Monaco marker severity
function getSeverity(severity: Diagnostic['severity']): number {
  switch (severity) {
    case 'error': return 8; // MarkerSeverity.Error
    case 'warning': return 4; // MarkerSeverity.Warning
    case 'info': return 2; // MarkerSeverity.Info
    case 'hint': return 1; // MarkerSeverity.Hint
    default: return 2;
  }
}

export function CodeEditor({
  content,
  filePath,
  fileName,
  language,
  readOnly = true,
  diagnostics = [],
  onContentChange,
  onFormat,
  onSave,
}: CodeEditorProps) {
  const editorRef = useRef<MonacoEditor | null>(null);
  const monacoRef = useRef<Monaco | null>(null);
  const [isFormatting, setIsFormatting] = useState(false);
  const [editorReady, setEditorReady] = useState(false);
  const [monacoReady, setMonacoReady] = useState(monacoConfigured);

  // Ensure Monaco is configured before rendering the editor
  useEffect(() => {
    if (!monacoReady) {
      ensureMonacoConfigured().then(() => {
        setMonacoReady(true);
      });
    }
  }, [monacoReady]);

  // Track content to detect external changes (e.g., from formatting)
  const lastContentRef = useRef(content);
  const pendingCursorRestoreRef = useRef<{ lineNumber: number; column: number } | null>(null);

  // Use refs for callbacks to avoid stale closure issues
  const onSaveRef = useRef(onSave);
  const onFormatRef = useRef(onFormat);
  const readOnlyRef = useRef(readOnly);

  // Keep refs updated with latest props
  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  useEffect(() => {
    onFormatRef.current = onFormat;
  }, [onFormat]);

  useEffect(() => {
    readOnlyRef.current = readOnly;
  }, [readOnly]);

  // Restore cursor position when content changes externally (e.g., from formatting)
  useEffect(() => {
    if (!editorRef.current) return;

    // Check if content changed externally (not from user typing in the editor)
    const currentEditorContent = editorRef.current.getValue();
    if (content !== lastContentRef.current && content !== currentEditorContent) {
      // Content changed externally - save current cursor position before update
      const position = editorRef.current.getPosition();
      if (position) {
        pendingCursorRestoreRef.current = position;
      }
    }

    lastContentRef.current = content;
  }, [content]);

  // Restore cursor after Monaco updates its content
  useEffect(() => {
    if (!editorRef.current || !pendingCursorRestoreRef.current) return;

    // Use a microtask to ensure Monaco has finished updating
    queueMicrotask(() => {
      if (editorRef.current && pendingCursorRestoreRef.current) {
        const model = editorRef.current.getModel();
        if (model) {
          // Ensure position is valid for the new content
          const maxLine = model.getLineCount();
          const targetLine = Math.min(pendingCursorRestoreRef.current.lineNumber, maxLine);
          const maxColumn = model.getLineMaxColumn(targetLine);
          const targetColumn = Math.min(pendingCursorRestoreRef.current.column, maxColumn);

          editorRef.current.setPosition({ lineNumber: targetLine, column: targetColumn });
          editorRef.current.revealPositionInCenterIfOutsideViewport({ lineNumber: targetLine, column: targetColumn });
        }
        pendingCursorRestoreRef.current = null;
      }
    });
  }, [content]);

  const detectedLanguage = language || getMonacoLanguage(fileName);
  const lspLanguageId = getLanguageId(fileName);

  // Integrate with LSP for IntelliSense support
  const { isConnected: lspConnected, syncContent, diagnostics: lspDiagnostics } = useLSP({
    filePath,
    languageId: lspLanguageId,
    content,
    monaco: monacoRef.current,
    editor: editorRef.current,
  });

  // Configure Monaco before mounting
  // Note: Primary configuration already happened via ensureMonacoConfigured()
  // This is a safety measure to re-apply settings in case of edge cases
  const handleBeforeMount: BeforeMount = (monaco) => {
    monacoRef.current = monaco;

    // Re-apply TypeScript configuration as a safety measure
    // The primary configuration happened in ensureMonacoConfigured() which runs
    // before this component mounts. This ensures settings persist.
    configureMonacoTypeScript(monaco);

    // Configure TypeScript compiler options
    monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
      target: monaco.languages.typescript.ScriptTarget.ESNext,
      module: monaco.languages.typescript.ModuleKind.ESNext,
      moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
      allowJs: true,
      checkJs: false,
      strict: false,
      noEmit: true,
      esModuleInterop: true,
      skipLibCheck: true,
      allowSyntheticDefaultImports: true,
      jsx: monaco.languages.typescript.JsxEmit.React,
      noLib: true,
      allowNonTsExtensions: true,
    });

    monaco.languages.typescript.javascriptDefaults.setCompilerOptions({
      target: monaco.languages.typescript.ScriptTarget.ESNext,
      module: monaco.languages.typescript.ModuleKind.ESNext,
      moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
      allowJs: true,
      checkJs: false,
      noEmit: true,
      esModuleInterop: true,
      jsx: monaco.languages.typescript.JsxEmit.React,
      noLib: true,
      allowNonTsExtensions: true,
    });
  };

  // Handle editor mount
  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    setEditorReady(true);

    // Clear any TypeScript markers that might exist from a previous session
    const model = editor.getModel();
    if (model) {
      monaco.editor.setModelMarkers(model, 'typescript', []);
    }

    // Add keyboard shortcuts - use refs to always get latest callbacks
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      if (onSaveRef.current && !readOnlyRef.current) {
        onSaveRef.current(editor.getValue());
      }
    });

    editor.addCommand(monaco.KeyMod.Shift | monaco.KeyMod.Alt | monaco.KeyCode.KeyF, () => {
      if (onFormatRef.current) {
        handleFormat();
      }
    });

    // Focus the editor
    editor.focus();
  };

  // Update diagnostics markers when diagnostics change
  useEffect(() => {
    if (!editorRef.current || !monacoRef.current) return;

    const model = editorRef.current.getModel();
    if (!model) return;

    const markers = diagnostics.map((d) => ({
      startLineNumber: d.line,
      startColumn: d.column,
      endLineNumber: d.endLine || d.line,
      endColumn: d.endColumn || d.column + 1,
      message: d.source ? `[${d.source}] ${d.message}` : d.message,
      severity: getSeverity(d.severity),
      source: d.source,
      code: d.code?.toString(),
    }));

    monacoRef.current.editor.setModelMarkers(model, 'linter', markers);
  }, [diagnostics]);

  // Listen for marker changes and clear Monaco's built-in TypeScript markers
  // Monaco's TypeScript worker adds markers asynchronously, so we need to clear them when they appear
  useEffect(() => {
    if (!editorReady || !monacoRef.current || !editorRef.current) return;

    const model = editorRef.current.getModel();
    if (!model) return;

    const monaco = monacoRef.current;
    const modelUri = model.uri;

    // Function to clear TypeScript markers
    const clearTsMarkers = () => {
      // Get all markers for this model
      const allMarkers = monaco.editor.getModelMarkers({ resource: modelUri });

      // Check if there are any 'typescript' markers
      const tsMarkers = allMarkers.filter((m: { owner: string }) => m.owner === 'typescript');
      if (tsMarkers.length > 0) {
        // Clear TypeScript markers
        monaco.editor.setModelMarkers(model, 'typescript', []);
      }
    };

    // Clear immediately
    clearTsMarkers();

    // Set up a listener to clear markers whenever they change
    const disposable = monaco.editor.onDidChangeMarkers((uris: readonly unknown[]) => {
      if (uris.some((uri: unknown) => String(uri) === modelUri.toString())) {
        // Delay slightly to let Monaco finish adding markers
        setTimeout(clearTsMarkers, 10);
      }
    });

    // Also clear periodically to catch any stragglers
    const interval = setInterval(clearTsMarkers, 200);

    return () => {
      disposable.dispose();
      clearInterval(interval);
    };
  }, [editorReady, filePath]);

  // Handle format action
  const handleFormat = useCallback(() => {
    if (!onFormat || isFormatting) return;

    setIsFormatting(true);
    try {
      onFormat();
    } finally {
      setIsFormatting(false);
    }
  }, [onFormat, isFormatting]);

  // Count diagnostics by severity (from both props and LSP)
  // Prop diagnostics use string severity, LSP diagnostics use numbers (1=Error, 2=Warning, 3=Info, 4=Hint)
  const propErrorCount = diagnostics.filter((d) => d.severity === 'error').length;
  const propWarningCount = diagnostics.filter((d) => d.severity === 'warning').length;
  const propInfoCount = diagnostics.filter((d) => d.severity === 'info' || d.severity === 'hint').length;

  const lspErrorCount = lspDiagnostics.filter((d) => d.severity === 1).length;
  const lspWarningCount = lspDiagnostics.filter((d) => d.severity === 2).length;
  const lspInfoCount = lspDiagnostics.filter((d) => d.severity === 3 || d.severity === 4).length;

  const errorCount = propErrorCount + lspErrorCount;
  const warningCount = propWarningCount + lspWarningCount;
  const infoCount = propInfoCount + lspInfoCount;
  const totalDiagnostics = diagnostics.length + lspDiagnostics.length;

  // Wait for Monaco to be configured before rendering the editor
  // This ensures TypeScript diagnostics are disabled BEFORE any TS model is created
  if (!monacoReady) {
    return (
      <div className="flex flex-col h-full" data-testid="code-editor-container">
        <div className="flex-1 flex items-center justify-center bg-bg-tertiary" data-testid="monaco-editor-wrapper">
          <div className="flex items-center gap-3 text-text-muted">
            <Loader2 size={24} className="animate-spin" />
            <span className="text-[13px]">Configuring editor...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full" data-testid="code-editor-container">
      {/* Status Bar */}
      <div className="flex items-center gap-3 px-4 py-2 bg-bg-tertiary border-b border-border-subtle" data-testid="diagnostics-bar">
        {/* LSP Connection Status */}
        <span
          className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[12px] font-medium ${
            lspConnected
              ? 'bg-emerald/10 text-emerald'
              : 'bg-bg-elevated text-text-muted'
          }`}
          title={lspConnected ? 'LSP Connected - IntelliSense enabled' : 'LSP Disconnected'}
        >
          {lspConnected ? <PlugZap size={14} /> : <Plug size={14} />}
          {lspConnected ? 'IntelliSense' : 'Basic'}
        </span>

        {/* Diagnostics */}
        {errorCount > 0 && (
          <span className="flex items-center gap-1.5 px-2 py-1 rounded-md text-[12px] font-medium bg-error/10 text-error">
            <XCircle size={14} />
            {errorCount} {errorCount === 1 ? 'error' : 'errors'}
          </span>
        )}
        {warningCount > 0 && (
          <span className="flex items-center gap-1.5 px-2 py-1 rounded-md text-[12px] font-medium bg-amber/10 text-amber">
            <AlertTriangle size={14} />
            {warningCount} {warningCount === 1 ? 'warning' : 'warnings'}
          </span>
        )}
        {infoCount > 0 && (
          <span className="flex items-center gap-1.5 px-2 py-1 rounded-md text-[12px] font-medium bg-info/10 text-info">
            <Info size={14} />
            {infoCount}
          </span>
        )}
        {totalDiagnostics === 0 && errorCount === 0 && warningCount === 0 && (
          <span className="flex items-center gap-1.5 px-2 py-1 rounded-md text-[12px] font-medium bg-emerald/10 text-emerald" data-testid="no-issues-badge">
            <CheckCircle size={14} />
            No issues
          </span>
        )}
      </div>

      {/* Monaco Editor */}
      <div className="flex-1 overflow-hidden" data-testid="monaco-editor-wrapper">
        <Editor
          height="100%"
          language={detectedLanguage}
          value={content}
          path={filePath}
          theme="vs-dark"
          options={{
            readOnly,
            minimap: { enabled: true },
            fontSize: 13,
            fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', Menlo, Monaco, 'Courier New', monospace",
            fontLigatures: true,
            lineNumbers: 'on',
            scrollBeyondLastLine: false,
            wordWrap: 'off',
            folding: true,
            foldingStrategy: 'indentation',
            renderLineHighlight: 'line',
            selectOnLineNumbers: true,
            automaticLayout: true,
            fixedOverflowWidgets: true, // Render hover/suggestions outside editor container
            padding: { top: 8, bottom: 8 },
            scrollbar: {
              verticalScrollbarSize: 10,
              horizontalScrollbarSize: 10,
            },
            suggest: {
              showKeywords: true,
              showSnippets: true,
              showClasses: true,
              showFunctions: true,
              showVariables: true,
              showModules: true,
            },
            quickSuggestions: !readOnly,
            parameterHints: { enabled: !readOnly },
            formatOnPaste: !readOnly,
            formatOnType: !readOnly,
            tabSize: 2,
            insertSpaces: true,
            bracketPairColorization: { enabled: true },
            guides: {
              bracketPairs: true,
              indentation: true,
            },
            renderWhitespace: 'selection',
            cursorBlinking: 'smooth',
            cursorSmoothCaretAnimation: 'on',
            smoothScrolling: true,
          }}
          beforeMount={handleBeforeMount}
          onMount={handleMount}
          onChange={(value) => {
            if (value !== undefined) {
              // Sync content with LSP server
              syncContent(value);
              // Notify parent of content change
              if (onContentChange) {
                onContentChange(value);
              }
            }
          }}
          loading={
            <div className="flex items-center justify-center h-full gap-3 text-text-muted">
              <Loader2 size={24} className="animate-spin" />
              <span className="text-[13px]">Loading editor...</span>
            </div>
          }
        />
      </div>

      {/* Format indicator */}
      {isFormatting && (
        <div className="absolute bottom-4 right-4 flex items-center gap-2 px-3 py-2 bg-bg-elevated border border-border rounded-lg shadow-lg text-[12px] text-text-secondary">
          <Loader2 size={14} className="animate-spin" />
          Formatting...
        </div>
      )}
    </div>
  );
}
