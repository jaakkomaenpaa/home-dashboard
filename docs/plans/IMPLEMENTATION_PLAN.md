# Implementation Plan

## Principle

Build the application in vertical, testable layers. Do not start by implementing every screen with mocked data and postpone the hard native/alarm work until the end.

Each phase should leave the repository buildable.

## Phase 0 — Repository/bootstrap

### Deliverables

- Expo React Native TypeScript project.
- Android landscape configuration.
- development build workflow.
- strict TypeScript.
- lint/format/typecheck/test scripts.
- base navigation/sidebar shell.
- dark/light theme tokens.
- documentation committed.

### Validation

- app builds and launches on target Android tablet/emulator;
- landscape works;
- sidebar routes render;
- tests/typecheck/lint pass.

## Phase 1 — Persistence foundation

### Deliverables

- `expo-sqlite` setup;
- foreign keys/WAL as appropriate;
- migration runner;
- repositories;
- secure-storage wrapper;
- diagnostic logger;
- settings repository.

Implement initial schema from `docs/DATA_MODEL.md`.

### Tests

- fresh DB migration;
- upgrade migration harness;
- CRUD repositories;
- transaction rollback;
- diagnostic pruning.

## Phase 2 — WiZ native transport + Lights vertical slice

### Native

Create/refactor local Expo Kotlin UDP module.

- generic `sendUdp`;
- timeout;
- response;
- safe exception mapping.

### TypeScript

- WiZ protocol adapter;
- status query;
- set on/off;
- brightness;
- color temperature;
- color;
- capability/state normalization.

### UI

- add/edit device by name/IP;
- connection test;
- device list;
- control one bulb;
- periodic refresh.

Then add:

- groups;
- many-to-many membership;
- group fan-out;
- partial failure reporting;
- custom scenes;
- favorites.

### Validation

Test on real WiZ bulb(s), not only mocks.

## Phase 3 — Motion HTTP listener

### Deliverables

- reliable Android-compatible inbound HTTP listener;
- configurable port default 8765;
- shared-secret auth;
- payload validation;
- health state;
- last-motion diagnostics.

If JS server is unreliable/unsupported, implement a small local Expo native module.

### Validation

From another LAN device:

```text
POST http://TABLET_IP:8765/motion-detected
```

Verify:

- valid secret accepted;
- invalid rejected;
- malformed payload rejected;
- app remains responsive;
- event reaches domain handler.

## Phase 4 — Alarm domain engine

Implement before Spotify integration.

### Deliverables

- schedule types;
- occurrence calculation;
- weekday selection;
- one-time dates;
- inclusive/exclusive boundaries;
- overlap winner;
- atomic occurrence consumption;
- recurring behavior;
- one-time disable;
- manual run;
- alarm/action/run persistence;
- history.

Use fake action executors first.

### Tests

Implement every test listed in `product-specs/alarms.md`.

This phase is a hard gate: do not integrate real Spotify until alarm semantics are reliable.

## Phase 5 — WiZ alarm action

### Deliverables

- `wiz_activate_scene` executor;
- delayed execution;
- retry framework;
- action-run history;
- partial-failure diagnostics.

### Validation

Motion during an active test window triggers a real WiZ scene exactly once.

## Phase 6 — Spotify

### Deliverables

- OAuth/PKCE per current Spotify docs;
- secure token storage;
- refresh;
- playlist ID configuration/validation;
- playlist track browser/search;
- device list/default selection;
- playback action executor;
- optional per-alarm device override;
- typed retryable errors.

### Validation

- auth survives restart;
- refresh works;
- configured track plays on selected device;
- unavailable device produces useful error;
- alarm remains consumed on playback failure;
- retries are recorded.

## Phase 7 — Alarm UI

Implement approved design:

- list;
- enable/disable;
- editor;
- weekday/date;
- start/end;
- actions;
- delay;
- Spotify track picker;
- WiZ scene picker;
- Run now;
- upcoming occurrences;
- history.

Validate tablet touch ergonomics.

## Phase 8 — Weather

### Provider selection

Research current official/provider documentation at implementation time.

Record choice in `ARCHITECTURE.md`:

- provider;
- auth;
- rate limit;
- attribution;
- why chosen.

### Deliverables

- location config;
- normalized adapter;
- cache;
- stale behavior;
- overview widget;
- Weather page;
- current/hourly/daily data;
- optional radar only if straightforward.

## Phase 9 — Transit

### Provider

Verify current Digitransit/Nysse API.

### Deliverables

- stop search;
- selected stops;
- departure adapter;
- merged sorting;
- configurable count;
- filters;
- cache/stale state;
- overview widget;
- Transit page;
- service alerts/details where practical.

Do not build map/journey planner unless explicitly added to scope.

## Phase 10 — Overview

Compose approved no-scroll dashboard:

- date/clock with seconds;
- weather;
- transit;
- favorite lights;
- upcoming alarm(s).

Test at exact target tablet resolution and font scale.

This phase is complete only when Overview does not scroll and remains readable.

## Phase 11 — Settings + diagnostics

Implement grouped Settings:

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

Add integration health tests and log viewer.

## Phase 12 — Backup/restore

### Standard backup first

- versioned JSON;
- export;
- validate;
- import/replace transaction;
- failure rollback.

### Full backup

Only implement secret export if it can be done securely.
Prefer passphrase-encrypted authenticated encryption.
Do not invent custom cryptography.

## Phase 13 — Dedicated-tablet behavior

Implement/test:

- keep awake;
- landscape lock;
- immersive UI;
- start on boot where feasible;
- kiosk-like behavior;
- crash/process recovery where feasible.

Document manual Android setup required for stronger kiosk/device-owner behavior.

Test actual reboot behavior on the target tablet.

## Phase 14 — Polish/reliability

### Reliability

- network backoff;
- API rate handling;
- stale indicators;
- lifecycle restart of listener/pollers;
- bounded logs;
- startup migration errors;
- no unhandled promise rejections;
- offline/LAN-only behavior where applicable.

### UX

- light theme parity;
- loading/error states;
- confirmations;
- touch targets;
- accessibility labels;
- no overview scroll;
- no accidental “vibe-code” visual drift.

## Definition of done for v1

- clean install and migration;
- reboot tablet → app returns to usable dashboard with documented setup;
- screen remains awake;
- WiZ control works;
- ESP32 event is accepted/authenticated;
- active alarm fires exactly once;
- recurring alarm is eligible next occurrence;
- one-time alarm disables after firing;
- Spotify action works;
- WiZ scene action works;
- action failures retry and are visible;
- weather works + stale cache;
- transit works + stale cache;
- overview fits;
- backup/restore works;
- diagnostics expose integration state;
- no custom backend exists.

## Suggested first Codex task

After bootstrap, ask Codex:

> Read `AGENTS.md`, `docs/PRODUCT.md`, `ARCHITECTURE.md`, `docs/DATA_MODEL.md`, and `docs/plans/IMPLEMENTATION_PLAN.md`. Inspect the repository. Implement Phase 1 (persistence foundation) only. Add tests and run all validation. Do not begin later phases. Update documentation if implementation constraints require a change.
