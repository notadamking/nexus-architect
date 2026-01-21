import { readFile } from 'fs/promises';
import { join } from 'path';
import { simpleGit, type SimpleGit } from 'simple-git';
import type { AnyNexusEvent, FileChangedData } from '@nexus/shared';
import type { EventIndexer } from '../snapshots/event-indexer.js';
import type { CheckpointManager, CheckpointEntry } from '../checkpoints/checkpoint-manager.js';

/**
 * Result of file reconstruction
 */
export interface FileReconstructionResult {
  path: string;
  content: string | null;
  exists: boolean;
  targetSeq: number;
  fromCheckpoint: CheckpointEntry | null;
  fileEventsApplied: number;
}

/**
 * Reconstructs file content at a specific event sequence
 */
export class FileReconstructor {
  private workspaceDir: string;
  private git: SimpleGit;
  private eventIndexer: EventIndexer;
  private checkpointManager: CheckpointManager;

  constructor(
    workspaceDir: string,
    eventIndexer: EventIndexer,
    checkpointManager: CheckpointManager
  ) {
    this.workspaceDir = workspaceDir;
    this.git = simpleGit(workspaceDir);
    this.eventIndexer = eventIndexer;
    this.checkpointManager = checkpointManager;
  }

  /**
   * Get file content at a specific event sequence
   */
  async getFileAtSeq(filePath: string, targetSeq: number): Promise<FileReconstructionResult> {
    // Find the nearest checkpoint <= targetSeq
    const checkpoints = await this.checkpointManager.getCheckpoints();
    let nearestCheckpoint: CheckpointEntry | null = null;

    for (const cp of checkpoints) {
      // We need eventOffset on checkpoint - if not available, skip
      // Note: CheckpointEntry doesn't have eventOffset directly accessible
      // This is a simplified version - in production you'd track this
      nearestCheckpoint = cp;
    }

    if (!nearestCheckpoint) {
      // No checkpoint - try to get current file
      return this.getCurrentFile(filePath, targetSeq);
    }

    // Get file from git at checkpoint commit
    let content: string | null = null;
    let exists = false;

    try {
      content = await this.git.show([`${nearestCheckpoint.commitHash}:${filePath}`]);
      exists = true;
    } catch {
      // File didn't exist at checkpoint
    }

    // Get FileChanged events between checkpoint and targetSeq
    const events = await this.getFileChangedEvents(filePath, 1, targetSeq);

    // Apply file changes
    let fileEventsApplied = 0;
    for (const event of events) {
      if (event.seq > targetSeq) break;

      const data = event.data as FileChangedData;
      switch (data.operation) {
        case 'create':
          exists = true;
          // Content would come from the actual file write - we can't reconstruct without snapshots
          break;
        case 'modify':
          // Content changes - we'd need content snapshots to reconstruct
          break;
        case 'delete':
          exists = false;
          content = null;
          break;
        case 'rename':
          // Track renames
          break;
      }
      fileEventsApplied++;
    }

    return {
      path: filePath,
      content,
      exists,
      targetSeq,
      fromCheckpoint: nearestCheckpoint,
      fileEventsApplied,
    };
  }

  /**
   * Get the current file content
   */
  private async getCurrentFile(
    filePath: string,
    targetSeq: number
  ): Promise<FileReconstructionResult> {
    try {
      const fullPath = join(this.workspaceDir, filePath);
      const content = await readFile(fullPath, 'utf-8');
      return {
        path: filePath,
        content,
        exists: true,
        targetSeq,
        fromCheckpoint: null,
        fileEventsApplied: 0,
      };
    } catch {
      return {
        path: filePath,
        content: null,
        exists: false,
        targetSeq,
        fromCheckpoint: null,
        fileEventsApplied: 0,
      };
    }
  }

  /**
   * Get FileChanged events for a specific file path
   */
  private async getFileChangedEvents(
    filePath: string,
    fromSeq: number,
    toSeq: number
  ): Promise<AnyNexusEvent[]> {
    const allEvents = await this.eventIndexer.readEventsInRange(fromSeq, toSeq);
    return allEvents.filter((event) => {
      if (event.type !== 'FileChanged') return false;
      const data = event.data as FileChangedData;
      return data.path === filePath || data.previousPath === filePath;
    });
  }

  /**
   * Get file history (all FileChanged events for a file)
   */
  async getFileHistory(filePath: string): Promise<AnyNexusEvent[]> {
    const stats = this.eventIndexer.getStats();
    return this.getFileChangedEvents(filePath, 1, stats.lastSeq);
  }

  /**
   * Compare file at two different sequences
   */
  async diffFile(
    filePath: string,
    fromSeq: number,
    toSeq: number
  ): Promise<{ from: FileReconstructionResult; to: FileReconstructionResult }> {
    const [from, to] = await Promise.all([
      this.getFileAtSeq(filePath, fromSeq),
      this.getFileAtSeq(filePath, toSeq),
    ]);
    return { from, to };
  }
}
