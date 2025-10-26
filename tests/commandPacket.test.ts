/**
 * Unit tests for Command Packet functions
 */

import {
  buildRequestGeneralStatusCommand,
  buildRequestPositionStatusCommand,
  buildSetPositionCommand,
  buildExerciseControlCommand,
  buildSerialNumberControlCommand,
  buildStringDataControlCommand,
  buildCommandPacket,
} from '../src/packets/commandPacket';
import {
  ControlByteSOF,
  ControlByteEOF,
  CommandDescriptor,
  GeneralStatusSubtype,
  PositionInstruction,
  RecalibrateOption,
  ExerciseControlFlags,
  SerialNumberDirection,
  StringTypeDirection,
} from '../src/constants';
import { fromHexAscii, fromHexAscii16 } from '../src/utils';

describe('Command 01: Request General Status', () => {
  describe('buildRequestGeneralStatusCommand', () => {
    it('should build command with default subtype (0x01)', () => {
      const packet = buildRequestGeneralStatusCommand();

      expect(packet.length).toBe(20);
      expect(packet[0]).toBe(ControlByteSOF.COMMAND);
      expect(packet[19]).toBe(ControlByteEOF.COMMAND);

      // Check command descriptor
      const desc = String.fromCharCode(packet[1], packet[2]);
      expect(fromHexAscii(desc)).toBe(CommandDescriptor.REQUEST_GENERAL_STATUS);

      // Check subtype
      const subtype = String.fromCharCode(packet[5], packet[6]);
      expect(fromHexAscii(subtype)).toBe(0x01);
    });

    it('should build command with firmware subtype (0x02)', () => {
      const packet = buildRequestGeneralStatusCommand(0x02);

      const subtype = String.fromCharCode(packet[5], packet[6]);
      expect(fromHexAscii(subtype)).toBe(0x02);
    });

    it('should build command with shutdown subtype (0x7F)', () => {
      const packet = buildRequestGeneralStatusCommand(0x7F);

      const subtype = String.fromCharCode(packet[5], packet[6]);
      expect(fromHexAscii(subtype)).toBe(0x7F);
    });

    it('should have machine ID set to 00', () => {
      const packet = buildRequestGeneralStatusCommand();

      expect(packet[3]).toBe('0'.charCodeAt(0));
      expect(packet[4]).toBe('0'.charCodeAt(0));
    });

    it('should pad remaining bytes with ASCII 0', () => {
      const packet = buildRequestGeneralStatusCommand();

      for (let i = 7; i < 19; i++) {
        expect(packet[i]).toBe('0'.charCodeAt(0));
      }
    });
  });
});

describe('Command 02: Request Position Status', () => {
  describe('buildRequestPositionStatusCommand', () => {
    it('should build valid position status request', () => {
      const packet = buildRequestPositionStatusCommand();

      expect(packet.length).toBe(20);
      expect(packet[0]).toBe(ControlByteSOF.COMMAND);
      expect(packet[19]).toBe(ControlByteEOF.COMMAND);

      const desc = String.fromCharCode(packet[1], packet[2]);
      expect(fromHexAscii(desc)).toBe(CommandDescriptor.REQUEST_POSITION_STATUS);

      const subtype = String.fromCharCode(packet[5], packet[6]);
      expect(fromHexAscii(subtype)).toBe(0x01);
    });

    it('should have machine ID set to 00', () => {
      const packet = buildRequestPositionStatusCommand();

      expect(packet[3]).toBe('0'.charCodeAt(0));
      expect(packet[4]).toBe('0'.charCodeAt(0));
    });
  });
});

describe('Command 03: Set Position', () => {
  describe('buildSetPositionCommand', () => {
    it('should build set new position command', () => {
      const packet = buildSetPositionCommand({
        positionInstruction: PositionInstruction.SET_NEW_POSITION,
        ballsToLaunch: 5,
        verticalPosition: 50,
        horizontalPosition: 75,
        dcMotorSpeed: 1800,
      });

      expect(packet.length).toBe(20);
      expect(packet[0]).toBe(ControlByteSOF.COMMAND);
      expect(packet[19]).toBe(ControlByteEOF.COMMAND);

      const desc = String.fromCharCode(packet[1], packet[2]);
      expect(fromHexAscii(desc)).toBe(CommandDescriptor.SET_POSITION);
    });

    it('should encode position instruction with balls to launch', () => {
      const packet = buildSetPositionCommand({
        positionInstruction: PositionInstruction.SET_NEW_POSITION,
        ballsToLaunch: 10,
        verticalPosition: 50,
        horizontalPosition: 50,
        dcMotorSpeed: 1800,
      });

      const instruction = String.fromCharCode(packet[7], packet[8]);
      const instructionValue = fromHexAscii(instruction);
      expect(instructionValue).toBe(0x9A); // 0x90 | 0x0A
    });

    it('should encode vertical and horizontal positions', () => {
      const packet = buildSetPositionCommand({
        positionInstruction: PositionInstruction.SET_NEW_POSITION,
        ballsToLaunch: 0,
        verticalPosition: 25,
        horizontalPosition: 80,
        dcMotorSpeed: 1800,
      });

      const vPos = String.fromCharCode(packet[11], packet[12]);
      expect(fromHexAscii(vPos)).toBe(25);

      const hPos = String.fromCharCode(packet[13], packet[14]);
      expect(fromHexAscii(hPos)).toBe(80);
    });

    it('should encode DC motor speed', () => {
      const packet = buildSetPositionCommand({
        positionInstruction: PositionInstruction.SET_NEW_POSITION,
        ballsToLaunch: 0,
        verticalPosition: 50,
        horizontalPosition: 50,
        dcMotorSpeed: 3600,
      });

      const speed = String.fromCharCode(packet[15], packet[16], packet[17], packet[18]);
      expect(fromHexAscii16(speed)).toBe(3600);
    });

    it('should build maintain position command', () => {
      const packet = buildSetPositionCommand({
        positionInstruction: PositionInstruction.MAINTAIN_POSITION,
        verticalPosition: 50,
        horizontalPosition: 50,
        dcMotorSpeed: 1800,
      });

      const instruction = String.fromCharCode(packet[7], packet[8]);
      expect(fromHexAscii(instruction)).toBe(PositionInstruction.MAINTAIN_POSITION);
    });

    it('should build pause command', () => {
      const packet = buildSetPositionCommand({
        positionInstruction: PositionInstruction.PAUSE,
        verticalPosition: 0,
        horizontalPosition: 0,
        dcMotorSpeed: 360,
      });

      const instruction = String.fromCharCode(packet[7], packet[8]);
      expect(fromHexAscii(instruction)).toBe(PositionInstruction.PAUSE);
    });

    it('should build recalibrate command', () => {
      const packet = buildSetPositionCommand({
        positionInstruction: PositionInstruction.RECALIBRATE,
        recalibrateOption: RecalibrateOption.BOTH,
        verticalPosition: 0,
        horizontalPosition: 0,
        dcMotorSpeed: 360,
      });

      const instruction = String.fromCharCode(packet[7], packet[8]);
      const instructionValue = fromHexAscii(instruction);
      expect(instructionValue).toBe(0xF3); // 0xF0 | 0x03
    });

    it('should throw error for invalid vertical position', () => {
      expect(() =>
        buildSetPositionCommand({
          positionInstruction: PositionInstruction.SET_NEW_POSITION,
          ballsToLaunch: 0,
          verticalPosition: 101,
          horizontalPosition: 50,
          dcMotorSpeed: 1800,
        })
      ).toThrow('verticalPosition');
    });

    it('should throw error for invalid horizontal position', () => {
      expect(() =>
        buildSetPositionCommand({
          positionInstruction: PositionInstruction.SET_NEW_POSITION,
          ballsToLaunch: 0,
          verticalPosition: 50,
          horizontalPosition: 101,
          dcMotorSpeed: 1800,
        })
      ).toThrow('horizontalPosition');
    });

    it('should throw error for invalid DC motor speed', () => {
      expect(() =>
        buildSetPositionCommand({
          positionInstruction: PositionInstruction.SET_NEW_POSITION,
          ballsToLaunch: 0,
          verticalPosition: 50,
          horizontalPosition: 50,
          dcMotorSpeed: 3601,
        })
      ).toThrow('dcMotorSpeed');

      expect(() =>
        buildSetPositionCommand({
          positionInstruction: PositionInstruction.SET_NEW_POSITION,
          ballsToLaunch: 0,
          verticalPosition: 50,
          horizontalPosition: 50,
          dcMotorSpeed: 359,
        })
      ).toThrow('dcMotorSpeed');
    });

    it('should throw error for invalid balls to launch', () => {
      expect(() =>
        buildSetPositionCommand({
          positionInstruction: PositionInstruction.SET_NEW_POSITION,
          ballsToLaunch: 16,
          verticalPosition: 50,
          horizontalPosition: 50,
          dcMotorSpeed: 1800,
        })
      ).toThrow('ballsToLaunch');
    });
  });
});

describe('Command 04: Exercise Control', () => {
  describe('buildExerciseControlCommand', () => {
    it('should build download follows command', () => {
      const packet = buildExerciseControlCommand({
        flags: ExerciseControlFlags.DOWNLOAD_FOLLOWS,
        exerciseIndex: 5,
        totalStepCount: 20,
      });

      expect(packet.length).toBe(20);
      expect(packet[0]).toBe(ControlByteSOF.COMMAND);
      expect(packet[19]).toBe(ControlByteEOF.COMMAND);

      const desc = String.fromCharCode(packet[1], packet[2]);
      expect(fromHexAscii(desc)).toBe(CommandDescriptor.EXERCISE_CONTROL);

      const flags = String.fromCharCode(packet[7], packet[8]);
      expect(fromHexAscii(flags)).toBe(ExerciseControlFlags.DOWNLOAD_FOLLOWS);
    });

    it('should encode exercise index', () => {
      const packet = buildExerciseControlCommand({
        flags: ExerciseControlFlags.RUN_FROM_START,
        exerciseIndex: 10,
        totalStepCount: 15,
      });

      const exIdx = String.fromCharCode(packet[9], packet[10]);
      expect(fromHexAscii(exIdx)).toBe(10);
    });

    it('should encode total step count', () => {
      const packet = buildExerciseControlCommand({
        flags: ExerciseControlFlags.RUN_FROM_START,
        exerciseIndex: 1,
        totalStepCount: 50,
      });

      const stepCnt = String.fromCharCode(packet[11], packet[12]);
      expect(fromHexAscii(stepCnt)).toBe(50);
    });

    it('should build run from start command', () => {
      const packet = buildExerciseControlCommand({
        flags: ExerciseControlFlags.RUN_FROM_START,
        exerciseIndex: 3,
        totalStepCount: 25,
      });

      const flags = String.fromCharCode(packet[7], packet[8]);
      expect(fromHexAscii(flags)).toBe(ExerciseControlFlags.RUN_FROM_START);
    });

    it('should build pause command', () => {
      const packet = buildExerciseControlCommand({
        flags: ExerciseControlFlags.PAUSE,
        exerciseIndex: 0,
        totalStepCount: 0,
      });

      const flags = String.fromCharCode(packet[7], packet[8]);
      expect(fromHexAscii(flags)).toBe(ExerciseControlFlags.PAUSE);
    });

    it('should build terminate command', () => {
      const packet = buildExerciseControlCommand({
        flags: ExerciseControlFlags.TERMINATE,
        exerciseIndex: 0,
        totalStepCount: 0,
      });

      const flags = String.fromCharCode(packet[7], packet[8]);
      expect(fromHexAscii(flags)).toBe(ExerciseControlFlags.TERMINATE);
    });

    it('should build erase all command', () => {
      const packet = buildExerciseControlCommand({
        flags: ExerciseControlFlags.ERASE_ALL,
        exerciseIndex: 0,
        totalStepCount: 0,
      });

      const flags = String.fromCharCode(packet[7], packet[8]);
      expect(fromHexAscii(flags)).toBe(ExerciseControlFlags.ERASE_ALL);
    });

    it('should throw error for invalid exercise index', () => {
      expect(() =>
        buildExerciseControlCommand({
          flags: ExerciseControlFlags.RUN_FROM_START,
          exerciseIndex: 128,
          totalStepCount: 10,
        })
      ).toThrow('exerciseIndex');
    });

    it('should throw error for invalid total step count', () => {
      expect(() =>
        buildExerciseControlCommand({
          flags: ExerciseControlFlags.DOWNLOAD_FOLLOWS,
          exerciseIndex: 1,
          totalStepCount: 128,
        })
      ).toThrow('totalStepCount');
    });
  });
});

describe('Command 05: Serial Number Control', () => {
  describe('buildSerialNumberControlCommand', () => {
    it('should build read serial number command', () => {
      const packet = buildSerialNumberControlCommand({
        direction: SerialNumberDirection.READ,
      });

      expect(packet.length).toBe(20);
      expect(packet[0]).toBe(ControlByteSOF.COMMAND);
      expect(packet[19]).toBe(ControlByteEOF.COMMAND);

      const desc = String.fromCharCode(packet[1], packet[2]);
      expect(fromHexAscii(desc)).toBe(CommandDescriptor.SERIAL_NUMBER_CONTROL);

      const dir = String.fromCharCode(packet[7], packet[8]);
      expect(fromHexAscii(dir)).toBe(SerialNumberDirection.READ);
    });

    it('should build write serial number command', () => {
      const packet = buildSerialNumberControlCommand({
        direction: SerialNumberDirection.WRITE,
        serialNumber: '123456',
      });

      const dir = String.fromCharCode(packet[7], packet[8]);
      expect(fromHexAscii(dir)).toBe(SerialNumberDirection.WRITE);

      // Check serial number bytes
      const sn = String.fromCharCode(packet[9], packet[10], packet[11], packet[12], packet[13], packet[14]);
      expect(sn).toBe('123456');
    });

    it('should pad with zeros for read command', () => {
      const packet = buildSerialNumberControlCommand({
        direction: SerialNumberDirection.READ,
      });

      for (let i = 9; i < 15; i++) {
        expect(packet[i]).toBe('0'.charCodeAt(0));
      }
    });

    it('should write different serial numbers correctly', () => {
      const packet = buildSerialNumberControlCommand({
        direction: SerialNumberDirection.WRITE,
        serialNumber: '999999',
      });

      const sn = String.fromCharCode(packet[9], packet[10], packet[11], packet[12], packet[13], packet[14]);
      expect(sn).toBe('999999');
    });
  });
});

describe('Command 06: String Data Control', () => {
  describe('buildStringDataControlCommand', () => {
    it('should build read machine ID command', () => {
      const packet = buildStringDataControlCommand({
        stringType: StringTypeDirection.READ_MACHINE_ID,
      });

      expect(packet.length).toBe(20);
      expect(packet[0]).toBe(ControlByteSOF.COMMAND);
      expect(packet[19]).toBe(ControlByteEOF.COMMAND);

      const desc = String.fromCharCode(packet[1], packet[2]);
      expect(fromHexAscii(desc)).toBe(CommandDescriptor.STRING_DATA_CONTROL);

      const strType = String.fromCharCode(packet[5], packet[6]);
      expect(fromHexAscii(strType)).toBe(StringTypeDirection.READ_MACHINE_ID);
    });

    it('should build write machine ID command', () => {
      const packet = buildStringDataControlCommand({
        stringType: StringTypeDirection.WRITE_MACHINE_ID,
        idString: 'TRAINER01',
      });

      const strType = String.fromCharCode(packet[5], packet[6]);
      expect(fromHexAscii(strType)).toBe(StringTypeDirection.WRITE_MACHINE_ID);

      // Check ID string bytes (should be padded to 12 characters)
      const id = String.fromCharCode(...Array.from(packet.slice(7, 19)));
      expect(id.trimEnd()).toBe('TRAINER01');
      expect(id.length).toBe(12);
    });

    it('should pad short ID strings with spaces', () => {
      const packet = buildStringDataControlCommand({
        stringType: StringTypeDirection.WRITE_MACHINE_ID,
        idString: 'TEST',
      });

      const id = String.fromCharCode(...Array.from(packet.slice(7, 19)));
      expect(id.trimEnd()).toBe('TEST');
      expect(id.length).toBe(12);
    });

    it('should pad with zeros for read command', () => {
      const packet = buildStringDataControlCommand({
        stringType: StringTypeDirection.READ_MACHINE_ID,
      });

      for (let i = 7; i < 19; i++) {
        expect(packet[i]).toBe('0'.charCodeAt(0));
      }
    });
  });
});

describe('Generic Command Builder', () => {
  describe('buildCommandPacket', () => {
    it('should build custom command packet', () => {
      const commandData = new Uint8Array(12);
      for (let i = 0; i < 12; i++) {
        commandData[i] = '0'.charCodeAt(0);
      }

      const packet = buildCommandPacket(0x99, 0x00, 0x01, commandData);

      expect(packet.length).toBe(20);
      expect(packet[0]).toBe(ControlByteSOF.COMMAND);
      expect(packet[19]).toBe(ControlByteEOF.COMMAND);

      const desc = String.fromCharCode(packet[1], packet[2]);
      expect(fromHexAscii(desc)).toBe(0x99);
    });

    it('should encode machine ID and subtype', () => {
      const commandData = new Uint8Array(12).fill('0'.charCodeAt(0));
      const packet = buildCommandPacket(0x01, 0x05, 0x02, commandData);

      const mId = String.fromCharCode(packet[3], packet[4]);
      expect(fromHexAscii(mId)).toBe(0x05);

      const subtype = String.fromCharCode(packet[5], packet[6]);
      expect(fromHexAscii(subtype)).toBe(0x02);
    });

    it('should copy command data correctly', () => {
      const commandData = new Uint8Array(12);
      for (let i = 0; i < 12; i++) {
        commandData[i] = 'A'.charCodeAt(0) + i;
      }

      const packet = buildCommandPacket(0x01, 0x00, 0x01, commandData);

      for (let i = 0; i < 12; i++) {
        expect(packet[7 + i]).toBe(commandData[i]);
      }
    });

    it('should throw error for invalid command data length', () => {
      const commandData = new Uint8Array(10);
      expect(() => buildCommandPacket(0x01, 0x00, 0x01, commandData)).toThrow('exactly 12 bytes');
    });
  });
});

describe('Command packet validation', () => {
  it('should have correct SOF/EOF for all commands', () => {
    const commands = [
      buildRequestGeneralStatusCommand(),
      buildRequestPositionStatusCommand(),
      buildSetPositionCommand({
        positionInstruction: PositionInstruction.MAINTAIN_POSITION,
        verticalPosition: 50,
        horizontalPosition: 50,
        dcMotorSpeed: 1800,
      }),
      buildExerciseControlCommand({
        flags: ExerciseControlFlags.RUN_FROM_START,
        exerciseIndex: 1,
        totalStepCount: 10,
      }),
      buildSerialNumberControlCommand({
        direction: SerialNumberDirection.READ,
      }),
      buildStringDataControlCommand({
        stringType: StringTypeDirection.READ_MACHINE_ID,
      }),
    ];

    commands.forEach(packet => {
      expect(packet[0]).toBe(ControlByteSOF.COMMAND);
      expect(packet[19]).toBe(ControlByteEOF.COMMAND);
    });
  });

  it('should have correct packet length for all commands', () => {
    const commands = [
      buildRequestGeneralStatusCommand(),
      buildRequestPositionStatusCommand(),
      buildSetPositionCommand({
        positionInstruction: PositionInstruction.MAINTAIN_POSITION,
        verticalPosition: 50,
        horizontalPosition: 50,
        dcMotorSpeed: 1800,
      }),
      buildExerciseControlCommand({
        flags: ExerciseControlFlags.RUN_FROM_START,
        exerciseIndex: 1,
        totalStepCount: 10,
      }),
      buildSerialNumberControlCommand({
        direction: SerialNumberDirection.READ,
      }),
      buildStringDataControlCommand({
        stringType: StringTypeDirection.READ_MACHINE_ID,
      }),
    ];

    commands.forEach(packet => {
      expect(packet.length).toBe(20);
    });
  });
});
