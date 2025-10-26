# Message Sequence Diagram

## Exact Packet Flow: Controller ↔ Touch Trainer ↔ Target

```
TIME  CONTROLLER APP          TOUCH TRAINER APP       TARGET APP
│
│     Connection Phase
├──────────────────────────────────────────────────────────────
│
│     [BLE Connect] ─────────►
│                             Connected
│                             ◄───────────────────── [BLE Connect]
│                                                    Connected
│
│     Request Status
├──────────────────────────────────────────────────────────────
│
│     Command 01 ────────────►
│     (Request Status)        handleCommand()
│                             ↓
│                             onResponseReady()
│                             ↓
│     ◄────────────────────── Response 01
│     (Battery: 100%)         (Battery, Temps, OK)
│
│     Command 01 ────────────────────────────────────────────►
│     (Request Status)                                handleCommand()
│                                                     ↓
│                                                     onResponseReady()
│                                                     ↓
│     ◄──────────────────────────────────────────────Response 01
│     (Battery: 95%)                                  (Battery OK)
│
│     Exercise Download
├──────────────────────────────────────────────────────────────
│
│     Command 04 ────────────►
│     (Download Follows)      handleCommand()
│                             ↓
│                             Prepare for download
│                             ↓
│     ◄────────────────────── Response 04
│     (Ready to receive)      (Flag: 0x80 Ready)
│
│     Step Packet 1 ─────────►
│     (Record 0 + Step 1)     handleStepPacket()
│                             ↓
│                             Store Record 0, Step 1
│                             (no response yet)
│
│     Step Packet 2 ─────────►
│     (Step 2 + Step 3)       handleStepPacket()
│                             ↓
│                             Store Step 2, Step 3
│                             (no response yet)
│
│     Step Packet 3 ─────────►
│     (Step 4 + Step 5)       handleStepPacket()
│                             ↓
│                             Store Step 4, Step 5
│                             ↓
│                             All steps received!
│                             ↓
│     ◄────────────────────── Response 04
│     (Download complete)     (Flag: 0x80, 5 steps)
│
│     Start Exercise
├──────────────────────────────────────────────────────────────
│
│     Command 04 ────────────►
│     (Run Exercise)          handleCommand()
│                             ↓
│                             startExercise()
│                             ↓
│     ◄────────────────────── Response 04
│     (Running)               (Flag: 0x40 Running)
│                             ↓
│                             [Exercise Starts]
│                             ↓
│                             executeStep(1)
│                             ↓
│
│     Exercise Execution - Step 1
├──────────────────────────────────────────────────────────────
│
│                             fireBall(1)
│                             ↓
│                             onBallFired()
│                             ↓
│     ◄────────────────────── Status 01
│     (Step 1, Ball 1)        (Step:1, Balls:1)
│
│     [Broadcast Ball Fired] ────────────────────────────────►
│                                                     onBallFired()
│                                                     ↓
│                                                     [Wait 750ms]
│                                                     ↓
│                                                     Crossing!
│                                                     ↓
│                                                     onCrossing()
│                                                     ↓
│     ◄──────────────────────────────────────────────Status 02
│     (Crossing: 750ms)                               (Crossing Data)
│
│                             fireBall(2)
│                             ↓
│     ◄────────────────────── Status 01
│     (Step 1, Ball 2)        (Step:1, Balls:2)
│
│     [Broadcast Ball Fired] ────────────────────────────────►
│                                                     onBallFired()
│                                                     ↓
│                                                     [Wait 920ms]
│                                                     ↓
│     ◄──────────────────────────────────────────────Status 02
│     (Crossing: 920ms)                               (Crossing!)
│
│                             ... (more balls in step 1)
│                             ↓
│                             [Wait interval: 5s]
│                             ↓
│
│     Exercise Execution - Step 2
├──────────────────────────────────────────────────────────────
│
│                             executeStep(2)
│                             ↓
│                             Move position
│                             ↓
│     ◄────────────────────── Status 01
│     (Step 2, Total: 10)     (Step:2, Balls:10)
│                             ↓
│                             fireBall(1)
│                             ↓
│     ◄────────────────────── Status 01
│     (Step 2, Ball 1)        (Step:2, Balls:11)
│
│     [Broadcast Ball Fired] ────────────────────────────────►
│                                                     onBallFired()
│                                                     ↓
│     ◄──────────────────────────────────────────────Status 02
│                                                     (Crossing!)
│
│                             ... (continue for all steps)
│                             ↓
│
│     Exercise Complete
├──────────────────────────────────────────────────────────────
│
│                             All steps done
│                             ↓
│                             completeExercise()
│                             ↓
│     ◄────────────────────── Status 01
│     (Complete)              (Flag: 0x01, Done)
│                             ↓
│                             State: READY
│
│     Final Status Check
├──────────────────────────────────────────────────────────────
│
│     Command 01 ────────────►
│     (Request Status)        handleCommand()
│                             ↓
│     ◄────────────────────── Response 01
│     (Battery: 95%, Idle)    (Not running)
│
│
```

## Packet Types Legend

| Packet Type | SOF  | Direction | When | Auto/Manual |
|-------------|------|-----------|------|-------------|
| Command 01  | 0x82 | Controller → Touch Trainer | Controller requests status | Manual (controller) |
| Command 04  | 0x82 | Controller → Touch Trainer | Download/Run/Pause/Stop | Manual (controller) |
| Response 01 | 0x83 | Touch Trainer → Controller | Reply to Command 01 | Auto (simulator) |
| Response 04 | 0x83 | Touch Trainer → Controller | Reply to Command 04 | Auto (simulator) |
| Status 01   | 0x84 | Touch Trainer → Controller | Exercise progress | Auto (simulator) |
| Status 02   | 0x84 | Target → Controller | Crossing detected | Auto (simulator) |
| Step Packet | 0x81 | Controller → Touch Trainer | Exercise download | Manual (controller) |

## Response Timeline

```
Controller sends command
         ↓
         ↓ 50ms (responseDelay)
         ↓
Peripheral app receives
         ↓
simulator.handleCommand()
         ↓
[Simulator processes]
         ↓
onResponseReady(packet)
         ↓
sendViaBLE(packet)
         ↓
         ↓ BLE transmission
         ↓
Controller receives response
```

## Exercise Execution Timeline

```
Controller sends "Run Exercise"
         ↓
Touch Trainer: Response 04 (Running)
         ↓
         ↓ Immediate
         ↓
Touch Trainer: Status 01 (Step 1 started)
         ↓
Touch Trainer: Ball 1 fires
         ↓
Touch Trainer: Status 01 (Ball 1 fired)
         ↓
         ↓ Ball flies...
         ↓
         ↓ 500-2000ms
         ↓
Target: Status 02 (Crossing detected)
         ↓
         ↓ 500ms (ball interval)
         ↓
Touch Trainer: Ball 2 fires
         ↓
Touch Trainer: Status 01 (Ball 2 fired)
         ↓
         ↓ Ball flies...
         ↓
Target: Status 02 (Crossing detected)
         ↓
         ... repeat for all balls in step ...
         ↓
         ↓ 5000ms (step interval)
         ↓
Touch Trainer: Status 01 (Step 2 started)
         ↓
         ... repeat for all steps ...
         ↓
Touch Trainer: Status 01 (Exercise complete)
```

## What You Send Back (Quick Reference)

### When Controller Sends Command 01 (Request Status)
```typescript
// Your simulator automatically calls:
onResponseReady(packet) {
  // Send this packet via BLE
  await device.writeCharacteristic(SERVICE, RESPONSE_CHAR, packet);
}

// Packet contains: Battery, Temps, Status Flags
```

### When Controller Sends Command 04 (Exercise Control)
```typescript
// Your simulator automatically calls:
onResponseReady(packet) {
  // Send this packet via BLE
  await device.writeCharacteristic(SERVICE, RESPONSE_CHAR, packet);
}

// Packet contains: Acknowledgment of command
```

### During Exercise Execution (Automatic)
```typescript
// Your simulator automatically calls:
onStatusUpdate(packet) {
  // Send this packet via BLE
  await device.writeCharacteristic(SERVICE, STATUS_CHAR, packet);
}

// Packet contains: Current step, balls thrown, state
```

### When Ball Crosses Target (Automatic)
```typescript
// Your target simulator automatically calls:
onStatusUpdate(packet) {
  // Send this packet via BLE
  await device.writeCharacteristic(SERVICE, STATUS_CHAR, packet);
}

// Packet contains: Crossing time, hit location
```

## Important Notes

1. **You NEVER build packets manually** - Simulator generates all packets
2. **You ALWAYS send what callbacks provide** - Just pass to BLE
3. **Responses are automatic** - Simulator knows what to send
4. **Status updates are automatic** - Simulator sends during exercise
5. **Timing is handled** - Simulator waits appropriate intervals

## Testing Sequence

To test your peripheral app:

1. **Connect controller to peripheral** ✓
2. **Controller sends Command 01** → Your app sends Response 01 ✓
3. **Controller sends Command 04 (Download)** → Your app sends Response 04 ✓
4. **Controller sends Step Packets** → Your app stores, sends Response 04 after last ✓
5. **Controller sends Command 04 (Run)** → Your app sends Response 04, exercise starts ✓
6. **Exercise runs** → Your app sends Status 01 updates automatically ✓
7. **Targets detect crossings** → Target apps send Status 02 automatically ✓
8. **Exercise completes** → Your app sends final Status 01 ✓

Done! 🎉
