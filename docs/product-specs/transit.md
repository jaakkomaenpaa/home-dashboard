# Transit

## Goal

Show useful upcoming Nysse/Tampere departures from user-selected stops.

## Provider

Prefer Digitransit/Nysse-compatible public APIs. Verify current API/auth/GraphQL/GTFS-RT requirements from official documentation during implementation.

Implemented provider: Digitransit Routing v2 Waltti GraphQL API. Digitransit requires a registered
subscription key. Home Hub prompts for this key on the Transit page and stores it in platform secure
storage. Selected stops, preferences, and normalized cached departures remain in SQLite.

An optional `EXPO_PUBLIC_DIGITRANSIT_API_KEY` environment value can provision the key for a
dedicated build. It is an embedded client value, not a secret. When configured, the environment
key takes precedence over a key saved from the Transit page.

## Stop selection

Settings/detail page should make stops easy to select:

- search by stop name/address;
- show stop name/code/location;
- add/remove selected stops;
- optionally reorder/favorite.

Do not require manually typing provider IDs.

## Departures

Normalized fields:

- provider departure/trip ID where available;
- route ID;
- route short name/number;
- destination/headsign;
- stop ID/name/code;
- platform/bay;
- scheduled departure;
- real-time departure;
- delay/realtime status;
- cancellation status if available.

## Overview

- merge departures from all selected stops;
- sort by real-time departure when available, otherwise scheduled;
- show around 10 by default;
- count configurable;
- show route, destination, minutes/time, stop, platform/bay as layout permits.

## Filters

User may optionally filter:

- route/line;
- direction/headsign;
- potentially per stop.

Filters should be easy to clear.

## Detail page

Provide:

- richer departure table;
- stop grouping/filtering;
- useful departure details on tap;
- service alerts/notices where provider supports them.

The detail page additionally provides:

- an interactive Leaflet map using keyless OpenStreetMap tiles, locally darkened to match the app,
  and markers for selected stops; map gestures temporarily take control from the surrounding page
  scroll view so panning and zooming remain reliable;
- selecting a departure fetches that trip's Digitransit geometry and stop sequence, draws the route
  on the map, and fits the viewport to it;
- journey planning between two selected stops through the Digitransit Routing v2
  `planConnection` query;
- up to three summarized journey alternatives with departure, arrival, duration, and route legs.

The first journey-planner implementation intentionally uses saved stops as endpoints. Address
geocoding and device-location permission are not required, which keeps journey planning useful on
the dedicated wall tablet without adding another location-data flow.

## Refresh

Choose a cadence appropriate for live departures and provider limits, likely tens of seconds rather than minutes when the screen is active.

Avoid excessive API traffic.

The implemented active-screen cadence is 45 seconds. Each refresh combines all selected stops into
one GraphQL request and falls back to the last successful normalized board on failure.

## Failure/stale behavior

Persist last successful normalized departure data.

On failure:

- show cached rows;
- mark stale/offline;
- show last successful update;
- do not blank the board.

## Time

Display:

- relative minutes for near departures;
- absolute 24-hour time;
- scheduled vs real-time distinction where useful.

## Tests

- stop search normalization;
- merged chronological sorting;
- realtime fallback to scheduled;
- filters;
- stale cache;
- cancelled/delayed/missing-platform cases.
