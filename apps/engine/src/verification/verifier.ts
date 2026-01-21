import { spawn } from 'child_process';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import type { Engine } from '../engine.js';

export interface VerificationConfig {
  commands: {
    name: string;
    command: string;
    args?: string[];
    timeout?: number;
  }[];
}

export interface TestResult {
  name: string;
  passed: boolean;
  duration: number;
  output?: string;
  error?: string;
}

export interface VerificationResult {
  verificationId: string;
  targetPath: string;
  passed: boolean;
  duration: number;
  checks: TestResult[];
  timestamp: string;
}

export class Verifier {
  private engine: Engine;
  private runPath: string;

  constructor(engine: Engine, runPath: string) {
    this.engine = engine;
    this.runPath = runPath;
  }

  async runVerification(
    config: VerificationConfig,
    targetPath: string
  ): Promise<VerificationResult> {
    const verificationId = `verify-${Date.now()}`;
    const startTime = Date.now();

    // Emit start event
    await this.engine.appendEvent('VerificationStarted', { kind: 'system', id: 'verifier' }, {
      verificationId,
      branch: targetPath,
      commands: config.commands.map((c) => c.name),
    });

    const results: TestResult[] = [];
    let allPassed = true;

    for (const check of config.commands) {
      const result = await this.runCheck(check, targetPath);
      results.push(result);
      if (!result.passed) {
        allPassed = false;
      }
    }

    const duration = Date.now() - startTime;

    // Create test summary artifact
    const summary: VerificationResult = {
      verificationId,
      targetPath,
      passed: allPassed,
      duration,
      checks: results,
      timestamp: new Date().toISOString(),
    };

    await this.saveTestSummary(summary);

    // Emit finish event
    await this.engine.appendEvent('VerificationFinished', { kind: 'system', id: 'verifier' }, {
      verificationId,
      passed: allPassed,
      summary: `${results.filter(r => r.passed).length}/${results.length} checks passed`,
      artifactPath: join(this.runPath, 'artifacts', 'test-summary.json'),
    });

    return summary;
  }

  private async runCheck(
    check: { name: string; command: string; args?: string[]; timeout?: number },
    cwd: string
  ): Promise<TestResult> {
    const startTime = Date.now();

    return new Promise((resolve) => {
      const timeout = check.timeout || 60000; // Default 1 minute
      let output = '';
      let error = '';

      const proc = spawn(check.command, check.args || [], {
        cwd,
        shell: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      const timer = setTimeout(() => {
        proc.kill('SIGTERM');
        resolve({
          name: check.name,
          passed: false,
          duration: Date.now() - startTime,
          error: `Timeout after ${timeout}ms`,
        });
      }, timeout);

      proc.stdout?.on('data', (data) => {
        output += data.toString();
      });

      proc.stderr?.on('data', (data) => {
        error += data.toString();
      });

      proc.on('exit', (code) => {
        clearTimeout(timer);
        resolve({
          name: check.name,
          passed: code === 0,
          duration: Date.now() - startTime,
          output: output.slice(-5000), // Keep last 5KB
          error: error ? error.slice(-2000) : undefined,
        });
      });

      proc.on('error', (err) => {
        clearTimeout(timer);
        resolve({
          name: check.name,
          passed: false,
          duration: Date.now() - startTime,
          error: err.message,
        });
      });
    });
  }

  private async saveTestSummary(summary: VerificationResult): Promise<void> {
    const artifactsDir = join(this.runPath, 'artifacts');
    await mkdir(artifactsDir, { recursive: true });

    const filePath = join(artifactsDir, 'test-summary.json');
    await writeFile(filePath, JSON.stringify(summary, null, 2));
  }
}
