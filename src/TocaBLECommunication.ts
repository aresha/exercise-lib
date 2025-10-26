/**
 * TOCA BLE Communication Class
 *
 * High-level class for simulating Toca BLE peripherals (Touch Trainer or Target)
 */

import {
  MachineType,
  ExerciseControlFlags,
  PositionInstruction,
  GeneralStatusSubtype,
} from './constants';
import {
  StepRecord,
  ExerciseRecordZero,
  GeneralStatusResponse,
  ExerciseRunStatus,
} from './types';
import {
  buildStepPacket,
  createExerciseRecordZero,
  createStepRecord,
} from './packets/stepPacket';
import {
  buildRequestGeneralStatusCommand,
  buildRequestPositionStatusCommand,
  buildSetPositionCommand,
  buildExerciseControlCommand,
  buildSerialNumberControlCommand,
  buildStringDataControlCommand,
} from './packets/commandPacket';
import {
  buildCommunicationTestPacket,
} from './packets/commTestPacket';

/**
 * Configuration for the BLE communication simulator
 */
export interface TocaBLEConfig {
  machineType: MachineType;
  serialNumber?: string;
  machineId?: string;
  firmwareVersion?: { major: number; minor: number };
}

/**
 * Main class for Toca BLE Communication
 * Provides a high-level API for simulating peripheral behavior
 */
export class TocaBLECommunication {
  private machineType: MachineType;
  private serialNumber: string;
  private machineId: string;
  private firmwareVersion: { major: number; minor: number };
  private currentExercise?: {
    exerciseNumber: number;
    steps: StepRecord[];
    recordZero: ExerciseRecordZero;
  };

  constructor(config: TocaBLEConfig) {
    this.machineType = config.machineType;
    this.serialNumber = config.serialNumber || '000001';
    this.machineId = config.machineId || 'TOCA-T2-001';
    this.firmwareVersion = config.firmwareVersion || { major: 1, minor: 4 };
  }

  /**
   * Get machine type
   */
  getMachineType(): MachineType {
    return this.machineType;
  }

  /**
   * Get serial number
   */
  getSerialNumber(): string {
    return this.serialNumber;
  }

  /**
   * Get machine ID
   */
  getMachineId(): string {
    return this.machineId;
  }

  /**
   * Build a Command to request general status
   */
  buildRequestGeneralStatus(
    includeTemperatures: boolean = true,
    includeFirmware: boolean = false
  ): Uint8Array {
    let subtype: 0x01 | 0x02 = includeTemperatures ? 0x01 : 0x02;
    if (includeFirmware) {
      subtype = 0x02;
    }
    return buildRequestGeneralStatusCommand(subtype);
  }

  /**
   * Build a Command to request position status
   */
  buildRequestPositionStatus(): Uint8Array {
    return buildRequestPositionStatusCommand();
  }

  /**
   * Build a Command to set position and optionally launch balls
   */
  buildSetPosition(params: {
    verticalPosition: number;
    horizontalPosition: number;
    dcMotorSpeed: number;
    ballsToLaunch?: number;
    maintainPosition?: boolean;
    pause?: boolean;
  }): Uint8Array {
    let instruction = PositionInstruction.SET_NEW_POSITION;

    if (params.maintainPosition) {
      instruction = PositionInstruction.MAINTAIN_POSITION;
    } else if (params.pause) {
      instruction = PositionInstruction.PAUSE;
    }

    return buildSetPositionCommand({
      positionInstruction: instruction,
      ballsToLaunch: params.ballsToLaunch,
      verticalPosition: params.verticalPosition,
      horizontalPosition: params.horizontalPosition,
      dcMotorSpeed: params.dcMotorSpeed,
    });
  }

  /**
   * Build a Command to recalibrate steppers
   */
  buildRecalibrate(vertical: boolean = true, horizontal: boolean = true): Uint8Array {
    let recalibrateOption = 3; // Both
    if (vertical && !horizontal) {
      recalibrateOption = 1;
    } else if (horizontal && !vertical) {
      recalibrateOption = 2;
    }

    return buildSetPositionCommand({
      positionInstruction: PositionInstruction.RECALIBRATE,
      recalibrateOption,
      verticalPosition: 0,
      horizontalPosition: 0,
      dcMotorSpeed: 1000,
    });
  }

  /**
   * Build Exercise download command (sent before step packets)
   */
  buildExerciseDownloadCommand(
    exerciseNumber: number,
    totalSteps: number
  ): Uint8Array {
    return buildExerciseControlCommand({
      flags: ExerciseControlFlags.DOWNLOAD_FOLLOWS,
      exerciseIndex: exerciseNumber,
      totalStepCount: totalSteps,
    });
  }

  /**
   * Build Exercise run command
   */
  buildExerciseRunCommand(exerciseNumber: number): Uint8Array {
    return buildExerciseControlCommand({
      flags: ExerciseControlFlags.RUN_FROM_START,
      exerciseIndex: exerciseNumber,
      totalStepCount: 0,
    });
  }

  /**
   * Build Exercise pause command
   */
  buildExercisePauseCommand(exerciseNumber: number): Uint8Array {
    return buildExerciseControlCommand({
      flags: ExerciseControlFlags.PAUSE,
      exerciseIndex: exerciseNumber,
      totalStepCount: 0,
    });
  }

  /**
   * Build Exercise terminate command
   */
  buildExerciseTerminateCommand(exerciseNumber: number, erase: boolean = false): Uint8Array {
    const flags = erase
      ? ExerciseControlFlags.TERMINATE_ERASE
      : ExerciseControlFlags.TERMINATE;

    return buildExerciseControlCommand({
      flags,
      exerciseIndex: exerciseNumber,
      totalStepCount: 0,
    });
  }

  /**
   * Build Serial Number read command
   */
  buildSerialNumberReadCommand(): Uint8Array {
    return buildSerialNumberControlCommand({
      direction: 0x01,
    });
  }

  /**
   * Build Serial Number write command
   */
  buildSerialNumberWriteCommand(serialNumber: string): Uint8Array {
    return buildSerialNumberControlCommand({
      direction: 0x02,
      serialNumber,
    });
  }

  /**
   * Build Machine ID read command
   */
  buildMachineIdReadCommand(): Uint8Array {
    return buildStringDataControlCommand({
      stringType: 0x81,
    });
  }

  /**
   * Build Machine ID write command
   */
  buildMachineIdWriteCommand(machineId: string): Uint8Array {
    return buildStringDataControlCommand({
      stringType: 0x82,
      idString: machineId,
    });
  }

  /**
   * Build a complete exercise from step records
   */
  buildExercise(
    exerciseNumber: number,
    steps: StepRecord[],
    totalRepeatCount: number = 1
  ): Uint8Array[] {
    const packets: Uint8Array[] = [];

    // Create and add record zero packet
    const recordZero = createExerciseRecordZero(
      exerciseNumber,
      steps.length,
      totalRepeatCount
    );

    // Ensure first step has correct step number
    const firstStep = steps[0] ? { ...steps[0], stepNumber: 1 } : createStepRecord({ stepNumber: 1 });

    packets.push(buildStepPacket(recordZero, firstStep));

    // Add remaining steps in pairs
    for (let i = 1; i < steps.length; i += 2) {
      const step1 = { ...steps[i], stepNumber: i + 1 };
      const step2 = i + 1 < steps.length ? { ...steps[i + 1], stepNumber: i + 2 } : undefined;

      packets.push(buildStepPacket(step1, step2));
    }

    // Store current exercise
    this.currentExercise = {
      exerciseNumber,
      steps,
      recordZero,
    };

    return packets;
  }

  /**
   * Build a communication test packet
   */
  buildCommTest(testData?: Uint8Array): Uint8Array {
    return buildCommunicationTestPacket(testData);
  }

  /**
   * Create a simple exercise with default parameters
   */
  createSimpleExercise(numSteps: number, exerciseNumber: number = 1): StepRecord[] {
    const steps: StepRecord[] = [];

    for (let i = 0; i < numSteps; i++) {
      steps.push(
        createStepRecord({
          stepNumber: i + 1,
          exerciseNumber,
          tilt: 3,
          pan: 4,
          speed: 3,
          interval: 5,
          ballCount: 10,
        })
      );
    }

    return steps;
  }
}
