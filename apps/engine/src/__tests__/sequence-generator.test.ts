import { describe, it, expect, beforeEach } from 'vitest';
import { SequenceGenerator } from '../ledger/sequence-generator.js';

describe('SequenceGenerator', () => {
  let generator: SequenceGenerator;

  beforeEach(() => {
    generator = new SequenceGenerator();
  });

  describe('constructor', () => {
    it('should start from 0 by default', () => {
      expect(generator.lastIssued).toBe(0);
    });

    it('should start from specified value', () => {
      const gen = new SequenceGenerator(100);
      expect(gen.lastIssued).toBe(100);
    });
  });

  describe('next()', () => {
    it('should return incremented values', () => {
      expect(generator.next()).toBe(1);
      expect(generator.next()).toBe(2);
      expect(generator.next()).toBe(3);
    });

    it('should continue from start value', () => {
      const gen = new SequenceGenerator(50);
      expect(gen.next()).toBe(51);
      expect(gen.next()).toBe(52);
    });

    it('should generate monotonically increasing values', () => {
      const values: number[] = [];
      for (let i = 0; i < 100; i++) {
        values.push(generator.next());
      }

      for (let i = 1; i < values.length; i++) {
        expect(values[i]).toBe(values[i - 1] + 1);
      }
    });

    it('should have no gaps', () => {
      const gen = new SequenceGenerator(0);
      for (let i = 1; i <= 1000; i++) {
        expect(gen.next()).toBe(i);
      }
    });
  });

  describe('peek()', () => {
    it('should return next value without incrementing', () => {
      expect(generator.peek()).toBe(1);
      expect(generator.peek()).toBe(1);
      expect(generator.lastIssued).toBe(0);
    });

    it('should match next() result', () => {
      const peeked = generator.peek();
      const actual = generator.next();
      expect(peeked).toBe(actual);
    });
  });

  describe('lastIssued', () => {
    it('should track last issued value', () => {
      expect(generator.lastIssued).toBe(0);
      generator.next();
      expect(generator.lastIssued).toBe(1);
      generator.next();
      generator.next();
      expect(generator.lastIssued).toBe(3);
    });
  });

  describe('reset()', () => {
    it('should reset to 0 by default', () => {
      generator.next();
      generator.next();
      generator.reset();
      expect(generator.lastIssued).toBe(0);
      expect(generator.next()).toBe(1);
    });

    it('should reset to specified value', () => {
      generator.next();
      generator.reset(100);
      expect(generator.lastIssued).toBe(100);
      expect(generator.next()).toBe(101);
    });
  });
});
