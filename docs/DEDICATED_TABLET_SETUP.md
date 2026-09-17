# Dedicated Android tablet setup

Home Hub automatically keeps the display awake, locks its activity to landscape, and hides the
status/navigation bars while it is open. Android briefly reveals system bars after an edge swipe;
Home Hub hides them again when it returns to the foreground.

## Recommended v1 setup

1. Open **Settings → General → Choose default Home app**.
2. Select **Home Hub** and choose **Always**.
3. Open **Review battery optimization** and set Home Hub to **Unrestricted** or **Not optimized**
   if the tablet firmware offers that option.
4. Disable the tablet lock-screen PIN/pattern and automatic lock for the dedicated installation.
5. Reboot once and verify that Home Hub returns without user interaction.

Selecting Home Hub as the default Home app is the supported launch-on-boot and process-return
mechanism. To undo it, open Android Settings → Apps → Default apps → Home app and select the stock
launcher.

## Strong kiosk / lock-task mode

Immersive mode is kiosk-like presentation, but it is not a security boundary. Android only permits
strong lock-task mode after a device policy controller (DPC) has allowlisted `fi.homehub.app`.
Provisioning a DPC/device owner normally requires a factory-reset device and organization-specific
management tooling; Home Hub intentionally does not make itself a device administrator.

After an administrator allowlists the package, Settings reports **Allowlisted · ready to start** and
offers **Start lock task mode**. Do not attempt device-owner provisioning on a personal tablet with
accounts or data that have not been backed up.

## Android limitations

- Since Android 10, ordinary background apps cannot reliably present an activity after boot. A
  `BOOT_COMPLETED` receiver alone therefore does not satisfy launch-on-boot for this foreground app.
- Force-stopping Home Hub places the package in Android's stopped state. The system will not restart
  it until the user launches it again; this is intentional Android behavior.
- The motion listener and alarm engine operate while Home Hub is foreground and awake. Phase 13 does
  not turn them into unsupported background services.
