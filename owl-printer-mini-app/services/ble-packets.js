/**
 * BLE packet construction for OWL printer protocol.
 *
 * Firmware requires exact byte lengths:
 *   START: 4 bytes  [0x4F, 0x57, 0x4C, 0x01]
 *   DATA:  52 bytes [0x4F, 0x57, 0x4C, 0x02 + 48 bytes bitmap]
 *   END:   4 bytes  [0x4F, 0x57, 0x4C, 0xFF]
 *   TEST:  1 byte
 */

import {
  MAGIC_BYTES,
  PKT_TYPE_START,
  PKT_TYPE_DATA,
  PKT_TYPE_TEST,
  PKT_TYPE_END,
  PKT_DATA_LEN,
  NBYTES_PER_LINE
} from '@/utils/constants'

/**
 * Build START packet (4 bytes).
 * @returns {ArrayBuffer}
 */
export function buildStartPacket() {
  const buf = new ArrayBuffer(4)
  const view = new Uint8Array(buf)
  view[0] = MAGIC_BYTES[0]
  view[1] = MAGIC_BYTES[1]
  view[2] = MAGIC_BYTES[2]
  view[3] = PKT_TYPE_START
  return buf
}

/**
 * Build DATA packet for a specific line (52 bytes).
 * @param {Uint8ClampedArray} imageData - Full bitmap (384 * 48 bytes)
 * @param {number} lineIndex - 0 to 383
 * @returns {ArrayBuffer}
 */
export function buildDataPacket(imageData, lineIndex) {
  const buf = new ArrayBuffer(PKT_DATA_LEN)
  const view = new Uint8Array(buf)
  view[0] = MAGIC_BYTES[0]
  view[1] = MAGIC_BYTES[1]
  view[2] = MAGIC_BYTES[2]
  view[3] = PKT_TYPE_DATA

  const offset = lineIndex * NBYTES_PER_LINE
  for (let j = 0; j < NBYTES_PER_LINE; j++) {
    view[4 + j] = imageData[offset + j]
  }
  return buf
}

/**
 * Build END packet (4 bytes).
 * @returns {ArrayBuffer}
 */
export function buildEndPacket() {
  const buf = new ArrayBuffer(4)
  const view = new Uint8Array(buf)
  view[0] = MAGIC_BYTES[0]
  view[1] = MAGIC_BYTES[1]
  view[2] = MAGIC_BYTES[2]
  view[3] = PKT_TYPE_END
  return buf
}

/**
 * Build TEST packet (1 byte).
 * @param {number} value - Single byte value (fills entire line with this)
 * @returns {ArrayBuffer}
 */
export function buildTestPacket(value) {
  const buf = new ArrayBuffer(1)
  const view = new Uint8Array(buf)
  view[0] = value & 0xFF
  return buf
}
