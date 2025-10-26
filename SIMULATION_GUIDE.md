# Peripheral Simulation Guide

This guide explains how to use the simulator classes to create peripheral apps that act as Touch Trainers or Targets.

## Overview

The library provides simulation classes that handle:
- **Parsing incoming commands** from your controller app
- **Generating appropriate responses** (status, position, crossing notifications)
- **Simulating realistic game behavior** (ball firing, crossing detection, timing)
- **Managing exercise state** (running, paused, completed)

## Architecture

```
Controller App (Real)
        │
        ├─── BLE ───> Peripheral App #1 (Touch Trainer Simulator)
        │                 └── TouchTrainerSimulator class
        │
        ├─── BLE ───> Peripheral App #2 (Target Simulator)
        │                 └── TargetSimulator class
        │
        ├─── BLE ───> Peripheral App #3 (Target Simulator)
        │                 └── TargetSimulator class
        │
        ├─── BLE ───> Peripheral App #4 (Target Simulator)
        │                 └── TargetSimulator class
        │
        └─── BLE ───> Peripheral App #5 (Target Simulator)
                          └── TargetSimulator class
```

## Classes

### 1. TouchTrainerSimulator

Simulates a Touch Trainer that:
- Receives commands (status requests, position control, exercise control)
- Receives and stores exercise step packets
- Executes exercises by firing balls according to steps
- Sends status updates during exercise execution
- Sends responses to all commands

### 2. TargetSimulator

Simulates a Target that:
- Listens for ball fired events
- Automatically detects crossings with configurable hit probability
- Sends crossing notifications with timing and location data
- Responds to status requests

### 3. GameCoordinator

Coordinates multiple simulators (1 Touch Trainer + up to 4 Targets):
- Routes commands to appropriate devices
- Broadcasts ball fired events to all targets
- Collects game statistics
- Manages overall game state

## Usage in Peripheral Apps

### Option 1: Individual Simulator (Recommended for separate apps)

Each of your 5 peripheral apps runs independently and uses either `TouchTrainerSimulator` or `TargetSimulator`.

#### Touch Trainer Peripheral App

```typescript
import { TouchTrainerSimulator } from '@toca/ble-com-lib';
import { BleManager } from 'react-native-ble-plx';

const bleManager = new BleManager();

// Initialize simulator
const simulator = new TouchTrainerSimulator(
  {
    deviceId: 'TOCA-TT-001',
    serialNumber: '123456',
    batteryLevel: 100,
    responseDelay: 50, // ms
  },
  {
    // Called when simulator wants to send a response
    onResponseReady: async (response: Uint8Array) => {
      await sendViaBLE(response);
    },

    // Called when simulator wants to send a status update
    onStatusUpdate: async (status: Uint8Array) => {
      await sendViaBLE(status);
    },

    // Called when a ball is fired
    onBallFired: (event) => {
      console.log('Ball fired:', event);
      // Update UI, notify controller app
    },

    // Called when state changes
    onStateChange: (state) => {
      console.log('State:', state);
    },

    // Called on errors
    onError: (error) => {
      console.error('Error:', error);
    },
  }
);

// When your BLE peripheral receives a command from controller
async function onBLECharacteristicWrite(data: Buffer) {
  const commandPacket = new Uint8Array(data);

  // Check if it's a command or step packet
  const sof = commandPacket[0];

  if (sof === 0x82) {
    // Command packet
    await simulator.handleCommand(commandPacket);
  } else if (sof === 0x81) {
    // Step packet (exercise download)
    await simulator.handleStepPacket(commandPacket);
  }

  // Simulator will automatically call onResponseReady or onStatusUpdate
  // with the appropriate response packets
}

// Helper to send via BLE
async function sendViaBLE(packet: Uint8Array) {
  const base64Data = Buffer.from(packet).toString('base64');

  await device.writeCharacteristicWithResponseForService(
    SERVICE_UUID,
    RESPONSE_CHAR_UUID,
    base64Data
  );
}
```

#### Target Peripheral App

```typescript
import { TargetSimulator } from '@toca/ble-com-lib';

const simulator = new TargetSimulator(
  {
    deviceId: 'TOCA-TG-001',
    serialNumber: '200001',
    batteryLevel: 95,
  },
  {
    onCrossing: (event) => {
      console.log('Crossing detected!', event);
      // Update UI showing hit
    },

    onStatusUpdate: async (status) => {
      // Send crossing notification to controller
      await sendViaBLE(status);
    },

    onResponseReady: async (response) => {
      await sendViaBLE(response);
    },
  },
  {
    hitProbability: 0.85, // 85% of balls will hit
    minCrossingTime: 500, // Min 500ms to cross
    maxCrossingTime: 2000, // Max 2s to cross
    autoDetect: true, // Automatically detect when balls fired
  }
);

// Start listening for balls
await simulator.startExercise();

// When your BLE receives a command
async function onBLECharacteristicWrite(data: Buffer) {
  const packet = new Uint8Array(data);

  if (packet[0] === 0x82) {
    // Command packet (status request, etc.)
    await simulator.handleCommand(packet);
  }
}

// When controller broadcasts that Touch Trainer fired a ball
// (You'd receive this via BLE notification or broadcast)
async function onBallFiredNotification(ballEvent: any) {
  // Simulate ball detection
  await simulator.onBallFired(ballEvent);

  // Simulator will automatically:
  // 1. Wait random time (500-2000ms)
  // 2. Decide if ball hits (85% probability)
  // 3. If hit, call onCrossing and onStatusUpdate
}
```

### Option 2: GameCoordinator (For testing all devices together)

Use this if you want to run all 5 simulators in one app for testing.

```typescript
import { GameCoordinator } from '@toca/ble-com-lib';

const coordinator = new GameCoordinator(
  {
    touchTrainerConfig: {
      deviceId: 'TOCA-TT-001',
      serialNumber: '123456',
      batteryLevel: 100,
    },
    targetConfigs: [
      { deviceId: 'TOCA-TG-001', serialNumber: '200001', hitProbability: 0.85 },
      { deviceId: 'TOCA-TG-002', serialNumber: '200002', hitProbability: 0.80 },
      { deviceId: 'TOCA-TG-003', serialNumber: '200003', hitProbability: 0.75 },
      { deviceId: 'TOCA-TG-004', serialNumber: '200004', hitProbability: 0.82 },
    ],
  },
  {
    onBallFired: (event, touchTrainer) => {
      console.log('Ball fired from Touch Trainer');
    },
    onCrossing: (event, target) => {
      console.log(`Target ${target.getDeviceId()} detected crossing`);
    },
    onPacketReady: (deviceId, packet) => {
      // Send packet from deviceId via BLE
      sendViaBLE(deviceId, packet);
    },
  }
);

// Route incoming commands to correct device
async function onBLECharacteristicWrite(deviceId: string, data: Buffer) {
  const packet = new Uint8Array(data);
  await coordinator.routeCommand(deviceId, packet);
}

// Get game statistics
const stats = coordinator.getGameStats();
console.log('Balls fired:', stats.ballsFired);
console.log('Total crossings:', stats.totalCrossings);
```

## Complete Flow Example

### 1. Controller App Starts Exercise

```
Controller → Touch Trainer: Exercise Download Command (0x82)
Touch Trainer → Controller: Response [Download Ready] (0x83)

Controller → Touch Trainer: Step Packet 1 (0x81)
Touch Trainer → Controller: (no response yet)

Controller → Touch Trainer: Step Packet 2 (0x81)
Touch Trainer → Controller: (no response yet)

Controller → Touch Trainer: Step Packet 3 (0x81)
Touch Trainer → Controller: Response [Download Complete] (0x83)

Controller → Touch Trainer: Run Exercise Command (0x82)
Touch Trainer → Controller: Response [Running] (0x83)
```

### 2. Exercise Runs - Balls Are Fired

```
Touch Trainer → Controller: Status [Step 1, Ball 1 fired] (0x84)
Touch Trainer → Controller: Status [Step 1, Ball 2 fired] (0x84)
Touch Trainer → Controller: Status [Step 1, Ball 3 fired] (0x84)

(Targets automatically detect crossings when balls fired)

Target 1 → Controller: Status [Crossing detected, 750ms] (0x84)
Target 3 → Controller: Status [Crossing detected, 920ms] (0x84)
Target 2 → Controller: Status [Crossing detected, 1100ms] (0x84)

Touch Trainer → Controller: Status [Step 2, Ball 1 fired] (0x84)
...
```

### 3. Exercise Completes

```
Touch Trainer → Controller: Status [Exercise Complete] (0x84)

Controller → Touch Trainer: Request General Status (0x82)
Touch Trainer → Controller: Response [Status, Battery, etc.] (0x83)
```

## Event Flow Diagram

```
Controller App
     │
     │ (sends command)
     ▼
Touch Trainer Simulator
     │ (receives command)
     │ (processes)
     │ (generates response)
     ▼
onResponseReady callback
     │
     ▼
Send via BLE → Controller App
     │
     │
     │ (exercise running)
     ▼
onBallFired callback
     │
     ├─────────────────────────────┐
     │                             │
     ▼                             ▼
Target 1 Simulator          Target 2 Simulator
     │                             │
     │ (auto detects)              │ (auto detects)
     ▼                             ▼
onCrossing callback         onCrossing callback
     │                             │
     ▼                             ▼
onStatusUpdate callback     onStatusUpdate callback
     │                             │
     ▼                             ▼
Send via BLE → Controller   Send via BLE → Controller
```

## Customization

### Adjust Hit Probability

```typescript
const target = new TargetSimulator(
  config,
  handlers,
  {
    hitProbability: 0.95, // 95% hit rate (easier)
    // or
    hitProbability: 0.60, // 60% hit rate (harder)
  }
);
```

### Adjust Crossing Time Range

```typescript
const target = new TargetSimulator(
  config,
  handlers,
  {
    minCrossingTime: 300, // Faster reactions
    maxCrossingTime: 1500,
  }
);
```

### Manual Crossing Trigger

```typescript
// Disable auto-detect
const target = new TargetSimulator(
  config,
  handlers,
  { autoDetect: false }
);

// Manually trigger when you want
await target.triggerCrossing(
  ballEvent,
  750, // crossing time in ms
  { x: 45, y: 62 } // hit location
);
```

### Simulate Low Battery

```typescript
simulator.setBatteryLevel(15); // 15% battery

// Status responses will now include low battery warning
```

## Testing

```typescript
// Create simulators
const tt = new TouchTrainerSimulator(config, handlers);
const tg = new TargetSimulator(config, handlers);

// Test command handling
await tt.handleCommand(commandPacket);

// Test exercise
await tt.handleStepPacket(stepPacket1);
await tt.handleStepPacket(stepPacket2);
await tt.startExercise();

// Test crossing detection
await tg.startExercise();
await tg.onBallFired({
  timestamp: Date.now(),
  speed: 1800,
  verticalPosition: 50,
  horizontalPosition: 50,
});

// Check crossing history
const crossings = tg.getCrossingHistory();
console.log('Detected crossings:', crossings.length);
```

## Tips

1. **Use separate apps** - Each peripheral app should run its own simulator
2. **Handle all packets** - Make sure to route both command (0x82) and step (0x81) packets
3. **Send all responses** - Always send responses generated by `onResponseReady` and `onStatusUpdate`
4. **Monitor battery** - Use `setBatteryLevel()` to simulate battery drain
5. **Test error cases** - Test with invalid commands, low battery, etc.
6. **Adjust timing** - Use `responseDelay` to simulate realistic BLE latency

## See Also

- [examples/gameSimulation.ts](examples/gameSimulation.ts) - Complete examples
- [README.md](README.md) - Full API documentation
- [QUICKSTART.md](QUICKSTART.md) - Quick start guide
