/**
 * Monotonic sequence number generator
 * Ensures no gaps in sequence numbers
 */
export class SequenceGenerator {
  private current: number;

  constructor(startFrom: number = 0) {
    this.current = startFrom;
  }

  next(): number {
    return ++this.current;
  }

  peek(): number {
    return this.current + 1;
  }

  get lastIssued(): number {
    return this.current;
  }

  reset(to: number = 0): void {
    this.current = to;
  }
}
