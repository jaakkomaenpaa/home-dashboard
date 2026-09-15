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

Phases 0–2 are implemented: the Expo/Android shell, local persistence foundation, and the WiZ Lights vertical slice. The app initializes a versioned SQLite schema on startup, stores structured settings and bounded diagnostics through repositories, and keeps secrets behind Expo SecureStore. Lights use a generic local Kotlin UDP transport with WiZ protocol handling in TypeScript, and support manually configured bulbs, device controls, periodic state refresh, groups, custom scenes, favorites, and partial-failure reporting.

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
