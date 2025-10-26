/**
 * Touch Trainer Simulator
 *
 * Simulates a Touch Trainer peripheral that:
 * - Receives commands from controller
 * - Fires balls when commanded
 * - Sends status updates during exercise execution
 * - Responds to position/status requests
 */

import {
  PeripheralSimulator,
  PeripheralState,
  BallFiredEvent,
  PeripheralConfig,
  SimulatorEventHandlers,
} from './PeripheralSimulator';
import {
  MachineType,
  ControlByteSOF,
  CommandDescriptor,
  ExerciseControlFlags,
  PositionInstruction,
} from '../constants';
import { parseStepPacket } from '../packets/stepPacket';
import { StepRecord, ExerciseRecordZero } from '../types';
import {
  buildRequestGeneralStatusCommand,
  buildSetPositionCommand,
  buildExerciseControlCommand,
} from '../packets/commandPacket';
import { fromHexAscii, fromHexAscii16 } from '../utils';

/**
 * Touch Trainer Simulator
 */
export class TouchTrainerSimulator extends PeripheralSimulator {
  private exerciseTimeout?: NodeJS.Timeout;
  private stepTimeout?: NodeJS.Timeout;
  private ballInterval?: NodeJS.Timeout;

  constructor(config: Omit<PeripheralConfig, 'machineType'>, handlers: SimulatorEventHandlers = {}) {
    super({ ...config, machineType: MachineType.TOUCH_TRAINER }, handlers);
  }

  /**
   * Handle incoming command from controller
   */
  async handleCommand(command: Uint8Array): Promise<void> {
    if (command.length !== 20) {
      this.emitError(new Error('Invalid command length'));
      return;
    }

    const sof = command[0];
    if (sof !== ControlByteSOF.COMMAND) {
      this.emitError(new Error('Invalid command SOF'));
      return;
    }

    // Parse command descriptor
    const descriptorHex = String.fromCharCode(command[1], command[2]);
    const descriptor = fromHexAscii(descriptorHex);

    switch (descriptor) {
      case CommandDescriptor.REQUEST_GENERAL_STATUS:
        await this.handleGeneralStatusRequest(command);
        break;

      case CommandDescriptor.REQUEST_POSITION_STATUS:
        await this.handlePositionStatusRequest(command);
        break;

      case CommandDescriptor.SET_POSITION:
        await this.handleSetPosition(command);
        break;

      case CommandDescriptor.EXERCISE_CONTROL:
        await this.handleExerciseControl(command);
        break;

      case CommandDescriptor.SERIAL_NUMBER_CONTROL:
        await this.handleSerialNumberControl(command);
        break;

      case CommandDescriptor.STRING_DATA_CONTROL:
        await this.handleStringDataControl(command);
        break;

      default:
        this.emitError(new Error(`Unknown command descriptor: 0x${descriptor.toString(16)}`));
    }
  }

  /**
   * Handle step packet (exercise download)
   */
  async handleStepPacket(packet: Uint8Array): Promise<void> {
    try {
      const stepPacket = parseStepPacket(packet);

      if (!this.currentExercise) {
        // First packet should contain record zero
        if (stepPacket.record1 && 'totalStepCount' in stepPacket.record1) {
          const recordZero = stepPacket.record1 as ExerciseRecordZero;
          this.currentExercise = {
            exerciseNumber: recordZero.exerciseNumber,
            steps: [],
            recordZero,
            currentStepIndex: 0,
            currentRepeat: 0,
            ballsThrown: 0,
          };

          // Add first actual step if present
          if (stepPacket.record2) {
            this.currentExercise.steps.push(stepPacket.record2);
          }
        }
      } else {
        // Add steps to existing exercise
        if (stepPacket.record1 && !('totalStepCount' in stepPacket.record1)) {
          this.currentExercise.steps.push(stepPacket.record1 as StepRecord);
        }
        if (stepPacket.record2) {
          this.currentExercise.steps.push(stepPacket.record2);
        }
      }

      this.setState(PeripheralState.READY);

      // Send response confirming download
      if (this.currentExercise) {
        await this.sendExerciseControlResponse(0x80, this.currentExercise.exerciseNumber, this.currentExercise.steps.length, 0);
      }

    } catch (error) {
      this.emitError(error as Error);
      await this.sendExerciseControlResponse(0x88, 0, 0, 1); // Download error
    }
  }

  /**
   * Handle General Status Request
   */
  private async handleGeneralStatusRequest(command: Uint8Array): Promise<void> {
    // Build Response 01
    const response = new Uint8Array(20);
    response[0] = 0x83; // Response SOF

    // Descriptor
    response[1] = '0'.charCodeAt(0);
    response[2] = '1'.charCodeAt(0);

    // Machine ID
    response[3] = '0'.charCodeAt(0);
    response[4] = '0'.charCodeAt(0);

    // Subtype (01 for temperatures)
    response[5] = '0'.charCodeAt(0);
    response[6] = '1'.charCodeAt(0);

    // Status flags
    let flags = 0x00;
    if (this.state === PeripheralState.RUNNING) flags |= 0x02;
    if (this.state === PeripheralState.PAUSED) flags |= 0x03;
    if (this.batteryLevel < 20) flags |= 0x10;

    const flagsHex = flags.toString(16).padStart(2, '0').toUpperCase();
    response[7] = flagsHex.charCodeAt(0);
    response[8] = flagsHex.charCodeAt(1);

    // Battery level
    const batteryHex = this.batteryLevel.toString(16).padStart(2, '0').toUpperCase();
    response[9] = batteryHex.charCodeAt(0);
    response[10] = batteryHex.charCodeAt(1);

    // Temperatures (simulated)
    const dcmTemp = 250; // 25.0°C (in 0.1°C units)
    const dcmTempHex = dcmTemp.toString(16).padStart(4, '0').toUpperCase();
    response[11] = dcmTempHex.charCodeAt(0);
    response[12] = dcmTempHex.charCodeAt(1);
    response[13] = dcmTempHex.charCodeAt(2);
    response[14] = dcmTempHex.charCodeAt(3);

    const stepperTemp = 280; // 28.0°C
    const stepperTempHex = stepperTemp.toString(16).padStart(4, '0').toUpperCase();
    response[15] = stepperTempHex.charCodeAt(0);
    response[16] = stepperTempHex.charCodeAt(1);
    response[17] = stepperTempHex.charCodeAt(2);
    response[18] = stepperTempHex.charCodeAt(3);

    response[19] = 0xC3; // Response EOF

    await this.sendResponse(response);
  }

  /**
   * Handle Position Status Request
   */
  private async handlePositionStatusRequest(command: Uint8Array): Promise<void> {
    const response = new Uint8Array(20);
    response[0] = 0x83; // Response SOF

    response[1] = '0'.charCodeAt(0);
    response[2] = '2'.charCodeAt(0);

    response[3] = '0'.charCodeAt(0);
    response[4] = '0'.charCodeAt(0);

    response[5] = '0'.charCodeAt(0);
    response[6] = '1'.charCodeAt(0);

    // Position status (0000 = good)
    response[7] = '0'.charCodeAt(0);
    response[8] = '0'.charCodeAt(0);
    response[9] = '0'.charCodeAt(0);
    response[10] = '0'.charCodeAt(0);

    // Vertical position
    const vPosHex = this.currentPosition.vertical.toString(16).padStart(2, '0').toUpperCase();
    response[11] = vPosHex.charCodeAt(0);
    response[12] = vPosHex.charCodeAt(1);

    // Horizontal position
    const hPosHex = this.currentPosition.horizontal.toString(16).padStart(2, '0').toUpperCase();
    response[13] = hPosHex.charCodeAt(0);
    response[14] = hPosHex.charCodeAt(1);

    // Motor speed
    const speedHex = this.currentPosition.speed.toString(16).padStart(4, '0').toUpperCase();
    response[15] = speedHex.charCodeAt(0);
    response[16] = speedHex.charCodeAt(1);
    response[17] = speedHex.charCodeAt(2);
    response[18] = speedHex.charCodeAt(3);

    response[19] = 0xC3;

    await this.sendResponse(response);
  }

  /**
   * Handle Set Position command (includes ball launch)
   */
  private async handleSetPosition(command: Uint8Array): Promise<void> {
    // Parse position instruction
    const instructionHex = String.fromCharCode(command[7], command[8]);
    const instruction = fromHexAscii(instructionHex);

    const instructionType = instruction & 0xF0;
    const ballsToLaunch = instruction & 0x0F;

    // Parse vertical position
    const vPosHex = String.fromCharCode(command[11], command[12]);
    const verticalPosition = fromHexAscii(vPosHex);

    // Parse horizontal position
    const hPosHex = String.fromCharCode(command[13], command[14]);
    const horizontalPosition = fromHexAscii(hPosHex);

    // Parse motor speed
    const speedHex = String.fromCharCode(command[15], command[16], command[17], command[18]);
    const speed = fromHexAscii16(speedHex);

    // Update position
    this.currentPosition = {
      vertical: verticalPosition,
      horizontal: horizontalPosition,
      speed,
    };

    // Handle different instruction types
    if (instructionType === PositionInstruction.PAUSE) {
      await this.pauseExercise();
    } else if (instructionType === PositionInstruction.MAINTAIN_POSITION) {
      // Maintain position and optionally launch balls
      if (ballsToLaunch > 0) {
        await this.fireBalls(ballsToLaunch);
      }
    } else if (instructionType === PositionInstruction.SET_NEW_POSITION) {
      // Set new position and optionally launch balls
      if (ballsToLaunch > 0) {
        await this.fireBalls(ballsToLaunch);
      }
    }

    // Send position status response (Response 03)
    await this.handlePositionStatusRequest(command);
  }

  /**
   * Fire balls (simulated)
   */
  private async fireBalls(count: number): Promise<void> {
    for (let i = 0; i < count; i++) {
      const ballEvent: BallFiredEvent = {
        timestamp: Date.now(),
        speed: this.currentPosition.speed,
        verticalPosition: this.currentPosition.vertical,
        horizontalPosition: this.currentPosition.horizontal,
      };

      this.eventHandlers.onBallFired?.(ballEvent);

      if (this.currentExercise) {
        this.currentExercise.ballsThrown++;
      }

      // Delay between balls (simulated interval)
      if (i < count - 1) {
        await new Promise(resolve => setTimeout(resolve, 500)); // 500ms between balls
      }
    }
  }

  /**
   * Handle Exercise Control command
   */
  private async handleExerciseControl(command: Uint8Array): Promise<void> {
    const flagsHex = String.fromCharCode(command[7], command[8]);
    const flags = fromHexAscii(flagsHex);

    const exIdxHex = String.fromCharCode(command[9], command[10]);
    const exerciseIndex = fromHexAscii(exIdxHex);

    if (flags === ExerciseControlFlags.DOWNLOAD_FOLLOWS) {
      // Prepare for download
      this.currentExercise = undefined;
      this.setState(PeripheralState.READY);
    } else if (flags === ExerciseControlFlags.RUN_FROM_START || flags === 0x40) {
      await this.startExercise();
    } else if (flags === ExerciseControlFlags.PAUSE || flags === 0x20) {
      await this.pauseExercise();
    } else if (flags === ExerciseControlFlags.TERMINATE || flags === 0x10) {
      await this.stopExercise();
    } else if (flags === ExerciseControlFlags.TERMINATE_ERASE) {
      await this.stopExercise();
      this.currentExercise = undefined;
    }

    await this.sendExerciseControlResponse(0x40, exerciseIndex, 0, 0);
  }

  /**
   * Send Exercise Control Response
   */
  private async sendExerciseControlResponse(
    flags: number,
    exerciseIndex: number,
    stepCount: number,
    errorStep: number
  ): Promise<void> {
    const response = new Uint8Array(20);
    response[0] = 0x83;

    response[1] = '0'.charCodeAt(0);
    response[2] = '4'.charCodeAt(0);

    response[3] = '0'.charCodeAt(0);
    response[4] = '0'.charCodeAt(0);

    response[5] = '0'.charCodeAt(0);
    response[6] = '1'.charCodeAt(0);

    const flagsHex = flags.toString(16).padStart(2, '0').toUpperCase();
    response[7] = flagsHex.charCodeAt(0);
    response[8] = flagsHex.charCodeAt(1);

    const exIdxHex = exerciseIndex.toString(16).padStart(2, '0').toUpperCase();
    response[9] = exIdxHex.charCodeAt(0);
    response[10] = exIdxHex.charCodeAt(1);

    const stepCntHex = stepCount.toString(16).padStart(2, '0').toUpperCase();
    response[11] = stepCntHex.charCodeAt(0);
    response[12] = stepCntHex.charCodeAt(1);

    const errHex = errorStep.toString(16).padStart(2, '0').toUpperCase();
    response[13] = errHex.charCodeAt(0);
    response[14] = errHex.charCodeAt(1);

    for (let i = 15; i < 19; i++) {
      response[i] = '0'.charCodeAt(0);
    }

    response[19] = 0xC3;

    await this.sendResponse(response);
  }

  /**
   * Handle Serial Number Control
   */
  private async handleSerialNumberControl(command: Uint8Array): Promise<void> {
    const response = new Uint8Array(20);
    response[0] = 0x83;

    response[1] = '0'.charCodeAt(0);
    response[2] = '5'.charCodeAt(0);

    response[3] = '0'.charCodeAt(0);
    response[4] = '0'.charCodeAt(0);

    response[5] = '0'.charCodeAt(0);
    response[6] = '1'.charCodeAt(0);

    response[7] = '0'.charCodeAt(0);
    response[8] = '1'.charCodeAt(0);

    // Return serial number
    for (let i = 0; i < 6; i++) {
      response[9 + i] = this.serialNumber.charCodeAt(i);
    }

    for (let i = 15; i < 19; i++) {
      response[i] = '0'.charCodeAt(0);
    }

    response[19] = 0xC3;

    await this.sendResponse(response);
  }

  /**
   * Handle String Data Control
   */
  private async handleStringDataControl(command: Uint8Array): Promise<void> {
    const response = new Uint8Array(20);
    response[0] = 0x83;

    response[1] = '0'.charCodeAt(0);
    response[2] = '6'.charCodeAt(0);

    response[3] = '0'.charCodeAt(0);
    response[4] = '0'.charCodeAt(0);

    response[5] = '8'.charCodeAt(0);
    response[6] = '1'.charCodeAt(0);

    // Return device ID (padded to 12 chars)
    const deviceId = this.deviceId.padEnd(12, ' ');
    for (let i = 0; i < 12; i++) {
      response[7 + i] = deviceId.charCodeAt(i);
    }

    response[19] = 0xC3;

    await this.sendResponse(response);
  }

  /**
   * Start exercise execution
   */
  async startExercise(): Promise<void> {
    if (!this.currentExercise || this.currentExercise.steps.length === 0) {
      this.emitError(new Error('No exercise loaded'));
      return;
    }

    this.setState(PeripheralState.RUNNING);
    this.currentExercise.currentStepIndex = 0;
    this.currentExercise.currentRepeat = 1;
    this.currentExercise.ballsThrown = 0;

    await this.executeCurrentStep();
  }

  /**
   * Execute current step
   */
  private async executeCurrentStep(): Promise<void> {
    if (!this.currentExercise || this.state !== PeripheralState.RUNNING) {
      return;
    }

    const step = this.currentExercise.steps[this.currentExercise.currentStepIndex];
    if (!step) {
      await this.completeExercise();
      return;
    }

    // Update position based on step
    this.currentPosition = {
      vertical: step.tilt * 20, // Convert tilt 1-5 to position 20-100
      horizontal: step.pan * 14, // Convert pan 1-7 to position 14-98
      speed: step.speed * 720, // Convert speed 1-5 to 720-3600
    };

    // Send status update
    await this.sendExerciseRunStatus();

    // Fire balls for this step
    await this.fireBalls(step.ballCount);

    // Send status update after balls fired
    await this.sendExerciseRunStatus();

    // Move to next step after interval
    const intervalMs = step.interval * 1000; // Convert to ms
    this.stepTimeout = setTimeout(() => {
      this.nextStep();
    }, intervalMs);
  }

  /**
   * Move to next step
   */
  private async nextStep(): Promise<void> {
    if (!this.currentExercise) return;

    this.currentExercise.currentStepIndex++;

    if (this.currentExercise.currentStepIndex >= this.currentExercise.steps.length) {
      // Check if we need to repeat
      if (this.currentExercise.currentRepeat < this.currentExercise.recordZero.totalRepeatCount) {
        this.currentExercise.currentRepeat++;
        this.currentExercise.currentStepIndex = 0;
        await this.executeCurrentStep();
      } else {
        await this.completeExercise();
      }
    } else {
      await this.executeCurrentStep();
    }
  }

  /**
   * Send exercise run status
   */
  private async sendExerciseRunStatus(): Promise<void> {
    if (!this.currentExercise) return;

    const status = new Uint8Array(20);
    status[0] = 0x84; // Status SOF

    status[1] = '0'.charCodeAt(0);
    status[2] = '1'.charCodeAt(0);

    status[3] = '0'.charCodeAt(0);
    status[4] = '0'.charCodeAt(0);

    const batteryHex = this.batteryLevel.toString(16).padStart(2, '0').toUpperCase();
    status[5] = batteryHex.charCodeAt(0);
    status[6] = batteryHex.charCodeAt(1);

    // Status flags (00 = running normally)
    status[7] = '0'.charCodeAt(0);
    status[8] = '0'.charCodeAt(0);

    const exIdxHex = this.currentExercise.exerciseNumber.toString(16).padStart(2, '0').toUpperCase();
    status[9] = exIdxHex.charCodeAt(0);
    status[10] = exIdxHex.charCodeAt(1);

    const stepHex = (this.currentExercise.currentStepIndex + 1).toString(16).padStart(2, '0').toUpperCase();
    status[11] = stepHex.charCodeAt(0);
    status[12] = stepHex.charCodeAt(1);

    const repeatHex = this.currentExercise.currentRepeat.toString(16).padStart(2, '0').toUpperCase();
    status[13] = repeatHex.charCodeAt(0);
    status[14] = repeatHex.charCodeAt(1);

    const ballsHex = this.currentExercise.ballsThrown.toString(16).padStart(4, '0').toUpperCase();
    status[15] = ballsHex.charCodeAt(0);
    status[16] = ballsHex.charCodeAt(1);
    status[17] = ballsHex.charCodeAt(2);
    status[18] = ballsHex.charCodeAt(3);

    status[19] = 0xC4; // Status EOF

    await this.sendStatus(status);
  }

  /**
   * Complete exercise
   */
  private async completeExercise(): Promise<void> {
    this.setState(PeripheralState.READY);

    // Send final status with terminated flag
    if (this.currentExercise) {
      const status = new Uint8Array(20);
      status[0] = 0x84;
      status[1] = '0'.charCodeAt(0);
      status[2] = '1'.charCodeAt(0);
      status[3] = '0'.charCodeAt(0);
      status[4] = '0'.charCodeAt(0);

      const batteryHex = this.batteryLevel.toString(16).padStart(2, '0').toUpperCase();
      status[5] = batteryHex.charCodeAt(0);
      status[6] = batteryHex.charCodeAt(1);

      // Status flag 0x01 = terminated normally
      status[7] = '0'.charCodeAt(0);
      status[8] = '1'.charCodeAt(0);

      const exIdxHex = this.currentExercise.exerciseNumber.toString(16).padStart(2, '0').toUpperCase();
      status[9] = exIdxHex.charCodeAt(0);
      status[10] = exIdxHex.charCodeAt(1);

      const stepHex = this.currentExercise.steps.length.toString(16).padStart(2, '0').toUpperCase();
      status[11] = stepHex.charCodeAt(0);
      status[12] = stepHex.charCodeAt(1);

      const repeatHex = this.currentExercise.currentRepeat.toString(16).padStart(2, '0').toUpperCase();
      status[13] = repeatHex.charCodeAt(0);
      status[14] = repeatHex.charCodeAt(1);

      const ballsHex = this.currentExercise.ballsThrown.toString(16).padStart(4, '0').toUpperCase();
      status[15] = ballsHex.charCodeAt(0);
      status[16] = ballsHex.charCodeAt(1);
      status[17] = ballsHex.charCodeAt(2);
      status[18] = ballsHex.charCodeAt(3);

      status[19] = 0xC4;

      await this.sendStatus(status);
    }
  }

  /**
   * Pause exercise
   */
  async pauseExercise(): Promise<void> {
    if (this.state !== PeripheralState.RUNNING) return;

    this.setState(PeripheralState.PAUSED);

    if (this.stepTimeout) {
      clearTimeout(this.stepTimeout);
      this.stepTimeout = undefined;
    }
  }

  /**
   * Resume exercise
   */
  async resumeExercise(): Promise<void> {
    if (this.state !== PeripheralState.PAUSED) return;

    this.setState(PeripheralState.RUNNING);
    await this.executeCurrentStep();
  }

  /**
   * Stop exercise
   */
  async stopExercise(): Promise<void> {
    this.setState(PeripheralState.IDLE);

    if (this.stepTimeout) {
      clearTimeout(this.stepTimeout);
      this.stepTimeout = undefined;
    }

    if (this.ballInterval) {
      clearTimeout(this.ballInterval);
      this.ballInterval = undefined;
    }
  }

  /**
   * Cleanup
   */
  destroy(): void {
    this.stopExercise();
  }
}
