import { join } from 'path';
import { mkdir, readdir, stat, writeFile, readFile } from 'fs/promises';
import { generateRunId } from '@nexus/shared';
import { EventLog } from '../ledger/event-log.js';
import type { ConfigManager } from '../config/config-manager.js';

export interface RunInfo {
  runId: string;
  isNew: boolean;
  lastSeq: number;
}

export class RunManager {
  private nexusDir: string;
  private configManager: ConfigManager;
  private _currentRunId: string | null = null;
  private _currentRunPath: string | null = null;

  constructor(nexusDir: string, configManager: ConfigManager) {
    this.nexusDir = nexusDir;
    this.configManager = configManager;
  }

  get runsDir(): string {
    return join(this.nexusDir, 'runs');
  }

  get currentRunId(): string | null {
    return this._currentRunId;
  }

  get currentRunPath(): string | null {
    return this._currentRunPath;
  }

  async initializeRun(): Promise<RunInfo> {
    const config = this.configManager.getNexusConfig();

    // Ensure runs directory exists
    await mkdir(this.runsDir, { recursive: true });

    // Check for existing runs
    const existingRuns = await this.listRuns();

    if (config.run.autoResume && existingRuns.length > 0) {
      // Resume latest run
      const latestRun = existingRuns[existingRuns.length - 1];
      return this.resumeRun(latestRun);
    }

    // Create new run
    return this.createNewRun();
  }

  private async createNewRun(): Promise<RunInfo> {
    const runId = generateRunId();
    const runPath = join(this.runsDir, runId);

    await mkdir(runPath, { recursive: true });
    await mkdir(join(runPath, 'artifacts'), { recursive: true });
    await mkdir(join(runPath, 'artifacts', 'diffs'), { recursive: true });

    // Create initial checkpoints manifest
    await writeFile(
      join(runPath, 'checkpoints.json'),
      JSON.stringify({ checkpoints: [] }, null, 2)
    );

    // Create empty events file
    await writeFile(join(runPath, 'events.ndjson'), '');

    this._currentRunId = runId;
    this._currentRunPath = runPath;

    return { runId, isNew: true, lastSeq: 0 };
  }

  private async resumeRun(runId: string): Promise<RunInfo> {
    const runPath = join(this.runsDir, runId);
    const lastSeq = await EventLog.getLastSequenceFromPath(runPath);

    this._currentRunId = runId;
    this._currentRunPath = runPath;

    return { runId, isNew: false, lastSeq };
  }

  async listRuns(): Promise<string[]> {
    try {
      const entries = await readdir(this.runsDir, { withFileTypes: true });
      const runDirs = entries
        .filter((e) => e.isDirectory() && e.name.startsWith('run_'))
        .map((e) => e.name);

      // Sort by name (which includes timestamp)
      return runDirs.sort();
    } catch {
      return [];
    }
  }

  async getRunMetadata(runId: string): Promise<{
    createdAt: Date;
    eventCount: number;
    checkpointCount: number;
  } | null> {
    const runPath = join(this.runsDir, runId);

    try {
      const stats = await stat(runPath);
      const lastSeq = await EventLog.getLastSequenceFromPath(runPath);

      let checkpointCount = 0;
      try {
        const checkpointsContent = await readFile(
          join(runPath, 'checkpoints.json'),
          'utf-8'
        );
        const checkpoints = JSON.parse(checkpointsContent);
        checkpointCount = checkpoints.checkpoints?.length || 0;
      } catch {
        // No checkpoints file
      }

      return {
        createdAt: stats.birthtime,
        eventCount: lastSeq,
        checkpointCount,
      };
    } catch {
      return null;
    }
  }
}
