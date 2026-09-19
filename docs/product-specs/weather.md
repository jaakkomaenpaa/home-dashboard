# Weather

## Goal

Show useful current Tampere weather at a glance and richer forecast information on a dedicated page.

## Provider

Implemented provider: Open-Meteo Forecast and Geocoding APIs. The personal,
non-commercial free endpoint requires no API key. Weather data is attributed to
Open-Meteo under CC BY 4.0 and location search data is attributed to GeoNames.
Provider responses are normalized before caching or rendering.

Codex should choose a suitable current provider after checking:

- Expo/client compatibility;
- current/hourly/daily forecast availability;
- Tampere/Finland coverage;
- rate limits;
- authentication requirements;
- whether embedding an API credential in a client is acceptable;
- licensing/attribution.

Prefer a provider that does not require a valuable confidential secret.

## Location

Default: Tampere, Finland.
Configurable in Settings.

Store a stable provider location representation and human-readable label.

## Refresh

Approximately every 10–15 minutes while app is active.
Refresh on:

- startup if cache stale;
- location change;
- manual refresh if provided.

Use backoff after failures.

## Normalized current model

Where available:

- observed/fetched time;
- temperature °C;
- feels-like °C;
- condition;
- precipitation probability;
- humidity;
- wind speed/direction;
- pressure;
- visibility.

Do not make optional provider fields mandatory to render the screen.

## Overview

Show:

- temperature;
- condition;
- feels-like;
- precipitation chance;
- compact hourly strip for remainder of day;
- updated/stale indicator.

## Weather page

Show:

- current conditions;
- hourly forecast;
- upcoming days;
- useful additional metrics;
- sunrise/sunset;
- provider attribution where required.

The main precipitation panel shows the latest observed RainViewer radar frame on
an interactive Leaflet map with OpenStreetMap base tiles. This current-radar view
does not consume Tomorrow.io quota.

An on-demand forecast-details modal uses Tomorrow.io precipitation tiles. It has
a stepped timeline from the current time through the following six hours at
30-minute intervals. A frame is requested only when the user releases the slider
on a time not yet viewed. Each frame is one georeferenced zoom-level 3 image tile
containing the configured location, rendered as a Leaflet image overlay; this
preserves map alignment while limiting each frame to one provider request. The
Update action starts a fresh timeline and invalidates the in-session layer cache.

`EXPO_PUBLIC_TOMORROW_IO_API_KEY` configures forecast access and is embedded in
the client build. The app locally records forecast requests in SQLite and displays
estimated remaining free-plan hourly and daily allowances. These values are an
estimate for this tablet, not authoritative provider account usage, because the
free tile response does not expose account quota totals. Without a key, forecast
details are disabled while current RainViewer radar remains available.

## Units

Default:

- Celsius;
- m/s for wind unless later configured otherwise.

## Failure/stale behavior

Persist last successful normalized data.

If refresh fails:

- keep rendering cached data;
- show stale/offline warning;
- show last successful update;
- do not overwrite cache with error/partial invalid response.

## Tests

- normalization;
- cache fallback;
- stale calculation;
- location change invalidates/rekeys cache;
- missing optional fields.
