import { describe, it, expect } from 'vitest';
import {
  HEADER_SIZE,
  MAX_PAYLOAD_BYTES,
  computeFrameCrc,
  encodeSegment,
  decodeSegment,
  validateSegment,
} from '../src/binary/frame';
import { crc32 } from '../src/crc32';

describe('binary/frame', () => {
  describe('layout and round-trip', () => {
    it('encodes exact 26-byte big-endian header layout', () => {
      // Arrange
      const logicalOffset = 0x0102030405060708n;
      const timestampMs = 0x1112131415161718n;
      const payload = Buffer.from('hello', 'utf8');

      // Act
      const buf = encodeSegment({ logicalOffset, timestampMs, payload });

      // Assert
      expect(HEADER_SIZE).toBe(26);
      expect(buf.length).toBe(HEADER_SIZE + payload.length);
      expect(buf.readUInt32BE(0)).toBe(crc32(buf.subarray(4)));
      expect(buf.readUInt32BE(0)).toBe(computeFrameCrc(buf));
      expect(buf.readUInt8(4)).toBe(0x01);
      expect(buf.readUInt8(5)).toBe(0x00);
      expect(buf.readBigUInt64BE(6)).toBe(logicalOffset);
      expect(buf.readBigUInt64BE(14)).toBe(timestampMs);
      expect(buf.readUInt32BE(22)).toBe(payload.length);
      expect(buf.subarray(HEADER_SIZE).equals(payload)).toBe(true);
    });

    it('round-trips an empty payload', () => {
      // Arrange
      const input = {
        logicalOffset: 0n,
        timestampMs: 1700000000000n,
        payload: Buffer.alloc(0),
      };

      // Act
      const encoded = encodeSegment(input);
      const decoded = decodeSegment(encoded);

      // Assert
      expect(encoded.length).toBe(HEADER_SIZE);
      expect(validateSegment(encoded)).toBe(true);
      expect(decoded.header.version).toBe(0x01);
      expect(decoded.header.flags).toBe(0x00);
      expect(decoded.header.logicalOffset).toBe(0n);
      expect(decoded.header.timestampMs).toBe(1700000000000n);
      expect(decoded.header.payloadLength).toBe(0);
      expect(decoded.payload.length).toBe(0);
    });

    it('round-trips a medium payload', () => {
      // Arrange
      const payload = Buffer.alloc(4096);
      for (let i = 0; i < payload.length; i++) {
        payload[i] = i & 0xff;
      }
      const input = {
        logicalOffset: 42,
        timestampMs: 1700000001234,
        payload,
      };

      // Act
      const encoded = encodeSegment(input);
      const decoded = decodeSegment(encoded);

      // Assert
      expect(validateSegment(encoded)).toBe(true);
      expect(decoded.header.logicalOffset).toBe(42n);
      expect(decoded.header.timestampMs).toBe(1700000001234n);
      expect(decoded.header.payloadLength).toBe(4096);
      expect(decoded.payload.equals(payload)).toBe(true);
    });

    it('round-trips a bigint logicalOffset greater than 2^53', () => {
      // Arrange
      const bigOffset = (1n << 53n) + 123456789n;
      const bigTs = (1n << 55n) + 987654321n;
      const payload = Buffer.from('bigint-offset-test', 'utf8');

      // Act
      const encoded = encodeSegment({
        logicalOffset: bigOffset,
        timestampMs: bigTs,
        payload,
      });
      const decoded = decodeSegment(encoded);

      // Assert
      expect(validateSegment(encoded)).toBe(true);
      expect(decoded.header.logicalOffset).toBe(bigOffset);
      expect(decoded.header.timestampMs).toBe(bigTs);
      expect(decoded.payload.equals(payload)).toBe(true);
    });
  });

  describe('1-bit flip detection', () => {
    it('detects a 1-bit flip in the header CRC field', () => {
      // Arrange
      const encoded = encodeSegment({
        logicalOffset: 1n,
        timestampMs: 2n,
        payload: Buffer.from('abc', 'utf8'),
      });
      encoded[0] ^= 0x01;

      // Act & Assert
      expect(validateSegment(encoded)).toBe(false);
      expect(() => decodeSegment(encoded)).toThrow();
    });

    it('detects a 1-bit flip in logicalOffset and timestampMs header fields', () => {
      // Arrange
      const base = encodeSegment({
        logicalOffset: 100n,
        timestampMs: 200n,
        payload: Buffer.from('data', 'utf8'),
      });
      const flippedOffset = Buffer.from(base);
      flippedOffset[10] ^= 0x01;
      const flippedTs = Buffer.from(base);
      flippedTs[18] ^= 0x01;

      // Act & Assert
      expect(validateSegment(flippedOffset)).toBe(false);
      expect(() => decodeSegment(flippedOffset)).toThrow();
      expect(validateSegment(flippedTs)).toBe(false);
      expect(() => decodeSegment(flippedTs)).toThrow();
    });

    it('detects a 1-bit flip in payloadLength header field', () => {
      // Arrange
      const encoded = encodeSegment({
        logicalOffset: 1n,
        timestampMs: 2n,
        payload: Buffer.from('payload', 'utf8'),
      });
      encoded[25] ^= 0x01;

      // Act & Assert
      expect(validateSegment(encoded)).toBe(false);
      expect(() => decodeSegment(encoded)).toThrow();
    });

    it('detects a 1-bit flip in the payload', () => {
      // Arrange
      const encoded = encodeSegment({
        logicalOffset: 7n,
        timestampMs: 8n,
        payload: Buffer.from('bit-flip-payload', 'utf8'),
      });
      encoded[HEADER_SIZE + 3] ^= 0x01;

      // Act & Assert
      expect(validateSegment(encoded)).toBe(false);
      expect(() => decodeSegment(encoded)).toThrow();
    });
  });

  describe('error handling and bounds', () => {
    it('throws on truncated header', () => {
      // Arrange
      const truncated = Buffer.alloc(HEADER_SIZE - 1);

      // Act & Assert
      expect(validateSegment(truncated)).toBe(false);
      expect(() => decodeSegment(truncated)).toThrow();
    });

    it('throws on truncated payload', () => {
      // Arrange
      const encoded = encodeSegment({
        logicalOffset: 1n,
        timestampMs: 2n,
        payload: Buffer.from('truncated-me', 'utf8'),
      });
      const truncated = encoded.subarray(0, encoded.length - 1);

      // Act & Assert
      expect(() => decodeSegment(truncated)).toThrow();
    });

    it('throws on wrong version byte', () => {
      // Arrange
      const encoded = encodeSegment({
        logicalOffset: 1n,
        timestampMs: 2n,
        payload: Buffer.from('x', 'utf8'),
      });
      encoded[4] = 0x02;
      encoded.writeUInt32BE(computeFrameCrc(encoded), 0);

      // Act & Assert
      expect(() => decodeSegment(encoded)).toThrow();
    });

    it('throws on non-zero flags byte', () => {
      // Arrange
      const encoded = encodeSegment({
        logicalOffset: 1n,
        timestampMs: 2n,
        payload: Buffer.from('x', 'utf8'),
      });
      encoded[5] = 0x01;
      encoded.writeUInt32BE(computeFrameCrc(encoded), 0);

      // Act & Assert
      expect(() => decodeSegment(encoded)).toThrow();
    });

    it('rejects payload exceeding MAX_PAYLOAD_BYTES', () => {
      // Arrange
      const oversized = Buffer.alloc(MAX_PAYLOAD_BYTES + 1);

      // Act & Assert
      expect(() =>
        encodeSegment({
          logicalOffset: 1n,
          timestampMs: 2n,
          payload: oversized,
        })
      ).toThrow();
    });

    it('rejects uint64 out-of-range and negative values for logicalOffset and timestampMs', () => {
      // Arrange
      const overUint64 = 0x10000000000000000n;
      const payload = Buffer.from('ok', 'utf8');

      // Act & Assert
      expect(() =>
        encodeSegment({ logicalOffset: overUint64, timestampMs: 0n, payload })
      ).toThrow(RangeError);
      expect(() =>
        encodeSegment({ logicalOffset: 0n, timestampMs: overUint64, payload })
      ).toThrow(RangeError);
      expect(() =>
        encodeSegment({ logicalOffset: -1, timestampMs: 0, payload })
      ).toThrow(RangeError);
      expect(() =>
        encodeSegment({ logicalOffset: 0, timestampMs: -1, payload })
      ).toThrow(RangeError);
      expect(() =>
        encodeSegment({ logicalOffset: -1n, timestampMs: 0n, payload })
      ).toThrow(RangeError);
    });

    it('accepts maximum uint64 boundary for logicalOffset and timestampMs', () => {
      // Arrange
      const maxUint64 = 0xffffffffffffffffn;
      const payload = Buffer.from('max', 'utf8');

      // Act
      const encoded = encodeSegment({
        logicalOffset: maxUint64,
        timestampMs: maxUint64,
        payload,
      });
      const decoded = decodeSegment(encoded);

      // Assert
      expect(decoded.header.logicalOffset).toBe(maxUint64);
      expect(decoded.header.timestampMs).toBe(maxUint64);
      expect(validateSegment(encoded)).toBe(true);
    });
  });
});
