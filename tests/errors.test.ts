import { describe, it, expect } from 'vitest';
import {
  SegmentedLogError,
  WriteError,
  ReadError,
  CorruptionError,
  RecoveryError,
} from '../src/errors';

describe('typed domain error hierarchy', () => {
  it('base SegmentedLogError extends Error', () => {
    const err = new SegmentedLogError();

    expect(err instanceof Error).toBe(true);
    expect(err.constructor.name).toBe('SegmentedLogError');
    expect(typeof err.message).toBe('string');
  });

  it('WriteError is a SegmentedLogError', () => {
    const err = new WriteError('write failed');

    expect(err instanceof SegmentedLogError).toBe(true);
    expect(err instanceof Error).toBe(true);
    expect(err.message).toBe('write failed');
  });

  it('ReadError is a SegmentedLogError', () => {
    const err = new ReadError('read failed');

    expect(err instanceof SegmentedLogError).toBe(true);
    expect(err instanceof Error).toBe(true);
    expect(err.message).toBe('read failed');
  });

  it('CorruptionError is a SegmentedLogError', () => {
    const err = new CorruptionError('crc mismatch');

    expect(err instanceof SegmentedLogError).toBe(true);
    expect(err instanceof Error).toBe(true);
    expect(err.message).toBe('crc mismatch');
  });

  it('RecoveryError is a SegmentedLogError', () => {
    const err = new RecoveryError('recovery failed');

    expect(err instanceof SegmentedLogError).toBe(true);
    expect(err instanceof Error).toBe(true);
    expect(err.message).toBe('recovery failed');
  });

  it('subclasses are mutually exclusive types of SegmentedLogError', () => {
    const byType = new Map([
      ['WriteError', new WriteError('x')],
      ['ReadError', new ReadError('x')],
      ['CorruptionError', new CorruptionError('x')],
      ['RecoveryError', new RecoveryError('x')],
    ]);

    for (const [name, err] of byType) {
      expect(err instanceof SegmentedLogError).toBe(true);
      // A subclass should not be confused with a sibling type.
      for (const [otherName, other] of byType) {
        const sameType = name === otherName;
        expect(err instanceof other.constructor).toBe(sameType);
      }
    }
  });
});
