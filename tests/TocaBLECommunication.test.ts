/**
 * Unit tests for TocaBLECommunication class
 */

import { TocaBLECommunication } from '../src/TocaBLECommunication';
import {
  MachineType,
  ControlByteSOF,
  ControlByteEOF,
  CommandDescriptor,
  ExerciseControlFlags,
  PositionInstruction,
} from '../src/constants';
import { fromHexAscii, fromHexAscii16 } from '../src/utils';
import { createStepRecord } from '../src/packets/stepPacket';

describe('TocaBLECommunication Class', () => {
  describe('Constructor and Configuration', () => {
    it('should create instance with default configuration', () => {
      const comm = new TocaBLECommunication({
        machineType: MachineType.TOUCH_TRAINER,
      });

      expect(comm.getMachineType()).toBe(MachineType.TOUCH_TRAINER);
      expect(comm.getSerialNumber()).toBe('000001');
      expect(comm.getMachineId()).toBe('TOCA-T2-001');
    });

    it('should create instance with custom configuration', () => {
      const comm = new TocaBLECommunication({
        machineType: MachineType.TARGET,
        serialNumber: '123456',
        machineId: 'TARGET-01',
        firmwareVersion: { major: 2, minor: 5 },
      });

      expect(comm.getMachineType()).toBe(MachineType.TARGET);
      expect(comm.getSerialNumber()).toBe('123456');
      expect(comm.getMachineId()).toBe('TARGET-01');
    });

    it('should handle touch trainer machine type', () => {
      const comm = new TocaBLECommunication({
        machineType: MachineType.TOUCH_TRAINER,
      });

      expect(comm.getMachineType()).toBe(MachineType.TOUCH_TRAINER);
    });

    it('should handle target machine type', () => {
      const comm = new TocaBLECommunication({
        machineType: MachineType.TARGET,
      });

      expect(comm.getMachineType()).toBe(MachineType.TARGET);
    });
  });

  describe('General Status Commands', () => {
    let comm: TocaBLECommunication;

    beforeEach(() => {
      comm = new TocaBLECommunication({
        machineType: MachineType.TOUCH_TRAINER,
      });
    });

    it('should build request general status with temperatures', () => {
      const packet = comm.buildRequestGeneralStatus(true, false);

      expect(packet.length).toBe(20);
      expect(packet[0]).toBe(ControlByteSOF.COMMAND);
      expect(packet[19]).toBe(ControlByteEOF.COMMAND);

      const desc = String.fromCharCode(packet[1], packet[2]);
      expect(fromHexAscii(desc)).toBe(CommandDescriptor.REQUEST_GENERAL_STATUS);

      const subtype = String.fromCharCode(packet[5], packet[6]);
      expect(fromHexAscii(subtype)).toBe(0x01);
    });

    it('should build request general status with firmware version', () => {
      const packet = comm.buildRequestGeneralStatus(false, true);

      const subtype = String.fromCharCode(packet[5], packet[6]);
      expect(fromHexAscii(subtype)).toBe(0x02);
    });

    it('should prioritize firmware over temperatures when both requested', () => {
      const packet = comm.buildRequestGeneralStatus(true, true);

      const subtype = String.fromCharCode(packet[5], packet[6]);
      expect(fromHexAscii(subtype)).toBe(0x02);
    });
  });

  describe('Position Commands', () => {
    let comm: TocaBLECommunication;

    beforeEach(() => {
      comm = new TocaBLECommunication({
        machineType: MachineType.TOUCH_TRAINER,
      });
    });

    it('should build request position status', () => {
      const packet = comm.buildRequestPositionStatus();

      expect(packet.length).toBe(20);
      expect(packet[0]).toBe(ControlByteSOF.COMMAND);
      expect(packet[19]).toBe(ControlByteEOF.COMMAND);

      const desc = String.fromCharCode(packet[1], packet[2]);
      expect(fromHexAscii(desc)).toBe(CommandDescriptor.REQUEST_POSITION_STATUS);
    });

    it('should build set position command', () => {
      const packet = comm.buildSetPosition({
        verticalPosition: 50,
        horizontalPosition: 75,
        dcMotorSpeed: 1800,
      });

      expect(packet.length).toBe(20);

      const vPos = String.fromCharCode(packet[11], packet[12]);
      expect(fromHexAscii(vPos)).toBe(50);

      const hPos = String.fromCharCode(packet[13], packet[14]);
      expect(fromHexAscii(hPos)).toBe(75);

      const speed = String.fromCharCode(packet[15], packet[16], packet[17], packet[18]);
      expect(fromHexAscii16(speed)).toBe(1800);
    });

    it('should build set position with balls to launch', () => {
      const packet = comm.buildSetPosition({
        verticalPosition: 50,
        horizontalPosition: 50,
        dcMotorSpeed: 1800,
        ballsToLaunch: 5,
      });

      const instruction = String.fromCharCode(packet[7], packet[8]);
      const instructionValue = fromHexAscii(instruction);
      expect(instructionValue & 0x0F).toBe(5);
    });

    it('should build maintain position command', () => {
      const packet = comm.buildSetPosition({
        verticalPosition: 50,
        horizontalPosition: 50,
        dcMotorSpeed: 1800,
        maintainPosition: true,
      });

      const instruction = String.fromCharCode(packet[7], packet[8]);
      expect(fromHexAscii(instruction)).toBe(PositionInstruction.MAINTAIN_POSITION);
    });

    it('should build pause command', () => {
      const packet = comm.buildSetPosition({
        verticalPosition: 0,
        horizontalPosition: 0,
        dcMotorSpeed: 360,
        pause: true,
      });

      const instruction = String.fromCharCode(packet[7], packet[8]);
      expect(fromHexAscii(instruction)).toBe(PositionInstruction.PAUSE);
    });

    it('should build recalibrate both command', () => {
      const packet = comm.buildRecalibrate(true, true);

      const instruction = String.fromCharCode(packet[7], packet[8]);
      const instructionValue = fromHexAscii(instruction);
      expect((instructionValue & 0xF0) >> 4).toBe(0x0F);
      expect(instructionValue & 0x0F).toBe(3); // Both
    });

    it('should build recalibrate vertical only command', () => {
      const packet = comm.buildRecalibrate(true, false);

      const instruction = String.fromCharCode(packet[7], packet[8]);
      const instructionValue = fromHexAscii(instruction);
      expect(instructionValue & 0x0F).toBe(1); // Vertical only
    });

    it('should build recalibrate horizontal only command', () => {
      const packet = comm.buildRecalibrate(false, true);

      const instruction = String.fromCharCode(packet[7], packet[8]);
      const instructionValue = fromHexAscii(instruction);
      expect(instructionValue & 0x0F).toBe(2); // Horizontal only
    });
  });

  describe('Exercise Control Commands', () => {
    let comm: TocaBLECommunication;

    beforeEach(() => {
      comm = new TocaBLECommunication({
        machineType: MachineType.TOUCH_TRAINER,
      });
    });

    it('should build exercise download command', () => {
      const packet = comm.buildExerciseDownloadCommand(5, 20);

      expect(packet.length).toBe(20);

      const desc = String.fromCharCode(packet[1], packet[2]);
      expect(fromHexAscii(desc)).toBe(CommandDescriptor.EXERCISE_CONTROL);

      const flags = String.fromCharCode(packet[7], packet[8]);
      expect(fromHexAscii(flags)).toBe(ExerciseControlFlags.DOWNLOAD_FOLLOWS);

      const exIdx = String.fromCharCode(packet[9], packet[10]);
      expect(fromHexAscii(exIdx)).toBe(5);

      const stepCnt = String.fromCharCode(packet[11], packet[12]);
      expect(fromHexAscii(stepCnt)).toBe(20);
    });

    it('should build exercise run command', () => {
      const packet = comm.buildExerciseRunCommand(3);

      const flags = String.fromCharCode(packet[7], packet[8]);
      expect(fromHexAscii(flags)).toBe(ExerciseControlFlags.RUN_FROM_START);

      const exIdx = String.fromCharCode(packet[9], packet[10]);
      expect(fromHexAscii(exIdx)).toBe(3);
    });

    it('should build exercise pause command', () => {
      const packet = comm.buildExercisePauseCommand(2);

      const flags = String.fromCharCode(packet[7], packet[8]);
      expect(fromHexAscii(flags)).toBe(ExerciseControlFlags.PAUSE);

      const exIdx = String.fromCharCode(packet[9], packet[10]);
      expect(fromHexAscii(exIdx)).toBe(2);
    });

    it('should build exercise terminate command', () => {
      const packet = comm.buildExerciseTerminateCommand(4, false);

      const flags = String.fromCharCode(packet[7], packet[8]);
      expect(fromHexAscii(flags)).toBe(ExerciseControlFlags.TERMINATE);
    });

    it('should build exercise terminate with erase command', () => {
      const packet = comm.buildExerciseTerminateCommand(4, true);

      const flags = String.fromCharCode(packet[7], packet[8]);
      expect(fromHexAscii(flags)).toBe(ExerciseControlFlags.TERMINATE_ERASE);
    });
  });

  describe('Serial Number Commands', () => {
    let comm: TocaBLECommunication;

    beforeEach(() => {
      comm = new TocaBLECommunication({
        machineType: MachineType.TOUCH_TRAINER,
      });
    });

    it('should build serial number read command', () => {
      const packet = comm.buildSerialNumberReadCommand();

      expect(packet.length).toBe(20);

      const desc = String.fromCharCode(packet[1], packet[2]);
      expect(fromHexAscii(desc)).toBe(CommandDescriptor.SERIAL_NUMBER_CONTROL);

      const dir = String.fromCharCode(packet[7], packet[8]);
      expect(fromHexAscii(dir)).toBe(0x01);
    });

    it('should build serial number write command', () => {
      const packet = comm.buildSerialNumberWriteCommand('123456');

      const dir = String.fromCharCode(packet[7], packet[8]);
      expect(fromHexAscii(dir)).toBe(0x02);

      const sn = String.fromCharCode(packet[9], packet[10], packet[11], packet[12], packet[13], packet[14]);
      expect(sn).toBe('123456');
    });
  });

  describe('Machine ID Commands', () => {
    let comm: TocaBLECommunication;

    beforeEach(() => {
      comm = new TocaBLECommunication({
        machineType: MachineType.TOUCH_TRAINER,
      });
    });

    it('should build machine ID read command', () => {
      const packet = comm.buildMachineIdReadCommand();

      expect(packet.length).toBe(20);

      const desc = String.fromCharCode(packet[1], packet[2]);
      expect(fromHexAscii(desc)).toBe(CommandDescriptor.STRING_DATA_CONTROL);

      const strType = String.fromCharCode(packet[5], packet[6]);
      expect(fromHexAscii(strType)).toBe(0x81);
    });

    it('should build machine ID write command', () => {
      const packet = comm.buildMachineIdWriteCommand('TRAINER01');

      const strType = String.fromCharCode(packet[5], packet[6]);
      expect(fromHexAscii(strType)).toBe(0x82);
    });
  });

  describe('Exercise Building', () => {
    let comm: TocaBLECommunication;

    beforeEach(() => {
      comm = new TocaBLECommunication({
        machineType: MachineType.TOUCH_TRAINER,
      });
    });

    it('should build complete exercise with single step', () => {
      const steps = [createStepRecord({ stepNumber: 1, exerciseNumber: 1 })];
      const packets = comm.buildExercise(1, steps, 1);

      expect(packets.length).toBe(1); // Only record zero + first step
      expect(packets[0][0]).toBe(ControlByteSOF.STEP);
      expect(packets[0][19]).toBe(ControlByteEOF.STEP);
    });

    it('should build complete exercise with multiple steps', () => {
      const steps = [
        createStepRecord({ stepNumber: 1, exerciseNumber: 1 }),
        createStepRecord({ stepNumber: 2, exerciseNumber: 1 }),
        createStepRecord({ stepNumber: 3, exerciseNumber: 1 }),
      ];
      const packets = comm.buildExercise(1, steps, 2);

      expect(packets.length).toBe(2); // Record zero + step 1, then steps 2-3
      expect(packets[0][1]).toBe(0); // First packet has record zero (step number 0)
      expect(packets[1][1]).toBe(2); // Second packet starts with step 2
    });

    it('should build exercise with correct step numbering', () => {
      const steps = [
        createStepRecord({ stepNumber: 1, exerciseNumber: 1 }),
        createStepRecord({ stepNumber: 2, exerciseNumber: 1 }),
        createStepRecord({ stepNumber: 3, exerciseNumber: 1 }),
        createStepRecord({ stepNumber: 4, exerciseNumber: 1 }),
      ];
      const packets = comm.buildExercise(5, steps, 3);

      // First packet: record zero + step 1
      expect(packets[0][1]).toBe(0); // Record zero
      expect(packets[0][10]).toBe(1); // Step 1

      // Second packet: step 2 + step 3
      expect(packets[1][1]).toBe(2); // Step 2
      expect(packets[1][10]).toBe(3); // Step 3

      // Third packet: step 4 + null
      expect(packets[2][1]).toBe(4); // Step 4
    });

    it('should handle odd number of steps correctly', () => {
      const steps = [
        createStepRecord({ stepNumber: 1, exerciseNumber: 1 }),
        createStepRecord({ stepNumber: 2, exerciseNumber: 1 }),
        createStepRecord({ stepNumber: 3, exerciseNumber: 1 }),
        createStepRecord({ stepNumber: 4, exerciseNumber: 1 }),
        createStepRecord({ stepNumber: 5, exerciseNumber: 1 }),
      ];
      const packets = comm.buildExercise(2, steps, 1);

      // Packet 0: record zero + step 1
      // Packet 1: step 2 + step 3
      // Packet 2: step 4 + step 5
      expect(packets.length).toBe(3);

      // Last packet should have step 4 and step 5
      const lastPacket = packets[2];
      expect(lastPacket[1]).toBe(4); // First record: step 4
      expect(lastPacket[10]).toBe(5); // Second record: step 5
    });

    it('should create simple exercise helper', () => {
      const steps = comm.createSimpleExercise(5, 3);

      expect(steps.length).toBe(5);
      expect(steps[0].stepNumber).toBe(1);
      expect(steps[0].exerciseNumber).toBe(3);
      expect(steps[4].stepNumber).toBe(5);
      expect(steps[4].exerciseNumber).toBe(3);

      // Check default parameters
      expect(steps[0].tilt).toBe(3);
      expect(steps[0].pan).toBe(4);
      expect(steps[0].speed).toBe(3);
      expect(steps[0].interval).toBe(5);
      expect(steps[0].ballCount).toBe(10);
    });

    it('should create simple exercise with default exercise number', () => {
      const steps = comm.createSimpleExercise(3);

      expect(steps.length).toBe(3);
      expect(steps[0].exerciseNumber).toBe(1);
      expect(steps[1].exerciseNumber).toBe(1);
      expect(steps[2].exerciseNumber).toBe(1);
    });
  });

  describe('Communication Test', () => {
    let comm: TocaBLECommunication;

    beforeEach(() => {
      comm = new TocaBLECommunication({
        machineType: MachineType.TOUCH_TRAINER,
      });
    });

    it('should build communication test packet', () => {
      const packet = comm.buildCommTest();

      expect(packet.length).toBe(20);
      expect(packet[0]).toBe(ControlByteSOF.COMM_TEST);
      expect(packet[19]).toBe(ControlByteEOF.COMM_TEST);
    });

    it('should build communication test packet with custom data', () => {
      const testData = new Uint8Array(18);
      for (let i = 0; i < 18; i++) {
        testData[i] = i;
      }

      const packet = comm.buildCommTest(testData);

      expect(packet.length).toBe(20);
      expect(packet[0]).toBe(ControlByteSOF.COMM_TEST);

      // Check that test data is copied
      for (let i = 0; i < 18; i++) {
        expect(packet[1 + i]).toBe(i);
      }
    });
  });

  describe('Integration Tests', () => {
    it('should create complete workflow for exercise download and execution', () => {
      const comm = new TocaBLECommunication({
        machineType: MachineType.TOUCH_TRAINER,
        serialNumber: '999999',
        machineId: 'TRAINER-TEST',
      });

      // Step 1: Build exercise steps
      const steps = comm.createSimpleExercise(10, 5);
      expect(steps.length).toBe(10);

      // Step 2: Build download command
      const downloadCmd = comm.buildExerciseDownloadCommand(5, 10);
      expect(downloadCmd.length).toBe(20);

      // Step 3: Build exercise packets
      const exercisePackets = comm.buildExercise(5, steps, 3);
      expect(exercisePackets.length).toBeGreaterThan(0);

      // Step 4: Build run command
      const runCmd = comm.buildExerciseRunCommand(5);
      expect(runCmd.length).toBe(20);

      // Step 5: Build pause command
      const pauseCmd = comm.buildExercisePauseCommand(5);
      expect(pauseCmd.length).toBe(20);

      // Step 6: Build terminate command
      const terminateCmd = comm.buildExerciseTerminateCommand(5);
      expect(terminateCmd.length).toBe(20);
    });

    it('should handle multiple machine instances independently', () => {
      const trainer = new TocaBLECommunication({
        machineType: MachineType.TOUCH_TRAINER,
        serialNumber: '111111',
        machineId: 'TRAINER-01',
      });

      const target = new TocaBLECommunication({
        machineType: MachineType.TARGET,
        serialNumber: '222222',
        machineId: 'TARGET-01',
      });

      expect(trainer.getMachineType()).toBe(MachineType.TOUCH_TRAINER);
      expect(trainer.getSerialNumber()).toBe('111111');

      expect(target.getMachineType()).toBe(MachineType.TARGET);
      expect(target.getSerialNumber()).toBe('222222');
    });
  });
});
