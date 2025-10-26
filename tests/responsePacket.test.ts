/**
 * Unit tests for Response Packet parsing
 */

import { parseResponsePacket } from '../src/packets/responsePacket';
import { ControlByteSOF, ControlByteEOF } from '../src/constants';
import { toHexAscii, toHexAscii16, serialNumberToBytes, idStringToBytes } from '../src/utils';

// Helper to create response packet with hex ASCII data
function createResponsePacket(descriptor: number, data: number[]): Uint8Array {
  const packet = new Uint8Array(20);
  packet[0] = ControlByteSOF.RESPONSE;

  const desc = toHexAscii(descriptor);
  packet[1] = desc.charCodeAt(0);
  packet[2] = desc.charCodeAt(1);

  // Fill data section (up to 16 bytes)
  for (let i = 0; i < data.length && i < 16; i++) {
    const hex = toHexAscii(data[i]);
    packet[3 + i * 2] = hex.charCodeAt(0);
    packet[3 + i * 2 + 1] = hex.charCodeAt(1);
  }

  packet[19] = ControlByteEOF.RESPONSE;
  return packet;
}

describe('Response Packet Parser', () => {
  describe('parseResponsePacket', () => {
    it('should throw error for invalid packet length', () => {
      const packet = new Uint8Array(19);
      expect(() => parseResponsePacket(packet)).toThrow('Invalid packet length');
    });

    it('should throw error for invalid SOF', () => {
      const packet = new Uint8Array(20);
      packet[0] = 0x82; // Wrong SOF
      packet[19] = ControlByteEOF.RESPONSE;
      expect(() => parseResponsePacket(packet)).toThrow('Invalid SOF');
    });

    it('should throw error for invalid EOF', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.RESPONSE;
      packet[19] = 0xC2; // Wrong EOF
      expect(() => parseResponsePacket(packet)).toThrow('Invalid EOF');
    });

    it('should throw error for unknown descriptor', () => {
      const packet = createResponsePacket(0x99, []);
      expect(() => parseResponsePacket(packet)).toThrow('Unknown response descriptor');
    });
  });

  describe('Response 01: General Status', () => {
    it('should parse general status with temperature (subtype 0x01)', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.RESPONSE;
      packet[19] = ControlByteEOF.RESPONSE;

      // Descriptor: 01
      packet[1] = '0'.charCodeAt(0);
      packet[2] = '1'.charCodeAt(0);

      // Machine ID: 00
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);

      // Subtype: 01
      packet[5] = '0'.charCodeAt(0);
      packet[6] = '1'.charCodeAt(0);

      // Status flags: 02 (exercise running)
      packet[7] = '0'.charCodeAt(0);
      packet[8] = '2'.charCodeAt(0);

      // Battery level: 75%
      packet[9] = '4'.charCodeAt(0);
      packet[10] = 'B'.charCodeAt(0);

      // DCM temp: 25.5°C (255 / 10)
      packet[11] = '0'.charCodeAt(0);
      packet[12] = '0'.charCodeAt(0);
      packet[13] = 'F'.charCodeAt(0);
      packet[14] = 'F'.charCodeAt(0);

      // Stepper temp: 30.0°C (300 / 10)
      packet[15] = '0'.charCodeAt(0);
      packet[16] = '1'.charCodeAt(0);
      packet[17] = '2'.charCodeAt(0);
      packet[18] = 'C'.charCodeAt(0);

      const result = parseResponsePacket(packet);

      expect(result.descriptor).toBe(0x01);
      expect(result.machineId).toBe(0x00);
      expect(result.subtype).toBe(0x01);
      expect(result.statusFlags).toBe(0x02);
      expect(result.batteryLevel).toBe(75);
      expect(result.dcmDriverTemp).toBe(25.5);
      expect(result.stepperDriverTemp).toBe(30.0);
    });

    it('should parse general status with firmware version (subtype 0x02)', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.RESPONSE;
      packet[19] = ControlByteEOF.RESPONSE;

      // Descriptor: 01
      packet[1] = '0'.charCodeAt(0);
      packet[2] = '1'.charCodeAt(0);

      // Machine ID: 00
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);

      // Subtype: 02
      packet[5] = '0'.charCodeAt(0);
      packet[6] = '2'.charCodeAt(0);

      // Status flags: 00
      packet[7] = '0'.charCodeAt(0);
      packet[8] = '0'.charCodeAt(0);

      // Battery level: 100%
      packet[9] = '6'.charCodeAt(0);
      packet[10] = '4'.charCodeAt(0);

      // Firmware major: 2
      packet[11] = '0'.charCodeAt(0);
      packet[12] = '0'.charCodeAt(0);
      packet[13] = '0'.charCodeAt(0);
      packet[14] = '2'.charCodeAt(0);

      // Firmware minor: 15
      packet[15] = '0'.charCodeAt(0);
      packet[16] = '0'.charCodeAt(0);
      packet[17] = '0'.charCodeAt(0);
      packet[18] = 'F'.charCodeAt(0);

      const result = parseResponsePacket(packet);

      expect(result.descriptor).toBe(0x01);
      expect(result.subtype).toBe(0x02);
      expect(result.batteryLevel).toBe(100);
      expect(result.firmwareMajor).toBe(2);
      expect(result.firmwareMinor).toBe(15);
    });

    it('should parse shutdown response (subtype 0x7F)', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.RESPONSE;
      packet[19] = ControlByteEOF.RESPONSE;

      packet[1] = '0'.charCodeAt(0);
      packet[2] = '1'.charCodeAt(0);
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);
      packet[5] = '7'.charCodeAt(0);
      packet[6] = 'F'.charCodeAt(0);
      packet[7] = '0'.charCodeAt(0);
      packet[8] = '0'.charCodeAt(0);
      packet[9] = '0'.charCodeAt(0);
      packet[10] = '0'.charCodeAt(0);

      const result = parseResponsePacket(packet);

      expect(result.descriptor).toBe(0x01);
      expect(result.subtype).toBe(0x7F);
    });
  });

  describe('Response 02: Position Status', () => {
    it('should parse position status response', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.RESPONSE;
      packet[19] = ControlByteEOF.RESPONSE;

      // Descriptor: 02
      packet[1] = '0'.charCodeAt(0);
      packet[2] = '2'.charCodeAt(0);

      // Machine ID: 00
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);

      // Subtype: 01
      packet[5] = '0'.charCodeAt(0);
      packet[6] = '1'.charCodeAt(0);

      // Position status: 0000 (good)
      packet[7] = '0'.charCodeAt(0);
      packet[8] = '0'.charCodeAt(0);
      packet[9] = '0'.charCodeAt(0);
      packet[10] = '0'.charCodeAt(0);

      // Vertical position: 50
      packet[11] = '3'.charCodeAt(0);
      packet[12] = '2'.charCodeAt(0);

      // Horizontal position: 75
      packet[13] = '4'.charCodeAt(0);
      packet[14] = 'B'.charCodeAt(0);

      // DC motor speed: 1800
      packet[15] = '0'.charCodeAt(0);
      packet[16] = '7'.charCodeAt(0);
      packet[17] = '0'.charCodeAt(0);
      packet[18] = '8'.charCodeAt(0);

      const result = parseResponsePacket(packet);

      expect(result.descriptor).toBe(0x02);
      expect(result.machineId).toBe(0x00);
      expect(result.subtype).toBe(0x01);
      expect(result.positionStatus).toBe(0x0000);
      expect(result.verticalPosition).toBe(50);
      expect(result.horizontalPosition).toBe(75);
      expect(result.dcMotorSpeed).toBe(1800);
    });

    it('should parse position status with errors', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.RESPONSE;
      packet[19] = ControlByteEOF.RESPONSE;

      packet[1] = '0'.charCodeAt(0);
      packet[2] = '2'.charCodeAt(0);
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);
      packet[5] = '0'.charCodeAt(0);
      packet[6] = '1'.charCodeAt(0);

      // Position status: 8000 (vertical position error)
      packet[7] = '8'.charCodeAt(0);
      packet[8] = '0'.charCodeAt(0);
      packet[9] = '0'.charCodeAt(0);
      packet[10] = '0'.charCodeAt(0);

      packet[11] = '0'.charCodeAt(0);
      packet[12] = '0'.charCodeAt(0);
      packet[13] = '0'.charCodeAt(0);
      packet[14] = '0'.charCodeAt(0);
      packet[15] = '0'.charCodeAt(0);
      packet[16] = '0'.charCodeAt(0);
      packet[17] = '0'.charCodeAt(0);
      packet[18] = '0'.charCodeAt(0);

      const result = parseResponsePacket(packet);

      expect(result.positionStatus).toBe(0x8000);
    });
  });

  describe('Response 03: Position Status After Movement', () => {
    it('should parse position status after movement', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.RESPONSE;
      packet[19] = ControlByteEOF.RESPONSE;

      // Descriptor: 03
      packet[1] = '0'.charCodeAt(0);
      packet[2] = '3'.charCodeAt(0);

      // Machine ID: 00
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);

      // Subtype: 01
      packet[5] = '0'.charCodeAt(0);
      packet[6] = '1'.charCodeAt(0);

      // Position status: 0000
      packet[7] = '0'.charCodeAt(0);
      packet[8] = '0'.charCodeAt(0);
      packet[9] = '0'.charCodeAt(0);
      packet[10] = '0'.charCodeAt(0);

      // Vertical position: 100
      packet[11] = '6'.charCodeAt(0);
      packet[12] = '4'.charCodeAt(0);

      // Horizontal position: 25
      packet[13] = '1'.charCodeAt(0);
      packet[14] = '9'.charCodeAt(0);

      // DC motor speed: 3600
      packet[15] = '0'.charCodeAt(0);
      packet[16] = 'E'.charCodeAt(0);
      packet[17] = '1'.charCodeAt(0);
      packet[18] = '0'.charCodeAt(0);

      const result = parseResponsePacket(packet);

      expect(result.descriptor).toBe(0x03);
      expect(result.verticalPosition).toBe(100);
      expect(result.horizontalPosition).toBe(25);
      expect(result.dcMotorSpeed).toBe(3600);
    });
  });

  describe('Response 04: Exercise Control Status', () => {
    it('should parse exercise control status - download received', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.RESPONSE;
      packet[19] = ControlByteEOF.RESPONSE;

      // Descriptor: 04
      packet[1] = '0'.charCodeAt(0);
      packet[2] = '4'.charCodeAt(0);

      // Machine ID: 00
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);

      // Subtype: 01
      packet[5] = '0'.charCodeAt(0);
      packet[6] = '1'.charCodeAt(0);

      // Response flags: 80 (download received)
      packet[7] = '8'.charCodeAt(0);
      packet[8] = '0'.charCodeAt(0);

      // Exercise index: 3
      packet[9] = '0'.charCodeAt(0);
      packet[10] = '3'.charCodeAt(0);

      // Total step count: 25
      packet[11] = '1'.charCodeAt(0);
      packet[12] = '9'.charCodeAt(0);

      // First step record error: 0
      packet[13] = '0'.charCodeAt(0);
      packet[14] = '0'.charCodeAt(0);

      const result = parseResponsePacket(packet);

      expect(result.descriptor).toBe(0x04);
      expect(result.responseFlags).toBe(0x80);
      expect(result.exerciseIndex).toBe(3);
      expect(result.totalStepCount).toBe(25);
      expect(result.firstStepRecordError).toBe(0);
    });

    it('should parse exercise control status - running', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.RESPONSE;
      packet[19] = ControlByteEOF.RESPONSE;

      packet[1] = '0'.charCodeAt(0);
      packet[2] = '4'.charCodeAt(0);
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);
      packet[5] = '0'.charCodeAt(0);
      packet[6] = '1'.charCodeAt(0);

      // Response flags: 40 (running)
      packet[7] = '4'.charCodeAt(0);
      packet[8] = '0'.charCodeAt(0);

      packet[9] = '0'.charCodeAt(0);
      packet[10] = '5'.charCodeAt(0);
      packet[11] = '0'.charCodeAt(0);
      packet[12] = 'F'.charCodeAt(0);
      packet[13] = '0'.charCodeAt(0);
      packet[14] = '0'.charCodeAt(0);

      const result = parseResponsePacket(packet);

      expect(result.responseFlags).toBe(0x40);
      expect(result.exerciseIndex).toBe(5);
      expect(result.totalStepCount).toBe(15);
    });
  });

  describe('Response 05: Serial Number Status', () => {
    it('should parse serial number status response', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.RESPONSE;
      packet[19] = ControlByteEOF.RESPONSE;

      // Descriptor: 05
      packet[1] = '0'.charCodeAt(0);
      packet[2] = '5'.charCodeAt(0);

      // Machine ID: 00
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);

      // Subtype: 01
      packet[5] = '0'.charCodeAt(0);
      packet[6] = '1'.charCodeAt(0);

      // Direction: 01 (read)
      packet[7] = '0'.charCodeAt(0);
      packet[8] = '1'.charCodeAt(0);

      // Serial number: 123456
      const snBytes = serialNumberToBytes('123456');
      for (let i = 0; i < 6; i++) {
        packet[9 + i] = snBytes[i];
      }

      const result = parseResponsePacket(packet);

      expect(result.descriptor).toBe(0x05);
      expect(result.direction).toBe(0x01);
      expect(result.serialNumber).toBe('123456');
    });

    it('should parse serial number with write direction', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.RESPONSE;
      packet[19] = ControlByteEOF.RESPONSE;

      packet[1] = '0'.charCodeAt(0);
      packet[2] = '5'.charCodeAt(0);
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);
      packet[5] = '0'.charCodeAt(0);
      packet[6] = '1'.charCodeAt(0);

      // Direction: 02 (write)
      packet[7] = '0'.charCodeAt(0);
      packet[8] = '2'.charCodeAt(0);

      const snBytes = serialNumberToBytes('999999');
      for (let i = 0; i < 6; i++) {
        packet[9 + i] = snBytes[i];
      }

      const result = parseResponsePacket(packet);

      expect(result.direction).toBe(0x02);
      expect(result.serialNumber).toBe('999999');
    });
  });

  describe('Response 06: String Data Status', () => {
    it('should parse string data status response - read', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.RESPONSE;
      packet[19] = ControlByteEOF.RESPONSE;

      // Descriptor: 06
      packet[1] = '0'.charCodeAt(0);
      packet[2] = '6'.charCodeAt(0);

      // Machine ID: 00
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);

      // String type: 81 (read machine ID)
      packet[5] = '8'.charCodeAt(0);
      packet[6] = '1'.charCodeAt(0);

      // ID string: TRAINER01 (padded to 12 chars)
      const idBytes = idStringToBytes('TRAINER01');
      for (let i = 0; i < 12; i++) {
        packet[7 + i] = idBytes[i];
      }

      const result = parseResponsePacket(packet);

      expect(result.descriptor).toBe(0x06);
      expect(result.stringType).toBe(0x81);
      expect(result.idString).toBe('TRAINER01');
    });

    it('should parse string data status response - write', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.RESPONSE;
      packet[19] = ControlByteEOF.RESPONSE;

      packet[1] = '0'.charCodeAt(0);
      packet[2] = '6'.charCodeAt(0);
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);

      // String type: 82 (write machine ID)
      packet[5] = '8'.charCodeAt(0);
      packet[6] = '2'.charCodeAt(0);

      const idBytes = idStringToBytes('TARGET03');
      for (let i = 0; i < 12; i++) {
        packet[7 + i] = idBytes[i];
      }

      const result = parseResponsePacket(packet);

      expect(result.stringType).toBe(0x82);
      expect(result.idString).toBe('TARGET03');
    });

    it('should handle short ID strings', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.RESPONSE;
      packet[19] = ControlByteEOF.RESPONSE;

      packet[1] = '0'.charCodeAt(0);
      packet[2] = '6'.charCodeAt(0);
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);
      packet[5] = '8'.charCodeAt(0);
      packet[6] = '1'.charCodeAt(0);

      const idBytes = idStringToBytes('TEST');
      for (let i = 0; i < 12; i++) {
        packet[7 + i] = idBytes[i];
      }

      const result = parseResponsePacket(packet);

      expect(result.idString).toBe('TEST');
    });
  });
});
