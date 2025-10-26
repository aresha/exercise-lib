/**
 * TOCA BLE Communication Library - Step Packet Builder/Parser
 * Step Packet (0x81) - Exercise step download
 */

import {
  ControlByteSOF,
  ControlByteEOF,
  PACKET_LENGTH,
  VALID_RANGES,
} from '../constants';
import {
  StepPacket,
  StepRecord,
  ExerciseRecordZero,
} from '../types';
import {
  packBits,
  unpackBits,
  packBits3,
  unpackBits3,
  validateRange,
  createNullStepRecord,
} from '../utils';

/**
 * Build a Step Packet containing up to 2 step records
 */
export function buildStepPacket(
  record1: StepRecord | ExerciseRecordZero,
  record2?: StepRecord
): Uint8Array {
  const packet = new Uint8Array(PACKET_LENGTH);

  packet[0] = ControlByteSOF.STEP; // SOF

  // Encode record 1 (offsets 1-9)
  encodeStepRecord(packet, 1, record1);

  // Encode record 2 (offsets 10-18) or null record
  if (record2) {
    encodeStepRecord(packet, 10, record2);
  } else {
    // Fill with null record (9 bytes of zero)
    const nullRecord = createNullStepRecord();
    packet.set(nullRecord, 10);
  }

  packet[19] = ControlByteEOF.STEP; // EOF

  return packet;
}

/**
 * Parse a Step Packet into step records
 */
export function parseStepPacket(packet: Uint8Array): StepPacket {
  if (packet.length !== PACKET_LENGTH) {
    throw new Error('Invalid packet length');
  }

  if (packet[0] !== ControlByteSOF.STEP) {
    throw new Error('Invalid SOF for Step packet');
  }

  if (packet[19] !== ControlByteEOF.STEP) {
    throw new Error('Invalid EOF for Step packet');
  }

  const record1 = decodeStepRecord(packet, 1);
  let record2: StepRecord | undefined;

  // Check if record 2 is a null record (all zeros)
  const record2Bytes = packet.slice(10, 19);
  const isNullRecord = record2Bytes.every(byte => byte === 0);

  if (!isNullRecord) {
    record2 = decodeStepRecord(packet, 10) as StepRecord;
  }

  return {
    sof: packet[0],
    eof: packet[19],
    data: packet.slice(1, 19),
    type: 'step',
    record1,
    record2,
  };
}

/**
 * Encode a step record or exercise record zero into packet at given offset
 */
function encodeStepRecord(
  packet: Uint8Array,
  offset: number,
  record: StepRecord | ExerciseRecordZero
): void {
  // Offset 0: Step Number (dd)
  validateRange(record.stepNumber, 0, 127, 'stepNumber');
  packet[offset] = record.stepNumber;

  // Offset 1: Exercise Number (ee)
  validateRange(record.exerciseNumber, 0, 127, 'exerciseNumber');
  packet[offset + 1] = record.exerciseNumber;

  // Check if this is Exercise Record Zero
  if (record.stepNumber === 0) {
    const recordZero = record as ExerciseRecordZero;
    packet[offset + 2] = 0; // Not used
    packet[offset + 3] = 0; // Not used
    packet[offset + 4] = 0; // Not used

    // Offset 5: Total step count (tt)
    validateRange(recordZero.totalStepCount, 1, 127, 'totalStepCount');
    packet[offset + 5] = recordZero.totalStepCount;

    // Offset 6: Total repeat count (rr)
    validateRange(recordZero.totalRepeatCount, 1, 127, 'totalRepeatCount');
    packet[offset + 6] = recordZero.totalRepeatCount;

    packet[offset + 7] = 0; // Not used
    packet[offset + 8] = 0; // Not used
    return;
  }

  // Regular step record
  const stepRec = record as StepRecord;

  // Offset 2: Tilt (3 bits) + Pan (4 bits)
  validateRange(stepRec.tilt, VALID_RANGES.TILT.min, VALID_RANGES.TILT.max, 'tilt');
  validateRange(stepRec.pan, VALID_RANGES.PAN.min, VALID_RANGES.PAN.max, 'pan');
  packet[offset + 2] = packBits(stepRec.tilt, 3, stepRec.pan, 4);

  // Offset 3: Speed (3 bits) + Interval (4 bits)
  validateRange(stepRec.speed, VALID_RANGES.SPEED.min, VALID_RANGES.SPEED.max, 'speed');
  validateRange(stepRec.interval, VALID_RANGES.INTERVAL.min, VALID_RANGES.INTERVAL.max, 'interval');
  packet[offset + 3] = packBits(stepRec.speed, 3, stepRec.interval, 4);

  // Offset 4: Randomize Ball Count (1 bit) + Ball Count (6 bits)
  validateRange(stepRec.ballCount, VALID_RANGES.BALL_COUNT.min, VALID_RANGES.BALL_COUNT.max, 'ballCount');
  const randomizeBit = stepRec.randomizeBallCount ? 1 : 0;
  packet[offset + 4] = packBits(randomizeBit, 1, stepRec.ballCount, 6);

  // Offset 5: Selective Repeat Count (nn)
  validateRange(stepRec.selectiveRepeatCount, 0, 127, 'selectiveRepeatCount');
  packet[offset + 5] = stepRec.selectiveRepeatCount;

  // Offset 6: Selective Repeat Step Index (rr)
  validateRange(stepRec.selectiveRepeatStepIndex, 0, 127, 'selectiveRepeatStepIndex');
  packet[offset + 6] = stepRec.selectiveRepeatStepIndex;

  // Offset 7: Randomize Enable (3 bits) + Randomize Level (4 bits)
  // Randomize Enable: tilt, pan, speed
  const enableBits =
    (stepRec.randomizeEnable.tilt ? 4 : 0) |
    (stepRec.randomizeEnable.pan ? 2 : 0) |
    (stepRec.randomizeEnable.speed ? 1 : 0);

  // Randomize Level: ball count, tilt, pan, speed (each 1 bit)
  const levelBits =
    (stepRec.randomizeLevel.ballCount << 3) |
    (stepRec.randomizeLevel.tilt << 2) |
    (stepRec.randomizeLevel.pan << 1) |
    stepRec.randomizeLevel.speed;

  packet[offset + 7] = packBits(enableBits, 3, levelBits, 4);

  // Offset 8: Not used (must be zero)
  packet[offset + 8] = 0;
}

/**
 * Decode a step record from packet at given offset
 */
function decodeStepRecord(
  packet: Uint8Array,
  offset: number
): StepRecord | ExerciseRecordZero {
  // Offset 0: Step Number
  const stepNumber = packet[offset];

  // Offset 1: Exercise Number
  const exerciseNumber = packet[offset + 1];

  // Check if this is Exercise Record Zero
  if (stepNumber === 0) {
    return {
      stepNumber: 0,
      exerciseNumber,
      totalStepCount: packet[offset + 5],
      totalRepeatCount: packet[offset + 6],
    };
  }

  // Offset 2: Tilt (3 bits) + Pan (4 bits)
  const [tilt, pan] = unpackBits(packet[offset + 2], 3, 4);

  // Offset 3: Speed (3 bits) + Interval (4 bits)
  const [speed, interval] = unpackBits(packet[offset + 3], 3, 4);

  // Offset 4: Randomize Ball Count (1 bit) + Ball Count (6 bits)
  const [randomizeBit, ballCount] = unpackBits(packet[offset + 4], 1, 6);
  const randomizeBallCount = randomizeBit === 1;

  // Offset 5: Selective Repeat Count
  const selectiveRepeatCount = packet[offset + 5];

  // Offset 6: Selective Repeat Step Index
  const selectiveRepeatStepIndex = packet[offset + 6];

  // Offset 7: Randomize Enable (3 bits) + Randomize Level (4 bits)
  const [enableBits, levelBits] = unpackBits(packet[offset + 7], 3, 4);

  return {
    stepNumber,
    exerciseNumber,
    tilt,
    pan,
    speed,
    interval,
    randomizeBallCount,
    ballCount,
    selectiveRepeatCount,
    selectiveRepeatStepIndex,
    randomizeEnable: {
      tilt: (enableBits & 0x04) !== 0,
      pan: (enableBits & 0x02) !== 0,
      speed: (enableBits & 0x01) !== 0,
    },
    randomizeLevel: {
      ballCount: (levelBits >> 3) & 0x01,
      tilt: (levelBits >> 2) & 0x01,
      pan: (levelBits >> 1) & 0x01,
      speed: levelBits & 0x01,
    },
  };
}

/**
 * Create Exercise Record Zero
 */
export function createExerciseRecordZero(
  exerciseNumber: number,
  totalStepCount: number,
  totalRepeatCount: number
): ExerciseRecordZero {
  return {
    stepNumber: 0,
    exerciseNumber,
    totalStepCount,
    totalRepeatCount,
  };
}

/**
 * Create a default step record with sensible defaults
 */
export function createStepRecord(overrides: Partial<StepRecord>): StepRecord {
  const defaults: StepRecord = {
    stepNumber: 1,
    exerciseNumber: 1,
    tilt: 3,
    pan: 4,
    speed: 3,
    interval: 5,
    randomizeBallCount: false,
    ballCount: 10,
    selectiveRepeatCount: 0,
    selectiveRepeatStepIndex: 0,
    randomizeEnable: {
      tilt: false,
      pan: false,
      speed: false,
    },
    randomizeLevel: {
      ballCount: 0,
      tilt: 0,
      pan: 0,
      speed: 0,
    },
  };

  return { ...defaults, ...overrides };
}
