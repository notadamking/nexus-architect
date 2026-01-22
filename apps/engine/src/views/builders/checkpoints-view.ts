import { writeFile, readFile } from 'fs/promises';
import type { AnyNexusEvent, CheckpointView } from '@nexus/shared';
import { ViewBuilder } from '../view-builder.js';

export class CheckpointsViewBuilder extends ViewBuilder {
  private checkpoints: Map<string, CheckpointView> = new Map();

  get fileName(): string {
    return 'checkpoints.json';
  }

  getCheckpoints(): CheckpointView[] {
    // Return checkpoints sorted by timestamp (newest first)
    return Array.from(this.checkpoints.values()).sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }

  getCheckpoint(checkpointId: string): CheckpointView | undefined {
    return this.checkpoints.get(checkpointId);
  }

  getCheckpointByCommit(commitHash: string): CheckpointView | undefined {
    for (const checkpoint of this.checkpoints.values()) {
      if (checkpoint.commitHash === commitHash) {
        return checkpoint;
      }
    }
    return undefined;
  }

  async processEvent(event: AnyNexusEvent): Promise<boolean> {
    switch (event.type) {
      case 'CheckpointCreated': {
        const { checkpointId, commitHash, reason, description } = event.data;
        this.checkpoints.set(checkpointId, {
          checkpointId,
          commitHash,
          timestamp: event.ts,
          reason,
          description,
        });
        return true;
      }

      default:
        return false;
    }
  }

  async save(): Promise<void> {
    const data = { checkpoints: this.getCheckpoints() };
    await writeFile(this.filePath, JSON.stringify(data, null, 2));
  }

  async load(): Promise<void> {
    try {
      const content = await readFile(this.filePath, 'utf-8');
      const data = JSON.parse(content);
      this.checkpoints.clear();
      for (const checkpoint of data.checkpoints || []) {
        this.checkpoints.set(checkpoint.checkpointId, checkpoint);
      }
    } catch {
      this.reset();
    }
  }

  reset(): void {
    this.checkpoints.clear();
  }
}
