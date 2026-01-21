import { readFile, writeFile, open, stat } from 'fs/promises';
import { createReadStream } from 'fs';
import { createInterface } from 'readline';
import { join } from 'path';
import type { AnyNexusEvent } from '@nexus/shared';
import { parseNdjsonLine, validateEvent } from '@nexus/shared';

/**
 * Entry in the sparse byte-offset index
 */
export interface IndexEntry {
  seq: number;
  byteOffset: number;
  timestamp: string;
}

/**
 * Event index file structure
 */
export interface EventIndex {
  version: 1;
  runId: string;
  eventFilePath: string;
  /** Sparse index - every N events */
  sparseInterval: number;
  entries: IndexEntry[];
  totalEvents: number;
  totalBytes: number;
  lastIndexedSeq: number;
}

const DEFAULT_SPARSE_INTERVAL = 100;

/**
 * Maintains a sparse byte-offset index for efficient event log seeking
 */
export class EventIndexer {
  private runPath: string;
  private runId: string;
  private sparseInterval: number;
  private index: EventIndex | null = null;

  constructor(runPath: string, runId: string, sparseInterval = DEFAULT_SPARSE_INTERVAL) {
    this.runPath = runPath;
    this.runId = runId;
    this.sparseInterval = sparseInterval;
  }

  get indexPath(): string {
    return join(this.runPath, 'event-index.json');
  }

  get eventLogPath(): string {
    return join(this.runPath, 'events.ndjson');
  }

  async initialize(): Promise<void> {
    await this.loadIndex();
  }

  /**
   * Record an event in the index if it's at a sparse interval boundary
   */
  async indexEvent(event: AnyNexusEvent, byteOffset: number): Promise<void> {
    if (!this.index) {
      await this.loadIndex();
    }

    // Only index at sparse intervals
    if (event.seq % this.sparseInterval === 0) {
      this.index!.entries.push({
        seq: event.seq,
        byteOffset,
        timestamp: event.ts,
      });
    }

    this.index!.lastIndexedSeq = event.seq;
    this.index!.totalEvents++;
  }

  /**
   * Find the byte offset nearest to (but not exceeding) the target sequence
   */
  findNearestOffset(targetSeq: number): { seq: number; byteOffset: number } | null {
    if (!this.index || this.index.entries.length === 0) {
      return null;
    }

    // Binary search for the nearest entry <= targetSeq
    const entries = this.index.entries;
    let left = 0;
    let right = entries.length - 1;
    let result: IndexEntry | null = null;

    while (left <= right) {
      const mid = Math.floor((left + right) / 2);
      if (entries[mid].seq <= targetSeq) {
        result = entries[mid];
        left = mid + 1;
      } else {
        right = mid - 1;
      }
    }

    if (result) {
      return { seq: result.seq, byteOffset: result.byteOffset };
    }

    return null;
  }

  /**
   * Read events starting from a byte offset until we reach targetSeq
   */
  async *readEventsFromOffset(
    fromByteOffset: number,
    targetSeq: number
  ): AsyncGenerator<AnyNexusEvent> {
    const fileHandle = await open(this.eventLogPath, 'r');

    try {
      // Seek to the byte offset
      const stream = createReadStream(this.eventLogPath, {
        encoding: 'utf-8',
        start: fromByteOffset,
      });

      const rl = createInterface({ input: stream, crlfDelay: Infinity });

      for await (const line of rl) {
        const event = parseNdjsonLine<AnyNexusEvent>(line);
        if (event && validateEvent(event)) {
          yield event;
          if (event.seq >= targetSeq) {
            break;
          }
        }
      }
    } finally {
      await fileHandle.close();
    }
  }

  /**
   * Read events within a sequence range efficiently
   */
  async readEventsInRange(fromSeq: number, toSeq: number): Promise<AnyNexusEvent[]> {
    const events: AnyNexusEvent[] = [];

    // Find nearest index entry
    const nearest = this.findNearestOffset(fromSeq);
    const startOffset = nearest?.byteOffset ?? 0;

    for await (const event of this.readEventsFromOffset(startOffset, toSeq)) {
      if (event.seq >= fromSeq && event.seq <= toSeq) {
        events.push(event);
      }
    }

    return events;
  }

  /**
   * Rebuild the index from the event log
   */
  async rebuildIndex(): Promise<void> {
    this.index = {
      version: 1,
      runId: this.runId,
      eventFilePath: 'events.ndjson',
      sparseInterval: this.sparseInterval,
      entries: [],
      totalEvents: 0,
      totalBytes: 0,
      lastIndexedSeq: 0,
    };

    let byteOffset = 0;

    try {
      const stream = createReadStream(this.eventLogPath, { encoding: 'utf-8' });
      const rl = createInterface({ input: stream, crlfDelay: Infinity });

      for await (const line of rl) {
        const event = parseNdjsonLine<AnyNexusEvent>(line);
        if (event && validateEvent(event)) {
          await this.indexEvent(event, byteOffset);
        }
        // Account for line + newline
        byteOffset += Buffer.byteLength(line, 'utf-8') + 1;
      }

      // Get total file size
      try {
        const stats = await stat(this.eventLogPath);
        this.index.totalBytes = stats.size;
      } catch {
        this.index.totalBytes = byteOffset;
      }
    } catch (error) {
      // Event log might not exist yet
      console.log('No event log to index yet');
    }

    await this.saveIndex();
  }

  /**
   * Get summary statistics about the index
   */
  getStats(): { totalEvents: number; indexedEntries: number; lastSeq: number } {
    return {
      totalEvents: this.index?.totalEvents ?? 0,
      indexedEntries: this.index?.entries.length ?? 0,
      lastSeq: this.index?.lastIndexedSeq ?? 0,
    };
  }

  /**
   * Get all index entries (for debugging/inspection)
   */
  getEntries(): IndexEntry[] {
    return [...(this.index?.entries ?? [])];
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
        eventFilePath: 'events.ndjson',
        sparseInterval: this.sparseInterval,
        entries: [],
        totalEvents: 0,
        totalBytes: 0,
        lastIndexedSeq: 0,
      };
    }
  }

  private async saveIndex(): Promise<void> {
    if (!this.index) return;
    await writeFile(this.indexPath, JSON.stringify(this.index, null, 2), 'utf-8');
  }

  /**
   * Save the current index state
   */
  async save(): Promise<void> {
    await this.saveIndex();
  }

  /**
   * Clear the index
   */
  async clear(): Promise<void> {
    this.index = {
      version: 1,
      runId: this.runId,
      eventFilePath: 'events.ndjson',
      sparseInterval: this.sparseInterval,
      entries: [],
      totalEvents: 0,
      totalBytes: 0,
      lastIndexedSeq: 0,
    };
    await this.saveIndex();
  }
}
