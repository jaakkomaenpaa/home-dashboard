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

Radar is provided by RainViewer's public weather-map API. The weather page embeds
an interactive Leaflet map in an Android WebView, with OpenStreetMap base tiles,
the latest RainViewer precipitation layer, and a marker for the configured weather
location. This separation is necessary because Open-Meteo supplies forecast data
but does not supply radar imagery. If radar metadata or web content cannot load,
the UI falls back to the hourly precipitation-probability chart.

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
