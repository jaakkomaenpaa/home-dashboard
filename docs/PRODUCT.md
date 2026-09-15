# Product Specification

## Product name

Home Hub

## Summary

Home Hub is a personal wall-mounted dashboard and control panel running continuously on a dedicated Android tablet in landscape orientation.

It combines several functions that would otherwise require separate apps:

- WiZ smart-light control;
- motion-triggered alarm routines;
- Spotify playback;
- weather;
- Tampere/Nysse public transport information.

It is designed for one user and one tablet.

## Product goals

1. Make the most common home information and controls available at a glance.
2. Make WiZ lighting fast to control from one fixed dashboard.
3. Provide a motion-triggered wake-up/alarm workflow based on time windows.
4. Show useful current weather and upcoming transit departures without switching apps.
5. Remain reliable when left running continuously.
6. Keep configuration local and avoid operating a custom backend.

## Non-goals for v1

- Multi-user accounts.
- Remote access from outside the home.
- Cloud synchronization.
- A custom application backend.
- Automatic WiZ discovery.
- General Home Assistant replacement.
- Calendar integration.
- Camera monitoring.
- Energy monitoring.
- Full public-transport journey planning.
- Building speculative integrations not explicitly specified.

The architecture should allow new alarm action types and future dashboard widgets without requiring a rewrite.

## User/environment

- Single user.
- Dedicated wall-mounted Android tablet.
- Tablet remains on Wi-Fi.
- App is expected to be open continuously.
- User is usually close to the tablet.
- Landscape orientation.
- Screen should remain awake and not dim/sleep.
- Kiosk/immersive behavior is desirable.
- Manual app/APK updates are acceptable.

## Primary navigation

Persistent left sidebar:

1. Overview
2. Lights
3. Alarms
4. Weather
5. Transit
6. Settings

## Overview

The overview is a no-scroll dashboard.

It should show:

- date;
- 24-hour clock with seconds;
- current weather;
- compact remainder-of-day/hourly forecast;
- merged upcoming departures from selected transit stops;
- favorite light-group shortcuts;
- brightness controls where space permits;
- next upcoming alarm, or multiple if layout space permits;
- freshness/offline indicators where relevant.

Date format: `14.9.2026`.
Time format: 24-hour, seconds visible.

## Lights

User can:

- manually add/edit WiZ bulbs by name and IP;
- test connectivity;
- control bulb on/off;
- control brightness;
- control color temperature;
- choose color presets/custom color;
- create app-defined groups;
- place a bulb in multiple groups;
- control groups;
- create/edit custom scenes targeting multiple bulbs/groups;
- use native WiZ scenes where practical;
- choose favorite groups for Overview.

The UI should periodically refresh actual bulb state.

## Alarms

Alarms are motion-triggered time windows.

Example:

- weekdays;
- 07:30–08:00;
- first ESP32 motion during that window triggers the alarm.

Schedules support:

- selected weekdays/recurrence;
- one-time date;
- enable/disable;
- no custom alarm name required.

Actions:

- play one Spotify track;
- activate one WiZ scene;
- multiple actions per alarm;
- optional delay per action;
- immediate by default;
- architecture supports future action types.

After a scheduled occurrence fires:

- that occurrence is consumed;
- recurring alarm remains enabled for future occurrences;
- one-time alarm becomes disabled;
- external action failure does not make the alarm eligible again;
- failed actions retry independently.

If no motion occurs before the window ends, the occurrence simply expires.

Overlapping alarms: exactly one fires; earliest occurrence start wins.

Manual `Run now` is available and does not consume the scheduled occurrence.

Alarm history records triggers/expiry where useful and action success/failure.

## Motion sensor

Existing ESP32 detects motion twice per second internally and applies its own ~30-second cooldown after detection.

It sends an HTTP POST to the tablet:

```json
{
  "event": "motion_detected",
  "device": "esp32_alarm"
}
```

Path: `/motion-detected`.

Use a configurable local port, recommended default `8765`.

Protect the endpoint with a shared secret.

## Spotify

- User authenticates with Spotify.
- Tokens refresh automatically.
- User chooses a default Spotify Connect playback device.
- An alarm may override the device.
- User configures one Spotify playlist ID.
- Alarm track picker searches/browses tracks from that playlist only.
- Alarm plays one selected track.
- No volume/shuffle/repeat/fade configuration required in v1.

## Weather

- Default location: Tampere, Finland.
- Location configurable in Settings.
- Refresh approximately every 10–15 minutes.
- Overview: current conditions + compact hourly/remainder-of-day forecast.
- Current details should include temperature, condition, feels-like, precipitation chance; humidity/wind where available.
- Detail page may include sunrise/sunset and richer forecast information.
- Radar is optional.
- On API/network failure, show last successful data with stale/offline indicator.

Provider may be selected during implementation.

## Transit

Primary use: departures from selected Tampere/Nysse stops.

User can:

- search stops by name/address;
- select/save stops;
- configure number of departures shown (default around 10);
- optionally filter routes/directions.

Departure data:

- route/line;
- destination;
- minutes until departure;
- scheduled time;
- real-time time/status;
- stop;
- platform/bay where available.

Overview merges departures from configured stops chronologically.

Detail page provides a richer departure list and useful details/service information.

Maps and journey planning are optional/future, not required for v1.

On API/network failure, show last successful data with stale/offline indicator.

## Settings

Group settings rather than one flat list.

Sections:

- General
- Appearance
- Weather
- Transit
- Spotify
- WiZ
- Motion Sensor
- Backup
- Diagnostics/System
- About

Relevant settings include:

- theme: light/dark/system if practical;
- weather location;
- transit selected stops/filter/count;
- Spotify authentication, playlist, default device;
- WiZ bulb/group configuration;
- motion listener port/shared secret;
- backup/import;
- kiosk/start-on-boot status/configuration;
- diagnostics;
- reset app data.

## Backup

Support export/import.

Standard backup: app configuration/domain data without secrets.
Full backup: explicitly requested backup that may include secrets, handled securely.

Provide factory/reset-app-data action with confirmation.

## Failure behavior

- Weather/transit: keep last successful data.
- WiZ group command: continue other bulbs when one fails.
- Alarm: count as fired once selected, even if Spotify/WiZ fails.
- Alarm actions: retry failed service automatically.
- Diagnostics should make failures inspectable.

## Visual direction

Simple, modern, professional control-panel aesthetic.

Avoid:

- childish/game-like UI;
- gratuitous gradients;
- excessive pill shapes;
- giant decorative cards;
- excessive whitespace;
- visual clutter.

Support dark and light themes.

See `docs/DESIGN.md`.

## Success criteria for v1

A v1 is successful when the dedicated tablet can reliably:

1. stay on the Home Hub UI;
2. control configured WiZ bulbs/groups/scenes over LAN;
3. receive valid ESP32 motion events;
4. correctly trigger eligible alarm windows exactly once per occurrence;
5. play configured Spotify tracks and activate WiZ scenes;
6. show weather with stale-cache behavior;
7. show configured Nysse/Digitransit departures with stale-cache behavior;
8. persist configuration across restarts;
9. expose useful diagnostics;
10. export/restore configuration.
