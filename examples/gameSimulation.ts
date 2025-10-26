/**
 * Game Simulation Example
 *
 * Shows how to use the simulator classes in your peripheral apps
 * to simulate 1 Touch Trainer + 4 Targets responding to a controller app
 */

import {
  GameCoordinator,
  TouchTrainerSimulator,
  TargetSimulator,
} from '../src/simulator/GameCoordinator';
import { PeripheralState } from '../src/simulator/PeripheralSimulator';

/**
 * Example 1: Setup Game Coordinator with 1 Touch Trainer + 4 Targets
 */
function setupGameSimulation() {
  const coordinator = new GameCoordinator(
    {
      // Touch Trainer configuration
      touchTrainerConfig: {
        deviceId: 'TOCA-TT-001',
        serialNumber: '123456',
        batteryLevel: 100,
        responseDelay: 50, // 50ms delay for realistic timing
      },

      // Target configurations (up to 4)
      targetConfigs: [
        {
          deviceId: 'TOCA-TG-001',
          serialNumber: '100001',
          batteryLevel: 95,
          hitProbability: 0.85, // 85% hit rate
        },
        {
          deviceId: 'TOCA-TG-002',
          serialNumber: '100002',
          batteryLevel: 90,
          hitProbability: 0.80,
        },
        {
          deviceId: 'TOCA-TG-003',
          serialNumber: '100003',
          batteryLevel: 88,
          hitProbability: 0.75,
        },
        {
          deviceId: 'TOCA-TG-004',
          serialNumber: '100004',
          batteryLevel: 92,
          hitProbability: 0.82,
        },
      ],
    },
    {
      // Event handlers
      onBallFired: (event, touchTrainer) => {
        console.log('🏐 Ball Fired!');
        console.log(`  Speed: ${event.speed} RPM`);
        console.log(`  Position: V${event.verticalPosition}, H${event.horizontalPosition}`);
        console.log(`  Timestamp: ${new Date(event.timestamp).toISOString()}`);
      },

      onCrossing: (event, target) => {
        console.log('🎯 Crossing Detected!');
        console.log(`  Target: ${event.targetId}`);
        console.log(`  Time: ${event.crossingTime}ms`);
        console.log(`  Location: (${event.hitLocation?.x.toFixed(1)}, ${event.hitLocation?.y.toFixed(1)})`);
      },

      onStateChange: (deviceId, state) => {
        console.log(`📱 Device ${deviceId} state: ${state}`);
      },

      onError: (deviceId, error) => {
        console.error(`❌ Error on ${deviceId}:`, error.message);
      },

      onPacketReady: (deviceId, packet) => {
        console.log(`📤 Packet from ${deviceId}:`, Array.from(packet).map(b => b.toString(16).padStart(2, '0')).join(' '));

        // In your actual peripheral app, send this via BLE:
        // await bleManager.writeCharacteristic(serviceUUID, charUUID, packet);
      },
    }
  );

  return coordinator;
}

/**
 * Example 2: Using in a Peripheral App that acts as Touch Trainer
 *
 * This would be your React Native app running on one device
 */
async function peripheralAppTouchTrainer() {
  // Initialize simulator
  const touchTrainer = new TouchTrainerSimulator(
    {
      deviceId: 'TOCA-TT-001',
      serialNumber: '123456',
      responseDelay: 50,
    },
    {
      onBallFired: (event) => {
        console.log('Ball fired! Notify controller app');
      },
      onResponseReady: async (response) => {
        console.log('Sending response to controller via BLE');
        // In your app:
        // await sendBLEPacket(response);
      },
      onStatusUpdate: async (status) => {
        console.log('Sending status update to controller via BLE');
        // In your app:
        // await sendBLEPacket(status);
      },
    }
  );

  // When your BLE peripheral receives a command from controller app:
  async function onBLECommandReceived(commandPacket: Uint8Array) {
    // Let the simulator handle it and generate appropriate responses
    await touchTrainer.handleCommand(commandPacket);
  }

  // When your BLE peripheral receives a step packet:
  async function onBLEStepPacketReceived(stepPacket: Uint8Array) {
    await touchTrainer.handleStepPacket(stepPacket);
  }

  // Example: Simulate receiving commands
  // (In reality, these would come from your BLE onCharacteristicWrite callback)

  return { touchTrainer, onBLECommandReceived, onBLEStepPacketReceived };
}

/**
 * Example 3: Using in a Peripheral App that acts as Target
 *
 * This would be your React Native app running on up to 4 other devices
 */
async function peripheralAppTarget(targetId: string) {
  const target = new TargetSimulator(
    {
      deviceId: targetId,
      serialNumber: '200001',
    },
    {
      onCrossing: (event) => {
        console.log(`Target ${targetId}: Ball crossed!`);
      },
      onResponseReady: async (response) => {
        console.log('Sending response to controller via BLE');
        // In your app:
        // await sendBLEPacket(response);
      },
      onStatusUpdate: async (status) => {
        console.log('Sending crossing notification to controller via BLE');
        // In your app:
        // await sendBLEPacket(status);
      },
    },
    {
      hitProbability: 0.8,
      minCrossingTime: 500,
      maxCrossingTime: 2000,
      autoDetect: true,
    }
  );

  // Start listening for balls
  await target.startExercise();

  // When your BLE peripheral receives a command:
  async function onBLECommandReceived(commandPacket: Uint8Array) {
    await target.handleCommand(commandPacket);
  }

  // When the Touch Trainer fires a ball (you'd get this via BLE from controller):
  function onBallFiredFromTouchTrainer(ballEvent: any) {
    // Simulate ball detection
    target.onBallFired(ballEvent);
    // The target will automatically simulate crossing detection
    // and send crossing status packet via onStatusUpdate callback
  }

  return { target, onBLECommandReceived, onBallFiredFromTouchTrainer };
}

/**
 * Example 4: Complete Game Flow
 */
async function completeGameFlowExample() {
  console.log('\n=== Complete Game Flow Example ===\n');

  // Setup coordinator
  const coordinator = setupGameSimulation();

  // Start game
  console.log('Starting game...');
  await coordinator.startGame();

  // Simulate controller sending exercise download
  console.log('\n--- Controller downloads exercise to Touch Trainer ---');

  // In your peripheral app, when you receive these commands via BLE,
  // you would route them like this:

  // Example exercise download command (you'd receive this via BLE)
  const downloadCommand = new Uint8Array(20);
  downloadCommand[0] = 0x82; // Command SOF
  downloadCommand[1] = '0'.charCodeAt(0);
  downloadCommand[2] = '4'.charCodeAt(0);
  // ... fill rest of command
  downloadCommand[19] = 0xC2; // Command EOF

  await coordinator.routeCommand('TOCA-TT-001', downloadCommand);

  // Simulate receiving step packets
  // await coordinator.routeStepPacket(stepPacket1);
  // await coordinator.routeStepPacket(stepPacket2);
  // etc.

  // Simulate controller starting exercise
  console.log('\n--- Controller starts exercise ---');

  const runCommand = new Uint8Array(20);
  runCommand[0] = 0x82;
  runCommand[1] = '0'.charCodeAt(0);
  runCommand[2] = '4'.charCodeAt(0);
  runCommand[7] = '4'.charCodeAt(0); // Run flag
  runCommand[8] = '0'.charCodeAt(0);
  runCommand[19] = 0xC2;

  await coordinator.routeCommand('TOCA-TT-001', runCommand);

  // The Touch Trainer will now:
  // 1. Fire balls according to exercise steps
  // 2. Send status updates to controller
  // 3. Targets will detect crossings
  // 4. Targets will send crossing notifications

  // Wait a bit for simulation
  await new Promise(resolve => setTimeout(resolve, 5000));

  // Get game stats
  const stats = coordinator.getGameStats();
  console.log('\n--- Game Statistics ---');
  console.log(JSON.stringify(stats, null, 2));

  // Stop game
  console.log('\n--- Stopping game ---');
  await coordinator.stopGame();

  // Cleanup
  coordinator.destroy();
}

/**
 * Example 5: React Native Integration
 *
 * How you'd integrate this in your actual peripheral apps
 */
const ReactNativeIntegrationExample = `
// In your React Native peripheral app (Touch Trainer)

import { TouchTrainerSimulator } from '@toca/ble-com-lib';
import { BleManager } from 'react-native-ble-plx';

const bleManager = new BleManager();
let simulator: TouchTrainerSimulator;

// Initialize when your app starts
async function initializePeripheral() {
  simulator = new TouchTrainerSimulator(
    {
      deviceId: 'TOCA-TT-001',
      serialNumber: '123456',
    },
    {
      onResponseReady: async (response) => {
        // Send response back to controller via BLE
        const base64Data = Buffer.from(response).toString('base64');
        await device.writeCharacteristicWithResponseForService(
          SERVICE_UUID,
          RESPONSE_CHAR_UUID,
          base64Data
        );
      },
      onStatusUpdate: async (status) => {
        // Send status update to controller
        const base64Data = Buffer.from(status).toString('base64');
        await device.writeCharacteristicWithResponseForService(
          SERVICE_UUID,
          STATUS_CHAR_UUID,
          base64Data
        );
      },
      onBallFired: (event) => {
        console.log('Ball fired!', event);
        // Update UI
      },
    }
  );

  // Setup BLE characteristic monitoring
  await setupBLECharacteristics();
}

async function setupBLECharacteristics() {
  // Monitor for incoming commands from controller
  bleManager.monitorCharacteristicForDevice(
    deviceId,
    SERVICE_UUID,
    COMMAND_CHAR_UUID,
    async (error, characteristic) => {
      if (characteristic?.value) {
        const commandData = new Uint8Array(
          Buffer.from(characteristic.value, 'base64')
        );

        // Let simulator handle it
        await simulator.handleCommand(commandData);
      }
    }
  );

  // Monitor for step packets (exercise download)
  bleManager.monitorCharacteristicForDevice(
    deviceId,
    SERVICE_UUID,
    STEP_CHAR_UUID,
    async (error, characteristic) => {
      if (characteristic?.value) {
        const stepData = new Uint8Array(
          Buffer.from(characteristic.value, 'base64')
        );

        await simulator.handleStepPacket(stepData);
      }
    }
  );
}
`;

/**
 * Example 6: Target Peripheral App Integration
 */
const TargetPeripheralExample = `
// In your React Native peripheral app (Target)

import { TargetSimulator } from '@toca/ble-com-lib';
import { BleManager } from 'react-native-ble-plx';

const bleManager = new BleManager();
let simulator: TargetSimulator;

async function initializeTargetPeripheral() {
  simulator = new TargetSimulator(
    {
      deviceId: 'TOCA-TG-001',
      serialNumber: '200001',
    },
    {
      onCrossing: (event) => {
        console.log('Crossing detected!', event);
        // Update UI showing hit
      },
      onStatusUpdate: async (status) => {
        // Send crossing notification to controller
        const base64Data = Buffer.from(status).toString('base64');
        await device.writeCharacteristicWithResponseForService(
          SERVICE_UUID,
          STATUS_CHAR_UUID,
          base64Data
        );
      },
    },
    {
      hitProbability: 0.85,
      autoDetect: true,
    }
  );

  await simulator.startExercise();

  // Listen for ball fired notifications
  // (Controller would broadcast this or send to all targets)
  bleManager.monitorCharacteristicForDevice(
    deviceId,
    SERVICE_UUID,
    BALL_FIRED_CHAR_UUID,
    async (error, characteristic) => {
      if (characteristic?.value) {
        const ballEvent = JSON.parse(
          Buffer.from(characteristic.value, 'base64').toString()
        );

        // Simulate ball detection
        await simulator.onBallFired(ballEvent);
        // Crossing notification will be sent automatically
      }
    }
  );
}
`;

// Run example
if (require.main === module) {
  completeGameFlowExample().catch(console.error);
}

export {
  setupGameSimulation,
  peripheralAppTouchTrainer,
  peripheralAppTarget,
  completeGameFlowExample,
  ReactNativeIntegrationExample,
  TargetPeripheralExample,
};
