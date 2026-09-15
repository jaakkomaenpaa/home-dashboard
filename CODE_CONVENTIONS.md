# Code Conventions

## Purpose

Home Hub should be easy to understand, modify, and debug.

Prefer clear and obvious code over clever, overly abstract, or unnecessarily compact code.

A developer should generally be able to understand what a file, function, variable, component, or service does from its name and location.

## Core Principle

**Optimize for readability and maintainability.**

When choosing between:

- clever code and obvious code;
- short code and readable code;
- abstraction and straightforward implementation;
- generic architecture and domain-specific architecture;

prefer the solution that makes the intent of the application easiest to understand.

Do not introduce abstractions merely to reduce line count.

---

## Naming

Use descriptive, logical names.

Prefer:

```ts
const nextAlarmOccurrence = ...
const selectedTransitStops = ...
const reachableBulbs = ...
const weatherRefreshIntervalMs = ...
```

Avoid vague names such as:

```ts
const data = ...
const info = ...
const temp = ...
const value = ...
const result = ...
const obj = ...
```

unless the meaning is genuinely obvious from a very small local context.

### Booleans

Boolean names should describe the condition.

Prefer:

```ts
isEnabled;
isLoading;
isReachable;
hasTriggered;
shouldRetry;
canPlayTrack;
```

Avoid:

```ts
enabledFlag;
status;
check;
state;
```

when a more precise boolean name is possible.

### Functions

Function names should describe what the function does.

Prefer:

```ts
getNextAlarmOccurrence();
findEligibleAlarms();
activateWizScene();
refreshWeatherForecast();
saveTransitStop();
handleMotionDetected();
```

Avoid vague names such as:

```ts
process();
handle();
execute();
doThing();
update();
```

unless the surrounding abstraction makes the meaning unambiguous.

---

## Files and Directories

Place code where a developer would logically expect to find it.

Organize primarily by domain/feature and responsibility.

For example:

```text
src/
  components/
  db/
  domain/
  features/
    alarms/
    lights/
    overview/
    settings/
    transit/
    weather/
  integrations/
    motion/
    spotify/
    transit/
    weather/
    wiz/
  services/
  utils/
```

Do not create arbitrary directories such as:

```text
helpers/
misc/
commonStuff/
other/
temp/
```

when the code has a clear domain or responsibility.

A file should generally have one clear purpose.

If a file becomes difficult to understand because it contains several unrelated responsibilities, split it.

---

## React Components

Components should represent logical pieces of the interface.

Prefer components such as:

```text
WeatherSummary
HourlyForecast
DepartureBoard
LightGroupControl
BrightnessSlider
AlarmActionList
AlarmScheduleEditor
IntegrationStatus
```

Avoid splitting the UI into tiny components solely to reduce line count.

For example, a component containing only a wrapper and one label usually does not need to exist unless it is reused or represents a meaningful design-system primitive.

Likewise, avoid enormous screen components containing networking, database access, domain logic, and UI rendering in the same file.

Screens should primarily compose components and coordinate feature-level behavior.

---

## Component Boundaries

Extract a component when at least one of the following is true:

1. It represents a meaningful UI concept.
2. It is reused.
3. It has substantial internal behavior.
4. Extracting it makes the parent significantly easier to understand.
5. It forms part of the shared design system.

Do not extract components merely because a JSX block is several lines long.

---

## Functions

Functions should have a clear responsibility.

Prefer:

```ts
const eligibleAlarms = findEligibleAlarms(alarms, motionTime);
const selectedAlarm = selectAlarmForMotion(eligibleAlarms);
await consumeAlarmOccurrence(selectedAlarm);
await executeAlarmActions(selectedAlarm);
```

over one large function that performs all of these operations internally.

However, do not fragment simple logic into excessive layers of tiny functions.

The goal is understandable control flow.

---

## Control Flow

Prefer straightforward control flow.

Use early returns when they reduce nesting.

Prefer:

```ts
if (!alarm.enabled) {
  return;
}

if (!isWithinAlarmWindow(alarm, now)) {
  return;
}

await triggerAlarm(alarm);
```

over deeply nested conditions.

Avoid clever chained expressions when ordinary statements communicate the behavior better.

---

## TypeScript

Use strict TypeScript.

Avoid `any`.

Prefer explicit domain types:

```ts
type AlarmSchedule = ...
type WizDevice = ...
type TransitDeparture = ...
type WeatherForecast = ...
```

External API responses should not automatically become domain objects.

Validate and normalize external data at integration boundaries.

Avoid unnecessarily complicated generic types.

If a generic abstraction is harder to understand than several explicit domain types, prefer the explicit domain types.

---

## Domain Logic

Important application behavior should be expressed using domain terminology.

For example:

```ts
findEligibleAlarmOccurrences();
selectWinningAlarmOccurrence();
consumeAlarmOccurrence();
executeAlarmActions();
```

is preferable to generic abstractions such as:

```ts
filterItems();
selectItem();
updateState();
runHandlers();
```

The code should reflect the language used in the product specifications.

---

## Database Code

Database access belongs in repositories or clearly defined persistence modules.

UI components must not contain raw SQL.

Prefer:

```ts
const alarms = await alarmRepository.getEnabledAlarms();
```

rather than issuing SQL from a React component.

Repository methods should use domain-oriented names.

SQL itself should also remain readable. Avoid excessively compressed queries.

---

## Integrations

Keep protocol-specific logic inside its integration.

Examples:

```text
integrations/wiz/
integrations/spotify/
integrations/weather/
integrations/transit/
integrations/motion/
```

The rest of the application should not need to understand raw WiZ messages, Spotify HTTP payloads, Digitransit GraphQL responses, or weather-provider response formats.

Normalize external data into application domain models.

---

## Constants

Do not scatter unexplained numbers or strings through the code.

Prefer:

```ts
const DEFAULT_MOTION_SERVER_PORT = 8765;
const WIZ_REQUEST_TIMEOUT_MS = 1500;
const WEATHER_REFRESH_INTERVAL_MS = 15 * 60 * 1000;
```

over:

```ts
startServer(8765);
setTimeout(..., 1500);
```

Constants should live near their domain unless they are genuinely application-wide.

---

## Comments

Comments should explain **why**, not restate **what** the code already says.

Good:

```ts
// Mark the occurrence as consumed before starting external actions.
// Otherwise another motion request could trigger the same occurrence
// while Spotify or WiZ is still processing.
await consumeAlarmOccurrence(occurrence);
```

Bad:

```ts
// Set enabled to false.
alarm.enabled = false;
```

Do not use comments to compensate for confusing code. Improve the code first.

---

## Error Handling

Errors should contain useful context.

Prefer:

```ts
throw new Error(
  `Failed to query WiZ bulb ${device.name} at ${device.ipAddress}`,
);
```

over:

```ts
throw new Error('Request failed');
```

Never include secrets or authentication tokens in errors or logs.

Expected failures such as unreachable bulbs or unavailable APIs should be represented cleanly rather than treated as unexpected application crashes.

---

## Abstractions

Do not create abstractions before they are useful.

Avoid unnecessary:

- factories;
- managers;
- providers;
- registries;
- generic repositories;
- event buses;
- dependency-injection frameworks;
- wrapper layers;

unless they solve a concrete problem in this application.

A small amount of duplication is preferable to a difficult abstraction.

When the same meaningful pattern occurs repeatedly, refactor it deliberately.

---

## Dependencies

Do not add a dependency for something that can be implemented clearly with a small amount of straightforward code.

Add dependencies when they provide meaningful value, particularly for:

- security;
- protocols;
- date/time handling;
- validated platform behavior;
- complex standards.

Prefer maintained and well-understood dependencies.

---

## Formatting

Use the repository's formatter and lint rules consistently.

Do not manually introduce alternative formatting styles.

Keep imports organized and remove unused code.

Do not leave:

- commented-out implementations;
- abandoned experiments;
- unused components;
- dead feature flags;
- TODOs without useful context.

---

## Complexity

Do not optimize prematurely.

This application runs on one dedicated tablet for one user.

Prefer the simplest architecture that reliably satisfies the requirements.

Do not build infrastructure intended for hypothetical millions of users, distributed systems, cloud scaling, or multi-tenant operation.

At the same time, reliability matters because the app is intended to run continuously.

Spend complexity where it provides real value:

- alarm correctness;
- persistence;
- networking;
- retry behavior;
- Android lifecycle;
- diagnostics.

Keep ordinary application code simple.

---

## When Unsure

When multiple implementations are equally valid, choose the one that:

1. is easiest to read;
2. uses the clearest names;
3. has the most obvious file location;
4. follows existing project patterns;
5. requires the fewest concepts to understand;
6. is easiest to debug;
7. satisfies the specification without speculative functionality.

**Clear, boring, predictable code is preferred over clever code.**
