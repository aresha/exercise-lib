/**
 * TOCA BLE Communication Library - Basic Usage Examples
 */

import {
  TocaBLECommunication,
  MachineType,
  createStepRecord,
  parseResponsePacket,
  parseStatusPacket,
  ExerciseRunStatusFlags,
  GeneralStatusFlags,
} from '../src/index';

// ============================================================================
// Example 1: Initialize Simulator
// ============================================================================

const touchTrainerSimulator = new TocaBLECommunication({
  machineType: MachineType.TOUCH_TRAINER,
  serialNumber: '123456',
  machineId: 'TOCA-T2-001',
  firmwareVersion: { major: 1, minor: 4 },
});

const targetSimulator = new TocaBLECommunication({
  machineType: MachineType.TARGET,
  serialNumber: '789012',
  machineId: 'TOCA-TG-002',
});

// ============================================================================
// Example 2: Request Status
// ============================================================================

function requestGeneralStatus() {
  // Request status with temperatures
  const statusCmd = touchTrainerSimulator.buildRequestGeneralStatus(true, false);
  console.log('Status Command (hex):', Array.from(statusCmd).map(b => b.toString(16).padStart(2, '0')).join(' '));

  // Send via BLE:
  // await bleDevice.writeCharacteristic(SERVICE_UUID, CHAR_UUID, statusCmd);
}

function requestPositionStatus() {
  const posCmd = touchTrainerSimulator.buildRequestPositionStatus();
  console.log('Position Command:', Array.from(posCmd));

  // Send via BLE...
}

// ============================================================================
// Example 3: Set Position and Launch Balls
// ============================================================================

function setPositionAndLaunch() {
  const positionCmd = touchTrainerSimulator.buildSetPosition({
    verticalPosition: 50,      // 0-100 (50%)
    horizontalPosition: 75,    // 0-100 (75%)
    dcMotorSpeed: 1800,        // 360-3600 RPM
    ballsToLaunch: 5,          // Launch 5 balls
  });

  console.log('Set Position Command:', Array.from(positionCmd));
  // Send via BLE...
}

function pausePosition() {
  const pauseCmd = touchTrainerSimulator.buildSetPosition({
    verticalPosition: 0,
    horizontalPosition: 0,
    dcMotorSpeed: 0,
    pause: true,
  });

  // Send via BLE...
}

function maintainPosition() {
  const maintainCmd = touchTrainerSimulator.buildSetPosition({
    verticalPosition: 50,
    horizontalPosition: 50,
    dcMotorSpeed: 1500,
    maintainPosition: true,
    ballsToLaunch: 3,
  });

  // Send via BLE...
}

// ============================================================================
// Example 4: Create and Download Exercise
// ============================================================================

function createAndDownloadExercise() {
  // Create exercise steps
  const steps = [
    createStepRecord({
      stepNumber: 1,
      exerciseNumber: 1,
      tilt: 3,                 // 1-5
      pan: 4,                  // 1-7
      speed: 3,                // 1-5
      interval: 5,             // 0-15 (delay between balls)
      ballCount: 10,           // 0-63
      randomizeBallCount: false,
      selectiveRepeatCount: 0,
      selectiveRepeatStepIndex: 0,
      randomizeEnable: {
        tilt: false,
        pan: false,
        speed: false,
      },
      randomizeLevel: {
        ballCount: 0,
        tilt: 0,
        pan: 0,
        speed: 0,
      },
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
    createStepRecord({
      stepNumber: 3,
      exerciseNumber: 1,
      tilt: 4,
      pan: 6,
      speed: 5,
      interval: 2,
      ballCount: 20,
      randomizeBallCount: true,  // Randomize ball launch intervals
      randomizeEnable: {
        tilt: true,              // Randomize tilt
        pan: true,               // Randomize pan
        speed: false,
      },
    }),
  ];

  // Build exercise packets (includes record zero)
  const exercisePackets = touchTrainerSimulator.buildExercise(
    1,    // Exercise number
    steps,
    3     // Repeat 3 times
  );

  console.log(`Created ${exercisePackets.length} exercise packets`);

  // Step 1: Send download command
  const downloadCmd = touchTrainerSimulator.buildExerciseDownloadCommand(1, steps.length);
  console.log('Download Command:', Array.from(downloadCmd));
  // await bleDevice.writeCharacteristic(SERVICE_UUID, CHAR_UUID, downloadCmd);

  // Step 2: Send all exercise packets
  exercisePackets.forEach((packet, index) => {
    console.log(`Exercise Packet ${index + 1}:`, Array.from(packet));
    // await bleDevice.writeCharacteristic(SERVICE_UUID, CHAR_UUID, packet);
  });

  // Step 3: Start the exercise
  const runCmd = touchTrainerSimulator.buildExerciseRunCommand(1);
  console.log('Run Command:', Array.from(runCmd));
  // await bleDevice.writeCharacteristic(SERVICE_UUID, CHAR_UUID, runCmd);
}

// ============================================================================
// Example 5: Create Simple Exercise
// ============================================================================

function createSimpleExercise() {
  // Create a simple 5-step exercise with default parameters
  const steps = touchTrainerSimulator.createSimpleExercise(5, 1);

  // Customize specific steps
  steps[0].ballCount = 5;
  steps[1].speed = 5;
  steps[2].tilt = 1;
  steps[3].pan = 7;
  steps[4].interval = 10;

  const packets = touchTrainerSimulator.buildExercise(1, steps, 1);

  return packets;
}

// ============================================================================
// Example 6: Exercise Control
// ============================================================================

function controlExercise() {
  // Pause exercise
  const pauseCmd = touchTrainerSimulator.buildExercisePauseCommand(1);
  // await bleDevice.writeCharacteristic(SERVICE_UUID, CHAR_UUID, pauseCmd);

  // Resume exercise (run command with exercise that's already loaded)
  const resumeCmd = touchTrainerSimulator.buildExerciseRunCommand(1);
  // await bleDevice.writeCharacteristic(SERVICE_UUID, CHAR_UUID, resumeCmd);

  // Terminate exercise
  const terminateCmd = touchTrainerSimulator.buildExerciseTerminateCommand(1, false);
  // await bleDevice.writeCharacteristic(SERVICE_UUID, CHAR_UUID, terminateCmd);

  // Terminate and erase exercise
  const eraseCmd = touchTrainerSimulator.buildExerciseTerminateCommand(1, true);
  // await bleDevice.writeCharacteristic(SERVICE_UUID, CHAR_UUID, eraseCmd);
}

// ============================================================================
// Example 7: Serial Number and Machine ID
// ============================================================================

function manageDeviceInfo() {
  // Read serial number
  const readSNCmd = touchTrainerSimulator.buildSerialNumberReadCommand();
  // await bleDevice.writeCharacteristic(SERVICE_UUID, CHAR_UUID, readSNCmd);

  // Write serial number
  const writeSNCmd = touchTrainerSimulator.buildSerialNumberWriteCommand('654321');
  // await bleDevice.writeCharacteristic(SERVICE_UUID, CHAR_UUID, writeSNCmd);

  // Read machine ID
  const readIDCmd = touchTrainerSimulator.buildMachineIdReadCommand();
  // await bleDevice.writeCharacteristic(SERVICE_UUID, CHAR_UUID, readIDCmd);

  // Write machine ID
  const writeIDCmd = touchTrainerSimulator.buildMachineIdWriteCommand('MY-TRAINER-1');
  // await bleDevice.writeCharacteristic(SERVICE_UUID, CHAR_UUID, writeIDCmd);
}

// ============================================================================
// Example 8: Parse Response Packets
// ============================================================================

function handleResponsePacket(receivedData: Uint8Array) {
  try {
    const response = parseResponsePacket(receivedData);

    switch (response.descriptor) {
      case 0x01:
        // General Status Response
        console.log('=== General Status ===');
        console.log('Battery Level:', response.batteryLevel + '%');

        // Check status flags
        if (response.statusFlags & GeneralStatusFlags.GLOBAL_FAULT) {
          console.log('⚠️ Global Fault Detected!');
        }
        if (response.statusFlags & GeneralStatusFlags.TEMPERATURE_FAULT) {
          console.log('🔥 Temperature Fault!');
        }
        if (response.statusFlags & GeneralStatusFlags.BATTERY_LOW) {
          console.log('🔋 Low Battery Warning');
        }
        if (response.statusFlags & GeneralStatusFlags.CHARGING) {
          console.log('🔌 Charging...');
        }
        if (response.statusFlags & GeneralStatusFlags.EXERCISE_RUNNING) {
          console.log('▶️ Exercise Running');
        }

        if (response.dcmDriverTemp) {
          console.log('DCM Driver Temp:', response.dcmDriverTemp + '°C');
        }
        if (response.stepperDriverTemp) {
          console.log('Stepper Driver Temp:', response.stepperDriverTemp + '°C');
        }
        if (response.firmwareMajor !== undefined) {
          console.log(`Firmware: v${response.firmwareMajor}.${response.firmwareMinor}`);
        }
        break;

      case 0x02:
      case 0x03:
        // Position Status Response
        console.log('=== Position Status ===');
        console.log('Vertical:', response.verticalPosition);
        console.log('Horizontal:', response.horizontalPosition);
        console.log('Motor Speed:', response.dcMotorSpeed + ' RPM');

        if (response.positionStatus !== 0x0000) {
          console.log('⚠️ Position Error:', response.positionStatus.toString(16));
        }
        break;

      case 0x04:
        // Exercise Control Status
        console.log('=== Exercise Status ===');
        console.log('Exercise Index:', response.exerciseIndex);
        console.log('Total Steps:', response.totalStepCount);

        if (response.responseFlags === 0x80) {
          console.log('✅ Exercise download successful');
        } else if (response.responseFlags === 0x88) {
          console.log('❌ Exercise download error at step:', response.firstStepRecordError);
        }
        break;

      case 0x05:
        // Serial Number Status
        console.log('Serial Number:', response.serialNumber);
        break;

      case 0x06:
        // Machine ID Status
        console.log('Machine ID:', response.idString);
        break;
    }
  } catch (error) {
    console.error('Failed to parse response packet:', error);
  }
}

// ============================================================================
// Example 9: Parse Status Packets (Asynchronous Updates)
// ============================================================================

function handleStatusPacket(receivedData: Uint8Array) {
  try {
    const status = parseStatusPacket(receivedData);

    if (status.descriptor === 0x01) {
      // Exercise Run Status
      console.log('=== Exercise Run Status ===');
      console.log(`Exercise ${status.exerciseIndex}, Step ${status.currentStep}`);
      console.log(`Repeat Cycle: ${status.currentRepeatCycle}`);
      console.log(`Balls Thrown: ${status.totalBallsThrown}`);
      console.log(`Battery: ${status.batteryLevel}%`);

      // Check status flags
      if (status.statusFlags === ExerciseRunStatusFlags.RUNNING_NORMAL) {
        console.log('✅ Running normally');
      } else if (status.statusFlags & ExerciseRunStatusFlags.OVERHEAT_PAUSED) {
        console.log('🔥 Paused due to overheat');
      } else if (status.statusFlags & ExerciseRunStatusFlags.MOTOR_ERROR_PAUSED) {
        console.log('⚙️ Paused due to motor error');
      } else if (status.statusFlags & ExerciseRunStatusFlags.LOW_BATTERY_PAUSED) {
        console.log('🔋 Paused due to low battery');
      } else if (status.statusFlags & ExerciseRunStatusFlags.BALL_JAM_PAUSED) {
        console.log('🏐 Paused due to ball jam');
      } else if (status.statusFlags & ExerciseRunStatusFlags.USER_PAUSED) {
        console.log('⏸️ Paused by user');
      } else if (status.statusFlags & ExerciseRunStatusFlags.TERMINATED_NORMALLY) {
        console.log('✅ Exercise completed');
      } else if (status.statusFlags & ExerciseRunStatusFlags.TERMINATED_BY_COMMAND) {
        console.log('🛑 Terminated by command');
      }
    }
  } catch (error) {
    console.error('Failed to parse status packet:', error);
  }
}

// ============================================================================
// Example 10: Communication Test
// ============================================================================

function testCommunication() {
  // Build a communication test packet with random data
  const testPacket = touchTrainerSimulator.buildCommTest();
  console.log('Test Packet:', Array.from(testPacket));

  // Or with specific test data
  const customTestData = new Uint8Array(18);
  for (let i = 0; i < 18; i++) {
    customTestData[i] = i * 7;  // Must be 0..127
  }
  const customTestPacket = touchTrainerSimulator.buildCommTest(customTestData);
  console.log('Custom Test Packet:', Array.from(customTestPacket));

  // Send via BLE...
  // Expect to receive the same packet back
}

// ============================================================================
// Example 11: Recalibration
// ============================================================================

function recalibrateSteppers() {
  // Recalibrate both vertical and horizontal
  const calibrateBothCmd = touchTrainerSimulator.buildRecalibrate(true, true);
  // await bleDevice.writeCharacteristic(SERVICE_UUID, CHAR_UUID, calibrateBothCmd);

  // Recalibrate only vertical
  const calibrateVerticalCmd = touchTrainerSimulator.buildRecalibrate(true, false);
  // await bleDevice.writeCharacteristic(SERVICE_UUID, CHAR_UUID, calibrateVerticalCmd);

  // Recalibrate only horizontal
  const calibrateHorizontalCmd = touchTrainerSimulator.buildRecalibrate(false, true);
  // await bleDevice.writeCharacteristic(SERVICE_UUID, CHAR_UUID, calibrateHorizontalCmd);
}

// ============================================================================
// Export examples for testing
// ============================================================================

export {
  requestGeneralStatus,
  requestPositionStatus,
  setPositionAndLaunch,
  createAndDownloadExercise,
  createSimpleExercise,
  controlExercise,
  manageDeviceInfo,
  handleResponsePacket,
  handleStatusPacket,
  testCommunication,
  recalibrateSteppers,
};
