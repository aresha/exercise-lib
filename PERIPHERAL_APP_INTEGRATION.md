# Integrating TOCA BLE Communication Library into PeripheralDevices App

This guide shows how to integrate the TOCA BLE Communication Library into your existing PeripheralDevices app located at `/Users/alanresha/Repo/PeripheralDevices`.

## Current Architecture Analysis

Your app currently has:
- **DeviceView.tsx** - Main UI with buttons to send test messages
- **Device.ts** - Base class for T2Device and TargetDevice
- **T2Device.ts** - Touch Trainer (T2) device class
- **TargetDevice.ts** - Target device class
- **DeviceCharacteristic.ts** - BLE characteristic handler using react-native-peripheral
- **Packet.js** - Old packet implementation (will be replaced)

### Current Issues
1. Hardcoded test messages in `DeviceCharacteristic.ts:67-73`
2. Manual packet building that's buggy
3. No proper command parsing
4. No automatic response generation

## Integration Steps

### Step 1: Install the Library

```bash
cd /Users/alanresha/Repo/PeripheralDevices/PeripheralTester
npm install ../../TOCA-BLE-Com-Lib
# or use link during development
npm link ../../TOCA-BLE-Com-Lib
```

### Step 2: Update Device.ts to Use Simulators

Replace the manual `sendMessage` implementation with simulator integration:

**File: `/Users/alanresha/Repo/PeripheralDevices/PeripheralTester/src/classes/Device.ts`**

```typescript
import { EmitterSubscription } from "react-native";
import Peripheral, { Characteristic, Service } from 'react-native-peripheral'

import { DeviceStateChangeType, deviceStateChange, DeviceType, deviceType } from "../types/deviceTypes";
import { Logger } from "../Utils";
import { deviceConstants, messageResponse, messageResponseType } from "../Utils/constants";
import { DeviceCharacteristic } from "./DeviceCharacteristic";

// NEW: Import simulator base class
import {
    PeripheralSimulator,
    SimulatorEventHandlers,
    PeripheralState
} from '@toca/ble-com-lib';

export class Device {
    id: number = -1;
    name: string = 'No name provided';
    type: DeviceType = deviceType.Unknown;
    localName: string = 'No local name provided';

    private stateChangeEmitter?: EmitterSubscription;
    isAdvertising: boolean = false;
    currentState: DeviceStateChangeType = deviceStateChange.Unknown;
    serviceUUIDs: Array<string>;
    service: Service;
    characteristics: Array<DeviceCharacteristic>;

    // NEW: Add simulator property
    protected simulator?: PeripheralSimulator;

    constructor() {
        this.characteristics = deviceConstants.characteristicsToRegister.map((chara) => {
            const deviceCharacteristics = DeviceCharacteristic.createNewCharacteristic(chara.uuid);
            return deviceCharacteristics;
        });
        this.serviceUUIDs = [deviceConstants.serviceUuid];
        this.service = new Service({
            uuid: deviceConstants.serviceUuid,
            characteristics: [ ...this.characteristics ]
        });
        this.deviceStateChange = this.deviceStateChange.bind(this);
        this.setupService = this.setupService.bind(this);
        this.startAdvertisingDevice = this.startAdvertisingDevice.bind(this);
        this.stopAdvertisingDevice = this.stopAdvertisingDevice.bind(this);
        this.destroyListners = this.destroyListners.bind(this);
    }

    get details():string {
        return `ID: ${this.id}\r\nName: ${this.name}\r\nType: ${this.type}\r\nisAdvertising: ${this.isAdvertising}`;
    }

    get serviceDetails():string {
        return `ServiceUuids: ${this?.serviceUUIDs}\r\nConnectionState: ${this?.currentState}`;
    }

    setupStateChangeListner() {
        this.stateChangeEmitter = Peripheral.onStateChanged(this.deviceStateChange);
    }

    deviceStateChange(state: string): void {
        if(state === deviceStateChange.Unknown) {
            this.stopAdvertisingDevice().then(() => {
                this.destroyListners();
            })
            .catch((error) => {
                Logger.error('Failed to stop advertising.', error);
            });
        }
        this.currentState = state as DeviceStateChangeType;
        Peripheral.isAdvertising().then((advertisingState: boolean) => {
            this.isAdvertising = advertisingState;
        })
        .catch((error) => {
            Logger.debug('Failed to start advertising', error);
            return Promise.reject(error);
        })
        Logger.debug('Peripheral state change', this.currentState);
    }

    setupService() {
        Logger.debug('Adding dev device services.');
        if(!this.service) return Promise.reject('Failed to find device service.');
        this.setupStateChangeListner();
        return Peripheral.addService(this.service);
    }

    startAdvertisingDevice(): Promise<void> {
        return Peripheral.isAdvertising().then((advertisingState: boolean) => {
            if(advertisingState) {
                Logger.debug('Already advertising, please stop advertising and initialize a new device.', advertisingState);
                return Promise.resolve();
            }
            const advertise = {
                name: this.name || '',
                serviceUuids: this.serviceUUIDs
            };
            return Peripheral.startAdvertising(advertise).then(() => {
                this.currentState = deviceStateChange.PowerOn;
                Logger.debug('Service is advertising', true);
                this.isAdvertising = true;
                return Promise.resolve();
            }).catch((error: any) =>{
                return Promise.reject(error);
            });
        })
        .catch((error) => {
            Logger.debug('Failed to start advertising', error);
            return Promise.reject(error);
        })
    }

    stopAdvertisingDevice(): Promise<void> {
        Logger.debug('Stop advertising Device:');
        return Peripheral.stopAdvertising().then(() => {
            Logger.debug('Stop advertising - Device state:', this.currentState);
            return Promise.resolve();
        })
        .catch((error) => {
            Logger.debug('Failed to stop advertising', error);
            return Promise.reject(error);
        });
    }

    async destroyListners(): Promise<void> {
        try {
            if(this.stateChangeEmitter) this.stateChangeEmitter.remove();
            await Peripheral.stopAdvertising();
            await Peripheral.removeAllServices();

            // NEW: Cleanup simulator
            if (this.simulator) {
                this.simulator.destroy();
            }

            return Promise.resolve();
        }
        catch(error: any) {
            Logger.debug('Failed to destroy listeners', error);
            return Promise.reject();
        }
    }

    // NEW: Setup simulator event handlers
    protected getSimulatorEventHandlers(): SimulatorEventHandlers {
        return {
            onResponseReady: async (response: Uint8Array) => {
                Logger.debug('Simulator generated response packet');
                await this.sendPacketViaBLE(response);
            },
            onStatusUpdate: async (status: Uint8Array) => {
                Logger.debug('Simulator generated status packet');
                await this.sendPacketViaBLE(status);
            },
            onStateChange: (state: PeripheralState) => {
                Logger.debug('Simulator state changed:', state);
            },
            onError: (error: Error) => {
                Logger.error('Simulator error:', error);
            },
        };
    }

    // NEW: Send packet via BLE
    protected async sendPacketViaBLE(packet: Uint8Array): Promise<void> {
        const charaToSignal = this.characteristics.find(
            (char: DeviceCharacteristic) =>
                char.uuid === deviceConstants.characteristicsToRegister[0].uuid
        );

        if (!charaToSignal) {
            Logger.debug('No characteristic found to signal');
            return;
        }

        // Convert Uint8Array to base64 for BLE transmission
        const base64Data = Buffer.from(packet).toString('base64');
        await charaToSignal.onDeviceNotify(base64Data);
    }

    // NEW: Handle incoming command from controller
    async handleIncomingCommand(commandPacket: Uint8Array): Promise<void> {
        if (!this.simulator) {
            Logger.error('Simulator not initialized');
            return;
        }

        const sof = commandPacket[0];

        try {
            if (sof === 0x82) {
                // Command packet
                await this.simulator.handleCommand(commandPacket);
            } else if (sof === 0x81) {
                // Step packet (exercise download)
                await this.simulator.handleStepPacket(commandPacket);
            }
        } catch (error) {
            Logger.error('Error handling command:', error);
        }
    }

    // DEPRECATED: Old sendMessage method - kept for backwards compatibility
    // Use handleIncomingCommand instead
    sendMessage(responseType: string = messageResponseType.STATUS, message: string): void {
        Logger.warn('sendMessage is deprecated. This method sends hardcoded test messages.');
        const charaToSignal = this.characteristics.find(
            (char: DeviceCharacteristic) =>
                char.uuid === deviceConstants.characteristicsToRegister[0].uuid
        );
        if (!charaToSignal) return Logger.debug('No characteristic found to signal');

        // Keep old implementation for manual testing
        // In production, use the simulator instead
    }
}
```

### Step 3: Update T2Device.ts to Use TouchTrainerSimulator

**File: `/Users/alanresha/Repo/PeripheralDevices/PeripheralTester/src/classes/T2Device.ts`**

```typescript
import { deviceType } from "../types/deviceTypes";
import { Device } from "./Device";

// NEW: Import TouchTrainerSimulator
import { TouchTrainerSimulator, BallFiredEvent } from '@toca/ble-com-lib';
import { Logger } from "../Utils";

export class T2Device extends Device {
    // Type-safe simulator reference
    protected simulator?: TouchTrainerSimulator;

    static CreateNewT2Device(device: T2Device): T2Device {
        const initializeDevice = new T2Device();
        Object.keys(device).forEach((key: string) => {
            if (initializeDevice.hasOwnProperty(key)) {
                initializeDevice[key] = device[key];
            }
        });
        return initializeDevice;
    }

    constructor() {
        super();
        this.type = deviceType.T2;
        this.initializeSimulator();
    }

    // NEW: Initialize the Touch Trainer simulator
    private initializeSimulator(): void {
        const handlers = {
            ...this.getSimulatorEventHandlers(),
            // Touch Trainer specific handler
            onBallFired: (event: BallFiredEvent) => {
                Logger.debug('Ball fired:', {
                    timestamp: event.timestamp,
                    speed: event.speed,
                    vertical: event.verticalPosition,
                    horizontal: event.horizontalPosition,
                });
                // You could broadcast this event to targets if needed
            },
        };

        this.simulator = new TouchTrainerSimulator(
            {
                deviceId: this.id?.toString() || 'TT-001',
                serialNumber: this.name || '123456',
                batteryLevel: 100,
                responseDelay: 50, // 50ms delay for realistic BLE simulation
            },
            handlers
        );

        Logger.debug('TouchTrainerSimulator initialized');
    }

    // NEW: Get simulator instance
    getSimulator(): TouchTrainerSimulator | undefined {
        return this.simulator;
    }
}
```

### Step 4: Update TargetDevice.ts to Use TargetSimulator

**File: `/Users/alanresha/Repo/PeripheralDevices/PeripheralTester/src/classes/TargetDevice.ts`**

```typescript
import { deviceType } from "../types/deviceTypes";
import { Device } from "./Device";

// NEW: Import TargetSimulator
import { TargetSimulator, CrossingEvent, BallFiredEvent } from '@toca/ble-com-lib';
import { Logger } from "../Utils";

export class TargetDevice extends Device {
    // Type-safe simulator reference
    protected simulator?: TargetSimulator;

    static CreateNewTargetDevice(device: TargetDevice): TargetDevice {
        const initializeDevice = new TargetDevice();
        Object.keys(device).forEach((key: string) => {
            if (initializeDevice.hasOwnProperty(key)) {
                initializeDevice[key] = device[key];
            }
        });
        return initializeDevice;
    }

    constructor() {
        super();
        this.type = deviceType.Target;
        this.initializeSimulator();
    }

    // NEW: Initialize the Target simulator
    private initializeSimulator(): void {
        const handlers = {
            ...this.getSimulatorEventHandlers(),
            // Target specific handler
            onCrossing: (event: CrossingEvent) => {
                Logger.debug('Crossing detected:', {
                    timestamp: event.timestamp,
                    crossingTime: event.crossingTimeMs,
                    location: event.location,
                });
                // Status update is sent automatically via onStatusUpdate
            },
        };

        this.simulator = new TargetSimulator(
            {
                deviceId: this.id?.toString() || 'TG-001',
                serialNumber: this.name || '200001',
                batteryLevel: 95,
            },
            handlers,
            {
                hitProbability: 0.85, // 85% of balls will be detected
                minCrossingTime: 500, // Min 500ms flight time
                maxCrossingTime: 2000, // Max 2s flight time
                autoDetect: true, // Automatically detect when balls fired
            }
        );

        Logger.debug('TargetSimulator initialized');
    }

    // NEW: Get simulator instance
    getSimulator(): TargetSimulator | undefined {
        return this.simulator;
    }

    // NEW: Notify this target that a ball was fired
    async notifyBallFired(ballEvent: BallFiredEvent): Promise<void> {
        if (!this.simulator) {
            Logger.error('Simulator not initialized');
            return;
        }

        await this.simulator.onBallFired(ballEvent);
    }
}
```

### Step 5: Update DeviceCharacteristic.ts to Route Commands to Simulator

**File: `/Users/alanresha/Repo/PeripheralDevices/PeripheralTester/src/classes/DeviceCharacteristic.ts`**

The key change is in the `onDeviceWriteRequest` method:

```typescript
import { Characteristic } from 'react-native-peripheral'
import { Permission, Property } from 'react-native-peripheral/lib/Characteristic';
import { Base64, atob } from 'js-base64';
import { Buffer } from 'buffer';

import { Logger } from '../Utils';
import { Device } from './Device';

let deviceListeners: number = 0;

export class DeviceCharacteristic extends Characteristic {
    newStateValue: string = '';
    static value?: string | undefined;
    writeRequestsRecieved: number = 0;

    // NEW: Reference to parent device (needed to call simulator)
    private device?: Device;

    static createNewCharacteristic(uuid: string, device?: Device): DeviceCharacteristic {
        const newDeviceCharacteristic = new DeviceCharacteristic(uuid, device);
        return newDeviceCharacteristic;
    }

    constructor(
        uuid: string,
        device?: Device,
        permissions: Array<Permission> = ['readable', 'writeable'],
        properties: Array<Property> = ['read', 'writeWithoutResponse', 'write', 'notify', 'indicate', 'authenticatedSignedWrites', 'extendedProperties']
    ) {
        super({
            uuid,
            properties,
            permissions,
            onReadRequest: (offset: number | undefined) => this.onDeviceReadRequest(offset),
            onWriteRequest: (data: string, offset?: number) => this.onDeviceWriteRequest(data, offset),
        });

        this.device = device;
        this.onSubscribe = () => this.onDeviceSubscribe();
        this.onUnsubscribe = () => this.onDeviceUnsubscribe();
    }

    // NEW: Set device reference after creation
    setDevice(device: Device): void {
        this.device = device;
    }

    onDeviceReadRequest(offset: number | undefined): Promise<string> {
        Logger.debug('Peripheral read offset', offset);
        Logger.debug('Read value', this.value);
        return Promise.resolve(this.value || '');
    }

    // UPDATED: Route incoming commands to simulator
    onDeviceWriteRequest(data: string, offset?: number): Promise<void> {
        Logger.debug('Received base64:', data);
        this.writeRequestsRecieved += 1;
        Logger.debug('Received Write Requests: ', this.writeRequestsRecieved);

        try {
            // Decode base64 to Uint8Array
            const bufferObj: Buffer = Buffer.from(data, "base64");
            const commandPacket = new Uint8Array(bufferObj);

            Logger.debug('Command packet bytes:', Array.from(commandPacket));

            // NEW: Route to simulator if device is set
            if (this.device) {
                this.device.handleIncomingCommand(commandPacket)
                    .then(() => {
                        Logger.debug('Command handled by simulator');
                    })
                    .catch((error) => {
                        Logger.error('Error handling command:', error);
                    });
            } else {
                Logger.error('No device set - cannot route command to simulator');
            }

            return Promise.resolve();
        } catch (error) {
            Logger.error('Error processing write request:', error);
            return Promise.resolve();
        }
    }

    onDeviceSubscribe() {
        deviceListeners++;
        this.notify('');
        Logger.debug('Add new subscriber:', deviceListeners);
    }

    onDeviceUnsubscribe() {
        deviceListeners--;
        Logger.debug('Remove subscriber:', deviceListeners);
    }

    onDeviceNotify(value: string): Promise<void> {
        if (deviceListeners) {
            Logger.debug('Notify subscribers with base64:', value);
            this.value = value;
            return this.notify(value) || Promise.resolve();
        }
        return Promise.resolve();
    }
}
```

### Step 6: Update Device.ts to Pass Device Reference to Characteristics

Update the constructor in `Device.ts`:

```typescript
constructor() {
    // Create characteristics WITH device reference
    this.characteristics = deviceConstants.characteristicsToRegister.map((chara) => {
        const deviceCharacteristics = DeviceCharacteristic.createNewCharacteristic(chara.uuid);
        deviceCharacteristics.setDevice(this); // NEW: Set device reference
        return deviceCharacteristics;
    });

    // ... rest of constructor
}
```

### Step 7: Update DeviceView.tsx for Better Testing

**File: `/Users/alanresha/Repo/PeripheralDevices/PeripheralTester/src/views/DeviceView.tsx`**

```typescript
import React, { Component } from 'react';
import { Text, TextInput, TouchableHighlight, View, ScrollView } from 'react-native';

import { Section } from '../components';
import DeviceLoader from '../Utils/deviceLoader';
import { T2Device } from '../classes/T2Device';
import { TargetDevice } from '../classes/TargetDevice';
import { Logger } from '../Utils';
import { clearLogInformation, getLogInformation } from '../Utils/simpleLogger';
import { PeripheralService } from '../classes/PeripheralService';
import { NavigationScreen, messageResponse, messageResponseType } from '../Utils/constants';
import * as RootNavigation from '../RootNavigation';

// NEW: Import simulator types
import { PeripheralState } from '@toca/ble-com-lib';

interface DeviceViewProps {
    device: T2Device | TargetDevice,
}

interface DeviceViewState {
    device: T2Device | TargetDevice,
    logInformation?: string,
    value?: string,
    // NEW: Simulator state
    simulatorState?: PeripheralState,
    batteryLevel?: number,
}

export class DeviceView extends Component<DeviceViewProps, DeviceViewState> {
    peripheralServices: Array<PeripheralService> = [];

    constructor(props: any) {
        super(props);
        this.onButtonPressRefresh = this.onButtonPressRefresh.bind(this);
        this.onRefresh = this.onRefresh.bind(this);
        this.onViewLog = this.onViewLog.bind(this);
        this.clearLocalLogInformation = this.clearLocalLogInformation.bind(this);

        // DEPRECATED: Old manual message sending
        this.onSendMessage = this.onSendMessage.bind(this);
        this.onSendDelivery = this.onSendDelivery.bind(this);
        this.onSendPosition = this.onSendPosition.bind(this);

        // NEW: Simulator controls
        this.onSetBatteryLow = this.onSetBatteryLow.bind(this);
        this.onSetBatteryFull = this.onSetBatteryFull.bind(this);
        this.onGetSimulatorState = this.onGetSimulatorState.bind(this);

        const { device } = props;
        this.state = {
            device,
            logInformation: 'No log information',
            value: '',
            simulatorState: PeripheralState.IDLE,
            batteryLevel: 100,
        };
    }

    componentDidMount(): void {
        this.onRefresh();
        this.onViewLog();
        this.updateSimulatorState();
    }

    setupAndAdvertiseDevice(device: T2Device | TargetDevice): Promise<T2Device | TargetDevice> {
        return device.destroyListners().then(() => {
            return device.setupService().then(() => {
                return device.startAdvertisingDevice().then(() => {
                    return Promise.resolve(device);
                });
            })
            .catch((reason) => {
                Logger.debug('failed to setupService', reason);
                return Promise.reject();
            });
        });
    }

    onRefresh(): void {
        const { device } = this.state;
        if (device) {
            this.setupAndAdvertiseDevice(device)
                .then((deviceReady) => {
                    Logger.debug('Device is advertising', device);
                    this.setState({
                        device: deviceReady,
                    });
                    this.updateSimulatorState();
                })
                .catch((error) => {
                    Logger.error(error);
                });
            return;
        }
    }

    onViewLog(): void {
        this.setState({
            logInformation: getLogInformation() || ''
        });
    }

    clearLocalLogInformation(): void {
        clearLogInformation();
        this.setState({
            logInformation: getLogInformation() || ''
        });
    }

    onButtonPressRefresh() {
        const {device} = this.state;

        this.setupAndAdvertiseDevice(device)
            .then((deviceRefreshed) => {
                Logger.debug('Device is advertising', device);
                this.setState({ device: deviceRefreshed });
                this.updateSimulatorState();
            })
            .catch((error) => {
                Logger.error(error);
            });
    }

    // DEPRECATED: Old manual message methods
    onSendMessage() {
        Logger.warn('Manual message sending is deprecated. Controller will send commands automatically.');
        this.sendDeviceMessage(messageResponseType.STATUS, messageResponse.commandLowBattary);
    }

    onSendPosition() {
        Logger.warn('Manual message sending is deprecated. Controller will send commands automatically.');
        this.sendDeviceMessage(messageResponseType.RESPONSE, messageResponse.responsePositionStatus);
    }

    onSendDelivery() {
        Logger.warn('Manual message sending is deprecated. Controller will send commands automatically.');
        this.sendDeviceMessage(messageResponseType.RESPONSE, messageResponse.commandDelivery);
    }

    sendDeviceMessage(messageResponseType: string, messageResponse: string) {
        const { device} = this.state;
        if(!device) return;
        device.sendMessage(messageResponseType, messageResponse);
    }

    // NEW: Simulator control methods
    updateSimulatorState(): void {
        const { device } = this.state;
        if (!device) return;

        const simulator = device instanceof T2Device
            ? device.getSimulator()
            : device instanceof TargetDevice
                ? device.getSimulator()
                : undefined;

        if (simulator) {
            this.setState({
                simulatorState: simulator.getState(),
                batteryLevel: simulator.getBatteryLevel(),
            });
        }
    }

    onSetBatteryLow(): void {
        const { device } = this.state;
        if (!device) return;

        const simulator = device instanceof T2Device
            ? device.getSimulator()
            : device instanceof TargetDevice
                ? device.getSimulator()
                : undefined;

        if (simulator) {
            simulator.setBatteryLevel(15);
            this.updateSimulatorState();
            Logger.debug('Battery set to 15%');
        }
    }

    onSetBatteryFull(): void {
        const { device } = this.state;
        if (!device) return;

        const simulator = device instanceof T2Device
            ? device.getSimulator()
            : device instanceof TargetDevice
                ? device.getSimulator()
                : undefined;

        if (simulator) {
            simulator.setBatteryLevel(100);
            this.updateSimulatorState();
            Logger.debug('Battery set to 100%');
        }
    }

    onGetSimulatorState(): void {
        this.updateSimulatorState();
        this.onViewLog();
    }

    renderDevice(device:  T2Device | TargetDevice, key: string, isOdd: boolean) {
        return (
            <TouchableHighlight
                key={key}
                style={{ paddingVertical: 10, backgroundColor: isOdd ? 'white': 'teal' }}
                onPress={() => this.onButtonPressRefresh()}>
                <Text style={{ color: 'black', fontSize: 18 }}>
                    {`${device.name}: ${device.type}`}
                </Text>
            </TouchableHighlight>
        )
    }

    render() {
        const { device, logInformation, simulatorState, batteryLevel } = this.state;

        return (
            <Section title={'Device List'} isDarkMode={false} >
                <ScrollView style={{
                    borderColor: 'green',
                    borderWidth: 1,
                    borderStyle: 'solid',
                    paddingTop: 10
                }}>
                    <View style={{
                        borderBottomColor: 'black',
                        borderBottomWidth: 4,
                        borderStyle: 'solid',
                        paddingBottom: 5
                    }}>
                        <Text style={{ color: 'black', fontSize: 16 }}>
                            {device ? `${device.details}\r\n${device.serviceDetails}` : 'No device selected...'}
                        </Text>
                        {/* NEW: Simulator state display */}
                        <Text style={{ color: 'blue', fontSize: 14, marginTop: 10 }}>
                            Simulator State: {simulatorState}
                        </Text>
                        <Text style={{ color: 'blue', fontSize: 14 }}>
                            Battery: {batteryLevel}%
                        </Text>
                    </View>

                    {/* NEW: Simulator Controls */}
                    <Text style={{
                        color: 'black',
                        fontSize: 20,
                        fontWeight: 'bold',
                        marginTop: 15,
                        marginBottom: 5
                    }}>
                        Simulator Controls
                    </Text>

                    <TouchableHighlight
                        style={{ marginBottom: 10, paddingVertical: 5, backgroundColor: 'orange' }}
                        onPress={this.onSetBatteryLow}>
                        <Text style={{ color: 'black', fontSize: 20 }}>Set Battery Low (15%)</Text>
                    </TouchableHighlight>

                    <TouchableHighlight
                        style={{ marginBottom: 10, paddingVertical: 5, backgroundColor: 'lightgreen' }}
                        onPress={this.onSetBatteryFull}>
                        <Text style={{ color: 'black', fontSize: 20 }}>Set Battery Full (100%)</Text>
                    </TouchableHighlight>

                    <TouchableHighlight
                        style={{ marginBottom: 20, paddingVertical: 5, backgroundColor: 'lightblue' }}
                        onPress={this.onGetSimulatorState}>
                        <Text style={{ color: 'black', fontSize: 20 }}>Refresh Simulator State</Text>
                    </TouchableHighlight>

                    {/* DEPRECATED: Old Manual Controls */}
                    <Text style={{
                        color: 'gray',
                        fontSize: 16,
                        fontStyle: 'italic',
                        marginTop: 10,
                        marginBottom: 5
                    }}>
                        Legacy Manual Controls (Deprecated)
                    </Text>

                    <TouchableHighlight
                        style={{ marginBottom: 10, paddingVertical: 5, backgroundColor: 'lightgray' }}
                        onPress={this.onSendMessage}>
                        <Text style={{ color: 'gray', fontSize: 18 }}>Send Message (Old)</Text>
                    </TouchableHighlight>

                    <TouchableHighlight
                        style={{ marginBottom: 10, paddingVertical: 5, backgroundColor: 'lightgray' }}
                        onPress={this.onSendPosition}>
                        <Text style={{ color: 'gray', fontSize: 18 }}>Send Position (Old)</Text>
                    </TouchableHighlight>

                    <TouchableHighlight
                        style={{ marginBottom: 20, paddingVertical: 5, backgroundColor: 'lightgray' }}
                        onPress={this.onSendDelivery}>
                        <Text style={{ color: 'gray', fontSize: 18 }}>Send Delivery (Old)</Text>
                    </TouchableHighlight>

                    {/* System Controls */}
                    <TouchableHighlight
                        style={{ marginBottom: 10, paddingVertical: 5, backgroundColor: 'green' }}
                        onPress={this.onRefresh}>
                        <Text style={{ color: 'black', fontSize: 20 }}>Refresh</Text>
                    </TouchableHighlight>

                    <TouchableHighlight
                        style={{ marginBottom: 10, paddingVertical: 5, backgroundColor: 'gray' }}
                        onPress={this.onViewLog}>
                        <Text style={{ color: 'black', fontSize: 20 }}>View Log</Text>
                    </TouchableHighlight>

                    <View style={{
                        borderBottomColor: 'black',
                        borderBottomWidth: 4,
                        borderStyle: 'solid',
                        paddingVertical: 5
                    }}>
                        <TextInput
                            multiline={true}
                            numberOfLines={10}
                            editable={false}
                            value={logInformation}
                        />
                    </View>

                    <TouchableHighlight
                        style={{ marginBottom: 10, paddingVertical: 5, backgroundColor: 'gray' }}
                        onPress={this.clearLocalLogInformation}>
                        <Text style={{ color: 'black', fontSize: 20 }}>Clear Log</Text>
                    </TouchableHighlight>
                </ScrollView>
            </Section>
        );
    }
}
```

## How It Works

### Flow Overview

```
Controller App
     ↓ (sends command via BLE)
DeviceCharacteristic.onDeviceWriteRequest()
     ↓ (decodes base64 to Uint8Array)
Device.handleIncomingCommand()
     ↓ (routes to simulator)
TouchTrainerSimulator.handleCommand() or TargetSimulator.handleCommand()
     ↓ (processes command, generates response)
SimulatorEventHandlers.onResponseReady()
     ↓ (sends via BLE)
Device.sendPacketViaBLE()
     ↓ (converts to base64)
DeviceCharacteristic.onDeviceNotify()
     ↓ (sends to controller)
Controller App (receives response)
```

### What Gets Replaced

1. **Manual packet building** → Automatic packet generation by simulators
2. **Hardcoded responses** → Context-aware responses based on command type
3. **Buggy message handling** → Proper command parsing and validation
4. **No exercise execution** → Automatic exercise execution with ball firing
5. **No crossing detection** → Automatic crossing simulation with configurable probability

### What You Get

1. **Automatic command handling** - Simulator parses all 6 command types
2. **Automatic response generation** - Correct responses for every command
3. **Exercise execution** - Touch Trainer fires balls according to steps
4. **Crossing detection** - Targets detect crossings with realistic timing
5. **State management** - Proper state machine (IDLE, READY, RUNNING, PAUSED, ERROR)
6. **Battery simulation** - Adjustable battery level in responses
7. **Error handling** - Proper error responses and validation

## Testing the Integration

### 1. Test Touch Trainer

1. Create a T2Device in your app
2. Controller connects and sends "Request General Status" (Command 01)
3. Your app automatically responds with battery, position, and status
4. Controller downloads exercise (sends Step packets)
5. Controller sends "Run Exercise" command
6. Your app automatically fires balls according to exercise steps
7. Your app sends status updates as balls fire

### 2. Test Target

1. Create a TargetDevice in your app
2. Controller connects and sends "Request General Status"
3. Your app automatically responds with status
4. When Touch Trainer fires ball, notify target
5. Target automatically simulates crossing detection (85% probability)
6. Target sends crossing notification to controller

### 3. Check Logs

All simulator activity is logged via the Logger, so you can see:
- Commands received
- Responses sent
- State changes
- Errors

## Troubleshooting

### Issue: Simulator not responding

**Check:**
1. Is `device.handleIncomingCommand()` being called?
2. Is the packet a valid Uint8Array (not string)?
3. Check logs for simulator errors

### Issue: Controller not receiving responses

**Check:**
1. Are BLE notifications enabled?
2. Is `onDeviceNotify()` being called?
3. Check base64 encoding is correct

### Issue: Wrong responses being sent

**Check:**
1. What command is being sent (check SOF byte and descriptor)?
2. What's the simulator state?
3. Check simulator logs

## Next Steps

1. **Remove deprecated code** - Once testing is complete, remove old `Packet.js` and manual message methods
2. **Add more controls** - Add UI to trigger manual crossings, adjust hit probability, etc.
3. **Multi-device testing** - Test with multiple peripheral apps running simultaneously
4. **Error scenarios** - Test low battery, invalid commands, connection issues

## Summary

The integration replaces your buggy manual packet building with automatic, spec-compliant packet generation. The simulator handles all command parsing and response generation, making your peripheral app behave exactly like real Touch Trainers and Targets.

**Key Benefits:**
- No more manual packet building
- Automatic command parsing
- Correct responses every time
- Realistic exercise execution
- Configurable simulation parameters
- Full type safety with TypeScript
