import { exec, spawn } from 'child_process';
import { readFile } from 'fs/promises'; 
import { join, extname } from 'path';
import { promisify } from 'util';

const execAsync = promisify(exec);

// Helper to run a command with stdin input
async function execWithInput(
  command: string,
  args: string[],
  input: string,
  cwd: string
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (data) => (stdout += data.toString()));
    child.stderr.on('data', (data) => (stderr += data.toString()));

    child.on('close', (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject(new Error(`Process exited with code ${code}: ${stderr}`));
      }
    });

    child.on('error', reject);

    child.stdin.write(input);
    child.stdin.end();
  });
}

export interface Diagnostic {
  line: number;
  column: number;
  endLine?: number;
  endColumn?: number;
  message: string;
  severity: 'error' | 'warning' | 'info' | 'hint';
  source?: string;
  code?: string | number;
  fix?: {
    range: { start: { line: number; column: number }; end: { line: number; column: number } };
    text: string;
  };
}

export interface LintResult {
  success: boolean;
  diagnostics: Diagnostic[];
  toolUsed?: string;
  error?: string;
}

export interface FormatResult {
  success: boolean;
  content?: string;
  toolUsed?: string;
  error?: string;
}

export interface ToolAvailability {
  eslint: boolean;
  prettier: boolean;
  ruff: boolean;
}

export class DevToolsService {
  private cwd: string;
  private toolAvailability: ToolAvailability | null = null;

  constructor(cwd: string) {
    this.cwd = cwd;
  }

  /**
   * Detect which dev tools are available in the project
   */
  async detectTools(): Promise<ToolAvailability> {
    if (this.toolAvailability) {
      return this.toolAvailability;
    }

    const [eslint, prettier, ruff] = await Promise.all([
      this.hasPackageDependency('eslint'),
      this.hasPackageDependency('prettier'),
      this.hasSystemTool('ruff'),
    ]);

    this.toolAvailability = { eslint, prettier, ruff };
    return this.toolAvailability;
  }

  /**
   * Invalidate tool cache (call when package.json changes)
   */
  invalidateCache(): void {
    this.toolAvailability = null;
  }

  /**
   * Check if a package is a dependency or devDependency
   */
  private async hasPackageDependency(packageName: string): Promise<boolean> {
    try {
      const pkgPath = join(this.cwd, 'package.json');
      const content = await readFile(pkgPath, 'utf-8');
      const pkg = JSON.parse(content);

      const deps = pkg.dependencies || {};
      const devDeps = pkg.devDependencies || {};

      return packageName in deps || packageName in devDeps;
    } catch {
      return false;
    }
  }

  /**
   * Check if a system tool is available
   */
  private async hasSystemTool(toolName: string): Promise<boolean> {
    try {
      await execAsync(`which ${toolName}`);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Lint a file using the appropriate tool
   */
  async lintFile(filePath: string): Promise<LintResult> {
    const ext = extname(filePath).toLowerCase();
    const absolutePath = join(this.cwd, filePath);
    const tools = await this.detectTools();

    // Python files: use ruff
    if (ext === '.py' || ext === '.pyi' || ext === '.pyw') {
      if (tools.ruff) {
        return this.lintWithRuff(absolutePath);
      }
      return { success: true, diagnostics: [], error: 'Ruff not available' };
    }

    // JavaScript/TypeScript files: use ESLint
    if (['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs'].includes(ext)) {
      if (tools.eslint) {
        return this.lintWithEslint(absolutePath);
      }
      return { success: true, diagnostics: [], error: 'ESLint not available (add eslint as a dev dependency)' };
    }

    return { success: true, diagnostics: [] };
  }

  /**
   * Lint with ESLint
   */
  private async lintWithEslint(absolutePath: string): Promise<LintResult> {
    try {
      // Use npx to run the project's ESLint
      const { stdout } = await execAsync(
        `npx eslint --format json "${absolutePath}"`,
        { cwd: this.cwd, maxBuffer: 10 * 1024 * 1024 }
      );

      const results = JSON.parse(stdout);
      const diagnostics: Diagnostic[] = [];

      for (const result of results) {
        for (const msg of result.messages || []) {
          diagnostics.push({
            line: msg.line || 1,
            column: msg.column || 1,
            endLine: msg.endLine,
            endColumn: msg.endColumn,
            message: msg.message,
            severity: msg.severity === 2 ? 'error' : 'warning',
            source: 'eslint',
            code: msg.ruleId,
            fix: msg.fix ? {
              range: {
                start: { line: msg.line, column: msg.column },
                end: { line: msg.endLine || msg.line, column: msg.endColumn || msg.column },
              },
              text: msg.fix.text,
            } : undefined,
          });
        }
      }

      return { success: true, diagnostics, toolUsed: 'eslint' };
    } catch (error: unknown) {
      // ESLint exits with code 1 when there are errors, but still outputs JSON
      if (error && typeof error === 'object' && 'stdout' in error) {
        try {
          const results = JSON.parse((error as { stdout: string }).stdout);
          const diagnostics: Diagnostic[] = [];

          for (const result of results) {
            for (const msg of result.messages || []) {
              diagnostics.push({
                line: msg.line || 1,
                column: msg.column || 1,
                endLine: msg.endLine,
                endColumn: msg.endColumn,
                message: msg.message,
                severity: msg.severity === 2 ? 'error' : 'warning',
                source: 'eslint',
                code: msg.ruleId,
              });
            }
          }

          return { success: true, diagnostics, toolUsed: 'eslint' };
        } catch {
          // Failed to parse output
        }
      }

      return {
        success: false,
        diagnostics: [],
        error: `ESLint failed: ${error}`,
      };
    }
  }

  /**
   * Lint with Ruff
   */
  private async lintWithRuff(absolutePath: string): Promise<LintResult> {
    try {
      const { stdout } = await execAsync(
        `ruff check --output-format json "${absolutePath}"`,
        { cwd: this.cwd, maxBuffer: 10 * 1024 * 1024 }
      );

      const results = JSON.parse(stdout || '[]');
      const diagnostics: Diagnostic[] = [];

      for (const result of results) {
        diagnostics.push({
          line: result.location?.row || 1,
          column: result.location?.column || 1,
          endLine: result.end_location?.row,
          endColumn: result.end_location?.column,
          message: result.message,
          severity: result.code?.startsWith('E') || result.code?.startsWith('F') ? 'error' : 'warning',
          source: 'ruff',
          code: result.code,
        });
      }

      return { success: true, diagnostics, toolUsed: 'ruff' };
    } catch (error: unknown) {
      // Ruff may exit non-zero with lint errors
      if (error && typeof error === 'object' && 'stdout' in error) {
        try {
          const results = JSON.parse((error as { stdout: string }).stdout || '[]');
          const diagnostics: Diagnostic[] = [];

          for (const result of results) {
            diagnostics.push({
              line: result.location?.row || 1,
              column: result.location?.column || 1,
              endLine: result.end_location?.row,
              endColumn: result.end_location?.column,
              message: result.message,
              severity: result.code?.startsWith('E') || result.code?.startsWith('F') ? 'error' : 'warning',
              source: 'ruff',
              code: result.code,
            });
          }

          return { success: true, diagnostics, toolUsed: 'ruff' };
        } catch {
          // Failed to parse output
        }
      }

      return {
        success: false,
        diagnostics: [],
        error: `Ruff failed: ${error}`,
      };
    }
  }

  /**
   * Format a file using the appropriate tool
   * @param filePath - Path to the file (relative to cwd)
   * @param content - Optional content to format (if not provided, reads from disk)
   */
  async formatFile(filePath: string, content?: string): Promise<FormatResult> {
    const ext = extname(filePath).toLowerCase();
    const absolutePath = join(this.cwd, filePath);
    const tools = await this.detectTools();

    // Python files: use ruff format
    if (ext === '.py' || ext === '.pyi' || ext === '.pyw') {
      if (tools.ruff) {
        return this.formatWithRuff(absolutePath, content);
      }
      return { success: false, error: 'Ruff not available for Python formatting' };
    }

    // Files that Prettier can format
    const prettierExts = ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.json', '.css', '.scss', '.less', '.md', '.mdx', '.html', '.yml', '.yaml', '.graphql', '.gql'];
    if (prettierExts.includes(ext)) {
      if (tools.prettier) {
        return this.formatWithPrettier(absolutePath, content);
      }
      return { success: false, error: 'Prettier not available (add prettier as a dev dependency)' };
    }

    return { success: false, error: `No formatter available for ${ext} files` };
  }

  /**
   * Format with Prettier
   */
  private async formatWithPrettier(absolutePath: string, content?: string): Promise<FormatResult> {
    try {
      if (content !== undefined) {
        // Format content via stdin
        const { stdout } = await execWithInput(
          'npx',
          ['prettier', '--stdin-filepath', absolutePath],
          content,
          this.cwd
        );
        return { success: true, content: stdout, toolUsed: 'prettier' };
      } else {
        // Format file from disk
        const { stdout } = await execAsync(
          `npx prettier "${absolutePath}"`,
          { cwd: this.cwd, maxBuffer: 10 * 1024 * 1024 }
        );
        return { success: true, content: stdout, toolUsed: 'prettier' };
      }
    } catch (error) {
      return {
        success: false,
        error: `Prettier failed: ${error}`,
      };
    }
  }

  /**
   * Format with Ruff
   */
  private async formatWithRuff(absolutePath: string, content?: string): Promise<FormatResult> {
    try {
      // Get content from parameter or read from disk
      const original = content !== undefined ? content : await readFile(absolutePath, 'utf-8');

      // Run ruff format with stdin/stdout
      const { stdout } = await execWithInput(
        'ruff',
        ['format', '--stdin-filename', absolutePath, '-'],
        original,
        this.cwd
      );

      return { success: true, content: stdout, toolUsed: 'ruff' };
    } catch (error) {
      return {
        success: false,
        error: `Ruff format failed: ${error}`,
      };
    }
  }
}
