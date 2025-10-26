/**
 * TOCA BLE Communication Library - Status Packet Parser
 * Status Packet (0x84) - T2 to Controller (asynchronous)
 */

import {
  ControlByteSOF,
  ControlByteEOF,
  PACKET_LENGTH,
} from '../constants';
import {
  ExerciseRunStatus,
} from '../types';
import {
  fromHexAscii,
  fromHexAscii16,
} from '../utils';

/**
 * Parse Status Packet
 */
export function parseStatusPacket(packet: Uint8Array): any {
  if (packet.length !== PACKET_LENGTH) {
    throw new Error('Invalid packet length');
  }

  if (packet[0] !== ControlByteSOF.STATUS) {
    throw new Error('Invalid SOF for Status packet');
  }

  if (packet[19] !== ControlByteEOF.STATUS) {
    throw new Error('Invalid EOF for Status packet');
  }

  // Get descriptor (offset 1,2)
  const descriptorHex = String.fromCharCode(packet[1], packet[2]);
  const descriptor = fromHexAscii(descriptorHex);

  switch (descriptor) {
    case 0x01:
      return parseExerciseRunStatus(packet);
    default:
      throw new Error(`Unknown status descriptor: 0x${descriptor.toString(16)}`);
  }
}

/**
 * Parse Status Report 01: Exercise Run Status
 */
function parseExerciseRunStatus(packet: Uint8Array): ExerciseRunStatus {
  const machineIdHex = String.fromCharCode(packet[3], packet[4]);
  const machineId = fromHexAscii(machineIdHex);

  const batteryHex = String.fromCharCode(packet[5], packet[6]);
  const batteryLevel = fromHexAscii(batteryHex);

  const flagsHex = String.fromCharCode(packet[7], packet[8]);
  const statusFlags = fromHexAscii(flagsHex);

  const exIdxHex = String.fromCharCode(packet[9], packet[10]);
  const exerciseIndex = fromHexAscii(exIdxHex);

  const stepHex = String.fromCharCode(packet[11], packet[12]);
  const currentStep = fromHexAscii(stepHex);

  const cycleHex = String.fromCharCode(packet[13], packet[14]);
  const currentRepeatCycle = fromHexAscii(cycleHex);

  const ballsHex = String.fromCharCode(packet[15], packet[16], packet[17], packet[18]);
  const totalBallsThrown = fromHexAscii16(ballsHex);

  return {
    descriptor: 0x01,
    machineId: machineId as 0x00,
    batteryLevel,
    statusFlags,
    exerciseIndex,
    currentStep,
    currentRepeatCycle,
    totalBallsThrown,
  };
}
