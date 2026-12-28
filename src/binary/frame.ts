import { crc32 } from '../crc32';
import { ReadError, CorruptionError } from '../errors';

/**
 * Maximum allowed payload size per segment (bytes). Prevents heap exhaustion / DoS.
 */
export const MAX_PAYLOAD_BYTES = 1 << 24; // 16 MiB

export const HEADER_SIZE = 26;

/**
 * Segment header fields (26 bytes).
 */
export interface SegmentHeader {
  /** CRC-32 (IEEE 802.3) of bytes [4..end] */
  crc32: number;
  /** Version byte - must be 0x01 */
  version: number;
  /** Flags byte - must be 0x00 */
  flags: number;
  /** Logical offset of the segment (BE uint64) */
  logicalOffset: bigint;
  /** Timestamp in milliseconds (BE uint64) */
  timestampMs: bigint;
  /** Length of the payload in bytes (BE uint32) */
  payloadLength: number;
}

/**
 * Complete encoded segment: header + payload.
 */
export interface EncodedSegment {
  /** Header fields */
  header: SegmentHeader;
  /** Payload buffer */
  payload: Buffer;
}

/**
 * Computes CRC-32 (IEEE 802.3) over segment bytes [4..end].
 * @param segment - Full segment buffer (including header).
 * @returns 32-bit CRC value.
 */
export function computeFrameCrc(segment: Buffer): number {
  // CRC covers bytes [4..end] (version through payload)
  return crc32(segment.subarray(4));
}

/**
 * Encodes a segment with the specified parameters.
 * @param input - Input parameters.
 * @returns Buffer representing the full segment (26-byte header + payload).
 * @throws RangeError on invalid numeric ranges.
 * @throws CorruptionError if payloadLength exceeds MAX_PAYLOAD_BYTES or other contract violations.
 */
export function encodeSegment(input: {
  logicalOffset: bigint | number;
  timestampMs: bigint | number;
  payload: Uint8Array | Buffer;
}): Buffer {
  const payload = Buffer.from(input.payload);
  let payloadLength = payload.length;

  // --- Input validation ----------------------------------------------------
  let lo: bigint;
  if (typeof input.logicalOffset === 'bigint') {
    lo = input.logicalOffset;
  } else {
    const numLo = Number(input.logicalOffset);
    if (!Number.isInteger(numLo) || numLo < 0) {
      throw new RangeError('logicalOffset must be a non-negative integer');
    }
    lo = BigInt(numLo);
  }
  let ts: bigint;
  if (typeof input.timestampMs === 'bigint') {
    ts = input.timestampMs;
  } else {
    const numTs = Number(input.timestampMs);
    if (!Number.isInteger(numTs) || numTs < 0) {
      throw new RangeError('timestampMs must be a non-negative integer');
    }
    ts = BigInt(numTs);
  }
  if (lo > 0xFFFFFFFFFFFFFFFFn || ts > 0xFFFFFFFFFFFFFFFFn) {
    throw new RangeError('logicalOffset/timestampMs exceed 64-bit unsigned range');
  }
  if (payloadLength < 0 || payloadLength > MAX_PAYLOAD_BYTES) {
    throw new CorruptionError(
      `payloadLength ${payloadLength} out of allowed range [0, ${MAX_PAYLOAD_BYTES}]`
    );
  }

  // Zero-initialized buffer (no uninitialized memory risk)
  const buf = Buffer.alloc(HEADER_SIZE + payloadLength);

  // version = 0x01, flags = 0x00
  buf.writeUInt8(0x01, 4);
  buf.writeUInt8(0x00, 5);
  // logicalOffset (BE uint64)
  buf.writeBigUInt64BE(lo, 6);
  // timestampMs (BE uint64)
  buf.writeBigUInt64BE(ts, 14);
  // payloadLength (BE uint32)
  buf.writeUInt32BE(payloadLength, 22);
  // payload
  payload.copy(buf, HEADER_SIZE);

  // Compute CRC over bytes [4..end] (version through payload)
  const crc = computeFrameCrc(buf);
  // Write CRC as BE uint32 at [0..3]
  buf.writeUInt32BE(crc, 0);

  return buf;
}

/**
 * Decodes a segment buffer into header and payload.
 * @param segment - Buffer containing the full segment (26+ bytes).
 * @returns Decoded segment with header and payload.
 * @throws ReadError if buffer is too short.
 * @throws CorruptionError if CRC validation fails or version/flags are invalid.
 */
export function decodeSegment(segment: Buffer): EncodedSegment {
  if (segment.length < HEADER_SIZE) {
    throw new ReadError(`Segment too short: ${segment.length} bytes, need ${HEADER_SIZE}`);
  }

  const crc32Field = segment.readUInt32BE(0);
  const version = segment.readUInt8(4);
  const flags = segment.readUInt8(5);
  const logicalOffset = segment.readBigUInt64BE(6);
  const timestampMs = segment.readBigUInt64BE(14);
  const payloadLength = segment.readUInt32BE(22);

  // Validate version and flags per spec
  if (version !== 0x01) {
    throw new CorruptionError(`Invalid version: ${version}, expected 0x01`);
  }
  if (flags !== 0x00) {
    throw new CorruptionError(`Invalid flags: ${flags}, expected 0x00`);
  }

  const expectedLength = HEADER_SIZE + payloadLength;
  if (segment.length !== expectedLength) {
    throw new CorruptionError(`Payload length mismatch: header=${payloadLength} actual=${segment.length - HEADER_SIZE}`);
  }

  const computedCrc = crc32(segment.subarray(4));
  if (computedCrc !== crc32Field) {
    throw new CorruptionError(
      `CRC mismatch: expected 0x${crc32Field.toString(16).padStart(8, '0')}, computed 0x${computedCrc.toString(16).padStart(8, '0')}`
    );
  }

  const payload = segment.subarray(HEADER_SIZE);

  return {
    header: {
      crc32: crc32Field,
      version,
      flags,
      logicalOffset,
      timestampMs,
      payloadLength,
    },
    payload,
  };
}

/**
 * Validates a segment buffer without extracting header/payload.
 * @param segment - Buffer containing the full segment.
 * @returns true if valid, false if CRC mismatch.
 */
export function validateSegment(segment: Buffer): boolean {
  if (segment.length < HEADER_SIZE) {
    return false;
  }
  const crc32Field = segment.readUInt32BE(0);
  const computed = crc32(segment.subarray(4));
  return crc32Field === computed;
}
