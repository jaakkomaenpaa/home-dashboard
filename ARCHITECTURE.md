# Architecture

## 1. System overview

Home Hub is a single-user, single-tablet Android application.

```text
                         Internet
            ┌──────────────┼───────────────┐
            │              │               │
        Spotify API    Weather API    Digitransit/Nysse
            │              │               │
            └──────────────┼───────────────┘
                           │ HTTPS
                           ▼
┌──────────────────────────────────────────────────────────┐
│                  Android tablet / Home Hub               │
│                                                          │
│ React Native UI                                          │
│        │                                                 │
│ Feature/application services                             │
│        │                                                 │
│ ┌──────┴───────┬────────────┬──────────────┐             │
│ │ SQLite       │ SecureStore│ HTTP listener│             │
│ │ local data   │ secrets    │ /motion-...  │             │
│ └──────────────┴────────────┴──────┬───────┘             │
│                                    │                     │
│ TypeScript WiZ client              │ LAN HTTP            │
│        │                           │                     │
│ Native Kotlin UDP transport        │                     │
└────────┼───────────────────────────┼─────────────────────┘
         │ UDP / LAN                 │
         ▼                           ▼
     WiZ bulbs                    ESP32 sensor
```

There is no application backend.

## 2. Architectural principles

### Local ownership

The tablet owns the app's configuration, alarms, scenes, history, and cached external data.

### Explicit integration boundaries

External systems are adapters behind typed interfaces. Screens do not directly call network protocols.

### Durable alarm engine

Alarm scheduling/occurrence state is domain logic independent from UI rendering.

### Graceful degradation

Weather/transit failures display last-known-good data. WiZ group operations tolerate partial device failure. Alarm actions retry independently.

### Android-first

V1 is optimized for one wall-mounted Android tablet in landscape. Cross-platform purity is less important than reliable Android behavior.

## 3. Application layers

### Presentation

React Native screens, navigation, components, theme, user input.

### Feature/application layer

Coordinates user intents such as:

- toggle a light group,
- save an alarm,
- process a motion event,
- refresh departures,
- run an alarm action,
- export a backup.

### Domain layer

Pure or mostly pure logic:

- recurrence rules,
- occurrence calculation,
- alarm winner selection,
- scene resolution,
- retry state,
- domain validation.

### Persistence

SQLite repositories and migrations. No SQL in UI components.

### Integrations

Adapters for:

- WiZ UDP protocol,
- Spotify Web API,
- weather provider,
- Digitransit/Nysse,
- ESP32 inbound motion transport.

## 4. Persistence

Use `expo-sqlite` for structured data. See `docs/DATA_MODEL.md`.

Requirements:

- schema versioning and migrations;
- foreign keys enabled;
- WAL mode where supported/recommended;
- transactions for atomic mutations;
- UTC timestamps stored as ISO-8601 text unless a deliberate alternative is documented;
- schedule time-of-day values stored in an unambiguous local-time representation;
- app timezone defaults to device/Tampere configuration and recurrence calculations must be timezone-aware.

Use secure storage for:

- Spotify access/refresh credentials;
- ESP32 shared secret;
- weather/transit API credentials if any are sensitive;
- backup encryption secret if encrypted full backups are implemented.

Non-secret settings may live in SQLite. A key-value store may be used for trivial UI preferences, but do not fragment core configuration unnecessarily.

## 5. WiZ integration

### Native boundary

UDP transport is implemented as a local Expo native Android module using Kotlin and Expo Modules API.

The native module should be generic. A target interface is:

```ts
type UdpResponse = {
  data: string;
  host: string;
  port: number;
};

sendUdp(
  host: string,
  port: number,
  message: string,
  timeoutMs?: number
): Promise<UdpResponse | null>;
```

The exact name may differ.

### TypeScript responsibilities

TypeScript owns:

- WiZ JSON message construction;
- protocol request IDs if needed;
- response parsing/validation;
- device state normalization;
- retries/timeouts at service level;
- group fan-out;
- scenes;
- polling/refresh.

### V1 device configuration

Bulbs are manually added with at least:

- display name,
- IP address.

On add/edit, test connectivity and retrieve supported metadata/capabilities where practical.

### Group behavior

A bulb may belong to multiple groups. Group commands are fan-out operations. A failed bulb does not prevent commands to remaining bulbs.

## 6. Motion sensor integration

ESP32 is on the same LAN and sends:

```http
POST /motion-detected
X-Home-Hub-Key: <shared-secret>
Content-Type: application/json

{
  "event": "motion_detected",
  "device": "esp32_alarm"
}
```

The port is configurable, with `8765` as the recommended default.

The tablet has a DHCP reservation/static LAN IP.

### Listener requirements

- active while Home Hub is running;
- validate method/path/content type/body;
- constant-time secret comparison where practical;
- reject missing/invalid secrets;
- validate expected event shape;
- record last valid motion timestamp/device for diagnostics;
- hand valid events to the alarm engine;
- return quickly; do not block the HTTP response on Spotify/WiZ completion.

ESP32 already applies a ~30-second detection cooldown. Do not add a product-level debounce unless testing demonstrates a need.

The exact HTTP-server implementation may require a local native Android module. Prefer reliability over forcing a JS-only implementation.

### Implemented Android listener

Home Hub uses the local `expo-motion-http` Kotlin/Expo module rather than a JavaScript HTTP server. The module owns a process-local `ServerSocket`, validates the bounded HTTP request and shared secret before emitting an event, and returns `202 Accepted` before TypeScript performs domain work. It stops with the Expo module lifecycle and is restarted during application initialization and whenever Home Hub returns to its intended foreground operating mode.

The implementation intentionally uses an explicit bounded input loop instead of newer Java `InputStream.readNBytes` APIs because the target Android 10 tablet does not provide that method at runtime. This keeps the listener compatible with the v1 tablet while retaining the 4 KiB request-body limit.

## 7. Alarm engine

The alarm engine receives a motion event at time `t`.

Algorithm:

1. Determine enabled alarm occurrences for which `start <= t < end`.
2. Exclude occurrences already consumed/fired.
3. If none exist, record motion diagnostics only.
4. Sort eligible occurrences by occurrence start ascending.
5. If starts are identical, use stable deterministic tie-breaker: alarm creation timestamp ascending, then alarm ID ascending.
6. Select exactly one winner.
7. Atomically mark/create the occurrence as fired/consumed before executing external actions.
8. Record an alarm history event.
9. Dispatch configured actions according to delay.
10. Retry failed actions independently.
11. Never un-consume the occurrence because an external action failed.

One-time alarms are disabled after a successful trigger/consumption. Recurring alarms remain enabled and naturally become eligible for their next occurrence.

A missed occurrence requires no persistent “consumed” record unless useful for history; it simply becomes ineligible after its end time.

Manual `Run now` executes actions without consuming a scheduled occurrence.

See `docs/product-specs/alarms.md`.

## 8. Action execution

V1 action types:

- `spotify_play_track`
- `wiz_activate_scene`

Model actions as extensible typed records, not hard-coded columns on `alarms`.

Each action has:

- type,
- configuration payload,
- order,
- delay in milliseconds/seconds,
- enabled state.

Default delay is zero.

Retry policy default:

- maximum 3 attempts total (initial + 2 retries) OR 3 retries after initial; choose one convention and expose it consistently in code/docs;
- recommended implementation for v1: 3 attempts total with delays approximately 0s, 2s, 5s;
- record each final action outcome in alarm history;
- do not retry permanent validation/auth errors blindly.

Removed alarm actions with existing run history are archived rather than deleted. This preserves the restrictive history foreign key while excluding removed actions from subsequent executions and the editor.

## 9. Spotify

Use Spotify Web API with OAuth appropriate for an installed/native app.

Requirements:

- sign in once;
- refresh tokens automatically;
- user-configured default Spotify Connect device;
- alarm action may override device;
- track chooser searches/browses only one user-configured playlist;
- store Spotify IDs/URIs, not display strings as identity;
- play one specific track via the player API;
- no shuffle/repeat/volume/fade requirements for v1.

Because Spotify API requirements change, implementation must verify current official Spotify authorization, scopes, PKCE/redirect URI, playback eligibility, and device behavior.

The Phase 6 implementation uses Authorization Code with PKCE through
`expo-auth-session`. Public build defaults for client ID, redirect URI, and
playlist ID use Expo's statically inlined `EXPO_PUBLIC_*` environment variables;
they must never contain a client secret. Dynamic Expo app configuration derives
the registered Android custom scheme from the same redirect URI. Environment
client ID and playlist values override values saved through Settings.
Access and refresh credentials plus expiry metadata live only in Android secure
storage. Non-secret client ID, playlist ID, and selected device ID/name live in
SQLite. Playlist items are normalized at the integration boundary and
atomically replace the SQLite track cache. Current Development Mode limits
playlist access to owned or collaborative playlists, while playback requires
an eligible Premium account; these constraints surface as typed errors.

## 10. Weather

Home Hub uses the Open-Meteo Forecast API and Geocoding API for v1. The free
endpoint requires no API key and is suitable for this personal, non-commercial
home-automation installation. Its published free-use limits are 600 calls per
minute, 5,000 per hour, 10,000 per day, and 300,000 per month; Home Hub's
15-minute, cache-aware cadence remains far below those limits. The service has
no uptime guarantee. Weather data is CC BY 4.0 and the UI attributes Open-Meteo;
geocoding results additionally identify GeoNames as their data source.

Provider responses are validated and normalized before entering the domain
layer. A versioned normalized forecast is stored in `weather_cache` by a
location-specific key. Refresh failure never replaces valid cached data; the UI
continues rendering it with a stale/error indication. Location configuration is
stored as a stable provider ID, label, coordinates, and IANA timezone in
`app_settings`. No weather secret is stored or shipped.

Required normalized model:

- observation time;
- temperature;
- feels-like;
- condition code/description;
- precipitation probability;
- humidity where available;
- wind speed/direction;
- hourly forecast for the current day;
- daily forecast for detail page;
- sunrise/sunset where available.

Default location: Tampere, Finland. User can configure location.

Refresh roughly every 10–15 minutes while active, with sensible backoff. Persist last successful normalized response and timestamp.

Prefer a provider that can be called safely from a client app without exposing a valuable secret. If an API key is required, document the implications of shipping it in a client app.

Radar is optional/provider-dependent.

## 11. Transit

Phase 9 uses the Digitransit Routing v2 Waltti GraphQL endpoint because Tampere/Nysse is
published through the Waltti feed. Production Digitransit APIs require registration and a
subscription key. The key is entered on the tablet and stored as `transit.api_key` in Android
SecureStore; it is never persisted in SQLite or logged.

For development and dedicated-device provisioning, `EXPO_PUBLIC_DIGITRANSIT_API_KEY` may provide
the preferred key. When present it takes precedence over a SecureStore value entered in the app. Expo public environment
variables are compiled into the client bundle and are extractable, so this fallback has weaker
confidentiality than the in-app SecureStore option. Neither source is logged or copied to SQLite.

The integration uses GraphQL `stops(name:)` for stop search, filters results to the Tampere feed,
and queries `stoptimesWithoutPatterns` for each selected stop. Digitransit represents stop times as
a Unix service-day value plus seconds since local midnight; the adapter converts these to UTC ISO
timestamps before data enters the domain layer. Realtime departure is preferred for ordering and
display, with scheduled departure as the fallback.

Required capabilities:

- search stops by name/address;
- save selected stops;
- fetch real-time/scheduled departures;
- route number;
- destination/headsign;
- stop;
- platform/bay where available;
- scheduled and real-time departure;
- delay/realtime status where available;
- service notices where practical;
- route/direction filtering.

Overview merges configured-stop departures chronologically. Persist last successful normalized departures and timestamp.

Selected stops and the configurable departure count are local SQLite configuration. The last
successful normalized board is stored in `transit_cache`. A failed refresh retains that board and
marks it stale. The active refresh cadence is 45 seconds. Service alerts are requested from the
Tampere feed and displayed when present.

Journey planning and map views are out of v1 scope unless they are essentially free from the chosen API/UI implementation.

## 12. Caching and stale data

Weather/transit:

- cache last successful normalized payload;
- show cached data on failure;
- display stale/offline state and last-updated time;
- never replace good cached data with malformed/failed responses.

Weather, transit, and WiZ pollers run only while the React Native application is active. They refresh immediately after a foreground resume and use bounded exponential backoff after failures, including HTTP rate-limit and retryable server responses.

WiZ:

- keep last known state with reachability timestamp;
- visually indicate unavailable devices where appropriate.

## 13. Backup and restore

Two conceptual backup modes:

1. standard configuration/data backup without secrets;
2. explicit full backup including secrets.

Use a versioned JSON envelope, for example:

```json
{
  "format": "home-hub-backup",
  "version": 1,
  "exportedAt": "...",
  "includesSecrets": false,
  "data": {}
}
```

Full backups containing secrets should be encrypted if practical. If secure encryption cannot be implemented safely in v1, do not silently export secrets in plaintext; require an explicit design decision and strong warning.

Import must:

- validate format/version;
- validate domain data;
- preview or confirm destructive replacement;
- use a transaction;
- preserve the existing installation if validation/import fails.

## 14. Diagnostics

Provide a bounded diagnostic log with severity/category/timestamp/message and safe structured metadata.

Never log secrets.

Status screen should surface:

- internet connectivity;
- local IP where obtainable;
- Spotify auth/device status;
- last valid ESP32 motion event;
- WiZ device reachability summary;
- weather last success/error;
- transit last success/error;
- app/database version.

Logs should be pruned by age/count.

## 15. Android lifecycle / dedicated tablet

Required where feasible:

- landscape orientation;
- keep screen awake;
- immersive/kiosk-like mode;
- hide system chrome where supported;
- launch on boot;
- recover/relaunch after crash/process death where Android permits;
- restore navigation/state after restart.

True Android lock-task/device-owner kiosk mode may require device provisioning or native configuration outside ordinary Expo APIs. Implement the best reliable level available and document any manual tablet setup.

### Implemented dedicated-tablet behavior

Home Hub uses `expo-keep-awake` while the React tree is mounted and hides both Android system bars
for immersive foreground operation. Landscape remains locked by native application configuration.
The local `expo-dedicated-device` module reports default-Home, battery-optimization, and lock-task
state and declares the main activity as an eligible Android Home activity with
`lockTaskMode="if_whitelisted"`.

Android 10 and later restrict ordinary background activity launches, so a `BOOT_COMPLETED` receiver
cannot reliably restore this foreground UI. V1 therefore uses the supported dedicated-device
alternative: the user selects Home Hub as the default Home app. Android then starts it after boot
and returns to it when the Home task/process is recreated. Strong lock task remains conditional on
external DPC/device-owner allowlisting; Home Hub does not claim device-administrator privileges.
Manual provisioning and reversal steps are in `docs/DEDICATED_TABLET_SETUP.md`.

Do not rely on background execution for core alarm behavior if Android would suspend it. The intended operating mode is app foreground + screen on continuously.

## 16. Security model

This is a trusted personal LAN, not an internet-exposed server, but basic protections still apply:

- inbound motion endpoint authenticated with shared secret;
- bind/listen only as required;
- validate input;
- no arbitrary command execution from inbound requests;
- no secrets in logs;
- HTTPS for internet APIs;
- secure token storage;
- backup warnings/encryption for secrets.

## 17. Dependency selection

Codex may choose concrete libraries after checking current Expo compatibility. Prefer:

- maintained packages;
- minimal dependencies;
- official Expo modules when adequate;
- local Expo native modules for small Android-specific gaps;
- no dependency whose main purpose is to introduce a backend/cloud service.

Document consequential dependency choices.
