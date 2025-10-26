/**
 * TOCA BLE Communication Library
 *
 * A comprehensive TypeScript library for building and parsing BLE communication packets
 * for Toca Touch Trainer and Target machines.
 *
 * Based on: Toca BLE Communication Packet Definition Rev 16
 *
 * @packageDocumentation
 */

// Export all constants
export * from './constants';

// Export all types
export * from './types';

// Export utilities
export * from './utils';

// Export packet builders and parsers
export {
  buildStepPacket,
  parseStepPacket,
  createExerciseRecordZero,
  createStepRecord,
} from './packets/stepPacket';

export {
  buildRequestGeneralStatusCommand,
  buildRequestPositionStatusCommand,
  buildSetPositionCommand,
  buildExerciseControlCommand,
  buildSerialNumberControlCommand,
  buildStringDataControlCommand,
  buildCommandPacket,
} from './packets/commandPacket';

export {
  parseResponsePacket,
} from './packets/responsePacket';

export {
  parseStatusPacket,
} from './packets/statusPacket';

export {
  buildCommunicationTestPacket,
  parseCommunicationTestPacket,
} from './packets/commTestPacket';

// Export convenience class
export { TocaBLECommunication } from './TocaBLECommunication';

// Export simulator classes
export {
  PeripheralSimulator,
  PeripheralState,
  PeripheralConfig,
  SimulatorEventHandlers,
  BallFiredEvent,
  CrossingEvent,
} from './simulator/PeripheralSimulator';

export { TouchTrainerSimulator } from './simulator/TouchTrainerSimulator';

export {
  TargetSimulator,
  TargetCrossingConfig,
} from './simulator/TargetSimulator';

export {
  GameCoordinator,
  GameCoordinatorConfig,
  GameCoordinatorHandlers,
} from './simulator/GameCoordinator';
