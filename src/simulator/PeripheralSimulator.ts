/**
 * Peripheral Simulator
 *
 * Simulates Touch Trainer or Target peripheral behavior for testing.
 * Handles incoming commands and generates appropriate responses.
 */

import { MachineType } from '../constants';
import {
  parseResponsePacket,
} from '../packets/responsePacket';
import { parseStepPacket } from '../packets/stepPacket';
import { StepRecord, ExerciseRecordZero } from '../types';

export enum PeripheralState {
  IDLE = 'idle',
  READY = 'ready',
  RUNNING = 'running',
  PAUSED = 'paused',
  ERROR = 'error',
}

export interface PeripheralConfig {
  machineType: MachineType;
  deviceId: string;
  serialNumber?: string;
  batteryLevel?: number;
  responseDelay?: number; // ms delay for realistic timing
}

export interface BallFiredEvent {
  timestamp: number;
  speed: number;
  verticalPosition: number;
  horizontalPosition: number;
}

export interface CrossingEvent {
  timestamp: number;
  targetId: string;
  crossingTime: number; // ms since ball fired
  hitLocation?: { x: number; y: number };
}

export interface SimulatorEventHandlers {
  onBallFired?: (event: BallFiredEvent) => void;
  onCrossing?: (event: CrossingEvent) => void;
  onStateChange?: (state: PeripheralState) => void;
  onError?: (error: Error) => void;
  onResponseReady?: (response: Uint8Array) => void;
  onStatusUpdate?: (status: Uint8Array) => void;
}

/**
 * Base Peripheral Simulator
 * Extend this for specific device types (TouchTrainer, Target)
 */
export abstract class PeripheralSimulator {
  protected machineType: MachineType;
  protected deviceId: string;
  protected serialNumber: string;
  protected batteryLevel: number;
  protected responseDelay: number;
  protected state: PeripheralState;
  protected eventHandlers: SimulatorEventHandlers;

  // Exercise state
  protected currentExercise?: {
    exerciseNumber: number;
    steps: StepRecord[];
    recordZero: ExerciseRecordZero;
    currentStepIndex: number;
    currentRepeat: number;
    ballsThrown: number;
  };

  // Position state
  protected currentPosition: {
    vertical: number;
    horizontal: number;
    speed: number;
  };

  constructor(config: PeripheralConfig, handlers: SimulatorEventHandlers = {}) {
    this.machineType = config.machineType;
    this.deviceId = config.deviceId;
    this.serialNumber = config.serialNumber || '000001';
    this.batteryLevel = config.batteryLevel || 100;
    this.responseDelay = config.responseDelay || 100;
    this.state = PeripheralState.IDLE;
    this.eventHandlers = handlers;

    this.currentPosition = {
      vertical: 50,
      horizontal: 50,
      speed: 1800,
    };
  }

  /**
   * Get current state
   */
  getState(): PeripheralState {
    return this.state;
  }

  /**
   * Get machine type
   */
  getMachineType(): MachineType {
    return this.machineType;
  }

  /**
   * Get device ID
   */
  getDeviceId(): string {
    return this.deviceId;
  }

  /**
   * Set battery level (for testing)
   */
  setBatteryLevel(level: number): void {
    this.batteryLevel = Math.max(0, Math.min(100, level));
  }

  /**
   * Get battery level
   */
  getBatteryLevel(): number {
    return this.batteryLevel;
  }

  /**
   * Change state
   */
  protected setState(newState: PeripheralState): void {
    if (this.state !== newState) {
      this.state = newState;
      this.eventHandlers.onStateChange?.(newState);
    }
  }

  /**
   * Emit error
   */
  protected emitError(error: Error): void {
    this.eventHandlers.onError?.(error);
  }

  /**
   * Send response packet (with realistic delay)
   */
  protected async sendResponse(response: Uint8Array): Promise<void> {
    if (this.responseDelay > 0) {
      await new Promise(resolve => setTimeout(resolve, this.responseDelay));
    }
    this.eventHandlers.onResponseReady?.(response);
  }

  /**
   * Send status packet
   */
  protected async sendStatus(status: Uint8Array): Promise<void> {
    this.eventHandlers.onStatusUpdate?.(status);
  }

  /**
   * Handle incoming command packet
   * Override in subclasses for device-specific behavior
   */
  abstract handleCommand(command: Uint8Array): Promise<void>;

  /**
   * Handle step packet (exercise download)
   */
  abstract handleStepPacket(packet: Uint8Array): Promise<void>;

  /**
   * Start exercise execution
   */
  abstract startExercise(): Promise<void>;

  /**
   * Pause exercise
   */
  abstract pauseExercise(): Promise<void>;

  /**
   * Resume exercise
   */
  abstract resumeExercise(): Promise<void>;

  /**
   * Stop exercise
   */
  abstract stopExercise(): Promise<void>;

  /**
   * Get current exercise info
   */
  getCurrentExercise() {
    return this.currentExercise;
  }

  /**
   * Get current position
   */
  getCurrentPosition() {
    return { ...this.currentPosition };
  }
}
