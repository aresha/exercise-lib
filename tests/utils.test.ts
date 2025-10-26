/**
 * Unit tests for utility functions
 */

import {
  isValid7BitByte,
  isControlByte,
  isValidHexChar,
  toHexAscii,
  fromHexAscii,
  toHexAscii16,
  fromHexAscii16,
  packBits,
  unpackBits,
  packBits3,
  unpackBits3,
  hexAsciiToBytes,
  bytesToHexAscii,
  encodeHexData,
  decodeHexData,
  validatePacketLength,
  validateDataBytes,
  validateControlBytes,
  validateRange,
  serialNumberToBytes,
  bytesToSerialNumber,
  idStringToBytes,
  bytesToIdString,
  createNullStepRecord,
} from '../src/utils';

describe('Byte validation functions', () => {
  describe('isValid7BitByte', () => {
    it('should return true for valid 7-bit bytes (0-127)', () => {
      expect(isValid7BitByte(0)).toBe(true);
      expect(isValid7BitByte(1)).toBe(true);
      expect(isValid7BitByte(127)).toBe(true);
      expect(isValid7BitByte(0x7F)).toBe(true);
    });

    it('should return false for invalid 7-bit bytes (MSB set)', () => {
      expect(isValid7BitByte(128)).toBe(false);
      expect(isValid7BitByte(0x80)).toBe(false);
      expect(isValid7BitByte(255)).toBe(false);
      expect(isValid7BitByte(0xFF)).toBe(false);
    });

    it('should return false for negative numbers', () => {
      expect(isValid7BitByte(-1)).toBe(false);
    });
  });

  describe('isControlByte', () => {
    it('should return true for control bytes (MSB set)', () => {
      expect(isControlByte(0x80)).toBe(true);
      expect(isControlByte(0x81)).toBe(true);
      expect(isControlByte(0xFF)).toBe(true);
      expect(isControlByte(128)).toBe(true);
    });

    it('should return false for data bytes (MSB clear)', () => {
      expect(isControlByte(0)).toBe(false);
      expect(isControlByte(0x7F)).toBe(false);
      expect(isControlByte(127)).toBe(false);
    });
  });

  describe('isValidHexChar', () => {
    it('should return true for valid hex characters', () => {
      expect(isValidHexChar('0')).toBe(true);
      expect(isValidHexChar('9')).toBe(true);
      expect(isValidHexChar('A')).toBe(true);
      expect(isValidHexChar('F')).toBe(true);
      expect(isValidHexChar('a')).toBe(true);
      expect(isValidHexChar('f')).toBe(true);
    });

    it('should return false for invalid hex characters', () => {
      expect(isValidHexChar('G')).toBe(false);
      expect(isValidHexChar('Z')).toBe(false);
      expect(isValidHexChar('!')).toBe(false);
      expect(isValidHexChar(' ')).toBe(false);
    });
  });
});

describe('Hex ASCII conversion functions', () => {
  describe('toHexAscii', () => {
    it('should convert numbers to 2-character hex strings', () => {
      expect(toHexAscii(0)).toBe('00');
      expect(toHexAscii(15)).toBe('0F');
      expect(toHexAscii(16)).toBe('10');
      expect(toHexAscii(255)).toBe('FF');
      expect(toHexAscii(160)).toBe('A0');
    });

    it('should throw error for out of range values', () => {
      expect(() => toHexAscii(-1)).toThrow('out of range');
      expect(() => toHexAscii(256)).toThrow('out of range');
    });
  });

  describe('fromHexAscii', () => {
    it('should convert hex strings to numbers', () => {
      expect(fromHexAscii('00')).toBe(0);
      expect(fromHexAscii('0F')).toBe(15);
      expect(fromHexAscii('10')).toBe(16);
      expect(fromHexAscii('FF')).toBe(255);
      expect(fromHexAscii('A0')).toBe(160);
    });

    it('should handle lowercase hex strings', () => {
      expect(fromHexAscii('ff')).toBe(255);
      expect(fromHexAscii('a0')).toBe(160);
    });

    it('should throw error for invalid length', () => {
      expect(() => fromHexAscii('F')).toThrow('exactly 2 characters');
      expect(() => fromHexAscii('FFF')).toThrow('exactly 2 characters');
    });

    it('should throw error for invalid hex characters', () => {
      expect(() => fromHexAscii('GG')).toThrow('Invalid hex ASCII');
      expect(() => fromHexAscii('!!')).toThrow('Invalid hex ASCII');
    });
  });

  describe('toHexAscii16', () => {
    it('should convert 16-bit numbers to 4-character hex strings', () => {
      expect(toHexAscii16(0)).toBe('0000');
      expect(toHexAscii16(1000)).toBe('03E8');
      expect(toHexAscii16(3600)).toBe('0E10');
      expect(toHexAscii16(65535)).toBe('FFFF');
    });

    it('should throw error for out of range values', () => {
      expect(() => toHexAscii16(-1)).toThrow('out of range');
      expect(() => toHexAscii16(65536)).toThrow('out of range');
    });
  });

  describe('fromHexAscii16', () => {
    it('should convert 4-character hex strings to 16-bit numbers', () => {
      expect(fromHexAscii16('0000')).toBe(0);
      expect(fromHexAscii16('03E8')).toBe(1000);
      expect(fromHexAscii16('0E10')).toBe(3600);
      expect(fromHexAscii16('FFFF')).toBe(65535);
    });

    it('should throw error for invalid length', () => {
      expect(() => fromHexAscii16('FFF')).toThrow('exactly 4 characters');
      expect(() => fromHexAscii16('FFFFF')).toThrow('exactly 4 characters');
    });
  });

  describe('Round-trip conversion', () => {
    it('should convert to hex and back correctly', () => {
      for (let i = 0; i <= 255; i++) {
        expect(fromHexAscii(toHexAscii(i))).toBe(i);
      }
    });

    it('should convert 16-bit values to hex and back correctly', () => {
      const testValues = [0, 1, 100, 1000, 3600, 32768, 65535];
      testValues.forEach(val => {
        expect(fromHexAscii16(toHexAscii16(val))).toBe(val);
      });
    });
  });
});

describe('Bit packing functions', () => {
  describe('packBits', () => {
    it('should pack two values into 7 bits', () => {
      // 3 bits + 4 bits = 7 bits
      expect(packBits(7, 3, 15, 4)).toBe(0x7F); // 111 1111
      expect(packBits(0, 3, 0, 4)).toBe(0);
      expect(packBits(5, 3, 10, 4)).toBe(0x5A); // 101 1010
    });

    it('should throw error if bit counts do not sum to 7', () => {
      expect(() => packBits(1, 4, 1, 4)).toThrow('sum to 7');
      expect(() => packBits(1, 3, 1, 3)).toThrow('sum to 7');
    });

    it('should throw error for out of range values', () => {
      expect(() => packBits(8, 3, 0, 4)).toThrow('out of range');
      expect(() => packBits(0, 3, 16, 4)).toThrow('out of range');
      expect(() => packBits(-1, 3, 0, 4)).toThrow('out of range');
    });
  });

  describe('unpackBits', () => {
    it('should unpack 7-bit value into two values', () => {
      expect(unpackBits(0x7F, 3, 4)).toEqual([7, 15]);
      expect(unpackBits(0, 3, 4)).toEqual([0, 0]);
      expect(unpackBits(0x5A, 3, 4)).toEqual([5, 10]);
    });

    it('should throw error if bit counts do not sum to 7', () => {
      expect(() => unpackBits(0, 4, 4)).toThrow('sum to 7');
    });

    it('should throw error for invalid 7-bit byte', () => {
      expect(() => unpackBits(0x80, 3, 4)).toThrow('Invalid 7-bit byte');
    });
  });

  describe('packBits3', () => {
    it('should pack three values into 7 bits', () => {
      // 2 bits + 3 bits + 2 bits = 7 bits
      expect(packBits3(3, 2, 7, 3, 3, 2)).toBe(0x7F); // 11 111 11
      expect(packBits3(0, 2, 0, 3, 0, 2)).toBe(0);
      expect(packBits3(2, 2, 5, 3, 1, 2)).toBe(0x55); // 10 101 01
    });

    it('should throw error if bit counts do not sum to 7', () => {
      expect(() => packBits3(1, 2, 1, 2, 1, 2)).toThrow('sum to 7');
    });

    it('should throw error for out of range values', () => {
      expect(() => packBits3(4, 2, 0, 3, 0, 2)).toThrow('out of range');
      expect(() => packBits3(0, 2, 8, 3, 0, 2)).toThrow('out of range');
      expect(() => packBits3(0, 2, 0, 3, 4, 2)).toThrow('out of range');
    });
  });

  describe('unpackBits3', () => {
    it('should unpack 7-bit value into three values', () => {
      expect(unpackBits3(0x7F, 2, 3, 2)).toEqual([3, 7, 3]);
      expect(unpackBits3(0, 2, 3, 2)).toEqual([0, 0, 0]);
      expect(unpackBits3(0x55, 2, 3, 2)).toEqual([2, 5, 1]);
    });

    it('should throw error if bit counts do not sum to 7', () => {
      expect(() => unpackBits3(0, 2, 2, 2)).toThrow('sum to 7');
    });

    it('should throw error for invalid 7-bit byte', () => {
      expect(() => unpackBits3(0x80, 2, 3, 2)).toThrow('Invalid 7-bit byte');
    });
  });

  describe('Round-trip bit packing', () => {
    it('should pack and unpack correctly', () => {
      const [v1, v2] = unpackBits(packBits(5, 3, 10, 4), 3, 4);
      expect(v1).toBe(5);
      expect(v2).toBe(10);
    });

    it('should pack and unpack 3 values correctly', () => {
      const [v1, v2, v3] = unpackBits3(packBits3(2, 2, 5, 3, 1, 2), 2, 3, 2);
      expect(v1).toBe(2);
      expect(v2).toBe(5);
      expect(v3).toBe(1);
    });
  });
});

describe('Array conversion functions', () => {
  describe('hexAsciiToBytes', () => {
    it('should convert hex string array to Uint8Array', () => {
      const result = hexAsciiToBytes(['FF', 'A0', '3C']);
      expect(result).toEqual(new Uint8Array([255, 160, 60]));
    });

    it('should handle empty array', () => {
      const result = hexAsciiToBytes([]);
      expect(result).toEqual(new Uint8Array([]));
    });
  });

  describe('bytesToHexAscii', () => {
    it('should convert Uint8Array to hex string array', () => {
      const result = bytesToHexAscii(new Uint8Array([255, 160, 60]));
      expect(result).toEqual(['FF', 'A0', '3C']);
    });

    it('should handle empty array', () => {
      const result = bytesToHexAscii(new Uint8Array([]));
      expect(result).toEqual([]);
    });
  });

  describe('Round-trip array conversion', () => {
    it('should convert arrays back and forth correctly', () => {
      const original = ['00', 'FF', 'A5', '3C', '12'];
      const bytes = hexAsciiToBytes(original);
      const result = bytesToHexAscii(bytes);
      expect(result).toEqual(original);
    });
  });
});

describe('Hex data encoding/decoding', () => {
  describe('encodeHexData', () => {
    it('should encode values as hex ASCII in 18-byte array', () => {
      const result = encodeHexData([255, 160, 60]);
      expect(result.length).toBe(18);
      expect(result[0]).toBe('F'.charCodeAt(0));
      expect(result[1]).toBe('F'.charCodeAt(0));
      expect(result[2]).toBe('A'.charCodeAt(0));
      expect(result[3]).toBe('0'.charCodeAt(0));
      expect(result[4]).toBe('3'.charCodeAt(0));
      expect(result[5]).toBe('C'.charCodeAt(0));
    });

    it('should pad remaining bytes with ASCII 0', () => {
      const result = encodeHexData([255]);
      expect(result.length).toBe(18);
      expect(result[2]).toBe('0'.charCodeAt(0));
      expect(result[17]).toBe('0'.charCodeAt(0));
    });

    it('should throw error for more than 9 values', () => {
      expect(() => encodeHexData([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])).toThrow('more than 9 values');
    });
  });

  describe('decodeHexData', () => {
    it('should decode hex ASCII data', () => {
      const encoded = encodeHexData([255, 160, 60]);
      const decoded = decodeHexData(encoded, 3);
      expect(decoded).toEqual([255, 160, 60]);
    });

    it('should decode default 9 values', () => {
      const encoded = encodeHexData([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      const decoded = decodeHexData(encoded);
      expect(decoded).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    });

    it('should throw error for insufficient data', () => {
      const data = new Uint8Array(5);
      expect(() => decodeHexData(data, 9)).toThrow('Insufficient data');
    });
  });

  describe('Round-trip hex data encoding', () => {
    it('should encode and decode correctly', () => {
      const original = [100, 200, 50, 10, 255];
      const encoded = encodeHexData(original);
      const decoded = decodeHexData(encoded, original.length);
      expect(decoded).toEqual(original);
    });
  });
});

describe('Packet validation functions', () => {
  describe('validatePacketLength', () => {
    it('should pass for 20-byte packets', () => {
      const packet = new Uint8Array(20);
      expect(() => validatePacketLength(packet)).not.toThrow();
    });

    it('should throw error for incorrect length', () => {
      expect(() => validatePacketLength(new Uint8Array(19))).toThrow('Invalid packet length');
      expect(() => validatePacketLength(new Uint8Array(21))).toThrow('Invalid packet length');
    });
  });

  describe('validateDataBytes', () => {
    it('should pass for valid 7-bit data bytes', () => {
      const packet = new Uint8Array(20);
      for (let i = 1; i < 19; i++) {
        packet[i] = 0x7F;
      }
      expect(() => validateDataBytes(packet)).not.toThrow();
    });

    it('should throw error for invalid data bytes', () => {
      const packet = new Uint8Array(20);
      packet[5] = 0x80; // Invalid data byte
      expect(() => validateDataBytes(packet)).toThrow('Invalid data byte');
    });
  });

  describe('validateControlBytes', () => {
    it('should pass for matching SOF/EOF pairs', () => {
      expect(() => validateControlBytes(0x81, 0xC1)).not.toThrow();
      expect(() => validateControlBytes(0x82, 0xC2)).not.toThrow();
      expect(() => validateControlBytes(0x83, 0xC3)).not.toThrow();
    });

    it('should throw error for mismatched control bytes', () => {
      expect(() => validateControlBytes(0x81, 0xC2)).toThrow('SOF and EOF control bytes do not match');
      expect(() => validateControlBytes(0x82, 0xC1)).toThrow('SOF and EOF control bytes do not match');
    });
  });

  describe('validateRange', () => {
    it('should pass for values within range', () => {
      expect(() => validateRange(5, 1, 10, 'test')).not.toThrow();
      expect(() => validateRange(1, 1, 10, 'test')).not.toThrow();
      expect(() => validateRange(10, 1, 10, 'test')).not.toThrow();
    });

    it('should throw error for values outside range', () => {
      expect(() => validateRange(0, 1, 10, 'test')).toThrow('Value out of valid range');
      expect(() => validateRange(11, 1, 10, 'test')).toThrow('Value out of valid range');
    });
  });
});

describe('Serial number conversion', () => {
  describe('serialNumberToBytes', () => {
    it('should convert 6-digit serial number to bytes', () => {
      const result = serialNumberToBytes('123456');
      expect(result).toEqual([49, 50, 51, 52, 53, 54]); // ASCII codes for '123456'
    });

    it('should handle serial numbers with leading zeros', () => {
      const result = serialNumberToBytes('000001');
      expect(result).toEqual([48, 48, 48, 48, 48, 49]); // ASCII codes for '000001'
    });

    it('should throw error for invalid serial numbers', () => {
      expect(() => serialNumberToBytes('12345')).toThrow('6 decimal digits');
      expect(() => serialNumberToBytes('1234567')).toThrow('6 decimal digits');
      expect(() => serialNumberToBytes('ABCDEF')).toThrow('6 decimal digits');
    });
  });

  describe('bytesToSerialNumber', () => {
    it('should convert bytes to serial number string', () => {
      const result = bytesToSerialNumber([49, 50, 51, 52, 53, 54]);
      expect(result).toBe('123456');
    });

    it('should throw error for invalid length', () => {
      expect(() => bytesToSerialNumber([49, 50, 51])).toThrow('6 bytes');
    });
  });

  describe('Round-trip serial number conversion', () => {
    it('should convert serial numbers back and forth', () => {
      const original = '123456';
      const bytes = serialNumberToBytes(original);
      const result = bytesToSerialNumber(bytes);
      expect(result).toBe(original);
    });
  });
});

describe('ID string conversion', () => {
  describe('idStringToBytes', () => {
    it('should convert ID string to 12 bytes', () => {
      const result = idStringToBytes('TRAINER01');
      expect(result.length).toBe(12);
      expect(result.slice(0, 9)).toEqual([84, 82, 65, 73, 78, 69, 82, 48, 49]);
    });

    it('should pad short strings with spaces', () => {
      const result = idStringToBytes('TEST');
      expect(result.length).toBe(12);
      expect(result[4]).toBe(32); // Space
    });

    it('should throw error for strings longer than 12 characters', () => {
      expect(() => idStringToBytes('VERYLONGSTRING123')).toThrow('12 characters or less');
    });
  });

  describe('bytesToIdString', () => {
    it('should convert bytes to ID string', () => {
      const bytes = [84, 82, 65, 73, 78, 69, 82, 48, 49, 32, 32, 32]; // 'TRAINER01   '
      const result = bytesToIdString(bytes);
      expect(result).toBe('TRAINER01');
    });

    it('should trim trailing spaces', () => {
      const bytes = [84, 69, 83, 84, 32, 32, 32, 32, 32, 32, 32, 32]; // 'TEST        '
      const result = bytesToIdString(bytes);
      expect(result).toBe('TEST');
    });

    it('should throw error for invalid length', () => {
      expect(() => bytesToIdString([1, 2, 3])).toThrow('12 bytes');
    });
  });

  describe('Round-trip ID string conversion', () => {
    it('should convert ID strings back and forth', () => {
      const original = 'TRAINER01';
      const bytes = idStringToBytes(original);
      const result = bytesToIdString(bytes);
      expect(result).toBe(original);
    });
  });
});

describe('createNullStepRecord', () => {
  it('should create 9-byte zero array', () => {
    const result = createNullStepRecord();
    expect(result.length).toBe(9);
    expect(Array.from(result)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });
});
