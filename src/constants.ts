/**
 * TOCA BLE Communication Library - Constants
 * Based on: Toca BLE Communication Packet Definition Rev 16
 */

/**
 * All packets are fixed length of 20 bytes
 */
export const PACKET_LENGTH = 20;

/**
 * Data bytes in each packet (excluding SOF and EOF)
 */
export const DATA_BYTES_LENGTH = 18;

/**
 * Control Bytes - Start of Frame (SOF)
 * MSB is set (1), second MSB is cleared (0)
 */
export enum ControlByteSOF {
  STEP = 0x81,           // Step packet
  COMMAND = 0x82,        // Command packet (Controller to T2)
  RESPONSE = 0x83,       // Response packet (T2 to Controller)
  STATUS = 0x84,         // Status packet (T2 to Controller)
  COMM_TEST = 0x8F,      // Communication test packet
}

/**
 * Control Bytes - End of Frame (EOF)
 * MSB is set (1), second MSB is set (1)
 */
export enum ControlByteEOF {
  STEP = 0xC1,           // Step packet
  COMMAND = 0xC2,        // Command packet
  RESPONSE = 0xC3,       // Response packet
  STATUS = 0xC4,         // Status packet
  COMM_TEST = 0xCF,      // Communication test packet
}

/**
 * Command Descriptors (offset 1,2 in Command packets)
 */
export enum CommandDescriptor {
  REQUEST_GENERAL_STATUS = 0x01,
  REQUEST_POSITION_STATUS = 0x02,
  SET_POSITION = 0x03,
  EXERCISE_CONTROL = 0x04,
  SERIAL_NUMBER_CONTROL = 0x05,
  STRING_DATA_CONTROL = 0x06,
}

/**
 * Command 01 - Request General Status - Subtypes
 */
export enum GeneralStatusSubtype {
  STANDARD = 0x01,           // General status with temperatures
  WITH_FIRMWARE = 0x02,      // General status with firmware version
  SHUTDOWN = 0x7F,           // Special case: power off T2
}

/**
 * Command 03 - Set Position Instructions
 */
export enum PositionInstruction {
  MAINTAIN_POSITION = 0x80,  // m=8, Maintain current position
  PAUSE = 0x40,              // m=4, Pause motors and ball launch
  SET_NEW_POSITION = 0x90,   // m=9, Set new position
  RECALIBRATE = 0xF0,        // m=F, Recalibrate stepper
}

/**
 * Command 03 - Recalibrate options
 */
export enum RecalibrateOption {
  VERTICAL = 0x01,
  HORIZONTAL = 0x02,
  BOTH = 0x03,
}

/**
 * Command 04 - Exercise Control Flags
 */
export enum ExerciseControlFlags {
  DOWNLOAD_FOLLOWS = 0x80,        // Exercise download follows
  RUN_FROM_START = 0x41,          // Run exercise from start
  RUN_READY = 0x40,               // Ready to run
  PAUSE = 0x21,                   // Pause exercise
  CONTINUE = 0x20,                // Continue from pause
  TERMINATE = 0x11,               // Stop exercise
  TERMINATE_READY = 0x10,         // Terminate and ready
  TERMINATE_ERASE = 0x1F,         // Terminate and erase exercise
  ERASE_ALL = 0xFF,               // Erase all exercises
}

/**
 * Command 05 - Serial Number Direction
 */
export enum SerialNumberDirection {
  READ = 0x01,
  WRITE = 0x02,
}

/**
 * Command 06 - String Type/Direction
 */
export enum StringTypeDirection {
  READ_MACHINE_ID = 0x81,
  WRITE_MACHINE_ID = 0x82,
}

/**
 * Response 04 - Exercise Control Status Flags
 */
export enum ExerciseResponseFlags {
  DOWNLOAD_RECEIVED = 0x80,        // Download received, no errors
  DOWNLOAD_ERROR = 0x88,           // Download error(s)
  DOWNLOAD_TIMEOUT = 0x98,         // Communication timeout
  MEMORY_FULL = 0x8F,              // Exercise memory full
  RUNNING = 0x40,                  // Exercise running
  READY = 0x00,                    // Ready
  PAUSED = 0x20,                   // Exercise paused
  CONTINUE_RUN = 0x00,             // Continue run
  TERMINATED = 0x10,               // Exercise terminated
  NOT_RESIDENT = 0x1F,             // Invalid exercise index
  MEMORY_CLEARED = 0xFF,           // No exercise resident
}

/**
 * General Status Flags (Response 01, Status 01)
 */
export enum GeneralStatusFlags {
  GLOBAL_FAULT = 0x80,             // Global fault status
  TEMPERATURE_FAULT = 0x40,        // Temperature fault (overheat)
  TEMPERATURE_WARNING = 0x20,      // Temperature warning
  BATTERY_LOW = 0x10,              // Low battery warning
  CHARGING = 0x08,                 // Charging status
  CHARGER_CONNECTED = 0x04,        // Charger connected
  EXERCISE_RUNNING = 0x02,         // Exercise running or paused
  EXERCISE_PAUSED = 0x01,          // Exercise paused
}

/**
 * Status Report 01 - Exercise Run Status Flags
 */
export enum ExerciseRunStatusFlags {
  RUNNING_NORMAL = 0x00,           // Running normally
  OVERHEAT_PAUSED = 0x80,          // Overheat, paused
  MOTOR_ERROR_PAUSED = 0x40,       // Motor error, paused
  LOW_BATTERY_PAUSED = 0x20,       // Low battery, paused
  TERMINATED_BY_COMMAND = 0x10,    // Terminated by stop command
  BALL_JAM_PAUSED = 0x04,          // Ball jam error, paused
  USER_PAUSED = 0x02,              // User paused
  TERMINATED_NORMALLY = 0x01,      // Terminated normally at end
}

/**
 * Position Status Flags
 */
export enum PositionStatusFlags {
  GOOD_STATUS = 0x0000,
  VERTICAL_POSITION_ERROR = 0x8000,
  HORIZONTAL_POSITION_ERROR = 0x4000,
  DC_MOTOR_LEFT_SPEED_ERROR = 0x2000,
  DC_MOTOR_RIGHT_SPEED_ERROR = 0x1000,
  BALL_JAM_ERROR = 0x0800,
}

/**
 * Valid ranges for exercise parameters
 */
export const VALID_RANGES = {
  STEP_NUMBER: { min: 0, max: 127 },
  EXERCISE_NUMBER: { min: 1, max: 127 },
  TILT: { min: 1, max: 5 },
  PAN: { min: 1, max: 7 },
  SPEED: { min: 1, max: 5 },
  INTERVAL: { min: 0, max: 15 },
  BALL_COUNT: { min: 0, max: 63 },
  VERTICAL_POSITION: { min: 0, max: 100 },
  HORIZONTAL_POSITION: { min: 0, max: 100 },
  DC_MOTOR_SPEED: { min: 360, max: 3600 },
  BATTERY_LEVEL: { min: 0, max: 100 },
  TEMPERATURE: { min: 15.0, max: 99.9 },
} as const;

/**
 * Hex ASCII characters for Command/Response/Status packets
 */
export const HEX_CHARS = '0123456789ABCDEF';

/**
 * Maximum value for 7-bit data byte (MSB must be 0)
 */
export const MAX_7BIT_VALUE = 0x7F; // 127

/**
 * MSB mask for control byte detection
 */
export const MSB_MASK = 0x80;

/**
 * Machine types supported by this library
 */
export enum MachineType {
  TOUCH_TRAINER = 'touch_trainer',
  TARGET = 'target',
}
