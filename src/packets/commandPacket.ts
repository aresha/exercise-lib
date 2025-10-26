/**
 * TOCA BLE Communication Library - Command Packet Builder/Parser
 * Command Packet (0x82) - Controller to T2
 */

import {
  ControlByteSOF,
  ControlByteEOF,
  PACKET_LENGTH,
  CommandDescriptor,
  VALID_RANGES,
} from '../constants';
import {
  RequestGeneralStatusCommand,
  RequestPositionStatusCommand,
  SetPositionCommand,
  ExerciseControlCommand,
  SerialNumberControlCommand,
  StringDataControlCommand,
} from '../types';
import {
  toHexAscii,
  toHexAscii16,
  encodeHexData,
  serialNumberToBytes,
  idStringToBytes,
  validateRange,
} from '../utils';

/**
 * Build Command 01: Request General Machine Status
 */
export function buildRequestGeneralStatusCommand(
  subtype: 0x01 | 0x02 | 0x7F = 0x01
): Uint8Array {
  const packet = new Uint8Array(PACKET_LENGTH);
  packet[0] = ControlByteSOF.COMMAND;

  // Offset 1,2: Command Descriptor
  const desc = toHexAscii(CommandDescriptor.REQUEST_GENERAL_STATUS);
  packet[1] = desc.charCodeAt(0);
  packet[2] = desc.charCodeAt(1);

  // Offset 3,4: Machine ID (not used, always 00)
  packet[3] = '0'.charCodeAt(0);
  packet[4] = '0'.charCodeAt(0);

  // Offset 5,6: Subtype
  const st = toHexAscii(subtype);
  packet[5] = st.charCodeAt(0);
  packet[6] = st.charCodeAt(1);

  // Offset 7-18: Not used (always zero, ASCII '0')
  for (let i = 7; i < 19; i++) {
    packet[i] = '0'.charCodeAt(0);
  }

  packet[19] = ControlByteEOF.COMMAND;
  return packet;
}

/**
 * Build Command 02: Request Position Status
 */
export function buildRequestPositionStatusCommand(): Uint8Array {
  const packet = new Uint8Array(PACKET_LENGTH);
  packet[0] = ControlByteSOF.COMMAND;

  const desc = toHexAscii(CommandDescriptor.REQUEST_POSITION_STATUS);
  packet[1] = desc.charCodeAt(0);
  packet[2] = desc.charCodeAt(1);

  packet[3] = '0'.charCodeAt(0);
  packet[4] = '0'.charCodeAt(0);

  // Subtype always 01
  packet[5] = '0'.charCodeAt(0);
  packet[6] = '1'.charCodeAt(0);

  // Rest are zeros
  for (let i = 7; i < 19; i++) {
    packet[i] = '0'.charCodeAt(0);
  }

  packet[19] = ControlByteEOF.COMMAND;
  return packet;
}

/**
 * Build Command 03: Set Position
 */
export function buildSetPositionCommand(params: {
  positionInstruction: number;
  ballsToLaunch?: number;
  verticalPosition: number;
  horizontalPosition: number;
  dcMotorSpeed: number;
  recalibrateOption?: number;
}): Uint8Array {
  const packet = new Uint8Array(PACKET_LENGTH);
  packet[0] = ControlByteSOF.COMMAND;

  const desc = toHexAscii(CommandDescriptor.SET_POSITION);
  packet[1] = desc.charCodeAt(0);
  packet[2] = desc.charCodeAt(1);

  packet[3] = '0'.charCodeAt(0);
  packet[4] = '0'.charCodeAt(0);

  // Subtype always 01
  packet[5] = '0'.charCodeAt(0);
  packet[6] = '1'.charCodeAt(0);

  // Offset 7,8: Position Instruction (mn)
  // m = high nibble (position instruction type)
  // n = low nibble (balls to launch or recalibrate option)
  let instructionByte = params.positionInstruction;

  if (params.ballsToLaunch !== undefined) {
    validateRange(params.ballsToLaunch, 0, 15, 'ballsToLaunch');
    instructionByte = instructionByte | (params.ballsToLaunch & 0x0F);
  }

  if (params.recalibrateOption !== undefined) {
    validateRange(params.recalibrateOption, 1, 3, 'recalibrateOption');
    instructionByte = instructionByte | (params.recalibrateOption & 0x0F);
  }

  const instruction = toHexAscii(instructionByte);
  packet[7] = instruction.charCodeAt(0);
  packet[8] = instruction.charCodeAt(1);

  // Offset 9,10: Not used
  packet[9] = '0'.charCodeAt(0);
  packet[10] = '0'.charCodeAt(0);

  // Offset 11,12: Vertical Position (0..100)
  validateRange(
    params.verticalPosition,
    VALID_RANGES.VERTICAL_POSITION.min,
    VALID_RANGES.VERTICAL_POSITION.max,
    'verticalPosition'
  );
  const vPos = toHexAscii(params.verticalPosition);
  packet[11] = vPos.charCodeAt(0);
  packet[12] = vPos.charCodeAt(1);

  // Offset 13,14: Horizontal Position (0..100)
  validateRange(
    params.horizontalPosition,
    VALID_RANGES.HORIZONTAL_POSITION.min,
    VALID_RANGES.HORIZONTAL_POSITION.max,
    'horizontalPosition'
  );
  const hPos = toHexAscii(params.horizontalPosition);
  packet[13] = hPos.charCodeAt(0);
  packet[14] = hPos.charCodeAt(1);

  // Offset 15,16,17,18: DC Motor Speed (16-bit, 360..3600)
  validateRange(
    params.dcMotorSpeed,
    VALID_RANGES.DC_MOTOR_SPEED.min,
    VALID_RANGES.DC_MOTOR_SPEED.max,
    'dcMotorSpeed'
  );
  const speed = toHexAscii16(params.dcMotorSpeed);
  packet[15] = speed.charCodeAt(0);
  packet[16] = speed.charCodeAt(1);
  packet[17] = speed.charCodeAt(2);
  packet[18] = speed.charCodeAt(3);

  packet[19] = ControlByteEOF.COMMAND;
  return packet;
}

/**
 * Build Command 04: Exercise Control
 */
export function buildExerciseControlCommand(params: {
  flags: number;
  exerciseIndex: number;
  totalStepCount: number;
}): Uint8Array {
  const packet = new Uint8Array(PACKET_LENGTH);
  packet[0] = ControlByteSOF.COMMAND;

  const desc = toHexAscii(CommandDescriptor.EXERCISE_CONTROL);
  packet[1] = desc.charCodeAt(0);
  packet[2] = desc.charCodeAt(1);

  packet[3] = '0'.charCodeAt(0);
  packet[4] = '0'.charCodeAt(0);

  // Subtype always 01
  packet[5] = '0'.charCodeAt(0);
  packet[6] = '1'.charCodeAt(0);

  // Offset 7,8: Command Flags
  const flags = toHexAscii(params.flags);
  packet[7] = flags.charCodeAt(0);
  packet[8] = flags.charCodeAt(1);

  // Offset 9,10: Exercise Index (1..127)
  validateRange(params.exerciseIndex, 0, 127, 'exerciseIndex');
  const exIdx = toHexAscii(params.exerciseIndex);
  packet[9] = exIdx.charCodeAt(0);
  packet[10] = exIdx.charCodeAt(1);

  // Offset 11,12: Total Step Count (1..127)
  validateRange(params.totalStepCount, 0, 127, 'totalStepCount');
  const stepCnt = toHexAscii(params.totalStepCount);
  packet[11] = stepCnt.charCodeAt(0);
  packet[12] = stepCnt.charCodeAt(1);

  // Offset 13-18: Not used
  for (let i = 13; i < 19; i++) {
    packet[i] = '0'.charCodeAt(0);
  }

  packet[19] = ControlByteEOF.COMMAND;
  return packet;
}

/**
 * Build Command 05: Serial Number Control
 */
export function buildSerialNumberControlCommand(params: {
  direction: 0x01 | 0x02;
  serialNumber?: string;
}): Uint8Array {
  const packet = new Uint8Array(PACKET_LENGTH);
  packet[0] = ControlByteSOF.COMMAND;

  const desc = toHexAscii(CommandDescriptor.SERIAL_NUMBER_CONTROL);
  packet[1] = desc.charCodeAt(0);
  packet[2] = desc.charCodeAt(1);

  packet[3] = '0'.charCodeAt(0);
  packet[4] = '0'.charCodeAt(0);

  // Subtype always 01
  packet[5] = '0'.charCodeAt(0);
  packet[6] = '1'.charCodeAt(0);

  // Offset 7,8: Direction (01=read, 02=write)
  const dir = toHexAscii(params.direction);
  packet[7] = dir.charCodeAt(0);
  packet[8] = dir.charCodeAt(1);

  // Offset 9-14: Serial Number (6 ASCII bytes)
  let snBytes: number[];
  if (params.direction === 0x02 && params.serialNumber) {
    snBytes = serialNumberToBytes(params.serialNumber);
  } else {
    // For read, fill with ASCII '0'
    snBytes = [0x30, 0x30, 0x30, 0x30, 0x30, 0x30];
  }

  for (let i = 0; i < 6; i++) {
    packet[9 + i] = snBytes[i];
  }

  // Offset 15-18: Not used
  for (let i = 15; i < 19; i++) {
    packet[i] = '0'.charCodeAt(0);
  }

  packet[19] = ControlByteEOF.COMMAND;
  return packet;
}

/**
 * Build Command 06: String Data Control
 */
export function buildStringDataControlCommand(params: {
  stringType: 0x81 | 0x82;
  idString?: string;
}): Uint8Array {
  const packet = new Uint8Array(PACKET_LENGTH);
  packet[0] = ControlByteSOF.COMMAND;

  const desc = toHexAscii(CommandDescriptor.STRING_DATA_CONTROL);
  packet[1] = desc.charCodeAt(0);
  packet[2] = desc.charCodeAt(1);

  packet[3] = '0'.charCodeAt(0);
  packet[4] = '0'.charCodeAt(0);

  // Offset 5,6: String Type (81=read, 82=write)
  const strType = toHexAscii(params.stringType);
  packet[5] = strType.charCodeAt(0);
  packet[6] = strType.charCodeAt(1);

  // Offset 7-18: ID String (12 ASCII bytes)
  let idBytes: number[];
  if (params.stringType === 0x82 && params.idString) {
    idBytes = idStringToBytes(params.idString);
  } else {
    // For read, fill with ASCII '0'
    idBytes = new Array(12).fill(0x30);
  }

  for (let i = 0; i < 12; i++) {
    packet[7 + i] = idBytes[i];
  }

  packet[19] = ControlByteEOF.COMMAND;
  return packet;
}

/**
 * Generic command builder (for custom commands)
 */
export function buildCommandPacket(
  descriptor: number,
  machineId: number,
  subtype: number,
  commandData: Uint8Array
): Uint8Array {
  if (commandData.length !== 12) {
    throw new Error('Command data must be exactly 12 bytes');
  }

  const packet = new Uint8Array(PACKET_LENGTH);
  packet[0] = ControlByteSOF.COMMAND;

  const desc = toHexAscii(descriptor);
  packet[1] = desc.charCodeAt(0);
  packet[2] = desc.charCodeAt(1);

  const mId = toHexAscii(machineId);
  packet[3] = mId.charCodeAt(0);
  packet[4] = mId.charCodeAt(1);

  const st = toHexAscii(subtype);
  packet[5] = st.charCodeAt(0);
  packet[6] = st.charCodeAt(1);

  // Copy command data (12 bytes from offset 7-18)
  packet.set(commandData, 7);

  packet[19] = ControlByteEOF.COMMAND;
  return packet;
}
