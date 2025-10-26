# Exercise Flow Guide - Controller ↔ Peripherals

## Complete Message Flow: From Connection to Exercise Completion

This guide shows **exactly what packets are sent** and **what responses to expect** at each step.

---

## Phase 1: Initial Connection & Discovery

### Step 1: Controller Connects to Devices

```
Controller connects via BLE to:
  - Touch Trainer (TOCA-TT-001)
  - Target 1 (TOCA-TG-001)
  - (Optional: Target 2, 3, 4...)

Status: Connected but not ready
```

### Step 2: Controller Requests General Status

**Controller sends to Touch Trainer:**
```
Command 01 - Request General Status
Packet: [0x82, '0','1', '0','0', '0','1', '0','0',..., 0xC2]
        [SOF,  Descriptor, MachineID, Subtype, ...zeros..., EOF]
```

**Touch Trainer responds:**
```typescript
// Your simulator automatically generates:
Response 01 - General Status
{
  descriptor: 0x01,
  batteryLevel: 100,        // 100%
  statusFlags: 0x00,        // No errors, not running
  dcmDriverTemp: 25.0,      // 25.0°C
  stepperDriverTemp: 28.0,  // 28.0°C
}

// As packet:
[0x83, '0','1', '0','0', '0','1', '0','0', '6','4', ...]
 SOF   Desc   MachID  Subtyp  Flags  Battery%  ...temps...
```

**In your peripheral app:**
```typescript
// When controller sends Command 01
await touchTrainerSim.handleCommand(command01Packet);

// Simulator calls:
onResponseReady(responsePacket) {
  // You send this back to controller:
  await sendViaBLE(responsePacket);
}

// Controller receives: "Battery 100%, Status OK, Ready"
```

**Same for Target:**
```
Controller → Target: Command 01 (Request Status)
Target → Controller: Response 01 (Battery 95%, Status OK, Ready)
```

---

## Phase 2: Exercise Download

### Step 3: Controller Prepares to Download Exercise

**Controller sends to Touch Trainer:**
```
Command 04 - Exercise Control (Download Follows)
Packet: [0x82, '0','4', '0','0', '0','1', '8','0', '0','1', '0','5', ...]
        [SOF,  Desc04, MachID, Subtyp, Flag80, ExIdx1, StepCnt5, EOF]

Flag 0x80 = "Download follows"
Exercise Index = 0x01 (Exercise 1)
Total Steps = 0x05 (5 steps)
```

**Touch Trainer responds:**
```typescript
// Simulator generates:
Response 04 - Exercise Control Status
{
  descriptor: 0x04,
  responseFlags: 0x80,    // Download ready
  exerciseIndex: 0x01,
  totalStepCount: 0x05,
  firstStepRecordError: 0x00,
}

// As packet:
[0x83, '0','4', '0','0', '0','1', '8','0', '0','1', '0','5', '0','0', ...]
```

**In your peripheral app:**
```typescript
// Controller sends exercise download command
await touchTrainerSim.handleCommand(downloadCommand);

// Simulator calls:
onResponseReady(responsePacket) {
  await sendViaBLE(responsePacket);
}

// Controller receives: "Ready to receive exercise steps"
```

### Step 4: Controller Sends Step Packets

**Controller sends Step Packet 1:**
```
Step Packet containing:
  - Record 0 (Exercise metadata)
  - Record 1 (First step)

Packet: [0x81, ...exercise data..., 0xC1]
        [SOF,  Record0 + Record1,  EOF]
```

**Touch Trainer receives, stores, NO immediate response**

```typescript
await touchTrainerSim.handleStepPacket(stepPacket1);
// Stores internally, no response callback
```

**Controller sends Step Packet 2:**
```
Step Packet containing:
  - Record 2
  - Record 3

Packet: [0x81, ...step data..., 0xC1]
```

**Touch Trainer receives, stores, NO immediate response**

**Controller sends Step Packet 3 (final):**
```
Step Packet containing:
  - Record 4
  - Record 5

Packet: [0x81, ...step data..., 0xC1]
```

**Touch Trainer responds after final step:**
```typescript
// After last step packet
await touchTrainerSim.handleStepPacket(finalStepPacket);

// Simulator calls:
onResponseReady(responsePacket) {
  // Response 04 - Download Complete
  {
    responseFlags: 0x80,  // Download successful
    exerciseIndex: 0x01,
    totalStepCount: 0x05,
    firstStepRecordError: 0x00,
  }
  await sendViaBLE(responsePacket);
}

// Controller receives: "Exercise downloaded successfully, 5 steps stored"
```

---

## Phase 3: Starting the Exercise

### Step 5: Controller Sends "Run Exercise" Command

**Controller sends to Touch Trainer:**
```
Command 04 - Exercise Control (Run from Start)
Packet: [0x82, '0','4', '0','0', '0','1', '4','1', '0','1', '0','5', ...]
        [SOF,  Desc04, MachID, Subtyp, Flag41, ExIdx1, StepCnt5, EOF]

Flag 0x41 = "Run from start"
```

**Touch Trainer responds immediately:**
```typescript
await touchTrainerSim.handleCommand(runCommand);

// Simulator calls:
onResponseReady(responsePacket) {
  // Response 04 - Running
  {
    responseFlags: 0x40,  // Running status
    exerciseIndex: 0x01,
  }
  await sendViaBLE(responsePacket);
}

// Then simulator starts exercise execution!
```

**Controller receives:** "Exercise 1 is now running"

### Step 6: Touch Trainer Starts Firing Balls (Automatic)

The simulator automatically executes the exercise based on stored steps.

**Step 1 begins - Ball 1 fires:**
```typescript
// Simulator executes step 1 automatically
// Fires ball according to step parameters

// Simulator calls:
onBallFired({
  timestamp: 1234567890,
  speed: 1800,
  verticalPosition: 60,    // Based on tilt
  horizontalPosition: 56,  // Based on pan
});

// AND sends status update:
onStatusUpdate(statusPacket) {
  // Status 01 - Exercise Running
  {
    descriptor: 0x01,
    batteryLevel: 100,
    statusFlags: 0x00,      // Running normally
    exerciseIndex: 0x01,
    currentStep: 1,         // Step 1
    currentRepeatCycle: 1,
    totalBallsThrown: 1,    // First ball
  }
  await sendViaBLE(statusPacket);
}
```

**In your peripheral app:**
```typescript
const touchTrainerSim = new TouchTrainerSimulator(config, {
  onBallFired: (event) => {
    console.log('🏐 Ball 1 fired!', event);

    // IMPORTANT: Notify controller and all targets
    broadcastBallFiredEvent(event);
  },

  onStatusUpdate: async (statusPacket) => {
    // Send status to controller
    await sendViaBLE(statusPacket);
  },
});
```

**Controller receives:**
```
Status Update from Touch Trainer:
  "Exercise 1, Step 1, Ball 1 fired, Total: 1 ball"
```

---

## Phase 4: Target Detects Crossing

### Step 7: Target Receives Ball Fired Notification

**Option A: Controller broadcasts to targets**
```
Controller receives ball fired from Touch Trainer
  ↓
Controller broadcasts to all targets:
  "Ball fired at timestamp X, speed Y, position Z"
```

**Option B: Direct notification** (if targets subscribe to Touch Trainer)
```
Touch Trainer notifies targets directly via BLE
```

### Step 8: Target Simulates Crossing

**In your Target peripheral app:**
```typescript
const targetSim = new TargetSimulator(config, {
  onCrossing: (event) => {
    console.log('🎯 Ball crossed target!', event);
  },

  onStatusUpdate: async (crossingPacket) => {
    // Send crossing notification to controller
    await sendViaBLE(crossingPacket);
  },
}, {
  hitProbability: 0.85,
  minCrossingTime: 500,
  maxCrossingTime: 2000,
});

// When ball fired notification received
async function onBallFiredNotification(ballEvent) {
  // Let simulator detect crossing
  await targetSim.onBallFired(ballEvent);

  // Simulator waits random time (500-2000ms)
  // Then decides if hit (85% probability)
  // If hit, calls onCrossing and onStatusUpdate
}
```

**Target sends crossing notification:**
```typescript
// After 750ms delay (example), simulator calls:
onStatusUpdate(crossingPacket) {
  // Status 02 - Crossing Detected (custom for targets)
  {
    descriptor: 0x02,
    targetId: 'TG-001',
    crossingTime: 750,      // 750ms after ball fired
    hitLocationX: 45,       // X position (0-100)
    hitLocationY: 67,       // Y position (0-100)
    timestamp: 1234568640,  // When detected
  }

  // As packet:
  [0x84, '0','2', 'T','G', '0','2','E','E', '2','D', '4','3', ...]
   SOF   Desc   TargetID    CrossTime   X-pos   Y-pos  ...

  await sendViaBLE(crossingPacket);
}
```

**Controller receives:**
```
Crossing notification from Target 1:
  "Ball crossed in 750ms at position (45, 67)"
```

---

## Phase 5: Exercise Continues

### Step 9: More Balls Fire

**Step 1 continues - Ball 2 fires:**
```typescript
// Simulator fires ball 2 (automatic)
onBallFired(event2);
onStatusUpdate(status) {
  currentStep: 1,
  totalBallsThrown: 2,  // Now 2 balls
}
```

**Step 1 continues - Ball 3, 4, 5... up to step.ballCount**

After all balls in Step 1:
```typescript
onStatusUpdate(status) {
  currentStep: 1,
  totalBallsThrown: 10,  // All balls fired for step 1
}
```

### Step 10: Move to Next Step

After `step.interval` delay (e.g., 5 seconds), simulator automatically moves to Step 2:

```typescript
// Simulator executes step 2
// Adjusts position based on step 2 tilt/pan
onStatusUpdate(status) {
  currentStep: 2,         // Now on step 2
  totalBallsThrown: 10,   // Still 10 from step 1
}

// Fires balls for step 2
onBallFired(event);
onStatusUpdate(status) {
  currentStep: 2,
  totalBallsThrown: 11,   // First ball of step 2
}
```

**This continues for all 5 steps...**

---

## Phase 6: Exercise Completion

### Step 11: All Steps Complete

After final ball of final step:

```typescript
// Simulator calls:
onStatusUpdate(finalStatus) {
  // Status 01 - Exercise Complete
  {
    descriptor: 0x01,
    statusFlags: 0x01,      // 0x01 = Terminated normally
    exerciseIndex: 0x01,
    currentStep: 5,         // Last step
    currentRepeatCycle: 1,
    totalBallsThrown: 50,   // Total across all steps
  }
  await sendViaBLE(finalStatus);
}

// State changes to READY
onStateChange(PeripheralState.READY);
```

**Controller receives:**
```
Final Status from Touch Trainer:
  "Exercise 1 complete, 5 steps, 50 balls thrown"
```

### Step 12: Controller Requests Final Status

**Controller sends:**
```
Command 01 - Request General Status
```

**Touch Trainer responds:**
```typescript
onResponseReady(response) {
  {
    batteryLevel: 95,       // Slightly drained
    statusFlags: 0x00,      // Not running (back to idle)
  }
  await sendViaBLE(response);
}
```

**Controller receives:** "Exercise complete, battery 95%, ready for next"

---

## Summary: What Gets Sent Back

### Touch Trainer Peripheral App Sends:

1. **Response 01** - General status (battery, temps, flags) ← After Command 01
2. **Response 02** - Position status ← After Command 02
3. **Response 03** - Position status after movement ← After Command 03
4. **Response 04** - Exercise control status ← After Command 04
5. **Status 01** - Exercise run status (step, balls thrown) ← During exercise (automatic)

### Target Peripheral App Sends:

1. **Response 01** - General status ← After Command 01
2. **Status 02** - Crossing notification ← When ball crosses (automatic)

---

## Code Example: Complete Flow

```typescript
// ========================================
// TOUCH TRAINER PERIPHERAL APP
// ========================================

import { TouchTrainerSimulator } from '@toca/ble-com-lib';

const touchTrainerSim = new TouchTrainerSimulator(
  { deviceId: 'TOCA-TT-001', serialNumber: '123456' },
  {
    onResponseReady: async (packet) => {
      console.log('📤 Sending response to controller');
      await sendViaBLE(packet);
    },

    onStatusUpdate: async (packet) => {
      console.log('📊 Sending status update to controller');
      await sendViaBLE(packet);
    },

    onBallFired: (event) => {
      console.log('🏐 Ball fired!', event);

      // Notify controller and all targets
      broadcastBallFired(event);
    },

    onStateChange: (state) => {
      console.log('State:', state);
    },
  }
);

// BLE Characteristic Write Handler
async function onBLEWrite(data: Buffer) {
  const packet = new Uint8Array(data);
  const sof = packet[0];

  if (sof === 0x82) {
    // Command packet from controller
    await touchTrainerSim.handleCommand(packet);
    // Simulator calls onResponseReady with appropriate response
  } else if (sof === 0x81) {
    // Step packet (exercise download)
    await touchTrainerSim.handleStepPacket(packet);
    // No immediate response until last packet
  }
}

// ========================================
// TARGET PERIPHERAL APP
// ========================================

import { TargetSimulator } from '@toca/ble-com-lib';

const targetSim = new TargetSimulator(
  { deviceId: 'TOCA-TG-001', serialNumber: '200001' },
  {
    onResponseReady: async (packet) => {
      await sendViaBLE(packet);
    },

    onStatusUpdate: async (packet) => {
      console.log('🎯 Sending crossing notification');
      await sendViaBLE(packet);
    },

    onCrossing: (event) => {
      console.log('Hit detected!', event);
    },
  },
  { hitProbability: 0.85 }
);

await targetSim.startExercise();

// When controller notifies of ball fired
async function onBallFiredBroadcast(ballEvent) {
  await targetSim.onBallFired(ballEvent);
  // Simulator automatically detects crossing and sends notification
}
```

---

## Key Takeaways

1. **You don't build packets manually** - Simulator does it
2. **You just send what callbacks give you** - `onResponseReady`, `onStatusUpdate`
3. **Controller initiates everything** - Commands trigger responses
4. **Exercise runs automatically** - After "Run" command, simulator executes steps
5. **Targets react automatically** - When ball fired, simulator detects crossing

**Your job:** Route incoming packets to simulator, send outgoing packets from callbacks. That's it! 🎉
