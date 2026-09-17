# Home Hub

Personal wall-mounted home dashboard for a dedicated Android tablet.

Home Hub combines:

- local WiZ smart-light control,
- motion-triggered alarm windows,
- Spotify playback,
- current/hourly weather,
- Tampere/Nysse departures,
- local diagnostics and configuration.

The application is built with Expo + React Native + TypeScript. It has no custom backend. Structured data is stored locally in SQLite; secrets are stored using Android secure storage.

## Documentation

Start here:

1. `AGENTS.md`
2. `docs/PRODUCT.md`
3. `ARCHITECTURE.md`
4. `docs/DATA_MODEL.md`
5. `docs/DESIGN.md`
6. `docs/product-specs/`
7. `docs/plans/IMPLEMENTATION_PLAN.md`

## Development status

Phases 0–7 are implemented: the Expo/Android shell, local persistence, WiZ Lights vertical slice, native ESP32 motion listener, alarm domain engine, real WiZ alarm-scene execution, Spotify alarm playback, and the tablet Alarm UI. Alarm windows support recurring, one-time, and overnight schedules; deterministic overlap selection; atomic persisted consumption; manual runs; ordered and independently delayed actions; retry-aware history; upcoming occurrences; and touch-friendly editing.

For Spotify, copy `.env.example` to `.env` and configure the public client ID,
redirect URI, and default playlist ID:

```dotenv
EXPO_PUBLIC_SPOTIFY_CLIENT_ID=your_client_id
EXPO_PUBLIC_SPOTIFY_REDIRECT_URI=home-hub://spotify-callback
EXPO_PUBLIC_SPOTIFY_DEFAULT_PLAYLIST_ID=your_playlist_id
```

Register the redirect URI exactly in the Spotify developer dashboard. A client
ID or playlist entered in Settings overrides its environment default. Changing
the redirect URI scheme requires regenerating/rebuilding the Android app with
`npm run android`; changing only runtime values requires a full app reload. All
`EXPO_PUBLIC_*` values are embedded and readable in the app, so never add a
Spotify client secret. Connect a Premium account, validate/load a playlist
owned by that account (or one where it is a collaborator), refresh Spotify
Connect devices, and select the default alarm device.

## Development

Install a current Node.js LTS release and Android Studio/SDK, or connect an Android tablet with USB debugging enabled.

```text
npm install
npm run android
```

`npm run android` generates the local native Android project, builds the development client, installs it on an emulator/device, and starts Metro. Use `npm run android:device` to select a physical device explicitly. Native folders are generated through Expo Continuous Native Generation and are not committed.

On Windows, release C++ builds can exceed the legacy 260-character path limit in React Native generated paths. Enable Win32 long paths or use a shorter checkout path before producing a release APK. Debug development builds work from the current repository path.

Run the complete non-device validation suite with `npm run validate`.

## Important

This project requires custom/native Android capabilities and is not expected to run fully inside Expo Go.
