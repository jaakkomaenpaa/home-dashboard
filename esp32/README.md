# ESP32 Motion Sensor
Detects motion with a 30s cooldown, and sends a "motion detected" request to the desired IP address and port.

## Prerequisites
Can be run as-is via PlatformIO, which can be downloaded from VSCode extensions. 
This uses the ESP32 chip connected to a PIR motion sensor.

## Getting ready
After cloning the repo, fill the secrets.example.h inside include/ and rename to secrets.h

## Running 
Connect your chip (via USB) to your development machine and ensure it is visible.

Build and upload:
```bash
pio run --target upload
```

Open the serial monitor:
```bash
pio device monitor
```