# Alarms

## Concept

An alarm is a motion-triggered schedule window.

Unlike a normal alarm that fires at exactly 07:30, Home Hub can define:

> Monday–Friday, 07:30–08:00

The first valid ESP32 motion event during that occurrence triggers the alarm.

## Schedule types

### Recurring

- selected individual weekdays;
- start time;
- end time;
- enabled/disabled.

### One-time

- one calendar date;
- start time;
- end time;
- enabled/disabled.

No custom alarm name is required.

## Window semantics

For an occurrence `[start, end)`:

- `start` is inclusive;
- `end` is exclusive.

Example:

- 07:30:00 qualifies;
- 07:59:59 qualifies;
- 08:00:00 does not.

### Overnight windows

If end time is earlier than or equal to start time, v1 should either:
A. support an overnight window ending on the following day, or
B. reject it with clear validation.

Preferred: support overnight windows if recurrence calculation remains well-tested. If not implemented in the first milestone, explicitly validate `end > start` and document the limitation rather than guessing.

Implemented behavior: overnight windows are supported. When the end time is earlier than or equal to the start time, the end belongs to the following local calendar day. The selected weekday is the weekday on which the window starts.

## Motion processing

On valid motion:

1. calculate all currently eligible enabled occurrences;
2. exclude already consumed occurrences;
3. choose one winner;
4. atomically consume it;
5. dispatch actions.

## Overlap

Only one alarm triggers per motion event.

Winner:

1. earliest occurrence start;
2. if same start, earliest alarm creation timestamp;
3. if still tied, stable ID ordering.

## Occurrence consumption

A scheduled occurrence is consumed immediately when selected as winner, before external actions execute.

Consequences:

- subsequent motion does not trigger it again;
- Spotify/WiZ failure does not make it eligible again;
- app restart does not make it eligible again because occurrence state is persisted.

## Recurring alarm after firing

The alarm itself stays enabled.
Its next scheduled occurrence becomes eligible normally.

This mirrors normal repeating alarm behavior: “off for this occurrence,” not permanently disabled.

## One-time alarm after firing

Persist the alarm record but set `enabled = false`.
Do not auto-delete/archive.

User can manually delete it later.

## Missed window

If no motion occurs:

- nothing fires;
- after the end time it is no longer eligible;
- recurring alarm waits for next occurrence;
- one-time alarm behavior after a missed window: keep it saved but disable it once the date/window has passed, or clearly show it as expired and require explicit re-enable/date change.

Preferred v1: automatically disable an expired one-time alarm because its configured occurrence can never happen again, while keeping the record.

## Actions

V1:

- Spotify play track;
- WiZ activate scene.

Alarm may have multiple actions.

Each action:

- enabled;
- order;
- delay;
- type-specific config.

Default delay: 0.

Delays are relative to alarm trigger, not cumulative, unless UI explicitly states otherwise.

Example:

- Spotify delay 0s;
- WiZ delay 30s;
  means Spotify at trigger and WiZ approximately 30s after trigger.

## Action retry

An alarm remains consumed regardless of action outcome.

Recommended v1 policy:

- up to 3 total attempts per action;
- initial immediately at scheduled action time;
- retry after ~2 seconds;
- retry after ~5 seconds;
- classify non-retryable errors where possible.

Implemented retry convention: 3 attempts total (initial attempt, then retries after 2 seconds and 5 seconds). Permanent errors stop immediately.

Record final outcome.

## Run now

- available from alarm detail;
- executes configured enabled actions;
- respects configured delays;
- does NOT consume any scheduled occurrence;
- creates a manual alarm-run history record.

## Alarm editor

Flow:

1. schedule/window;
2. recurrence or one-time date;
3. actions;
4. save.

Allow:

- add/remove/reorder actions;
- per-action delay;
- Spotify track selection;
- optional Spotify device override;
- WiZ scene selection.

## History

Show recent alarm runs:

- trigger time;
- scheduled window;
- manual/scheduled;
- action summaries;
- success/partial failure/failure;
- retry outcome.

Expired/missed occurrences may be shown where useful, but do not require a background service just to create history rows.

## Next occurrence

Compute and show the next eligible future occurrence for enabled alarms.

## Timezone/DST

Schedules are human local-time schedules.
Use configured/device local timezone and a timezone-aware date-time library/API.

On DST transitions, prefer predictable wall-clock behavior and add tests if relevant to the chosen implementation.

## Tests required

- weekday recurrence;
- one-time occurrence;
- start inclusive/end exclusive;
- before/after window;
- overlapping winner;
- identical-start tie-break;
- consumed occurrence cannot re-fire;
- recurring next occurrence;
- one-time disable after fire;
- missed occurrence;
- manual run not consumed;
- action delays;
- retry behavior;
- app restart/persisted occurrence;
- overnight behavior if supported.
