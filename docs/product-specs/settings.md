# Settings

## Goal

Central place to configure integrations, app behavior, backups, and diagnostics.

Use grouped categories, not a single flat form.

## Categories

### General

- app/device information;
- default location/timezone if needed;
- keep-awake status;
- launch-on-boot/kiosk setup status where supported.

Clock format is fixed by product requirements to 24-hour with seconds; do not add unnecessary options unless useful later.

### Appearance

- dark/light theme;
- system theme optional;
- keep visual tokens consistent.

### Weather

- location search/configuration;
- provider/API status;
- manual refresh/test where useful.

### Transit

- stop search/selection;
- departure count (default ~10);
- route/direction filters;
- provider status.

### Spotify

- connect/disconnect;
- configured playlist ID;
- playlist validation;
- default playback device;
- refresh devices;
- connection status.

### WiZ

- bulbs;
- IPs;
- connection test;
- groups;
- scenes;
- favorite groups;
- refresh/reachability.

Some of this may navigate to the Lights page rather than duplicate all controls.

### Motion Sensor

- listener enabled/running status;
- port (default 8765);
- shared secret create/change;
- local IP display where obtainable;
- last valid motion;
- test/instructions.

Never display the existing shared secret in plaintext after save unless there is a deliberate secure reveal flow.

### Backup

- export standard backup;
- export full backup;
- import backup;
- warnings/confirmation.

### Diagnostics/System

- integration health;
- diagnostic logs;
- database/app version;
- network status;
- WiZ reachability summary;
- weather/transit last success;
- Spotify state;
- ESP32 last motion;
- kiosk/startup status.

### About

- app version/build;
- licenses/attributions required by providers/dependencies.

## Reset

Provide reset app data/factory reset with strong confirmation.

Reset should clearly state whether secure-store credentials are also deleted. Preferred: full factory reset clears SQLite + secure storage + caches.

## Save behavior

Prefer immediate save for isolated toggles/simple settings where safe.
Use explicit Save/Confirm for multi-field forms or destructive changes.

The Settings design mockup is a template. Do not implement settings that are not required merely because they appeared visually.
