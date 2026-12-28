import { describe, it, expect } from 'vitest';
import { crc32 } from '../src/crc32';

describe('crc32 (IEEE 802.3)', () => {
  it('computes the standard check value for "123456789"', () => {
    // Arrange
    const input = Buffer.from('123456789', 'ascii');

    // Act
    const result = crc32(input);

    // Assert
    expect(result).toBe(0xcbf43926);
  });

  it('returns 0x00000000 for an empty buffer', () => {
    // Arrange
    const input = Buffer.alloc(0);

    // Act
    const result = crc32(input);

    // Assert
    expect(result).toBe(0x00000000);
  });

  it('always returns an unsigned 32-bit integer', () => {
    // Arrange
    const inputs = [
      new Uint8Array([0x00]),
      new Uint8Array([0xff]),
      Buffer.from('SegLog deterministic CRC test vector'),
      Buffer.alloc(1024, 0xaa),
    ];

    for (const input of inputs) {
      // Act
      const result = crc32(input);

      // Assert
      expect(Number.isInteger(result)).toBe(true);
      expect(result).toBeGreaterThanOrEqual(0);
      expect(result).toBeLessThanOrEqual(0xffffffff);
    }
  });

  it('is deterministic across repeated invocations', () => {
    // Arrange
    const input = Buffer.from('repeatable-payload', 'utf8');

    // Act
    const first = crc32(input);
    const second = crc32(input);

    // Assert
    expect(first).toBe(second);
  });
});
