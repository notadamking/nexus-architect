import { describe, it, expect } from 'vitest';
import { parseNdjson, stringifyNdjson, appendNdjsonLine } from '@nexus/shared';

describe('NDJSON Utilities', () => {
  describe('parseNdjson', () => {
    it('should parse single line', () => {
      const input = '{"foo":"bar"}';
      const result = parseNdjson(input);
      expect(result).toEqual([{ foo: 'bar' }]);
    });

    it('should parse multiple lines', () => {
      const input = '{"a":1}\n{"b":2}\n{"c":3}';
      const result = parseNdjson(input);
      expect(result).toEqual([{ a: 1 }, { b: 2 }, { c: 3 }]);
    });

    it('should handle trailing newline', () => {
      const input = '{"a":1}\n{"b":2}\n';
      const result = parseNdjson(input);
      expect(result).toEqual([{ a: 1 }, { b: 2 }]);
    });

    it('should skip empty lines', () => {
      const input = '{"a":1}\n\n{"b":2}\n\n';
      const result = parseNdjson(input);
      expect(result).toEqual([{ a: 1 }, { b: 2 }]);
    });

    it('should handle empty input', () => {
      const result = parseNdjson('');
      expect(result).toEqual([]);
    });

    it('should throw on invalid JSON', () => {
      const input = '{"valid":true}\n{invalid}\n{"also":"valid"}';
      expect(() => parseNdjson(input)).toThrow();
    });
  });

  describe('stringifyNdjson', () => {
    it('should stringify single object', () => {
      const result = stringifyNdjson([{ foo: 'bar' }]);
      expect(result).toBe('{"foo":"bar"}\n');
    });

    it('should stringify multiple objects', () => {
      const result = stringifyNdjson([{ a: 1 }, { b: 2 }]);
      expect(result).toBe('{"a":1}\n{"b":2}\n');
    });

    it('should handle empty array', () => {
      const result = stringifyNdjson([]);
      expect(result).toBe('');
    });
  });

  describe('appendNdjsonLine', () => {
    it('should create new line', () => {
      const result = appendNdjsonLine('', { test: true });
      expect(result).toBe('{"test":true}\n');
    });

    it('should append to existing content', () => {
      const result = appendNdjsonLine('{"a":1}\n', { b: 2 });
      expect(result).toBe('{"a":1}\n{"b":2}\n');
    });

    it('should handle content without trailing newline', () => {
      const result = appendNdjsonLine('{"a":1}', { b: 2 });
      expect(result).toBe('{"a":1}\n{"b":2}\n');
    });
  });

  describe('round-trip', () => {
    it('should preserve data through stringify and parse', () => {
      const original = [
        { seq: 1, type: 'test', data: { nested: { value: 123 } } },
        { seq: 2, type: 'test', data: { array: [1, 2, 3] } },
      ];
      const stringified = stringifyNdjson(original);
      const parsed = parseNdjson(stringified);
      expect(parsed).toEqual(original);
    });
  });
});
