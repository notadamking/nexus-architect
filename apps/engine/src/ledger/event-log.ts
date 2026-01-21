import { open, FileHandle } from 'fs/promises';
import { createReadStream } from 'fs';
import { createInterface } from 'readline';
import { join } from 'path';
import {
  type AnyNexusEvent,
  type Actor,
  type EventType,
  serializeNdjson,
  parseNdjsonLine,
  validateEvent,
} from '@nexus/shared';
import { SequenceGenerator } from './sequence-generator.js';

export class EventLog {
  private runPath: string;
  private fileHandle: FileHandle | null = null;
  private sequenceGenerator: SequenceGenerator;
  private _lastSeq: number;

  constructor(runPath: string, startSeq: number = 0) {
    this.runPath = runPath;
    this._lastSeq = startSeq;
    this.sequenceGenerator = new SequenceGenerator(startSeq);
  }

  get lastSeq(): number {
    return this._lastSeq;
  }

  get filePath(): string {
    return join(this.runPath, 'events.ndjson');
  }

  async open(): Promise<void> {
    // Open file in append mode with exclusive access
    this.fileHandle = await open(this.filePath, 'a');
  }

  async close(): Promise<void> {
    if (this.fileHandle) {
      await this.fileHandle.close();
      this.fileHandle = null;
    }
  }

  async append<T extends EventType>(
    type: T,
    runId: string,
    actor: Actor,
    data: Extract<AnyNexusEvent, { type: T }>['data']
  ): Promise<AnyNexusEvent> {
    if (!this.fileHandle) {
      throw new Error('Event log not opened');
    }

    const seq = this.sequenceGenerator.next();
    const event: AnyNexusEvent = {
      seq,
      ts: new Date().toISOString(),
      type,
      runId,
      actor,
      data,
    } as AnyNexusEvent;

    const line = serializeNdjson(event);
    await this.fileHandle.write(line);
    await this.fileHandle.sync();

    this._lastSeq = seq;
    return event;
  }

  async *replay(): AsyncGenerator<AnyNexusEvent> {
    const stream = createReadStream(this.filePath, { encoding: 'utf-8' });
    const rl = createInterface({ input: stream, crlfDelay: Infinity });

    for await (const line of rl) {
      const event = parseNdjsonLine<AnyNexusEvent>(line);
      if (event && validateEvent(event)) {
        yield event;
      }
    }
  }

  async replayAll(): Promise<AnyNexusEvent[]> {
    const events: AnyNexusEvent[] = [];
    for await (const event of this.replay()) {
      events.push(event);
    }
    return events;
  }

  async getLastSequence(): Promise<number> {
    let lastSeq = 0;
    try {
      for await (const event of this.replay()) {
        lastSeq = event.seq;
      }
    } catch {
      // File might not exist yet
    }
    return lastSeq;
  }

  static async getLastSequenceFromPath(runPath: string): Promise<number> {
    const log = new EventLog(runPath);
    return log.getLastSequence();
  }
}
