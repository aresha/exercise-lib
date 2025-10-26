/**
 * TOCA BLE Communication Library - Response Packet Parser
 * Response Packet (0x83) - T2 to Controller
 */

import {
  ControlByteSOF,
  ControlByteEOF,
  PACKET_LENGTH,
} from '../constants';
import {
  GeneralStatusResponse,
  PositionStatusResponse,
  PositionStatusAfterMovementResponse,
  ExerciseControlStatusResponse,
  SerialNumberStatusResponse,
  StringDataStatusResponse,
} from '../types';
import {
  fromHexAscii,
  fromHexAscii16,
  bytesToSerialNumber,
  bytesToIdString,
} from '../utils';

/**
 * Parse Response Packet
 */
export function parseResponsePacket(packet: Uint8Array): any {
  if (packet.length !== PACKET_LENGTH) {
    throw new Error('Invalid packet length');
  }

  if (packet[0] !== ControlByteSOF.RESPONSE) {
    throw new Error('Invalid SOF for Response packet');
  }

  if (packet[19] !== ControlByteEOF.RESPONSE) {
    throw new Error('Invalid EOF for Response packet');
  }

  // Get descriptor (offset 1,2)
  const descriptorHex = String.fromCharCode(packet[1], packet[2]);
  const descriptor = fromHexAscii(descriptorHex);

  switch (descriptor) {
    case 0x01:
      return parseGeneralStatusResponse(packet);
    case 0x02:
      return parsePositionStatusResponse(packet);
    case 0x03:
      return parsePositionStatusAfterMovementResponse(packet);
    case 0x04:
      return parseExerciseControlStatusResponse(packet);
    case 0x05:
      return parseSerialNumberStatusResponse(packet);
    case 0x06:
      return parseStringDataStatusResponse(packet);
    default:
      throw new Error(`Unknown response descriptor: 0x${descriptor.toString(16)}`);
  }
}

/**
 * Parse Response 01: General Machine Status
 */
function parseGeneralStatusResponse(packet: Uint8Array): GeneralStatusResponse {
  const machineIdHex = String.fromCharCode(packet[3], packet[4]);
  const machineId = fromHexAscii(machineIdHex);

  const subtypeHex = String.fromCharCode(packet[5], packet[6]);
  const subtype = fromHexAscii(subtypeHex) as 0x01 | 0x02 | 0x7F;

  const flagsHex = String.fromCharCode(packet[7], packet[8]);
  const statusFlags = fromHexAscii(flagsHex);

  const batteryHex = String.fromCharCode(packet[9], packet[10]);
  const batteryLevel = fromHexAscii(batteryHex);

  const response: GeneralStatusResponse = {
    descriptor: 0x01,
    machineId: machineId as 0x00,
    subtype,
    statusFlags,
    batteryLevel,
  };

  if (subtype === 0x01) {
    // Temperature readings
    const dcmTempHex = String.fromCharCode(packet[11], packet[12], packet[13], packet[14]);
    const dcmDriverTemp = fromHexAscii16(dcmTempHex) / 10; // Resolution 0.1 degrees C

    const stepperTempHex = String.fromCharCode(packet[15], packet[16], packet[17], packet[18]);
    const stepperDriverTemp = fromHexAscii16(stepperTempHex) / 10;

    response.dcmDriverTemp = dcmDriverTemp;
    response.stepperDriverTemp = stepperDriverTemp;
  } else if (subtype === 0x02) {
    // Firmware version
    const fwMajorHex = String.fromCharCode(packet[11], packet[12], packet[13], packet[14]);
    const firmwareMajor = fromHexAscii16(fwMajorHex);

    const fwMinorHex = String.fromCharCode(packet[15], packet[16], packet[17], packet[18]);
    const firmwareMinor = fromHexAscii16(fwMinorHex);

    response.firmwareMajor = firmwareMajor;
    response.firmwareMinor = firmwareMinor;
  }

  return response;
}

/**
 * Parse Response 02: Position Status (no movement)
 */
function parsePositionStatusResponse(packet: Uint8Array): PositionStatusResponse {
  const machineIdHex = String.fromCharCode(packet[3], packet[4]);
  const machineId = fromHexAscii(machineIdHex);

  const subtypeHex = String.fromCharCode(packet[5], packet[6]);
  const subtype = fromHexAscii(subtypeHex);

  const posStatusHex = String.fromCharCode(packet[7], packet[8], packet[9], packet[10]);
  const positionStatus = fromHexAscii16(posStatusHex);

  const vPosHex = String.fromCharCode(packet[11], packet[12]);
  const verticalPosition = fromHexAscii(vPosHex);

  const hPosHex = String.fromCharCode(packet[13], packet[14]);
  const horizontalPosition = fromHexAscii(hPosHex);

  const speedHex = String.fromCharCode(packet[15], packet[16], packet[17], packet[18]);
  const dcMotorSpeed = fromHexAscii16(speedHex);

  return {
    descriptor: 0x02,
    machineId: machineId as 0x00,
    subtype: subtype as 0x01,
    positionStatus,
    verticalPosition,
    horizontalPosition,
    dcMotorSpeed,
  };
}

/**
 * Parse Response 03: Position Status (following movement)
 */
function parsePositionStatusAfterMovementResponse(
  packet: Uint8Array
): PositionStatusAfterMovementResponse {
  const machineIdHex = String.fromCharCode(packet[3], packet[4]);
  const machineId = fromHexAscii(machineIdHex);

  const subtypeHex = String.fromCharCode(packet[5], packet[6]);
  const subtype = fromHexAscii(subtypeHex);

  const posStatusHex = String.fromCharCode(packet[7], packet[8], packet[9], packet[10]);
  const positionStatus = fromHexAscii16(posStatusHex);

  const vPosHex = String.fromCharCode(packet[11], packet[12]);
  const verticalPosition = fromHexAscii(vPosHex);

  const hPosHex = String.fromCharCode(packet[13], packet[14]);
  const horizontalPosition = fromHexAscii(hPosHex);

  const speedHex = String.fromCharCode(packet[15], packet[16], packet[17], packet[18]);
  const dcMotorSpeed = fromHexAscii16(speedHex);

  return {
    descriptor: 0x03,
    machineId: machineId as 0x00,
    subtype: subtype as 0x01,
    positionStatus,
    verticalPosition,
    horizontalPosition,
    dcMotorSpeed,
  };
}

/**
 * Parse Response 04: Exercise Control Status
 */
function parseExerciseControlStatusResponse(packet: Uint8Array): ExerciseControlStatusResponse {
  const machineIdHex = String.fromCharCode(packet[3], packet[4]);
  const machineId = fromHexAscii(machineIdHex);

  const subtypeHex = String.fromCharCode(packet[5], packet[6]);
  const subtype = fromHexAscii(subtypeHex);

  const flagsHex = String.fromCharCode(packet[7], packet[8]);
  const responseFlags = fromHexAscii(flagsHex);

  const exIdxHex = String.fromCharCode(packet[9], packet[10]);
  const exerciseIndex = fromHexAscii(exIdxHex);

  const stepCntHex = String.fromCharCode(packet[11], packet[12]);
  const totalStepCount = fromHexAscii(stepCntHex);

  const errHex = String.fromCharCode(packet[13], packet[14]);
  const firstStepRecordError = fromHexAscii(errHex);

  return {
    descriptor: 0x04,
    machineId: machineId as 0x00,
    subtype: subtype as 0x01,
    responseFlags,
    exerciseIndex,
    totalStepCount,
    firstStepRecordError,
  };
}

/**
 * Parse Response 05: Serial Number Control Status
 */
function parseSerialNumberStatusResponse(packet: Uint8Array): SerialNumberStatusResponse {
  const machineIdHex = String.fromCharCode(packet[3], packet[4]);
  const machineId = fromHexAscii(machineIdHex);

  const subtypeHex = String.fromCharCode(packet[5], packet[6]);
  const subtype = fromHexAscii(subtypeHex);

  const dirHex = String.fromCharCode(packet[7], packet[8]);
  const direction = fromHexAscii(dirHex) as 0x01 | 0x02;

  // Serial number is 6 ASCII bytes at offsets 9-14
  const snBytes = Array.from(packet.slice(9, 15));
  const serialNumber = bytesToSerialNumber(snBytes);

  return {
    descriptor: 0x05,
    machineId: machineId as 0x00,
    subtype: subtype as 0x01,
    direction,
    serialNumber,
  };
}

/**
 * Parse Response 06: String Data Control Status
 */
function parseStringDataStatusResponse(packet: Uint8Array): StringDataStatusResponse {
  const machineIdHex = String.fromCharCode(packet[3], packet[4]);
  const machineId = fromHexAscii(machineIdHex);

  const typeHex = String.fromCharCode(packet[5], packet[6]);
  const stringType = fromHexAscii(typeHex) as 0x81 | 0x82;

  // ID string is 12 ASCII bytes at offsets 7-18
  const idBytes = Array.from(packet.slice(7, 19));
  const idString = bytesToIdString(idBytes);

  return {
    descriptor: 0x06,
    machineId: machineId as 0x00,
    stringType,
    idString,
  };
}
