/**
 * Game Coordinator
 *
 * Coordinates multiple peripheral simulators (1 Touch Trainer + up to 4 Targets)
 * to simulate a complete game scenario.
 */

import { TouchTrainerSimulator } from './TouchTrainerSimulator';
import { TargetSimulator } from './TargetSimulator';
import {
  BallFiredEvent,
  CrossingEvent,
  PeripheralState,
  SimulatorEventHandlers,
} from './PeripheralSimulator';

export interface GameCoordinatorConfig {
  touchTrainerConfig: {
    deviceId: string;
    serialNumber?: string;
    batteryLevel?: number;
    responseDelay?: number;
  };
  targetConfigs: Array<{
    deviceId: string;
    serialNumber?: string;
    batteryLevel?: number;
    hitProbability?: number;
  }>;
}

export interface GameCoordinatorHandlers {
  onBallFired?: (event: BallFiredEvent, touchTrainer: TouchTrainerSimulator) => void;
  onCrossing?: (event: CrossingEvent, target: TargetSimulator) => void;
  onStateChange?: (deviceId: string, state: PeripheralState) => void;
  onError?: (deviceId: string, error: Error) => void;
  onPacketReady?: (deviceId: string, packet: Uint8Array) => void;
}

/**
 * Game Coordinator
 *
 * Manages the simulation of 1 Touch Trainer and up to 4 Targets.
 * Coordinates ball firing events and crossing detections.
 */
export class GameCoordinator {
  private touchTrainer: TouchTrainerSimulator;
  private targets: Map<string, TargetSimulator>;
  private handlers: GameCoordinatorHandlers;
  private isRunning: boolean = false;

  constructor(config: GameCoordinatorConfig, handlers: GameCoordinatorHandlers = {}) {
    this.handlers = handlers;
    this.targets = new Map();

    // Create Touch Trainer simulator
    const ttHandlers: SimulatorEventHandlers = {
      onBallFired: (event) => {
        this.handleBallFired(event);
        this.handlers.onBallFired?.(event, this.touchTrainer);
      },
      onStateChange: (state) => {
        this.handlers.onStateChange?.(config.touchTrainerConfig.deviceId, state);
      },
      onError: (error) => {
        this.handlers.onError?.(config.touchTrainerConfig.deviceId, error);
      },
      onResponseReady: (response) => {
        this.handlers.onPacketReady?.(config.touchTrainerConfig.deviceId, response);
      },
      onStatusUpdate: (status) => {
        this.handlers.onPacketReady?.(config.touchTrainerConfig.deviceId, status);
      },
    };

    this.touchTrainer = new TouchTrainerSimulator(config.touchTrainerConfig, ttHandlers);

    // Create Target simulators
    config.targetConfigs.forEach((targetConfig, index) => {
      if (index >= 4) {
        console.warn('Maximum 4 targets supported. Ignoring additional targets.');
        return;
      }

      const targetHandlers: SimulatorEventHandlers = {
        onCrossing: (event) => {
          const target = this.targets.get(targetConfig.deviceId);
          if (target) {
            this.handlers.onCrossing?.(event, target);
          }
        },
        onStateChange: (state) => {
          this.handlers.onStateChange?.(targetConfig.deviceId, state);
        },
        onError: (error) => {
          this.handlers.onError?.(targetConfig.deviceId, error);
        },
        onResponseReady: (response) => {
          this.handlers.onPacketReady?.(targetConfig.deviceId, response);
        },
        onStatusUpdate: (status) => {
          this.handlers.onPacketReady?.(targetConfig.deviceId, status);
        },
      };

      const target = new TargetSimulator(
        targetConfig,
        targetHandlers,
        {
          hitProbability: targetConfig.hitProbability || 0.8,
          autoDetect: true,
        }
      );

      this.targets.set(targetConfig.deviceId, target);
    });
  }

  /**
   * Get Touch Trainer simulator
   */
  getTouchTrainer(): TouchTrainerSimulator {
    return this.touchTrainer;
  }

  /**
   * Get all Target simulators
   */
  getTargets(): Map<string, TargetSimulator> {
    return new Map(this.targets);
  }

  /**
   * Get specific Target by device ID
   */
  getTarget(deviceId: string): TargetSimulator | undefined {
    return this.targets.get(deviceId);
  }

  /**
   * Route incoming command to appropriate device
   */
  async routeCommand(deviceId: string, command: Uint8Array): Promise<void> {
    if (deviceId === this.touchTrainer.getDeviceId()) {
      await this.touchTrainer.handleCommand(command);
    } else {
      const target = this.targets.get(deviceId);
      if (target) {
        await target.handleCommand(command);
      } else {
        throw new Error(`Unknown device: ${deviceId}`);
      }
    }
  }

  /**
   * Route step packet to Touch Trainer
   */
  async routeStepPacket(packet: Uint8Array): Promise<void> {
    await this.touchTrainer.handleStepPacket(packet);
  }

  /**
   * Start game (all devices ready)
   */
  async startGame(): Promise<void> {
    this.isRunning = true;

    // Start all targets
    for (const target of this.targets.values()) {
      await target.startExercise();
    }

    // Touch Trainer will be started by exercise command from controller
  }

  /**
   * Pause game
   */
  async pauseGame(): Promise<void> {
    await this.touchTrainer.pauseExercise();

    for (const target of this.targets.values()) {
      await target.pauseExercise();
    }
  }

  /**
   * Resume game
   */
  async resumeGame(): Promise<void> {
    await this.touchTrainer.resumeExercise();

    for (const target of this.targets.values()) {
      await target.resumeExercise();
    }
  }

  /**
   * Stop game
   */
  async stopGame(): Promise<void> {
    this.isRunning = false;

    await this.touchTrainer.stopExercise();

    for (const target of this.targets.values()) {
      await target.stopExercise();
    }
  }

  /**
   * Handle ball fired event from Touch Trainer
   * Notify all targets
   */
  private handleBallFired(event: BallFiredEvent): void {
    if (!this.isRunning) return;

    // Notify all targets that a ball was fired
    for (const target of this.targets.values()) {
      if (target.getState() === PeripheralState.RUNNING) {
        target.onBallFired(event);
      }
    }
  }

  /**
   * Get game statistics
   */
  getGameStats() {
    const touchTrainerExercise = this.touchTrainer.getCurrentExercise();
    const targetCrossings = new Map<string, number>();

    for (const [deviceId, target] of this.targets.entries()) {
      targetCrossings.set(deviceId, target.getCrossingHistory().length);
    }

    return {
      ballsFired: touchTrainerExercise?.ballsThrown || 0,
      currentStep: touchTrainerExercise?.currentStepIndex || 0,
      totalSteps: touchTrainerExercise?.steps.length || 0,
      currentRepeat: touchTrainerExercise?.currentRepeat || 0,
      totalRepeats: touchTrainerExercise?.recordZero.totalRepeatCount || 0,
      crossings: Object.fromEntries(targetCrossings),
      totalCrossings: Array.from(targetCrossings.values()).reduce((sum, count) => sum + count, 0),
    };
  }

  /**
   * Reset all crossing history
   */
  resetCrossingHistory(): void {
    for (const target of this.targets.values()) {
      target.clearCrossingHistory();
    }
  }

  /**
   * Get all device states
   */
  getDeviceStates(): Map<string, PeripheralState> {
    const states = new Map<string, PeripheralState>();

    states.set(this.touchTrainer.getDeviceId(), this.touchTrainer.getState());

    for (const [deviceId, target] of this.targets.entries()) {
      states.set(deviceId, target.getState());
    }

    return states;
  }

  /**
   * Set battery level for a device (for testing)
   */
  setDeviceBattery(deviceId: string, level: number): void {
    if (deviceId === this.touchTrainer.getDeviceId()) {
      this.touchTrainer.setBatteryLevel(level);
    } else {
      const target = this.targets.get(deviceId);
      if (target) {
        target.setBatteryLevel(level);
      }
    }
  }

  /**
   * Cleanup all simulators
   */
  destroy(): void {
    this.touchTrainer.destroy();

    for (const target of this.targets.values()) {
      target.destroy();
    }

    this.targets.clear();
  }
}
