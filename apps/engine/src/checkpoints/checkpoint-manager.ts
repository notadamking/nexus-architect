import { readFile, writeFile, mkdir } from "fs/promises";
import { join } from "path";
import { simpleGit, type SimpleGit } from "simple-git";
import type { Engine } from "../engine.js";
import { containsSecrets } from "@nexus/shared";

export interface CheckpointEntry {
  checkpointId: string;
  commitHash: string;
  timestamp: string;
  reason: "manual" | "task_complete" | "green" | "time_based";
  taskId?: string;
  message?: string;
}

export interface CheckpointOptions {
  reason: "manual" | "task_complete" | "green" | "time_based";
  message?: string;
  taskId?: string;
  force?: boolean;
}

export class CheckpointManager {
  private engine: Engine;
  private nexusDir: string;
  private runPath: string;
  private git: SimpleGit;
  private checkpoints: CheckpointEntry[] = [];

  constructor(engine: Engine, nexusDir: string, runPath: string) {
    this.engine = engine;
    this.nexusDir = nexusDir;
    this.runPath = runPath;
    this.git = simpleGit(join(nexusDir, ".."));
  }

  async initialize(): Promise<void> {
    await this.loadCheckpoints();
  }

  async createCheckpoint(
    options: CheckpointOptions,
  ): Promise<CheckpointEntry | null> {
    const config = this.engine.getConfig();
    const secretPatterns = config?.policy?.secrets?.redactPatterns || [];

    // Check for secrets if not forcing
    if (!options.force && secretPatterns.length > 0) {
      const hasSecrets = await this.scanForSecrets(secretPatterns);
      if (hasSecrets) {
        // Block checkpoint
        console.log("Checkpoint blocked: secrets detected");
        return null;
      }
    }

    const timestamp = new Date().toISOString();
    const message =
      options.message ||
      this.generateCommitMessage(options.reason, options.taskId);

    // Stage .nexus/views
    await this.git.add(join(this.nexusDir, "views"));

    // Create commit
    const commitResult = await this.git.commit(message, undefined, {
      "--allow-empty": null,
    });

    const commitHash = commitResult.commit;
    if (!commitHash) {
      console.log("No changes to commit");
      return null;
    }

    const entry: CheckpointEntry = {
      checkpointId: `cp-${Date.now()}`,
      commitHash,
      timestamp,
      reason: options.reason,
      taskId: options.taskId,
      message,
    };

    this.checkpoints.push(entry);
    await this.saveCheckpoints();

    // Emit event
    const eventOffset = await this.engine.getLastSeq();
    await this.engine.appendEvent(
      "CheckpointCreated",
      { kind: "system", id: "engine" },
      {
        checkpointId: entry.checkpointId,
        commitHash,
        reason: options.reason,
        eventOffset,
        description: options.taskId ? `Task: ${options.taskId}` : undefined,
      },
    );

    console.log(`Checkpoint created: ${commitHash}`);
    return entry;
  }

  async getCheckpoints(): Promise<CheckpointEntry[]> {
    return [...this.checkpoints];
  }

  async getCheckpoint(
    checkpointId: string,
  ): Promise<CheckpointEntry | undefined> {
    return this.checkpoints.find((c) => c.checkpointId === checkpointId);
  }

  async getCheckpointByCommit(
    commitHash: string,
  ): Promise<CheckpointEntry | undefined> {
    return this.checkpoints.find((c) => c.commitHash === commitHash);
  }

  private async loadCheckpoints(): Promise<void> {
    try {
      const filePath = join(this.runPath, "checkpoints.json");
      const content = await readFile(filePath, "utf-8");
      this.checkpoints = JSON.parse(content);
    } catch {
      this.checkpoints = [];
    }
  }

  private async saveCheckpoints(): Promise<void> {
    const filePath = join(this.runPath, "checkpoints.json");
    await writeFile(filePath, JSON.stringify(this.checkpoints, null, 2));
  }

  private async scanForSecrets(patterns: string[]): Promise<boolean> {
    // Get staged files
    const status = await this.git.status();
    const stagedFiles = [...status.staged, ...status.modified];

    for (const file of stagedFiles) {
      try {
        const filePath = join(this.nexusDir, "..", file);
        const content = await readFile(filePath, "utf-8");
        if (containsSecrets(content, patterns)) {
          console.log(`Secrets detected in: ${file}`);
          return true;
        }
      } catch {
        // File might have been deleted
      }
    }

    return false;
  }

  private generateCommitMessage(reason: string, taskId?: string): string {
    const prefix = "[nexus]";
    switch (reason) {
      case "manual":
        return `${prefix} Manual checkpoint`;
      case "task_complete":
        return `${prefix} Task complete: ${taskId || "unknown"}`;
      case "green":
        return `${prefix} Green build checkpoint`;
      case "time_based":
        return `${prefix} Auto checkpoint`;
      default:
        return `${prefix} Checkpoint`;
    }
  }
}
