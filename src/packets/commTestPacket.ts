/**
 * TOCA BLE Communication Library - Communication Test Packet
 * Communication Test Packet (0x8F) - bidirectional
 */

import {
  ControlByteSOF,
  ControlByteEOF,
  PACKET_LENGTH,
} from '../constants';
import {
  CommunicationTestPacket,
} from '../types';
import {
  isValid7BitByte,
} from '../utils';

/**
 * Build a Communication Test Packet
 */
export function buildCommunicationTestPacket(testData?: Uint8Array): Uint8Array {
  const packet = new Uint8Array(PACKET_LENGTH);

  packet[0] = ControlByteSOF.COMM_TEST;

  if (testData) {
    if (testData.length !== 18) {
      throw new Error('Test data must be exactly 18 bytes');
    }

    // Validate all bytes are 7-bit
    for (let i = 0; i < 18; i++) {
      if (!isValid7BitByte(testData[i])) {
        throw new Error(`Test data byte ${i} is not a valid 7-bit value: ${testData[i]}`);
      }
    }

    packet.set(testData, 1);
  } else {
    // Generate random 7-bit test data
    for (let i = 1; i < 19; i++) {
      packet[i] = Math.floor(Math.random() * 128); // 0..127
    }
  }

  packet[19] = ControlByteEOF.COMM_TEST;

  return packet;
}

/**
 * Parse a Communication Test Packet
 */
export function parseCommunicationTestPacket(packet: Uint8Array): CommunicationTestPacket {
  if (packet.length !== PACKET_LENGTH) {
    throw new Error('Invalid packet length');
  }

  if (packet[0] !== ControlByteSOF.COMM_TEST) {
    throw new Error('Invalid SOF for Communication Test packet');
  }

  if (packet[19] !== ControlByteEOF.COMM_TEST) {
    throw new Error('Invalid EOF for Communication Test packet');
  }

  return {
    sof: packet[0],
    eof: packet[19],
    data: packet.slice(1, 19),
    type: 'commTest',
    testData: packet.slice(1, 19),
  };
}
