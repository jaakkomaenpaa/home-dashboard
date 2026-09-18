# Overview

## Goal

Provide the most useful information and controls in one no-scroll landscape dashboard.

## Required widgets

1. Date + clock
2. Current weather + compact hourly forecast
3. Merged transit departures
4. Favorite WiZ light-group shortcuts
5. Upcoming alarm(s)

## Clock/date

- Date format: `D.M.YYYY`, e.g. `14.9.2026`.
- 24-hour time.
- Seconds always visible.
- Seconds may be visually muted.

## Weather

Show:

- current temperature;
- condition;
- feels-like;
- precipitation chance;
- compact hourly/remainder-of-day forecast;
- last-updated/stale state.

Do not overload the overview with all detailed weather metrics.

## Transit

- Merge departures from all selected stops.
- Sort chronologically by best available real-time departure.
- Default display count around 10; actual count is configurable and layout may cap what fits.
- Show route, destination, relative minutes/time, stop, platform/bay where space permits.
- Show stale/offline state without removing cached rows.

## Lights

Show favorite groups only.
Each shortcut:

- group name;
- on/off;
- brightness control if it fits without harming layout;
- current/reachable state where practical.

Tapping opens Lights detail.

## Alarms

Show next upcoming enabled occurrence.
If space allows, show more than one.

Display:

- date/day;
- time window;
- recurrence/one-time hint;
- enabled state;
- concise action summary.

## Layout constraint

Overview MUST NOT vertically scroll at the supported target tablet resolution. Prioritize information rather than adding more widgets.

The implemented 1280×800 immersive tablet layout uses two fixed rows after the persistent sidebar.
The date/clock and weather share the top row. The lower row places the merged departure board on
the left and stacked favorite-light and upcoming-alarm cards on the right. Widget rows are capped
to preserve the no-scroll guarantee.

## Refresh

- Clock: every second.
- WiZ state: periodic and on interaction.
- Weather: provider refresh cadence (~10–15 min).
- Transit: choose a useful real-time cadence within provider limits.
- Alarms: recompute next occurrences when time/schedule changes.
