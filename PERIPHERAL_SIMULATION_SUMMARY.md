# Peripheral Simulation Extension - Summary

## What Was Added

The library has been extended with **simulation classes** to help you create peripheral apps that act as Touch Trainers or Targets responding to your controller application.

## Your Use Case

You have:
- **1 Controller App** - The real app that runs exercises (sends commands)
- **5 Peripheral Apps** - Simulated devices (1 Touch Trainer + 4 Targets)

Each peripheral app:
1. Advertises as BLE peripheral (Touch Trainer or Target)
2. Receives commands from controller via BLE
3. Uses this library to parse commands and generate responses
4. Sends responses back to controller via BLE

## New Classes

### 1. `TouchTrainerSimulator`

Use this in your **Touch Trainer peripheral app**.

**What it does:**
- ✅ Parses incoming commands (status requests, position, exercise control)
- ✅ Stores exercise steps when controller downloads exercise
- ✅ Runs exercises automatically (fires balls according to steps)
- ✅ Sends status updates during exercise (step progress, balls thrown)
- ✅ Generates response packets for every command

**Example:**
```typescript
import { TouchTrainerSimulator } from '@toca/ble-com-lib';

const simulator = new TouchTrainerSimulator(
  {
    deviceId: 'TOCA-TT-001',
    serialNumber: '123456',
  },
  {
    // When simulator needs to send response to controller
    onResponseReady: async (response) => {
      await sendViaBLE(response); // Your BLE send function
    },

    // When simulator sends status update
    onStatusUpdate: async (status) => {
      await sendViaBLE(status);
    },

    // When ball is fired
    onBallFired: (event) => {
      console.log('Ball fired!', event);
    },
  }
);

// In your BLE characteristic write handler:
async function onBLEWrite(data) {
  const packet = new Uint8Array(data);

  if (packet[0] === 0x82) {
    // Command from controller
    await simulator.handleCommand(packet);
  } else if (packet[0] === 0x81) {
    // Step packet (exercise download)
    await simulator.handleStepPacket(packet);
  }

  // Simulator automatically calls onResponseReady/onStatusUpdate
  // with appropriate response packets - you just send them!
}
```

### 2. `TargetSimulator`

Use this in your **4 Target peripheral apps**.

**What it does:**
- ✅ Listens for ball fired events
- ✅ Automatically simulates crossing detection with realistic timing
- ✅ Configurable hit probability (80% default)
- ✅ Sends crossing notifications to controller
- ✅ Responds to status requests

**Example:**
```typescript
import { TargetSimulator } from '@toca/ble-com-lib';

const simulator = new TargetSimulator(
  {
    deviceId: 'TOCA-TG-001',
    serialNumber: '200001',
  },
  {
    // When crossing is detected
    onCrossing: (event) => {
      console.log('Crossing!', event.crossingTime + 'ms');
    },

    // When simulator sends crossing notification
    onStatusUpdate: async (status) => {
      await sendViaBLE(status);
    },
  },
  {
    hitProbability: 0.85, // 85% of balls will hit
    minCrossingTime: 500, // 500ms minimum
    maxCrossingTime: 2000, // 2s maximum
    autoDetect: true,
  }
);

// Start listening
await simulator.startExercise();

// When you get notification that Touch Trainer fired a ball
// (You'd receive this via BLE from controller app)
function onBallFiredFromController(ballEvent) {
  simulator.onBallFired(ballEvent);

  // Simulator will:
  // 1. Wait random time (500-2000ms)
  // 2. Decide if hit (85% probability)
  // 3. If hit, call onCrossing and send crossing notification
}
```

### 3. `GameCoordinator` (Optional)

Use this if you want to **test all 5 devices in one app** (for development/debugging).

**What it does:**
- ✅ Manages 1 Touch Trainer + 4 Targets
- ✅ Routes commands to correct device
- ✅ Automatically sends ball events from Touch Trainer to all Targets
- ✅ Collects game statistics

```typescript
import { GameCoordinator } from '@toca/ble-com-lib';

const coordinator = new GameCoordinator({
  touchTrainerConfig: { deviceId: 'TT-001', serialNumber: '123456' },
  targetConfigs: [
    { deviceId: 'TG-001', hitProbability: 0.85 },
    { deviceId: 'TG-002', hitProbability: 0.80 },
    { deviceId: 'TG-003', hitProbability: 0.75 },
    { deviceId: 'TG-004', hitProbability: 0.82 },
  ],
}, {
  onPacketReady: (deviceId, packet) => {
    sendViaBLE(deviceId, packet);
  },
});

// Route command to correct device
await coordinator.routeCommand('TT-001', commandPacket);

// Get stats
const stats = coordinator.getGameStats();
console.log('Balls fired:', stats.ballsFired);
console.log('Crossings:', stats.totalCrossings);
```

## Typical Game Flow

### 1. Setup
```
Controller App starts
  ↓
Connects to 5 peripheral devices via BLE
  ↓
Each peripheral has simulator initialized and ready
```

### 2. Exercise Download
```
Controller → Touch Trainer: Exercise Download Command
  ↓
Touch Trainer Simulator: Receives command
  ↓
Touch Trainer Simulator: Calls onResponseReady(response)
  ↓
Touch Trainer App: Sends response via BLE
  ↓
Controller: Receives confirmation

Controller → Touch Trainer: Step Packet 1
Touch Trainer → Controller: (stored, no response)

Controller → Touch Trainer: Step Packet 2
Touch Trainer → Controller: (stored, no response)

Controller → Touch Trainer: Step Packet 3
Touch Trainer → Controller: Response [Download Complete]
```

### 3. Start Exercise
```
Controller → Touch Trainer: Run Exercise Command
  ↓
Touch Trainer Simulator: Starts exercise execution
  ↓
Touch Trainer Simulator: Fires ball 1 → calls onBallFired
  ↓
Touch Trainer App: Sends status update
  ↓
Controller: Receives ball fired notification
  ↓
Controller: Broadcasts to all targets (optional)
  ↓
Target Simulators: Detect crossing (85% probability)
  ↓
Target Apps: Send crossing notifications
  ↓
Controller: Receives crossing data

(Repeat for all balls in all steps...)
```

### 4. Complete
```
Touch Trainer Simulator: Exercise complete
  ↓
Touch Trainer App: Sends final status
  ↓
Controller: Shows results
```

## Key Benefits

1. **No Manual Response Building** - Simulator generates all responses automatically
2. **Realistic Timing** - Configurable delays and crossing times
3. **Full Protocol Support** - Handles all command types from Rev 16 spec
4. **Event-Driven** - Easy to integrate with your UI
5. **Configurable** - Adjust hit rates, timing, battery, etc.
6. **Type-Safe** - Full TypeScript support

## Integration Steps

### For Each Peripheral App:

1. **Install library**
   ```bash
   npm install @toca/ble-com-lib
   ```

2. **Initialize simulator** (in app startup)
   ```typescript
   import { TouchTrainerSimulator } from '@toca/ble-com-lib';
   // or
   import { TargetSimulator } from '@toca/ble-com-lib';
   ```

3. **Connect simulator to BLE** (route incoming packets)
   ```typescript
   bleManager.onCharacteristicWrite(async (data) => {
     await simulator.handleCommand(new Uint8Array(data));
   });
   ```

4. **Send responses** (implement onResponseReady callback)
   ```typescript
   {
     onResponseReady: async (packet) => {
       await device.writeCharacteristic(SERVICE, CHAR, packet);
     }
   }
   ```

5. **Done!** The simulator handles everything else.

## File Structure

```
src/
├── simulator/
│   ├── PeripheralSimulator.ts       # Base class
│   ├── TouchTrainerSimulator.ts     # Touch Trainer logic
│   ├── TargetSimulator.ts           # Target logic
│   └── GameCoordinator.ts           # Multi-device coordinator
```

## Documentation

- **[SIMULATION_GUIDE.md](SIMULATION_GUIDE.md)** - Detailed simulation guide
- **[examples/gameSimulation.ts](examples/gameSimulation.ts)** - Complete examples
- **[README.md](README.md)** - Full API reference

## Next Steps

1. Read [SIMULATION_GUIDE.md](SIMULATION_GUIDE.md) for detailed usage
2. Check [examples/gameSimulation.ts](examples/gameSimulation.ts) for code examples
3. Integrate into your peripheral apps
4. Test with your controller app
5. Adjust hit probabilities and timing as needed

## Questions?

The simulators handle all the complexity of:
- Packet parsing
- Response generation
- Exercise execution
- State management
- Crossing detection
- Timing

You just need to:
- Pass incoming BLE packets to simulator
- Send outgoing packets when callbacks fire
- Update your UI based on events

That's it! 🎉
