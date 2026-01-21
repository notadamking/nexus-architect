import { readFile, writeFile, mkdir, rm, stat } from 'fs/promises';
import { join } from 'path';
import { createGzip, createGunzip } from 'zlib';
import { pipeline } from 'stream/promises';
import { createReadStream, createWriteStream } from 'fs';
import type { ViewsSnapshot } from '@nexus/shared';

/**
 * Snapshot policy configuration
 */
export interface SnapshotPolicy {
  /** Create snapshot every N events */
  eventInterval: number;
  /** Create snapshot every N milliseconds */
  timeInterval: number;
  /** Create snapshot at each checkpoint */
  snapshotAtCheckpoints: boolean;
  /** Maximum number of snapshots to retain */
  maxSnapshots: number;
}

/**
 * Snapshot metadata stored in index
 */
export interface SnapshotEntry {
  id: string;
  eventSeq: number;
  timestamp: string;
  reason: 'interval' | 'checkpoint' | 'manual';
  filePath: string;
  compressed: boolean;
  sizeBytes: number;
}

/**
 * Snapshot index file structure
 */
export interface SnapshotIndex {
  version: 1;
  runId: string;
  entries: SnapshotEntry[];
  lastEventSeq: number;
  lastSnapshotAt: string | null;
}

const DEFAULT_POLICY: SnapshotPolicy = {
  eventInterval: 500,
  timeInterval: 300000, // 5 minutes
  snapshotAtCheckpoints: true,
  maxSnapshots: 50,
};

/**
 * Manages view state snapshots for efficient seeking
 */
export class SnapshotManager {
  private snapshotsDir: string;
  private runId: string;
  private policy: SnapshotPolicy;
  private index: SnapshotIndex | null = null;
  private eventsSinceLastSnapshot = 0;
  private lastSnapshotTime: number = Date.now();
  private initialized = false;

  constructor(runPath: string, runId: string, policy?: Partial<SnapshotPolicy>) {
    this.snapshotsDir = join(runPath, 'snapshots');
    this.runId = runId;
    this.policy = { ...DEFAULT_POLICY, ...policy };
  }

  get indexPath(): string {
    return join(this.snapshotsDir, 'index.json');
  }

  async initialize(): Promise<void> {
    await mkdir(this.snapshotsDir, { recursive: true });
    await this.loadIndex();
    this.initialized = true;
  }

  /**
   * Check if a snapshot should be created based on policy
   */
  shouldSnapshot(_currentSeq: number): boolean {
    if (!this.initialized) return false;

    // Check event interval
    if (this.eventsSinceLastSnapshot >= this.policy.eventInterval) {
      return true;
    }

    // Check time interval
    const elapsed = Date.now() - this.lastSnapshotTime;
    if (elapsed >= this.policy.timeInterval) {
      return true;
    }

    return false;
  }

  /**
   * Notify that an event has been processed
   */
  onEventProcessed(): void {
    this.eventsSinceLastSnapshot++;
  }

  /**
   * Create a snapshot of the current view state
   */
  async createSnapshot(
    views: ViewsSnapshot,
    eventSeq: number,
    reason: 'interval' | 'checkpoint' | 'manual' = 'interval'
  ): Promise<SnapshotEntry> {
    if (!this.index) {
      await this.loadIndex();
    }

    const id = `snap-${eventSeq.toString().padStart(8, '0')}`;
    const fileName = `${id}.json.gz`;
    const filePath = join(this.snapshotsDir, fileName);

    // Serialize and compress
    const jsonContent = JSON.stringify(views);
    const tempPath = join(this.snapshotsDir, `${id}.json.tmp`);
    await writeFile(tempPath, jsonContent, 'utf-8');

    // Compress with gzip
    await pipeline(
      createReadStream(tempPath),
      createGzip({ level: 6 }),
      createWriteStream(filePath)
    );

    // Remove temp file
    await rm(tempPath);

    // Get compressed file size
    const stats = await stat(filePath);

    const entry: SnapshotEntry = {
      id,
      eventSeq,
      timestamp: new Date().toISOString(),
      reason,
      filePath: fileName, // Relative path
      compressed: true,
      sizeBytes: stats.size,
    };

    this.index!.entries.push(entry);
    this.index!.lastEventSeq = eventSeq;
    this.index!.lastSnapshotAt = entry.timestamp;

    // Reset counters
    this.eventsSinceLastSnapshot = 0;
    this.lastSnapshotTime = Date.now();

    // Prune old snapshots if needed
    await this.pruneOldSnapshots();

    // Save index
    await this.saveIndex();

    return entry;
  }

  /**
   * Load a snapshot by ID or find nearest one <= targetSeq
   */
  async loadSnapshot(idOrSeq: string | number): Promise<{ views: ViewsSnapshot; entry: SnapshotEntry } | null> {
    if (!this.index) {
      await this.loadIndex();
    }

    let entry: SnapshotEntry | undefined;

    if (typeof idOrSeq === 'string') {
      entry = this.index!.entries.find(e => e.id === idOrSeq);
    } else {
      // Find nearest snapshot <= targetSeq
      entry = this.findNearestSnapshot(idOrSeq);
    }

    if (!entry) {
      return null;
    }

    const filePath = join(this.snapshotsDir, entry.filePath);

    try {
      let content: string;

      if (entry.compressed) {
        // Decompress
        const chunks: Buffer[] = [];
        await pipeline(
          createReadStream(filePath),
          createGunzip(),
          async function*(source) {
            for await (const chunk of source) {
              chunks.push(Buffer.from(chunk));
              yield chunk;
            }
          }
        );
        content = Buffer.concat(chunks).toString('utf-8');
      } else {
        content = await readFile(filePath, 'utf-8');
      }

      const views = JSON.parse(content) as ViewsSnapshot;
      return { views, entry };
    } catch (error) {
      console.error(`Failed to load snapshot ${entry.id}:`, error);
      return null;
    }
  }

  /**
   * Find the nearest snapshot at or before the target sequence
   */
  findNearestSnapshot(targetSeq: number): SnapshotEntry | undefined {
    if (!this.index || this.index.entries.length === 0) {
      return undefined;
    }

    // Binary search for the nearest snapshot <= targetSeq
    const entries = this.index.entries;
    let left = 0;
    let right = entries.length - 1;
    let result: SnapshotEntry | undefined;

    while (left <= right) {
      const mid = Math.floor((left + right) / 2);
      if (entries[mid].eventSeq <= targetSeq) {
        result = entries[mid];
        left = mid + 1;
      } else {
        right = mid - 1;
      }
    }

    return result;
  }

  /**
   * Get all snapshot entries
   */
  async getSnapshots(): Promise<SnapshotEntry[]> {
    if (!this.index) {
      await this.loadIndex();
    }
    return [...this.index!.entries];
  }

  /**
   * Get the last event sequence we have a snapshot for
   */
  getLastSnapshotSeq(): number {
    return this.index?.lastEventSeq ?? 0;
  }

  private async loadIndex(): Promise<void> {
    try {
      const content = await readFile(this.indexPath, 'utf-8');
      this.index = JSON.parse(content);
    } catch {
      // Create new index
      this.index = {
        version: 1,
        runId: this.runId,
        entries: [],
        lastEventSeq: 0,
        lastSnapshotAt: null,
      };
      await this.saveIndex();
    }
  }

  private async saveIndex(): Promise<void> {
    if (!this.index) return;
    await writeFile(this.indexPath, JSON.stringify(this.index, null, 2), 'utf-8');
  }

  private async pruneOldSnapshots(): Promise<void> {
    if (!this.index) return;

    while (this.index.entries.length > this.policy.maxSnapshots) {
      const oldest = this.index.entries.shift();
      if (oldest) {
        try {
          await rm(join(this.snapshotsDir, oldest.filePath));
        } catch {
          // Ignore if file doesn't exist
        }
      }
    }
  }

  /**
   * Delete all snapshots
   */
  async clear(): Promise<void> {
    if (!this.index) {
      await this.loadIndex();
    }

    for (const entry of this.index!.entries) {
      try {
        await rm(join(this.snapshotsDir, entry.filePath));
      } catch {
        // Ignore
      }
    }

    this.index!.entries = [];
    this.index!.lastEventSeq = 0;
    this.index!.lastSnapshotAt = null;
    await this.saveIndex();
  }
}
