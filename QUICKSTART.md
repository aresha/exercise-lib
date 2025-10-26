# Quick Start Guide

## Installation

```bash
npm install
```

## Build the Library

```bash
npm run build
```

This will compile TypeScript to JavaScript in the `dist/` folder.

## Project Structure

```
TOCA-BLE-Com-Lib/
├── src/
│   ├── constants.ts          # All protocol constants and enums
│   ├── types.ts              # TypeScript type definitions
│   ├── utils.ts              # Utility functions (hex encoding, bit packing, etc.)
│   ├── packets/
│   │   ├── stepPacket.ts     # Step packet builder/parser (0x81)
│   │   ├── commandPacket.ts  # Command packet builders (0x82)
│   │   ├── responsePacket.ts # Response packet parsers (0x83)
│   │   ├── statusPacket.ts   # Status packet parsers (0x84)
│   │   └── commTestPacket.ts # Communication test packet (0x8F)
│   ├── TocaBLECommunication.ts # High-level convenience class
│   └── index.ts              # Main library entry point
├── examples/
│   └── basicUsage.ts         # Comprehensive usage examples
├── package.json
├── tsconfig.json
├── README.md
└── QUICKSTART.md (this file)
```

## Basic Usage in Your React Native App

### 1. Install in your React Native project

```bash
cd your-react-native-app
npm install ../TOCA-BLE-Com-Lib  # Or publish to npm first
```

### 2. Import and use

```typescript
import { TocaBLECommunication, MachineType } from '@toca/ble-com-lib';

const simulator = new TocaBLECommunication({
  machineType: MachineType.TOUCH_TRAINER,
});

// Build a command
const statusCmd = simulator.buildRequestGeneralStatus();

// statusCmd is a Uint8Array[20] ready to send via BLE
```

### 3. Integration with react-native-ble-plx

```bash
npm install react-native-ble-plx
```

```typescript
import { BleManager } from 'react-native-ble-plx';
import { TocaBLECommunication, MachineType, parseResponsePacket } from '@toca/ble-com-lib';

const bleManager = new BleManager();
const simulator = new TocaBLECommunication({
  machineType: MachineType.TOUCH_TRAINER,
});

// Connect to your BLE peripheral
const device = await bleManager.connectToDevice('DEVICE_ID');
await device.discoverAllServicesAndCharacteristics();

// Send a command
const command = simulator.buildRequestGeneralStatus();
await device.writeCharacteristicWithResponseForService(
  'YOUR_SERVICE_UUID',
  'YOUR_CHARACTERISTIC_UUID',
  Buffer.from(command).toString('base64')
);

// Listen for responses
device.monitorCharacteristicForService(
  'YOUR_SERVICE_UUID',
  'YOUR_CHARACTERISTIC_UUID',
  (error, characteristic) => {
    if (characteristic?.value) {
      const data = new Uint8Array(Buffer.from(characteristic.value, 'base64'));
      const response = parseResponsePacket(data);
      console.log('Received:', response);
    }
  }
);
```

## Common Use Cases

### Send a Position Command

```typescript
const positionCmd = simulator.buildSetPosition({
  verticalPosition: 50,
  horizontalPosition: 75,
  dcMotorSpeed: 1800,
  ballsToLaunch: 5,
});

// Send positionCmd via BLE
```

### Create and Download an Exercise

```typescript
import { createStepRecord } from '@toca/ble-com-lib';

// Create steps
const steps = [
  createStepRecord({
    stepNumber: 1,
    exerciseNumber: 1,
    tilt: 3,
    pan: 4,
    speed: 3,
    ballCount: 10,
  }),
  createStepRecord({
    stepNumber: 2,
    exerciseNumber: 1,
    tilt: 2,
    pan: 5,
    speed: 4,
    ballCount: 15,
  }),
];

// Build packets
const packets = simulator.buildExercise(1, steps, 1);

// 1. Send download command
const downloadCmd = simulator.buildExerciseDownloadCommand(1, steps.length);
// await sendViaBLE(downloadCmd);

// 2. Send all exercise packets
for (const packet of packets) {
  // await sendViaBLE(packet);
}

// 3. Run the exercise
const runCmd = simulator.buildExerciseRunCommand(1);
// await sendViaBLE(runCmd);
```

### Parse Incoming Data

```typescript
import { parseResponsePacket, parseStatusPacket } from '@toca/ble-com-lib';

function handleBLEData(data: Uint8Array) {
  // Check SOF to determine packet type
  const sof = data[0];

  if (sof === 0x83) {
    // Response packet
    const response = parseResponsePacket(data);
    console.log('Response:', response);
  } else if (sof === 0x84) {
    // Status packet
    const status = parseStatusPacket(data);
    console.log('Status:', status);
  }
}
```

## Protocol Overview

### Packet Structure

All packets are exactly **20 bytes**:

```
[SOF] [18 data bytes] [EOF]
```

- **SOF** (Start of Frame): Control byte indicating packet type
- **Data**: 18 bytes of payload
- **EOF** (End of Frame): Matching control byte

### Packet Types

| Type | SOF | EOF | Direction | Description |
|------|-----|-----|-----------|-------------|
| Step | 0x81 | 0xC1 | Controller → T2 | Exercise step download |
| Command | 0x82 | 0xC2 | Controller → T2 | Control commands |
| Response | 0x83 | 0xC3 | T2 → Controller | Command responses |
| Status | 0x84 | 0xC4 | T2 → Controller | Asynchronous status updates |
| Comm Test | 0x8F | 0xCF | Bidirectional | Communication testing |

### Command Types

1. **Request General Status** (0x01) - Battery, temperature, firmware
2. **Request Position Status** (0x02) - Current position and speed
3. **Set Position** (0x03) - Move and launch balls
4. **Exercise Control** (0x04) - Download, run, pause, terminate
5. **Serial Number Control** (0x05) - Read/write serial number
6. **String Data Control** (0x06) - Read/write machine ID

## Testing

Run the examples to verify the library works:

```bash
npm run build
node -r ts-node/register examples/basicUsage.ts
```

## Next Steps

1. See [README.md](README.md) for full API documentation
2. Check [examples/basicUsage.ts](examples/basicUsage.ts) for comprehensive examples
3. Review the PDF specification: "Toca BLE Communication Packet Definition Rev 16.pdf"

## Support

For questions or issues, please refer to the main README or open an issue on GitHub.
