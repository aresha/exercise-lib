/**
 * Unit tests for Step Packet functions
 */

import {
  buildStepPacket,
  parseStepPacket,
  createExerciseRecordZero,
  createStepRecord,
} from '../src/packets/stepPacket';
import { StepRecord, ExerciseRecordZero } from '../src/types';
import { ControlByteSOF, ControlByteEOF } from '../src/constants';

describe('Step Packet Builder', () => {
  describe('buildStepPacket', () => {
    it('should build a packet with single step record', () => {
      const record1 = createStepRecord({ stepNumber: 1, exerciseNumber: 1 });
      const packet = buildStepPacket(record1);

      expect(packet.length).toBe(20);
      expect(packet[0]).toBe(ControlByteSOF.STEP);
      expect(packet[19]).toBe(ControlByteEOF.STEP);
      expect(packet[1]).toBe(1); // Step number
      expect(packet[2]).toBe(1); // Exercise number
    });

    it('should build a packet with two step records', () => {
      const record1 = createStepRecord({ stepNumber: 1, exerciseNumber: 1 });
      const record2 = createStepRecord({ stepNumber: 2, exerciseNumber: 1 });
      const packet = buildStepPacket(record1, record2);

      expect(packet.length).toBe(20);
      expect(packet[1]).toBe(1); // First step number
      expect(packet[10]).toBe(2); // Second step number
    });

    it('should pad with null record when only one record provided', () => {
      const record1 = createStepRecord({ stepNumber: 1, exerciseNumber: 1 });
      const packet = buildStepPacket(record1);

      // Check that second record is null (all zeros)
      for (let i = 10; i < 19; i++) {
        expect(packet[i]).toBe(0);
      }
    });

    it('should build packet with exercise record zero', () => {
      const recordZero = createExerciseRecordZero(1, 10, 3);
      const packet = buildStepPacket(recordZero);

      expect(packet[1]).toBe(0); // Step number = 0
      expect(packet[2]).toBe(1); // Exercise number
      expect(packet[6]).toBe(10); // Total step count
      expect(packet[7]).toBe(3); // Total repeat count
    });

    it('should encode tilt and pan correctly', () => {
      const record = createStepRecord({
        stepNumber: 1,
        exerciseNumber: 1,
        tilt: 5,
        pan: 7,
      });
      const packet = buildStepPacket(record);

      // Tilt (3 bits) + Pan (4 bits) = 101 0111 = 0x57
      expect(packet[3]).toBe(0x57);
    });

    it('should encode speed and interval correctly', () => {
      const record = createStepRecord({
        stepNumber: 1,
        exerciseNumber: 1,
        speed: 5,
        interval: 10,
      });
      const packet = buildStepPacket(record);

      // Speed (3 bits) + Interval (4 bits) = 101 1010 = 0x5A
      expect(packet[4]).toBe(0x5A);
    });

    it('should encode randomize ball count correctly', () => {
      const record1 = createStepRecord({
        stepNumber: 1,
        exerciseNumber: 1,
        randomizeBallCount: true,
        ballCount: 30,
      });
      const packet1 = buildStepPacket(record1);
      // 1 (1 bit) + 30 (6 bits) = 1 011110 = 0x5E
      expect(packet1[5]).toBe(0x5E);

      const record2 = createStepRecord({
        stepNumber: 1,
        exerciseNumber: 1,
        randomizeBallCount: false,
        ballCount: 30,
      });
      const packet2 = buildStepPacket(record2);
      // 0 (1 bit) + 30 (6 bits) = 0 011110 = 0x1E
      expect(packet2[5]).toBe(0x1E);
    });

    it('should encode randomize enable and level correctly', () => {
      const record = createStepRecord({
        stepNumber: 1,
        exerciseNumber: 1,
        randomizeEnable: {
          tilt: true,
          pan: true,
          speed: false,
        },
        randomizeLevel: {
          ballCount: 1,
          tilt: 1,
          pan: 0,
          speed: 1,
        },
      });
      const packet = buildStepPacket(record);

      // Enable: 110 (6), Level: 1101 (13) = 110 1101 = 0x6D
      expect(packet[8]).toBe(0x6D);
    });

    it('should throw error for invalid step number', () => {
      const record = createStepRecord({ stepNumber: 128 });
      expect(() => buildStepPacket(record)).toThrow('stepNumber');
    });

    it('should throw error for invalid tilt', () => {
      const record = createStepRecord({ tilt: 6 });
      expect(() => buildStepPacket(record)).toThrow('tilt');
    });

    it('should throw error for invalid pan', () => {
      const record = createStepRecord({ pan: 8 });
      expect(() => buildStepPacket(record)).toThrow('pan');
    });

    it('should throw error for invalid ball count', () => {
      const record = createStepRecord({ ballCount: 64 });
      expect(() => buildStepPacket(record)).toThrow('ballCount');
    });
  });
});

describe('Step Packet Parser', () => {
  describe('parseStepPacket', () => {
    it('should parse a valid step packet with one record', () => {
      const record1 = createStepRecord({
        stepNumber: 5,
        exerciseNumber: 2,
        tilt: 3,
        pan: 4,
        speed: 2,
        interval: 8,
        ballCount: 20,
      });
      const packet = buildStepPacket(record1);
      const parsed = parseStepPacket(packet);

      expect(parsed.type).toBe('step');
      expect(parsed.sof).toBe(ControlByteSOF.STEP);
      expect(parsed.eof).toBe(ControlByteEOF.STEP);
      expect(parsed.record1).toBeDefined();
      expect(parsed.record1!.stepNumber).toBe(5);
      expect(parsed.record1!.exerciseNumber).toBe(2);
      expect((parsed.record1 as StepRecord).tilt).toBe(3);
      expect((parsed.record1 as StepRecord).pan).toBe(4);
      expect((parsed.record1 as StepRecord).speed).toBe(2);
      expect((parsed.record1 as StepRecord).interval).toBe(8);
      expect((parsed.record1 as StepRecord).ballCount).toBe(20);
    });

    it('should parse a packet with two records', () => {
      const record1 = createStepRecord({ stepNumber: 1, exerciseNumber: 1 });
      const record2 = createStepRecord({ stepNumber: 2, exerciseNumber: 1 });
      const packet = buildStepPacket(record1, record2);
      const parsed = parseStepPacket(packet);

      expect(parsed.record1).toBeDefined();
      expect(parsed.record1!.stepNumber).toBe(1);
      expect(parsed.record2).toBeDefined();
      expect(parsed.record2!.stepNumber).toBe(2);
    });

    it('should parse exercise record zero', () => {
      const recordZero = createExerciseRecordZero(3, 15, 2);
      const packet = buildStepPacket(recordZero);
      const parsed = parseStepPacket(packet);

      expect(parsed.record1).toBeDefined();
      expect(parsed.record1!.stepNumber).toBe(0);
      expect(parsed.record1!.exerciseNumber).toBe(3);
      expect((parsed.record1 as ExerciseRecordZero).totalStepCount).toBe(15);
      expect((parsed.record1 as ExerciseRecordZero).totalRepeatCount).toBe(2);
    });

    it('should not parse null second record', () => {
      const record1 = createStepRecord({ stepNumber: 1, exerciseNumber: 1 });
      const packet = buildStepPacket(record1);
      const parsed = parseStepPacket(packet);

      expect(parsed.record2).toBeUndefined();
    });

    it('should parse randomize ball count correctly', () => {
      const record = createStepRecord({
        stepNumber: 1,
        exerciseNumber: 1,
        randomizeBallCount: true,
        ballCount: 45,
      });
      const packet = buildStepPacket(record);
      const parsed = parseStepPacket(packet);

      expect((parsed.record1 as StepRecord).randomizeBallCount).toBe(true);
      expect((parsed.record1 as StepRecord).ballCount).toBe(45);
    });

    it('should parse randomize enable flags correctly', () => {
      const record = createStepRecord({
        stepNumber: 1,
        exerciseNumber: 1,
        randomizeEnable: {
          tilt: true,
          pan: false,
          speed: true,
        },
      });
      const packet = buildStepPacket(record);
      const parsed = parseStepPacket(packet);
      const parsedRecord = parsed.record1 as StepRecord;

      expect(parsedRecord.randomizeEnable.tilt).toBe(true);
      expect(parsedRecord.randomizeEnable.pan).toBe(false);
      expect(parsedRecord.randomizeEnable.speed).toBe(true);
    });

    it('should parse randomize level flags correctly', () => {
      const record = createStepRecord({
        stepNumber: 1,
        exerciseNumber: 1,
        randomizeLevel: {
          ballCount: 1,
          tilt: 0,
          pan: 1,
          speed: 0,
        },
      });
      const packet = buildStepPacket(record);
      const parsed = parseStepPacket(packet);
      const parsedRecord = parsed.record1 as StepRecord;

      expect(parsedRecord.randomizeLevel.ballCount).toBe(1);
      expect(parsedRecord.randomizeLevel.tilt).toBe(0);
      expect(parsedRecord.randomizeLevel.pan).toBe(1);
      expect(parsedRecord.randomizeLevel.speed).toBe(0);
    });

    it('should parse selective repeat correctly', () => {
      const record = createStepRecord({
        stepNumber: 5,
        exerciseNumber: 1,
        selectiveRepeatCount: 3,
        selectiveRepeatStepIndex: 2,
      });
      const packet = buildStepPacket(record);
      const parsed = parseStepPacket(packet);
      const parsedRecord = parsed.record1 as StepRecord;

      expect(parsedRecord.selectiveRepeatCount).toBe(3);
      expect(parsedRecord.selectiveRepeatStepIndex).toBe(2);
    });

    it('should throw error for invalid packet length', () => {
      const packet = new Uint8Array(19);
      expect(() => parseStepPacket(packet)).toThrow('Invalid packet length');
    });

    it('should throw error for invalid SOF', () => {
      const packet = new Uint8Array(20);
      packet[0] = 0x82; // Wrong SOF
      packet[19] = ControlByteEOF.STEP;
      expect(() => parseStepPacket(packet)).toThrow('Invalid SOF');
    });

    it('should throw error for invalid EOF', () => {
      const packet = new Uint8Array(20);
      packet[0] = ControlByteSOF.STEP;
      packet[19] = 0xC2; // Wrong EOF
      expect(() => parseStepPacket(packet)).toThrow('Invalid EOF');
    });
  });
});

describe('Round-trip Step Packet encoding/decoding', () => {
  it('should encode and decode simple step record correctly', () => {
    const original = createStepRecord({
      stepNumber: 10,
      exerciseNumber: 5,
      tilt: 2,
      pan: 6,
      speed: 4,
      interval: 12,
      ballCount: 25,
      randomizeBallCount: false,
      selectiveRepeatCount: 0,
      selectiveRepeatStepIndex: 0,
    });

    const packet = buildStepPacket(original);
    const parsed = parseStepPacket(packet);
    const result = parsed.record1 as StepRecord;

    expect(result.stepNumber).toBe(original.stepNumber);
    expect(result.exerciseNumber).toBe(original.exerciseNumber);
    expect(result.tilt).toBe(original.tilt);
    expect(result.pan).toBe(original.pan);
    expect(result.speed).toBe(original.speed);
    expect(result.interval).toBe(original.interval);
    expect(result.ballCount).toBe(original.ballCount);
    expect(result.randomizeBallCount).toBe(original.randomizeBallCount);
  });

  it('should encode and decode exercise record zero correctly', () => {
    const original = createExerciseRecordZero(7, 20, 5);

    const packet = buildStepPacket(original);
    const parsed = parseStepPacket(packet);
    const result = parsed.record1 as ExerciseRecordZero;

    expect(result.stepNumber).toBe(0);
    expect(result.exerciseNumber).toBe(7);
    expect(result.totalStepCount).toBe(20);
    expect(result.totalRepeatCount).toBe(5);
  });

  it('should encode and decode complex step record correctly', () => {
    const original = createStepRecord({
      stepNumber: 15,
      exerciseNumber: 3,
      tilt: 5,
      pan: 7,
      speed: 5,
      interval: 15,
      ballCount: 63,
      randomizeBallCount: true,
      selectiveRepeatCount: 5,
      selectiveRepeatStepIndex: 3,
      randomizeEnable: {
        tilt: true,
        pan: true,
        speed: false,
      },
      randomizeLevel: {
        ballCount: 1,
        tilt: 1,
        pan: 1,
        speed: 1,
      },
    });

    const packet = buildStepPacket(original);
    const parsed = parseStepPacket(packet);
    const result = parsed.record1 as StepRecord;

    expect(result.stepNumber).toBe(original.stepNumber);
    expect(result.exerciseNumber).toBe(original.exerciseNumber);
    expect(result.tilt).toBe(original.tilt);
    expect(result.pan).toBe(original.pan);
    expect(result.speed).toBe(original.speed);
    expect(result.interval).toBe(original.interval);
    expect(result.ballCount).toBe(original.ballCount);
    expect(result.randomizeBallCount).toBe(original.randomizeBallCount);
    expect(result.selectiveRepeatCount).toBe(original.selectiveRepeatCount);
    expect(result.selectiveRepeatStepIndex).toBe(original.selectiveRepeatStepIndex);
    expect(result.randomizeEnable.tilt).toBe(original.randomizeEnable.tilt);
    expect(result.randomizeEnable.pan).toBe(original.randomizeEnable.pan);
    expect(result.randomizeEnable.speed).toBe(original.randomizeEnable.speed);
    expect(result.randomizeLevel.ballCount).toBe(original.randomizeLevel.ballCount);
    expect(result.randomizeLevel.tilt).toBe(original.randomizeLevel.tilt);
    expect(result.randomizeLevel.pan).toBe(original.randomizeLevel.pan);
    expect(result.randomizeLevel.speed).toBe(original.randomizeLevel.speed);
  });

  it('should encode and decode two step records correctly', () => {
    const record1 = createStepRecord({ stepNumber: 1, exerciseNumber: 1 });
    const record2 = createStepRecord({ stepNumber: 2, exerciseNumber: 1 });

    const packet = buildStepPacket(record1, record2);
    const parsed = parseStepPacket(packet);

    expect(parsed.record1).toBeDefined();
    expect(parsed.record1!.stepNumber).toBe(1);
    expect(parsed.record2).toBeDefined();
    expect(parsed.record2!.stepNumber).toBe(2);
  });
});

describe('Helper functions', () => {
  describe('createExerciseRecordZero', () => {
    it('should create valid exercise record zero', () => {
      const record = createExerciseRecordZero(5, 12, 3);

      expect(record.stepNumber).toBe(0);
      expect(record.exerciseNumber).toBe(5);
      expect(record.totalStepCount).toBe(12);
      expect(record.totalRepeatCount).toBe(3);
    });
  });

  describe('createStepRecord', () => {
    it('should create record with defaults', () => {
      const record = createStepRecord({});

      expect(record.stepNumber).toBe(1);
      expect(record.exerciseNumber).toBe(1);
      expect(record.tilt).toBe(3);
      expect(record.pan).toBe(4);
      expect(record.speed).toBe(3);
      expect(record.interval).toBe(5);
      expect(record.ballCount).toBe(10);
      expect(record.randomizeBallCount).toBe(false);
    });

    it('should override defaults with provided values', () => {
      const record = createStepRecord({
        stepNumber: 10,
        tilt: 5,
        ballCount: 30,
      });

      expect(record.stepNumber).toBe(10);
      expect(record.tilt).toBe(5);
      expect(record.ballCount).toBe(30);
      expect(record.pan).toBe(4); // Default
      expect(record.speed).toBe(3); // Default
    });
  });
});
