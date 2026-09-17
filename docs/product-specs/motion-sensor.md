# Motion Sensor / ESP32

## Existing sender behavior

ESP32:

- on same Wi-Fi/LAN;
- checks motion frequently;
- applies approximately 30-second cooldown after a detection;
- sends HTTP request to tablet.

Request payload:

```json
{
  "event": "motion_detected",
  "device": "esp32_alarm"
}
```

Endpoint:
`POST /motion-detected`

## Tablet listener

Recommended default port: `8765`.
Port configurable in Settings.

Tablet is expected to have a DHCP reservation/static LAN IP.

## Authentication

Use shared secret.

Preferred request header:
`X-Home-Hub-Key: <secret>`

Store the secret in secure storage. `EXPO_PUBLIC_MOTION_SHARED_SECRET` may provision it for a
dedicated build and takes precedence over secure storage when set. This public environment value is
embedded in the client application and therefore has weaker confidentiality than SecureStore.

## Validation

Accept only:

- POST;
- correct path;
- expected content type;
- valid secret;
- JSON object;
- `event === "motion_detected"`;
- non-empty device identifier.

Unknown fields may be ignored for forward compatibility.

## Response

Return quickly.

Suggested:

- `202 Accepted` for valid event handed to alarm engine;
- `401/403` invalid secret;
- `400` invalid body;
- `404` wrong path;
- `405` wrong method.

Do not wait for Spotify/WiZ actions before responding.

## Diagnostics

Record:

- last valid motion timestamp;
- device ID;
- last rejected request reason in aggregate/safe form if useful;
- listener running/error state;
- local port/IP where obtainable.

Never log the shared secret.

## Reliability

The app is foreground, screen-on, dedicated-tablet software. The listener should be started as part of app/system initialization and restarted if its internal server fails.

If a native Android implementation is needed for reliable inbound HTTP, implement it as a small local Expo module.
