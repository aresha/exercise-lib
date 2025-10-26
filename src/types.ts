/**
 * TOCA BLE Communication Library - Type Definitions
 * Based on: Toca BLE Communication Packet Definition Rev 16
 */

/**
 * Base packet interface
 */
export interface BasePacket {
  sof: number;
  eof: number;
  data: Uint8Array; // 18 bytes
}

/**
 * Step Record data structure
 * Represents one step in an exercise
 */
export interface StepRecord {
  stepNumber: number;        // 0..127
  exerciseNumber: number;    // 0..127
  tilt: number;              // 1..5
  pan: number;               // 1..7
  speed: number;             // 1..5
  interval: number;          // 0..15
  randomizeBallCount: boolean;
  ballCount: number;         // 0..63
  selectiveRepeatCount: number; // 0..127
  selectiveRepeatStepIndex: number; // 0..127
  randomizeEnable: {
    tilt: boolean;
    pan: boolean;
    speed: boolean;
  };
  randomizeLevel: {
    ballCount: number;       // 0..1
    tilt: number;            // 0..1
    pan: number;             // 0..1
    speed: number;           // 0..1
  };
}

/**
 * Exercise Record Zero - metadata for an exercise
 */
export interface ExerciseRecordZero {
  stepNumber: 0;
  exerciseNumber: number;    // 1..127
  totalStepCount: number;    // 1..127
  totalRepeatCount: number;  // 1..127
}

/**
 * Step Packet (0x81) - contains up to 2 step records
 */
export interface StepPacket extends BasePacket {
  type: 'step';
  record1?: StepRecord | ExerciseRecordZero;
  record2?: StepRecord;
}

/**
 * Command Packet (0x82) - from Controller to T2
 */
export interface CommandPacket extends BasePacket {
  type: 'command';
  descriptor: number;
  machineId: number;
  subtype: number;
  commandData: Uint8Array; // 14 bytes
}

/**
 * Command 01 - Request General Status
 */
export interface RequestGeneralStatusCommand {
  descriptor: 0x01;
  machineId: 0x00;
  subtype: 0x01 | 0x02 | 0x7F; // 01=standard, 02=with firmware, 7F=shutdown
}

/**
 * Command 02 - Request Position Status
 */
export interface RequestPositionStatusCommand {
  descriptor: 0x02;
  machineId: 0x00;
  subtype: 0x01;
}

/**
 * Command 03 - Set Position
 */
export interface SetPositionCommand {
  descriptor: 0x03;
  machineId: 0x00;
  subtype: 0x01;
  positionInstruction: number;
  ballsToLaunch?: number;      // 0..15
  verticalPosition: number;    // 0..100
  horizontalPosition: number;  // 0..100
  dcMotorSpeed: number;        // 360..3600
  recalibrateOption?: number;  // For recalibrate instruction
}

/**
 * Command 04 - Exercise Control
 */
export interface ExerciseControlCommand {
  descriptor: 0x04;
  machineId: 0x00;
  subtype: 0x01;
  flags: number;
  exerciseIndex: number;       // 1..127
  totalStepCount: number;      // 1..127
}

/**
 * Command 05 - Serial Number Control
 */
export interface SerialNumberControlCommand {
  descriptor: 0x05;
  machineId: 0x00;
  subtype: 0x01;
  direction: 0x01 | 0x02;      // 01=read, 02=write
  serialNumber?: string;        // 6 ASCII digits (000000..999999)
}

/**
 * Command 06 - String Data Control
 */
export interface StringDataControlCommand {
  descriptor: 0x06;
  machineId: 0x00;
  stringType: 0x81 | 0x82;     // 81=read, 82=write
  idString?: string;            // Up to 12 ASCII characters
}

/**
 * Response Packet (0x83) - from T2 to Controller
 */
export interface ResponsePacket extends BasePacket {
  type: 'response';
  descriptor: number;
  responseData: Uint8Array; // 16 bytes
}

/**
 * Response 01 - General Machine Status
 */
export interface GeneralStatusResponse {
  descriptor: 0x01;
  machineId: 0x00;
  subtype: 0x01 | 0x02 | 0x7F;
  statusFlags: number;
  batteryLevel: number;        // 0..100%
  dcmDriverTemp?: number;      // degrees C (subtype 01)
  stepperDriverTemp?: number;  // degrees C (subtype 01)
  firmwareMajor?: number;      // (subtype 02)
  firmwareMinor?: number;      // (subtype 02)
}

/**
 * Response 02 - Position Status (no movement)
 */
export interface PositionStatusResponse {
  descriptor: 0x02;
  machineId: 0x00;
  subtype: 0x01;
  positionStatus: number;
  verticalPosition: number;    // 0..100
  horizontalPosition: number;  // 0..100
  dcMotorSpeed: number;        // 360..3600
}

/**
 * Response 03 - Position Status (following movement)
 */
export interface PositionStatusAfterMovementResponse {
  descriptor: 0x03;
  machineId: 0x00;
  subtype: 0x01;
  positionStatus: number;
  verticalPosition: number;    // 0..100
  horizontalPosition: number;  // 0..100
  dcMotorSpeed: number;        // 360..3600
}

/**
 * Response 04 - Exercise Control Status
 */
export interface ExerciseControlStatusResponse {
  descriptor: 0x04;
  machineId: 0x00;
  subtype: 0x01;
  responseFlags: number;
  exerciseIndex: number;       // 1..127
  totalStepCount: number;      // 1..127
  firstStepRecordError: number; // 0 or 1..127
}

/**
 * Response 05 - Serial Number Control Status
 */
export interface SerialNumberStatusResponse {
  descriptor: 0x05;
  machineId: 0x00;
  subtype: 0x01;
  direction: 0x01 | 0x02;
  serialNumber: string;         // 6 ASCII digits
}

/**
 * Response 06 - String Data Control Status
 */
export interface StringDataStatusResponse {
  descriptor: 0x06;
  machineId: 0x00;
  stringType: 0x81 | 0x82;
  idString: string;             // Up to 12 ASCII characters
}

/**
 * Status Packet (0x84) - from T2 to Controller (asynchronous)
 */
export interface StatusPacket extends BasePacket {
  type: 'status';
  descriptor: number;
  statusData: Uint8Array; // 16 bytes
}

/**
 * Status Report 01 - Exercise Run Status
 */
export interface ExerciseRunStatus {
  descriptor: 0x01;
  machineId: 0x00;
  batteryLevel: number;         // 0..100%
  statusFlags: number;
  exerciseIndex: number;        // 1..127
  currentStep: number;          // 1..127
  currentRepeatCycle: number;   // counts up
  totalBallsThrown: number;     // 0..65535
}

/**
 * Communication Test Packet (0x8F)
 */
export interface CommunicationTestPacket extends BasePacket {
  type: 'commTest';
  testData: Uint8Array; // 18 bytes of arbitrary 7-bit data
}

/**
 * Union type for all packet types
 */
export type Packet =
  | StepPacket
  | CommandPacket
  | ResponsePacket
  | StatusPacket
  | CommunicationTestPacket;

/**
 * Packet validation result
 */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Error types
 */
export enum PacketError {
  INVALID_LENGTH = 'Invalid packet length (must be 20 bytes)',
  INVALID_SOF = 'Invalid Start of Frame byte',
  INVALID_EOF = 'Invalid End of Frame byte',
  INVALID_DATA_BYTE = 'Invalid data byte (MSB must be 0, value 0..127)',
  INVALID_HEX_CHAR = 'Invalid hex ASCII character (must be 0-9, A-F)',
  MISMATCHED_CONTROL_BYTES = 'SOF and EOF control bytes do not match',
  OUT_OF_RANGE = 'Value out of valid range',
}
