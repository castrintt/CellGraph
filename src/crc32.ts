/**
 * CRC-32 (IEEE 802.3 / zlib) implementation.
 *
 * Pure native Buffer implementation with zero runtime dependencies.
 * Polynomial: 0xEDB88320 (reflected), init: 0xFFFFFFFF, final XOR: 0xFFFFFFFF.
 *
 * @param data - Input bytes.
 * @returns Unsigned 32-bit CRC value (0 .. 0xFFFFFFFF).
 */

const TABLE = new Uint32Array(256);

for (let i = 0; i < 256; i++) {
  let crc = i;
  for (let j = 0; j < 8; j++) {
    crc = (crc & 1) ? (0xEDB88320 ^ (crc >>> 1)) : (crc >>> 1);
  }
  TABLE[i] = crc >>> 0;
}

/**
 * Computes the IEEE 802.3 CRC-32 over `data`.
 */
export function crc32(data: Uint8Array): number {
  let c = 0xFFFFFFFF;
  const len = data.length;
  for (let i = 0; i < len; i++) {
    c = TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xFFFFFFFF) >>> 0;
}
