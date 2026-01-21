import { describe, it, expect } from 'vitest';
import {
  PlannerSpawnedDataSchema,
  PlannerTerminatedDataSchema,
  PlannerTypeSchema,
} from '../events/types.js';

describe('PlannerTypeSchema', () => {
  it('should accept valid planner types', () => {
    expect(PlannerTypeSchema.parse('claude-code')).toBe('claude-code');
    expect(PlannerTypeSchema.parse('codex')).toBe('codex');
    expect(PlannerTypeSchema.parse('opencode')).toBe('opencode');
  });

  it('should reject invalid planner types', () => {
    expect(() => PlannerTypeSchema.parse('invalid')).toThrow();
  });
});

describe('PlannerSpawnedDataSchema', () => {
  it('should accept valid planner spawned data', () => {
    const data = {
      plannerId: 'planner-123',
      plannerType: 'claude-code',
    };
    const result = PlannerSpawnedDataSchema.parse(data);
    expect(result.plannerId).toBe('planner-123');
    expect(result.plannerType).toBe('claude-code');
  });

  it('should accept planner spawned data with optional pid', () => {
    const data = {
      plannerId: 'planner-123',
      plannerType: 'codex',
      pid: 12345,
    };
    const result = PlannerSpawnedDataSchema.parse(data);
    expect(result.pid).toBe(12345);
  });

  it('should reject missing required fields', () => {
    expect(() => PlannerSpawnedDataSchema.parse({})).toThrow();
    expect(() => PlannerSpawnedDataSchema.parse({ plannerId: 'test' })).toThrow();
  });
});

describe('PlannerTerminatedDataSchema', () => {
  it('should accept valid planner terminated data', () => {
    const data = {
      plannerId: 'planner-123',
      reason: 'manual',
    };
    const result = PlannerTerminatedDataSchema.parse(data);
    expect(result.plannerId).toBe('planner-123');
    expect(result.reason).toBe('manual');
  });

  it('should accept all valid reason enum values', () => {
    const reasons = ['completed', 'error', 'manual', 'timeout'] as const;
    for (const reason of reasons) {
      const data = {
        plannerId: 'planner-123',
        reason,
      };
      const result = PlannerTerminatedDataSchema.parse(data);
      expect(result.reason).toBe(reason);
    }
  });

  it('should accept optional exitCode and error fields', () => {
    const data = {
      plannerId: 'planner-123',
      reason: 'error',
      exitCode: 1,
      error: 'Process crashed',
    };
    const result = PlannerTerminatedDataSchema.parse(data);
    expect(result.exitCode).toBe(1);
    expect(result.error).toBe('Process crashed');
  });

  it('should reject invalid reason values', () => {
    const data = {
      plannerId: 'planner-123',
      reason: 'invalid_reason',
    };
    expect(() => PlannerTerminatedDataSchema.parse(data)).toThrow();
  });
});
