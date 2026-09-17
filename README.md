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

Phases 0–14 are implemented: the Expo/Android shell, local persistence, WiZ Lights vertical slice, native ESP32 motion listener, alarm domain engine, WiZ and Spotify alarm actions, the tablet Alarm UI, Open-Meteo weather, Digitransit/Nysse departures, the complete Overview dashboard, grouped Settings with diagnostics, versioned standard backup/restore, dedicated-tablet operation, and the final reliability/UX pass. External-data pollers pause in the background, restart on resume, and use bounded exponential backoff; the motion listener is also re-established on resume. Dedicated mode keeps the screen awake, enforces landscape/immersive presentation, and supports default-Home launch-on-boot provisioning; see `docs/DEDICATED_TABLET_SETUP.md`.

For Spotify, copy `.env.example` to `.env` and configure the public client ID,
redirect URI, and default playlist ID:

```dotenv
EXPO_PUBLIC_SPOTIFY_CLIENT_ID=your_client_id
EXPO_PUBLIC_SPOTIFY_REDIRECT_URI=home-hub://spotify-callback
EXPO_PUBLIC_SPOTIFY_DEFAULT_PLAYLIST_ID=your_playlist_id
EXPO_PUBLIC_DIGITRANSIT_API_KEY=your_subscription_key
EXPO_PUBLIC_MOTION_SHARED_SECRET=your_motion_shared_secret
```

Register the redirect URI exactly in the Spotify developer dashboard. An
environment client ID or playlist ID overrides a value entered in Settings. Changing
the redirect URI scheme requires regenerating/rebuilding the Android app with
`npm run android`; changing only runtime values requires a full app reload. All
`EXPO_PUBLIC_*` values are embedded and readable in the app, so never add a
Spotify client secret. Connect a Premium account, validate/load a playlist
owned by that account (or one where it is a collaborator), refresh Spotify
Connect devices, and select the default alarm device.

The Digitransit key and motion shared secret may instead be entered in the app
and stored in Android SecureStore. When their environment variables are set,
the environment values take priority over SecureStore. Like every
`EXPO_PUBLIC_*` value, these `.env` credentials are embedded in the application
bundle and can be extracted; omit them and use the in-app options when secure
local storage is preferred. Changing an environment value requires a full app
reload.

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
