/**
 * Target Simulator
 *
 * Simulates a Target peripheral that:
 * - Listens for ball fired events
 * - Simulates crossing detection
 * - Sends crossing notifications to controller
 * - Responds to status requests
 */

import {
  PeripheralSimulator,
  PeripheralState,
  BallFiredEvent,
  CrossingEvent,
  PeripheralConfig,
  SimulatorEventHandlers,
} from './PeripheralSimulator';
import {
  MachineType,
  ControlByteSOF,
  CommandDescriptor,
} from '../constants';
import { parseStepPacket } from '../packets/stepPacket';
import { fromHexAscii } from '../utils';

export interface TargetCrossingConfig {
  hitProbability?: number; // 0-1, probability of detecting a hit
  minCrossingTime?: number; // ms, minimum time to cross
  maxCrossingTime?: number; // ms, maximum time to cross
  autoDetect?: boolean; // Automatically detect crossings when balls fired
}

/**
 * Target Simulator
 */
export class TargetSimulator extends PeripheralSimulator {
  private crossingConfig: Required<TargetCrossingConfig>;
  private crossingTimeout?: NodeJS.Timeout;
  private crossingHistory: CrossingEvent[] = [];

  constructor(
    config: Omit<PeripheralConfig, 'machineType'>,
    handlers: SimulatorEventHandlers = {},
    crossingConfig: TargetCrossingConfig = {}
  ) {
    super({ ...config, machineType: MachineType.TARGET }, handlers);

    this.crossingConfig = {
      hitProbability: crossingConfig.hitProbability ?? 0.8, // 80% hit rate
      minCrossingTime: crossingConfig.minCrossingTime ?? 500, // 500ms min
      maxCrossingTime: crossingConfig.maxCrossingTime ?? 2000, // 2s max
      autoDetect: crossingConfig.autoDetect ?? true,
    };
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
   * Handle step packet (not applicable for targets)
   */
  async handleStepPacket(packet: Uint8Array): Promise<void> {
    // Targets don't receive step packets
    this.emitError(new Error('Targets do not support exercise download'));
  }

  /**
   * Start exercise (targets listen for balls)
   */
  async startExercise(): Promise<void> {
    this.setState(PeripheralState.RUNNING);
    this.crossingHistory = [];
  }

  /**
   * Pause exercise
   */
  async pauseExercise(): Promise<void> {
    this.setState(PeripheralState.PAUSED);
    if (this.crossingTimeout) {
      clearTimeout(this.crossingTimeout);
      this.crossingTimeout = undefined;
    }
  }

  /**
   * Resume exercise
   */
  async resumeExercise(): Promise<void> {
    this.setState(PeripheralState.RUNNING);
  }

  /**
   * Stop exercise
   */
  async stopExercise(): Promise<void> {
    this.setState(PeripheralState.IDLE);
    if (this.crossingTimeout) {
      clearTimeout(this.crossingTimeout);
      this.crossingTimeout = undefined;
    }
  }

  /**
   * Simulate ball detection from Touch Trainer
   * Call this when a ball is fired
   */
  async onBallFired(ballEvent: BallFiredEvent): Promise<void> {
    if (!this.crossingConfig.autoDetect) {
      return;
    }

    if (this.state !== PeripheralState.RUNNING) {
      return;
    }

    // Randomly determine if this ball will hit
    const willHit = Math.random() < this.crossingConfig.hitProbability;

    if (willHit) {
      // Calculate crossing time
      const crossingTime =
        this.crossingConfig.minCrossingTime +
        Math.random() * (this.crossingConfig.maxCrossingTime - this.crossingConfig.minCrossingTime);

      // Schedule crossing detection
      this.crossingTimeout = setTimeout(() => {
        this.simulateCrossing(ballEvent, crossingTime);
      }, crossingTime);
    }
  }

  /**
   * Manually trigger a crossing (for testing)
   */
  async triggerCrossing(
    ballEvent: BallFiredEvent,
    crossingTime: number,
    hitLocation?: { x: number; y: number }
  ): Promise<void> {
    await this.simulateCrossing(ballEvent, crossingTime, hitLocation);
  }

  /**
   * Simulate a crossing detection
   */
  private async simulateCrossing(
    ballEvent: BallFiredEvent,
    crossingTime: number,
    hitLocation?: { x: number; y: number }
  ): Promise<void> {
    const crossingEvent: CrossingEvent = {
      timestamp: Date.now(),
      targetId: this.deviceId,
      crossingTime,
      hitLocation: hitLocation || {
        x: Math.random() * 100,
        y: Math.random() * 100,
      },
    };

    this.crossingHistory.push(crossingEvent);

    // Emit crossing event
    this.eventHandlers.onCrossing?.(crossingEvent);

    // Send crossing status packet
    await this.sendCrossingStatus(crossingEvent);
  }

  /**
   * Send crossing status packet
   * This is a custom status packet for targets
   */
  private async sendCrossingStatus(crossing: CrossingEvent): Promise<void> {
    const status = new Uint8Array(20);
    status[0] = 0x84; // Status SOF

    // Use descriptor 0x02 for crossing events (custom)
    status[1] = '0'.charCodeAt(0);
    status[2] = '2'.charCodeAt(0);

    status[3] = '0'.charCodeAt(0);
    status[4] = '0'.charCodeAt(0);

    // Target ID (first 2 chars of device ID)
    status[5] = this.deviceId.charCodeAt(0);
    status[6] = this.deviceId.charCodeAt(1);

    // Crossing time in hex (16-bit ms)
    const timeHex = Math.floor(crossing.crossingTime).toString(16).padStart(4, '0').toUpperCase();
    status[7] = timeHex.charCodeAt(0);
    status[8] = timeHex.charCodeAt(1);
    status[9] = timeHex.charCodeAt(2);
    status[10] = timeHex.charCodeAt(3);

    // Hit location X (0-100)
    const xHex = Math.floor(crossing.hitLocation?.x || 50).toString(16).padStart(2, '0').toUpperCase();
    status[11] = xHex.charCodeAt(0);
    status[12] = xHex.charCodeAt(1);

    // Hit location Y (0-100)
    const yHex = Math.floor(crossing.hitLocation?.y || 50).toString(16).padStart(2, '0').toUpperCase();
    status[13] = yHex.charCodeAt(0);
    status[14] = yHex.charCodeAt(1);

    // Timestamp (lower 16 bits of ms timestamp)
    const timestamp = crossing.timestamp & 0xFFFF;
    const timestampHex = timestamp.toString(16).padStart(4, '0').toUpperCase();
    status[15] = timestampHex.charCodeAt(0);
    status[16] = timestampHex.charCodeAt(1);
    status[17] = timestampHex.charCodeAt(2);
    status[18] = timestampHex.charCodeAt(3);

    status[19] = 0xC4; // Status EOF

    await this.sendStatus(status);
  }

  /**
   * Get crossing history
   */
  getCrossingHistory(): CrossingEvent[] {
    return [...this.crossingHistory];
  }

  /**
   * Clear crossing history
   */
  clearCrossingHistory(): void {
    this.crossingHistory = [];
  }

  /**
   * Handle General Status Request
   */
  private async handleGeneralStatusRequest(command: Uint8Array): Promise<void> {
    const response = new Uint8Array(20);
    response[0] = 0x83; // Response SOF

    response[1] = '0'.charCodeAt(0);
    response[2] = '1'.charCodeAt(0);

    response[3] = '0'.charCodeAt(0);
    response[4] = '0'.charCodeAt(0);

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
    const temp = 230; // 23.0°C
    const tempHex = temp.toString(16).padStart(4, '0').toUpperCase();
    response[11] = tempHex.charCodeAt(0);
    response[12] = tempHex.charCodeAt(1);
    response[13] = tempHex.charCodeAt(2);
    response[14] = tempHex.charCodeAt(3);

    // No stepper on targets, use same temp
    response[15] = tempHex.charCodeAt(0);
    response[16] = tempHex.charCodeAt(1);
    response[17] = tempHex.charCodeAt(2);
    response[18] = tempHex.charCodeAt(3);

    response[19] = 0xC3;

    await this.sendResponse(response);
  }

  /**
   * Handle Position Status Request (not applicable for targets)
   */
  private async handlePositionStatusRequest(command: Uint8Array): Promise<void> {
    // Targets don't have position
    const response = new Uint8Array(20);
    response[0] = 0x83;

    response[1] = '0'.charCodeAt(0);
    response[2] = '2'.charCodeAt(0);

    response[3] = '0'.charCodeAt(0);
    response[4] = '0'.charCodeAt(0);

    response[5] = '0'.charCodeAt(0);
    response[6] = '1'.charCodeAt(0);

    // All zeros (not applicable)
    for (let i = 7; i < 19; i++) {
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
   * Cleanup
   */
  destroy(): void {
    this.stopExercise();
  }
}
