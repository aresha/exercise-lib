/**
 * Unit tests for Status Packet parsing
 */

import { parseStatusPacket } from '../src/packets/statusPacket';
import { ControlByteSOF, ControlByteEOF } from '../src/constants';
import { toHexAscii, toHexAscii16 } from '../src/utils';

describe('Status Packet Parser', () => {
  describe('parseStatusPacket', () => {
    it('should throw error for invalid packet length', () => {
      const packet = new Uint8Array(19);
      expect(() => parseStatusPacket(packet)).toThrow('Invalid packet length');
    });

    it('should throw error for invalid SOF', () => {
      const packet = new Uint8Array(20);
      packet[0] = 0x82; // Wrong SOF
      packet[19] = ControlByteEOF.STATUS;
      expect(() => parseStatusPacket(packet)).toThrow('Invalid SOF');
    });

    it('should throw error for invalid EOF', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.STATUS;
      packet[19] = 0xC2; // Wrong EOF
      expect(() => parseStatusPacket(packet)).toThrow('Invalid EOF');
    });

    it('should throw error for unknown descriptor', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.STATUS;
      packet[19] = ControlByteEOF.STATUS;

      // Unknown descriptor: 99
      packet[1] = '9'.charCodeAt(0);
      packet[2] = '9'.charCodeAt(0);

      expect(() => parseStatusPacket(packet)).toThrow('Unknown status descriptor');
    });
  });

  describe('Status Report 01: Exercise Run Status', () => {
    it('should parse exercise run status - running normally', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.STATUS;
      packet[19] = ControlByteEOF.STATUS;

      // Descriptor: 01
      packet[1] = '0'.charCodeAt(0);
      packet[2] = '1'.charCodeAt(0);

      // Machine ID: 00
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);

      // Battery level: 85%
      packet[5] = '5'.charCodeAt(0);
      packet[6] = '5'.charCodeAt(0);

      // Status flags: 00 (running normally)
      packet[7] = '0'.charCodeAt(0);
      packet[8] = '0'.charCodeAt(0);

      // Exercise index: 3
      packet[9] = '0'.charCodeAt(0);
      packet[10] = '3'.charCodeAt(0);

      // Current step: 5
      packet[11] = '0'.charCodeAt(0);
      packet[12] = '5'.charCodeAt(0);

      // Current repeat cycle: 2
      packet[13] = '0'.charCodeAt(0);
      packet[14] = '2'.charCodeAt(0);

      // Total balls thrown: 150
      packet[15] = '0'.charCodeAt(0);
      packet[16] = '0'.charCodeAt(0);
      packet[17] = '9'.charCodeAt(0);
      packet[18] = '6'.charCodeAt(0);

      const result = parseStatusPacket(packet);

      expect(result.descriptor).toBe(0x01);
      expect(result.machineId).toBe(0x00);
      expect(result.batteryLevel).toBe(85);
      expect(result.statusFlags).toBe(0x00);
      expect(result.exerciseIndex).toBe(3);
      expect(result.currentStep).toBe(5);
      expect(result.currentRepeatCycle).toBe(2);
      expect(result.totalBallsThrown).toBe(150);
    });

    it('should parse exercise run status - overheat paused', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.STATUS;
      packet[19] = ControlByteEOF.STATUS;

      packet[1] = '0'.charCodeAt(0);
      packet[2] = '1'.charCodeAt(0);
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);
      packet[5] = '3'.charCodeAt(0);
      packet[6] = '2'.charCodeAt(0); // Battery 50%

      // Status flags: 80 (overheat paused)
      packet[7] = '8'.charCodeAt(0);
      packet[8] = '0'.charCodeAt(0);

      packet[9] = '0'.charCodeAt(0);
      packet[10] = '1'.charCodeAt(0);
      packet[11] = '0'.charCodeAt(0);
      packet[12] = 'A'.charCodeAt(0);
      packet[13] = '0'.charCodeAt(0);
      packet[14] = '1'.charCodeAt(0);
      packet[15] = '0'.charCodeAt(0);
      packet[16] = '0'.charCodeAt(0);
      packet[17] = '3'.charCodeAt(0);
      packet[18] = '2'.charCodeAt(0); // 50 balls

      const result = parseStatusPacket(packet);

      expect(result.statusFlags).toBe(0x80);
      expect(result.batteryLevel).toBe(50);
      expect(result.currentStep).toBe(10);
      expect(result.totalBallsThrown).toBe(50);
    });

    it('should parse exercise run status - motor error paused', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.STATUS;
      packet[19] = ControlByteEOF.STATUS;

      packet[1] = '0'.charCodeAt(0);
      packet[2] = '1'.charCodeAt(0);
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);
      packet[5] = '6'.charCodeAt(0);
      packet[6] = '4'.charCodeAt(0); // Battery 100%

      // Status flags: 40 (motor error paused)
      packet[7] = '4'.charCodeAt(0);
      packet[8] = '0'.charCodeAt(0);

      packet[9] = '0'.charCodeAt(0);
      packet[10] = '2'.charCodeAt(0);
      packet[11] = '0'.charCodeAt(0);
      packet[12] = '7'.charCodeAt(0);
      packet[13] = '0'.charCodeAt(0);
      packet[14] = '3'.charCodeAt(0);
      packet[15] = '0'.charCodeAt(0);
      packet[16] = '0'.charCodeAt(0);
      packet[17] = 'C'.charCodeAt(0);
      packet[18] = '8'.charCodeAt(0); // 200 balls

      const result = parseStatusPacket(packet);

      expect(result.statusFlags).toBe(0x40);
      expect(result.exerciseIndex).toBe(2);
      expect(result.currentStep).toBe(7);
      expect(result.currentRepeatCycle).toBe(3);
      expect(result.totalBallsThrown).toBe(200);
    });

    it('should parse exercise run status - low battery paused', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.STATUS;
      packet[19] = ControlByteEOF.STATUS;

      packet[1] = '0'.charCodeAt(0);
      packet[2] = '1'.charCodeAt(0);
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);
      packet[5] = '0'.charCodeAt(0);
      packet[6] = 'A'.charCodeAt(0); // Battery 10%

      // Status flags: 20 (low battery paused)
      packet[7] = '2'.charCodeAt(0);
      packet[8] = '0'.charCodeAt(0);

      packet[9] = '0'.charCodeAt(0);
      packet[10] = '5'.charCodeAt(0);
      packet[11] = '0'.charCodeAt(0);
      packet[12] = 'F'.charCodeAt(0);
      packet[13] = '0'.charCodeAt(0);
      packet[14] = '5'.charCodeAt(0);
      packet[15] = '0'.charCodeAt(0);
      packet[16] = '1'.charCodeAt(0);
      packet[17] = 'F'.charCodeAt(0);
      packet[18] = '4'.charCodeAt(0); // 500 balls

      const result = parseStatusPacket(packet);

      expect(result.statusFlags).toBe(0x20);
      expect(result.batteryLevel).toBe(10);
      expect(result.totalBallsThrown).toBe(500);
    });

    it('should parse exercise run status - terminated by command', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.STATUS;
      packet[19] = ControlByteEOF.STATUS;

      packet[1] = '0'.charCodeAt(0);
      packet[2] = '1'.charCodeAt(0);
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);
      packet[5] = '4'.charCodeAt(0);
      packet[6] = 'B'.charCodeAt(0); // Battery 75%

      // Status flags: 10 (terminated by command)
      packet[7] = '1'.charCodeAt(0);
      packet[8] = '0'.charCodeAt(0);

      packet[9] = '0'.charCodeAt(0);
      packet[10] = '1'.charCodeAt(0);
      packet[11] = '0'.charCodeAt(0);
      packet[12] = 'C'.charCodeAt(0); // Step 12
      packet[13] = '0'.charCodeAt(0);
      packet[14] = '2'.charCodeAt(0);
      packet[15] = '0'.charCodeAt(0);
      packet[16] = '0'.charCodeAt(0);
      packet[17] = '6'.charCodeAt(0);
      packet[18] = '4'.charCodeAt(0); // 100 balls

      const result = parseStatusPacket(packet);

      expect(result.statusFlags).toBe(0x10);
      expect(result.currentStep).toBe(12);
      expect(result.currentRepeatCycle).toBe(2);
      expect(result.totalBallsThrown).toBe(100);
    });

    it('should parse exercise run status - ball jam paused', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.STATUS;
      packet[19] = ControlByteEOF.STATUS;

      packet[1] = '0'.charCodeAt(0);
      packet[2] = '1'.charCodeAt(0);
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);
      packet[5] = '5'.charCodeAt(0);
      packet[6] = '0'.charCodeAt(0); // Battery 80%

      // Status flags: 04 (ball jam paused)
      packet[7] = '0'.charCodeAt(0);
      packet[8] = '4'.charCodeAt(0);

      packet[9] = '0'.charCodeAt(0);
      packet[10] = '3'.charCodeAt(0);
      packet[11] = '0'.charCodeAt(0);
      packet[12] = '8'.charCodeAt(0);
      packet[13] = '0'.charCodeAt(0);
      packet[14] = '1'.charCodeAt(0);
      packet[15] = '0'.charCodeAt(0);
      packet[16] = '0'.charCodeAt(0);
      packet[17] = '5'.charCodeAt(0);
      packet[18] = 'A'.charCodeAt(0); // 90 balls

      const result = parseStatusPacket(packet);

      expect(result.statusFlags).toBe(0x04);
      expect(result.exerciseIndex).toBe(3);
      expect(result.currentStep).toBe(8);
      expect(result.totalBallsThrown).toBe(90);
    });

    it('should parse exercise run status - user paused', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.STATUS;
      packet[19] = ControlByteEOF.STATUS;

      packet[1] = '0'.charCodeAt(0);
      packet[2] = '1'.charCodeAt(0);
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);
      packet[5] = '5'.charCodeAt(0);
      packet[6] = 'A'.charCodeAt(0); // Battery 90%

      // Status flags: 02 (user paused)
      packet[7] = '0'.charCodeAt(0);
      packet[8] = '2'.charCodeAt(0);

      packet[9] = '0'.charCodeAt(0);
      packet[10] = '7'.charCodeAt(0);
      packet[11] = '0'.charCodeAt(0);
      packet[12] = 'D'.charCodeAt(0); // Step 13
      packet[13] = '0'.charCodeAt(0);
      packet[14] = '4'.charCodeAt(0); // Cycle 4
      packet[15] = '0'.charCodeAt(0);
      packet[16] = '0'.charCodeAt(0);
      packet[17] = 'F'.charCodeAt(0);
      packet[18] = 'A'.charCodeAt(0); // 250 balls

      const result = parseStatusPacket(packet);

      expect(result.statusFlags).toBe(0x02);
      expect(result.exerciseIndex).toBe(7);
      expect(result.currentStep).toBe(13);
      expect(result.currentRepeatCycle).toBe(4);
      expect(result.totalBallsThrown).toBe(250);
    });

    it('should parse exercise run status - terminated normally', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.STATUS;
      packet[19] = ControlByteEOF.STATUS;

      packet[1] = '0'.charCodeAt(0);
      packet[2] = '1'.charCodeAt(0);
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);
      packet[5] = '3'.charCodeAt(0);
      packet[6] = 'C'.charCodeAt(0); // Battery 60%

      // Status flags: 01 (terminated normally)
      packet[7] = '0'.charCodeAt(0);
      packet[8] = '1'.charCodeAt(0);

      packet[9] = '0'.charCodeAt(0);
      packet[10] = '2'.charCodeAt(0);
      packet[11] = '0'.charCodeAt(0);
      packet[12] = 'F'.charCodeAt(0); // Step 15
      packet[13] = '0'.charCodeAt(0);
      packet[14] = '5'.charCodeAt(0); // Cycle 5
      packet[15] = '0'.charCodeAt(0);
      packet[16] = '1'.charCodeAt(0);
      packet[17] = '9'.charCodeAt(0);
      packet[18] = '0'.charCodeAt(0); // 400 balls

      const result = parseStatusPacket(packet);

      expect(result.statusFlags).toBe(0x01);
      expect(result.currentStep).toBe(15);
      expect(result.currentRepeatCycle).toBe(5);
      expect(result.totalBallsThrown).toBe(400);
    });

    it('should handle zero values correctly', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.STATUS;
      packet[19] = ControlByteEOF.STATUS;

      packet[1] = '0'.charCodeAt(0);
      packet[2] = '1'.charCodeAt(0);
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);
      packet[5] = '0'.charCodeAt(0);
      packet[6] = '0'.charCodeAt(0); // Battery 0%
      packet[7] = '0'.charCodeAt(0);
      packet[8] = '0'.charCodeAt(0); // Status 0x00
      packet[9] = '0'.charCodeAt(0);
      packet[10] = '0'.charCodeAt(0); // Exercise 0
      packet[11] = '0'.charCodeAt(0);
      packet[12] = '0'.charCodeAt(0); // Step 0
      packet[13] = '0'.charCodeAt(0);
      packet[14] = '0'.charCodeAt(0); // Cycle 0
      packet[15] = '0'.charCodeAt(0);
      packet[16] = '0'.charCodeAt(0);
      packet[17] = '0'.charCodeAt(0);
      packet[18] = '0'.charCodeAt(0); // Balls 0

      const result = parseStatusPacket(packet);

      expect(result.batteryLevel).toBe(0);
      expect(result.statusFlags).toBe(0);
      expect(result.exerciseIndex).toBe(0);
      expect(result.currentStep).toBe(0);
      expect(result.currentRepeatCycle).toBe(0);
      expect(result.totalBallsThrown).toBe(0);
    });

    it('should handle maximum values correctly', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.STATUS;
      packet[19] = ControlByteEOF.STATUS;

      packet[1] = '0'.charCodeAt(0);
      packet[2] = '1'.charCodeAt(0);
      packet[3] = '0'.charCodeAt(0);
      packet[4] = '0'.charCodeAt(0);
      packet[5] = '6'.charCodeAt(0);
      packet[6] = '4'.charCodeAt(0); // Battery 100%
      packet[7] = 'F'.charCodeAt(0);
      packet[8] = 'F'.charCodeAt(0); // Status 0xFF
      packet[9] = '7'.charCodeAt(0);
      packet[10] = 'F'.charCodeAt(0); // Exercise 127
      packet[11] = '7'.charCodeAt(0);
      packet[12] = 'F'.charCodeAt(0); // Step 127
      packet[13] = '7'.charCodeAt(0);
      packet[14] = 'F'.charCodeAt(0); // Cycle 127
      packet[15] = 'F'.charCodeAt(0);
      packet[16] = 'F'.charCodeAt(0);
      packet[17] = 'F'.charCodeAt(0);
      packet[18] = 'F'.charCodeAt(0); // Balls 65535

      const result = parseStatusPacket(packet);

      expect(result.batteryLevel).toBe(100);
      expect(result.statusFlags).toBe(0xFF);
      expect(result.exerciseIndex).toBe(127);
      expect(result.currentStep).toBe(127);
      expect(result.currentRepeatCycle).toBe(127);
      expect(result.totalBallsThrown).toBe(65535);
    });
  });
});
