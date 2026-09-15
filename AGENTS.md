# AGENTS.md

## Project

Home Hub is a personal, wall-mounted Android tablet application built with Expo, React Native, and TypeScript. It combines local WiZ light control, motion-triggered alarm routines, Spotify playback, weather, and Tampere/Nysse public-transport departures.

This repository is the source of truth. Read the relevant documentation before making architectural or behavioral changes.

## Read first

- `docs/PRODUCT.md` — product goals, scope, and user-facing behavior.
- `ARCHITECTURE.md` — architecture, native boundaries, persistence, networking, security, and integration rules.
- `docs/DATA_MODEL.md` — domain model and SQLite persistence requirements.
- `docs/DESIGN.md` — visual system and interaction conventions.
- `docs/product-specs/*.md` — detailed feature behavior.
- `docs/plans/IMPLEMENTATION_PLAN.md` — recommended build order and validation gates.
- `CODE_CONVENTIONS.md` — mandatory naming, organization, readability, component, and coding conventions.

## Core constraints

- Android tablet is the primary and only required platform for v1.
- Landscape orientation is required.
- The tablet is dedicated to this app and the app is intended to remain open continuously.
- There is no custom backend and no cloud database.
- Core configuration and domain data are local.
- Use SQLite for structured persistent data.
- Store secrets/tokens using platform secure storage, not normal SQLite.
- The app requires internet for weather, transit, and Spotify, but WiZ control and ESP32 motion communication are LAN-local.
- Do not introduce Firebase, Supabase, a custom API server, or another backend unless the specification is explicitly changed.
- Do not add speculative features to v1.

## Technology

- Expo + React Native + TypeScript.
- Prefer current stable Expo-compatible packages.
- `expo-sqlite` for structured local persistence.
- Secure storage (for example `expo-secure-store`) for credentials and tokens.
- Local Expo native modules are allowed and expected where React Native/Expo JS APIs are insufficient.
- WiZ UDP transport MUST use a local Android Expo native module implemented with Kotlin/Expo Modules API unless a concrete technical blocker is documented.
- WiZ protocol/domain logic belongs in TypeScript; the native UDP module should remain a generic transport.
- The app needs a local HTTP endpoint for ESP32 motion events. Choose an Android-compatible implementation that can reliably receive requests while the app is running. Document any native code required.

## Engineering rules

- TypeScript strict mode.
- Avoid `any`; prefer explicit domain types and validated external-data types.
- Keep screens/components separate from domain and integration logic.
- UI components MUST NOT issue raw SQL, raw WiZ UDP, Spotify HTTP, weather HTTP, or Digitransit HTTP directly.
- Use service/repository boundaries.
- External API payloads must be validated/normalized before entering the domain layer.
- Use transactions for multi-table mutations that must be atomic.
- SQLite schema changes require versioned migrations.
- Preserve last-known-good external data where specified.
- Network failures must not crash the UI.
- Never log secrets, access tokens, refresh tokens, backup encryption material, or shared secrets.
- Avoid destructive migrations when a backwards-compatible migration is practical.
- All implementation MUST follow CODE_CONVENTIONS.md. When choosing between clever/compact code and clear/explicit code, prefer clear/explicit code.

## Suggested source layout

```text
src/
  app/                  # routes/screens/navigation
  components/           # shared UI
  features/             # feature-specific UI + orchestration
  db/
    migrations/
    repositories/
  domain/               # domain types/rules
  integrations/
    wiz/
    spotify/
    weather/
    transit/
    motion/
  services/
  state/
  utils/
modules/
  expo-udp/             # or equivalent local Expo native UDP module
```

The exact router/layout may differ if the project already has an established convention. Prefer consistency over unnecessary restructuring.

## Native Android requirements

The application may require native Android work for:

- UDP transport for WiZ.
- receiving ESP32 HTTP requests.
- keep-screen-awake behavior.
- immersive/kiosk-like mode.
- launch-on-boot where feasible.
- crash/process recovery where feasible.

Do not pretend an Expo Go-only solution is sufficient. This project uses development/native builds.

## WiZ rules

- V1 uses manually configured bulb IP addresses; do not spend v1 effort on automatic discovery.
- Bulbs may belong to multiple app-defined groups.
- Group operations must continue if an individual bulb fails.
- Periodically refresh actual bulb state.
- Support on/off, brightness, color temperature, RGB/color presets, groups, and custom scenes.
- Native WiZ scenes are supported where practical; custom app scenes are the dependable primary scene abstraction.
- Native module should expose UDP transport, not WiZ business logic.

## Alarm rules

Alarm semantics are safety-critical product behavior. Read `docs/product-specs/alarms.md` before changing them.

- Alarm occurrences are time windows, not fixed trigger instants.
- First valid motion during an eligible occurrence triggers it.
- Window start is inclusive; window end is exclusive.
- Only one alarm may win a motion event.
- When eligible alarms overlap, the occurrence with the earliest start time wins. Use a deterministic tie-breaker documented in the alarm spec.
- A fired occurrence is consumed even if an action fails.
- Failed actions retry independently.
- Manual “Run now” does not consume the scheduled occurrence.

## External integrations

- Spotify: Web API, user authentication, token refresh, playback to a selected Spotify Connect device, track selection from one user-configured playlist.
- Weather: provider may be chosen during implementation; it must support current conditions + hourly/day forecast and work without a custom backend. Prefer a provider usable without embedding a sensitive paid secret in the app.
- Transit: prefer Digitransit/Nysse-compatible APIs for Tampere departures, stop search, real-time information, and service notices where available.
- Verify current API requirements against official documentation during implementation; do not guess endpoint/auth behavior.

## UX rules

- Follow `docs/DESIGN.md`.
- Overview MUST fit without scrolling at the target tablet resolution.
- Detail pages may scroll.
- Persistent left sidebar navigation: Overview, Lights, Alarms, Weather, Transit, Settings.
- Support dark and light themes.
- Dense, calm, professional control-panel aesthetic. Avoid “vibe-coded,” toy-like, game-like, overly bubbly, gradient-heavy, or decorative UI.
- Large enough touch targets for a wall-mounted tablet.

## Testing

At minimum, cover:

- alarm occurrence calculation and recurrence.
- inclusive/exclusive time-window boundaries.
- overlapping alarm winner selection.
- occurrence consumption.
- action retry behavior.
- SQLite migrations/repositories.
- WiZ protocol message construction/parsing.
- external API normalization.
- backup import/export validation.

Prefer unit tests for domain rules and integration adapters, plus targeted end-to-end/integration tests for critical flows.

## Completion checklist

Before considering a change complete:

1. Read the relevant spec.
2. Implement the smallest coherent change.
3. Add/update tests.
4. Run formatter/linter.
5. Run TypeScript typecheck.
6. Run tests.
7. Run an Android build when native configuration/module code changed.
8. Update docs when behavior, architecture, schema, or setup changes.

Use the repository's actual scripts once established. If scripts are missing, add conventional commands such as `lint`, `typecheck`, `test`, and an Android development build workflow.

## Documentation discipline

If implementation reveals that a documented assumption is impossible or materially inferior, do not silently diverge. Update the relevant document with:

- the discovered constraint,
- the chosen alternative,
- why it was chosen,
- any product consequence.
