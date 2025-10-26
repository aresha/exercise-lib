# TOCA BLE Communication Library

A comprehensive TypeScript library for building and parsing BLE communication packets for Toca Touch Trainer and Target machines.

Based on **Toca BLE Communication Packet Definition Rev 16**.

## Features

- ✅ **Complete Protocol Implementation** - All packet types (Step, Command, Response, Status, Communication Test)
- ✅ **Type-Safe** - Full TypeScript support with detailed type definitions
- ✅ **React Native Ready** - Designed for integration with React Native BLE applications
- ✅ **Easy to Use** - High-level API for common operations
- ✅ **Well Documented** - Comprehensive documentation and examples
- ✅ **Validation** - Built-in packet validation and error handling
- ✅ **🆕 Peripheral Simulation** - Simulate Touch Trainers and Targets for testing (see [PERIPHERAL_SIMULATION_SUMMARY.md](PERIPHERAL_SIMULATION_SUMMARY.md))

## Installation

```bash
npm install @toca/ble-com-lib
```

or

```bash
yarn add @toca/ble-com-lib
```

## Quick Start

### Basic Usage

```typescript
import { TocaBLECommunication, MachineType } from '@toca/ble-com-lib';

// Create a simulator for Touch Trainer
const simulator = new TocaBLECommunication({
  machineType: MachineType.TOUCH_TRAINER,
  serialNumber: '123456',
  machineId: 'TOCA-T2-001',
  firmwareVersion: { major: 1, minor: 4 },
});

// Build a command to request general status
const statusCommand = simulator.buildRequestGeneralStatus();

// Send this packet via BLE to the peripheral...
// statusCommand is a Uint8Array of 20 bytes
```

### Creating and Sending an Exercise

```typescript
import {
  TocaBLECommunication,
  MachineType,
  createStepRecord,
} from '@toca/ble-com-lib';

const simulator = new TocaBLECommunication({
  machineType: MachineType.TOUCH_TRAINER,
});

// Create exercise steps
const steps = [
  createStepRecord({
    stepNumber: 1,
    exerciseNumber: 1,
    tilt: 3,
    pan: 4,
    speed: 3,
    interval: 5,
    ballCount: 10,
  }),
  createStepRecord({
    stepNumber: 2,
    exerciseNumber: 1,
    tilt: 2,
    pan: 5,
    speed: 4,
    interval: 3,
    ballCount: 15,
  }),
];

// Build exercise packets (includes record zero)
const exercisePackets = simulator.buildExercise(1, steps, 1);

// Send download command first
const downloadCommand = simulator.buildExerciseDownloadCommand(1, steps.length);
// sendViaBLE(downloadCommand);

// Then send all exercise packets
exercisePackets.forEach(packet => {
  // sendViaBLE(packet);
});

// Start the exercise
const runCommand = simulator.buildExerciseRunCommand(1);
// sendViaBLE(runCommand);
```

### Parsing Received Packets

```typescript
import { parseResponsePacket, parseStatusPacket } from '@toca/ble-com-lib';

// Parse a response packet received from the T2
const receivedData = new Uint8Array(20); // From BLE
const response = parseResponsePacket(receivedData);

if (response.descriptor === 0x01) {
  // General Status Response
  console.log('Battery Level:', response.batteryLevel + '%');
  console.log('Status Flags:', response.statusFlags.toString(16));

  if (response.dcmDriverTemp) {
    console.log('DCM Temperature:', response.dcmDriverTemp + '°C');
  }
}

// Parse status packets (asynchronous updates from T2)
const statusData = new Uint8Array(20); // From BLE
const status = parseStatusPacket(statusData);

if (status.descriptor === 0x01) {
  // Exercise Run Status
  console.log('Current Step:', status.currentStep);
  console.log('Balls Thrown:', status.totalBallsThrown);
}
```

## API Documentation

### Main Class: `TocaBLECommunication`

#### Constructor

```typescript
new TocaBLECommunication(config: TocaBLEConfig)
```

**Config Options:**
- `machineType`: `MachineType.TOUCH_TRAINER` or `MachineType.TARGET`
- `serialNumber`: String (6 digits, e.g., "123456")
- `machineId`: String (up to 12 characters)
- `firmwareVersion`: `{ major: number, minor: number }`

#### Command Building Methods

**Request General Status**
```typescript
buildRequestGeneralStatus(
  includeTemperatures?: boolean,
  includeFirmware?: boolean
): Uint8Array
```

**Request Position Status**
```typescript
buildRequestPositionStatus(): Uint8Array
```

**Set Position**
```typescript
buildSetPosition(params: {
  verticalPosition: number;      // 0..100
  horizontalPosition: number;    // 0..100
  dcMotorSpeed: number;          // 360..3600
  ballsToLaunch?: number;        // 0..15
  maintainPosition?: boolean;
  pause?: boolean;
}): Uint8Array
```

**Recalibrate**
```typescript
buildRecalibrate(
  vertical?: boolean,
  horizontal?: boolean
): Uint8Array
```

**Exercise Control**
```typescript
buildExerciseDownloadCommand(exerciseNumber: number, totalSteps: number): Uint8Array
buildExerciseRunCommand(exerciseNumber: number): Uint8Array
buildExercisePauseCommand(exerciseNumber: number): Uint8Array
buildExerciseTerminateCommand(exerciseNumber: number, erase?: boolean): Uint8Array
```

**Serial Number & Machine ID**
```typescript
buildSerialNumberReadCommand(): Uint8Array
buildSerialNumberWriteCommand(serialNumber: string): Uint8Array
buildMachineIdReadCommand(): Uint8Array
buildMachineIdWriteCommand(machineId: string): Uint8Array
```

**Exercise Building**
```typescript
buildExercise(
  exerciseNumber: number,
  steps: StepRecord[],
  totalRepeatCount?: number
): Uint8Array[]
```

**Communication Test**
```typescript
buildCommTest(testData?: Uint8Array): Uint8Array
```

### Packet Parsers

```typescript
parseResponsePacket(packet: Uint8Array): GeneralStatusResponse | PositionStatusResponse | ...
parseStatusPacket(packet: Uint8Array): ExerciseRunStatus | ...
parseStepPacket(packet: Uint8Array): StepPacket
parseCommunicationTestPacket(packet: Uint8Array): CommunicationTestPacket
```

### Low-Level Packet Builders

For advanced usage, you can use low-level builders:

```typescript
import {
  buildStepPacket,
  buildRequestGeneralStatusCommand,
  buildSetPositionCommand,
  // ... other builders
} from '@toca/ble-com-lib';
```

## Packet Types

All packets are 20 bytes:
- Byte 0: Start of Frame (SOF) - Control byte
- Bytes 1-18: Data (18 bytes)
- Byte 19: End of Frame (EOF) - Control byte

### Control Bytes

**Start of Frame (SOF):**
- `0x81` - Step Packet
- `0x82` - Command Packet
- `0x83` - Response Packet
- `0x84` - Status Packet
- `0x8F` - Communication Test Packet

**End of Frame (EOF):**
- `0xC1` - Step Packet
- `0xC2` - Command Packet
- `0xC3` - Response Packet
- `0xC4` - Status Packet
- `0xCF` - Communication Test Packet

## Examples

### Example 1: Simple Position Control

```typescript
const simulator = new TocaBLECommunication({
  machineType: MachineType.TOUCH_TRAINER,
});

// Move to position and launch 5 balls
const positionCmd = simulator.buildSetPosition({
  verticalPosition: 50,
  horizontalPosition: 75,
  dcMotorSpeed: 1800,
  ballsToLaunch: 5,
});

// Send via BLE...
```

### Example 2: Create a Multi-Step Exercise

```typescript
const simulator = new TocaBLECommunication({
  machineType: MachineType.TOUCH_TRAINER,
});

// Create 5-step exercise
const steps = simulator.createSimpleExercise(5, 1);

// Customize steps
steps[0].tilt = 2;
steps[0].pan = 3;
steps[1].speed = 5;
steps[2].ballCount = 20;

// Build exercise packets
const packets = simulator.buildExercise(1, steps, 3); // Repeat 3 times

// Send download command
const downloadCmd = simulator.buildExerciseDownloadCommand(1, steps.length);
// sendViaBLE(downloadCmd);

// Send all packets
packets.forEach(packet => {
  // sendViaBLE(packet);
});

// Run the exercise
const runCmd = simulator.buildExerciseRunCommand(1);
// sendViaBLE(runCmd);
```

### Example 3: Parsing Status Updates

```typescript
import {
  parseStatusPacket,
  ExerciseRunStatusFlags,
} from '@toca/ble-com-lib';

// In your BLE data handler
function onBLEData(data: Uint8Array) {
  try {
    const status = parseStatusPacket(data);

    if (status.descriptor === 0x01) {
      // Exercise Run Status
      console.log(`Step ${status.currentStep} of exercise ${status.exerciseIndex}`);
      console.log(`Battery: ${status.batteryLevel}%`);
      console.log(`Balls thrown: ${status.totalBallsThrown}`);

      // Check status flags
      if (status.statusFlags === ExerciseRunStatusFlags.RUNNING_NORMAL) {
        console.log('Exercise running normally');
      } else if (status.statusFlags & ExerciseRunStatusFlags.USER_PAUSED) {
        console.log('Exercise paused by user');
      }
    }
  } catch (error) {
    console.error('Failed to parse status packet:', error);
  }
}
```

## React Native Integration

This library is designed to work with React Native BLE libraries like [react-native-ble-plx](https://github.com/dotintent/react-native-ble-plx).

```typescript
import { TocaBLECommunication, MachineType } from '@toca/ble-com-lib';
import { BleManager } from 'react-native-ble-plx';

const bleManager = new BleManager();
const simulator = new TocaBLECommunication({
  machineType: MachineType.TOUCH_TRAINER,
});

// Connect to device and send command
async function sendCommand() {
  const device = await bleManager.connectToDevice('DEVICE_ID');
  await device.discoverAllServicesAndCharacteristics();

  const command = simulator.buildRequestGeneralStatus();

  await device.writeCharacteristicWithResponseForService(
    'SERVICE_UUID',
    'CHARACTERISTIC_UUID',
    Buffer.from(command).toString('base64')
  );
}

// Monitor for responses
device.monitorCharacteristicForService(
  'SERVICE_UUID',
  'CHARACTERISTIC_UUID',
  (error, characteristic) => {
    if (characteristic?.value) {
      const data = new Uint8Array(Buffer.from(characteristic.value, 'base64'));
      const response = parseResponsePacket(data);
      console.log('Response:', response);
    }
  }
);
```

## Validation Ranges

The library enforces valid ranges for all parameters:

- **Step Number**: 0..127
- **Exercise Number**: 1..127
- **Tilt**: 1..5
- **Pan**: 1..7
- **Speed**: 1..5
- **Interval**: 0..15
- **Ball Count**: 0..63
- **Vertical Position**: 0..100
- **Horizontal Position**: 0..100
- **DC Motor Speed**: 360..3600
- **Battery Level**: 0..100%
- **Temperature**: 15.0..99.9°C

## Error Handling

All packet builders and parsers include validation and will throw errors for invalid inputs:

```typescript
try {
  const step = createStepRecord({
    tilt: 10, // Invalid: must be 1..5
  });
} catch (error) {
  console.error(error.message); // "Value out of valid range..."
}
```

## License

MIT

## Contributing

Contributions are welcome! Please open an issue or submit a pull request.

## Support

For questions or issues, please open an issue on GitHub.

---

Built with ❤️ for Toca Training Systems
