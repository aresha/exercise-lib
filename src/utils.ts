/**
 * TOCA BLE Communication Library - Utility Functions
 * Based on: Toca BLE Communication Packet Definition Rev 16
 */

import { HEX_CHARS, MAX_7BIT_VALUE, MSB_MASK } from './constants';
import { PacketError } from './types';

/**
 * Check if a byte is a valid 7-bit data byte (MSB must be 0)
 */
export function isValid7BitByte(byte: number): boolean {
  return (byte & MSB_MASK) === 0 && byte >= 0 && byte <= MAX_7BIT_VALUE;
}

/**
 * Check if a byte is a control byte (MSB must be 1)
 */
export function isControlByte(byte: number): boolean {
  return (byte & MSB_MASK) === MSB_MASK;
}

/**
 * Check if a character is a valid hex ASCII character (0-9, A-F)
 */
export function isValidHexChar(char: string): boolean {
  return HEX_CHARS.includes(char.toUpperCase());
}

/**
 * Convert a number to 2-character hex ASCII string (e.g., 255 -> "FF")
 * Returns uppercase hex characters
 */
export function toHexAscii(value: number): string {
  if (value < 0 || value > 255) {
    throw new Error(`Value ${value} out of range for byte (0..255)`);
  }
  return value.toString(16).toUpperCase().padStart(2, '0');
}

/**
 * Convert hex ASCII string to number (e.g., "FF" -> 255)
 */
export function fromHexAscii(hexString: string): number {
  if (hexString.length !== 2) {
    throw new Error(`Hex string must be exactly 2 characters, got: ${hexString}`);
  }

  const upper = hexString[0].toUpperCase();
  const lower = hexString[1].toUpperCase();

  if (!isValidHexChar(upper) || !isValidHexChar(lower)) {
    throw new Error(`Invalid hex ASCII characters: ${hexString}`);
  }

  return parseInt(hexString, 16);
}

/**
 * Convert a 16-bit number to 4 hex ASCII characters (high byte first)
 * Example: 1000 -> "03E8"
 */
export function toHexAscii16(value: number): string {
  if (value < 0 || value > 0xFFFF) {
    throw new Error(`Value ${value} out of range for 16-bit (0..65535)`);
  }

  const highByte = (value >> 8) & 0xFF;
  const lowByte = value & 0xFF;

  return toHexAscii(highByte) + toHexAscii(lowByte);
}

/**
 * Convert 4 hex ASCII characters to 16-bit number (high byte first)
 * Example: "03E8" -> 1000
 */
export function fromHexAscii16(hexString: string): number {
  if (hexString.length !== 4) {
    throw new Error(`Hex string must be exactly 4 characters, got: ${hexString}`);
  }

  const highByte = fromHexAscii(hexString.substring(0, 2));
  const lowByte = fromHexAscii(hexString.substring(2, 4));

  return (highByte << 8) | lowByte;
}

/**
 * Pack partial values into a 7-bit data byte
 * Example: packBits(3, 3, 4, 4) packs 3-bit and 4-bit values
 */
export function packBits(value1: number, bits1: number, value2: number, bits2: number): number {
  if (bits1 + bits2 !== 7) {
    throw new Error(`Bit counts must sum to 7, got: ${bits1} + ${bits2} = ${bits1 + bits2}`);
  }

  const max1 = (1 << bits1) - 1;
  const max2 = (1 << bits2) - 1;

  if (value1 < 0 || value1 > max1) {
    throw new Error(`Value1 ${value1} out of range for ${bits1} bits (0..${max1})`);
  }

  if (value2 < 0 || value2 > max2) {
    throw new Error(`Value2 ${value2} out of range for ${bits2} bits (0..${max2})`);
  }

  return (value1 << bits2) | value2;
}

/**
 * Unpack a 7-bit data byte into two partial values
 * Returns [value1, value2]
 */
export function unpackBits(byte: number, bits1: number, bits2: number): [number, number] {
  if (bits1 + bits2 !== 7) {
    throw new Error(`Bit counts must sum to 7, got: ${bits1} + ${bits2} = ${bits1 + bits2}`);
  }

  if (!isValid7BitByte(byte)) {
    throw new Error(`Invalid 7-bit byte: ${byte}`);
  }

  const mask2 = (1 << bits2) - 1;
  const value2 = byte & mask2;
  const value1 = (byte >> bits2) & ((1 << bits1) - 1);

  return [value1, value2];
}

/**
 * Pack 3 values into a 7-bit data byte
 * Used for randomize enable/level byte (offset 8,17 in step records)
 */
export function packBits3(
  value1: number,
  bits1: number,
  value2: number,
  bits2: number,
  value3: number,
  bits3: number
): number {
  if (bits1 + bits2 + bits3 !== 7) {
    throw new Error(`Bit counts must sum to 7, got: ${bits1} + ${bits2} + ${bits3}`);
  }

  const max1 = (1 << bits1) - 1;
  const max2 = (1 << bits2) - 1;
  const max3 = (1 << bits3) - 1;

  if (value1 < 0 || value1 > max1) {
    throw new Error(`Value1 ${value1} out of range for ${bits1} bits`);
  }
  if (value2 < 0 || value2 > max2) {
    throw new Error(`Value2 ${value2} out of range for ${bits2} bits`);
  }
  if (value3 < 0 || value3 > max3) {
    throw new Error(`Value3 ${value3} out of range for ${bits3} bits`);
  }

  return (value1 << (bits2 + bits3)) | (value2 << bits3) | value3;
}

/**
 * Unpack a 7-bit data byte into 3 partial values
 */
export function unpackBits3(
  byte: number,
  bits1: number,
  bits2: number,
  bits3: number
): [number, number, number] {
  if (bits1 + bits2 + bits3 !== 7) {
    throw new Error(`Bit counts must sum to 7`);
  }

  if (!isValid7BitByte(byte)) {
    throw new Error(`Invalid 7-bit byte: ${byte}`);
  }

  const mask3 = (1 << bits3) - 1;
  const value3 = byte & mask3;

  const mask2 = (1 << bits2) - 1;
  const value2 = (byte >> bits3) & mask2;

  const value1 = (byte >> (bits2 + bits3)) & ((1 << bits1) - 1);

  return [value1, value2, value3];
}

/**
 * Convert hex ASCII bytes to Uint8Array
 * Input: Array of hex ASCII character pairs, e.g., ["FF", "A0", "3C"]
 */
export function hexAsciiToBytes(hexStrings: string[]): Uint8Array {
  const bytes = new Uint8Array(hexStrings.length);

  for (let i = 0; i < hexStrings.length; i++) {
    bytes[i] = fromHexAscii(hexStrings[i]);
  }

  return bytes;
}

/**
 * Convert Uint8Array to hex ASCII string array
 */
export function bytesToHexAscii(bytes: Uint8Array): string[] {
  const hexStrings: string[] = [];

  for (let i = 0; i < bytes.length; i++) {
    hexStrings.push(toHexAscii(bytes[i]));
  }

  return hexStrings;
}

/**
 * Encode numeric data as hex ASCII in packet data section
 * Each 8-bit value becomes 2 ASCII characters
 * Maximum 9 bytes can be encoded in 18-byte data section
 */
export function encodeHexData(values: number[]): Uint8Array {
  if (values.length > 9) {
    throw new Error(`Cannot encode more than 9 values (got ${values.length})`);
  }

  const data = new Uint8Array(18);
  let offset = 0;

  for (const value of values) {
    const hexStr = toHexAscii(value);
    data[offset++] = hexStr.charCodeAt(0);
    data[offset++] = hexStr.charCodeAt(1);
  }

  // Fill remaining bytes with ASCII '0' (0x30)
  while (offset < 18) {
    data[offset++] = 0x30; // ASCII '0'
  }

  return data;
}

/**
 * Decode hex ASCII data from packet data section
 * Returns array of 8-bit values
 */
export function decodeHexData(data: Uint8Array, count: number = 9): number[] {
  if (data.length < count * 2) {
    throw new Error(`Insufficient data bytes for ${count} values`);
  }

  const values: number[] = [];

  for (let i = 0; i < count; i++) {
    const char1 = String.fromCharCode(data[i * 2]);
    const char2 = String.fromCharCode(data[i * 2 + 1]);
    values.push(fromHexAscii(char1 + char2));
  }

  return values;
}

/**
 * Validate packet length
 */
export function validatePacketLength(packet: Uint8Array): void {
  if (packet.length !== 20) {
    throw new Error(PacketError.INVALID_LENGTH);
  }
}

/**
 * Validate all data bytes in packet (offsets 1-18)
 */
export function validateDataBytes(packet: Uint8Array): void {
  for (let i = 1; i < 19; i++) {
    if (!isValid7BitByte(packet[i])) {
      throw new Error(`${PacketError.INVALID_DATA_BYTE} at offset ${i}: ${packet[i]}`);
    }
  }
}

/**
 * Validate SOF and EOF match
 */
export function validateControlBytes(sof: number, eof: number): void {
  // EOF should be SOF | 0x40 (second MSB set)
  const expectedEof = sof | 0x40;
  if (eof !== expectedEof) {
    throw new Error(
      `${PacketError.MISMATCHED_CONTROL_BYTES}: SOF=0x${sof.toString(16)}, EOF=0x${eof.toString(16)}`
    );
  }
}

/**
 * Validate value is within range
 */
export function validateRange(
  value: number,
  min: number,
  max: number,
  fieldName: string
): void {
  if (value < min || value > max) {
    throw new Error(
      `${PacketError.OUT_OF_RANGE}: ${fieldName} must be ${min}..${max}, got ${value}`
    );
  }
}

/**
 * Convert serial number string to 6 ASCII bytes
 */
export function serialNumberToBytes(serialNumber: string): number[] {
  if (!/^\d{6}$/.test(serialNumber)) {
    throw new Error('Serial number must be 6 decimal digits (000000..999999)');
  }

  return serialNumber.split('').map(char => char.charCodeAt(0));
}

/**
 * Convert 6 ASCII bytes to serial number string
 */
export function bytesToSerialNumber(bytes: number[]): string {
  if (bytes.length !== 6) {
    throw new Error('Serial number must be 6 bytes');
  }

  return bytes.map(byte => String.fromCharCode(byte)).join('');
}

/**
 * Convert ID string to up to 12 ASCII bytes
 */
export function idStringToBytes(idString: string): number[] {
  if (idString.length > 12) {
    throw new Error('ID string must be 12 characters or less');
  }

  // Pad with spaces to 12 characters
  const paddedString = idString.padEnd(12, ' ');
  return paddedString.split('').map(char => char.charCodeAt(0));
}

/**
 * Convert 12 ASCII bytes to ID string (trim trailing spaces)
 */
export function bytesToIdString(bytes: number[]): string {
  if (bytes.length !== 12) {
    throw new Error('ID string must be 12 bytes');
  }

  return bytes
    .map(byte => String.fromCharCode(byte))
    .join('')
    .trimEnd();
}

/**
 * Create a null step record (9 bytes of zeros)
 */
export function createNullStepRecord(): Uint8Array {
  return new Uint8Array(9);
}
