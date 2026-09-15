# Data Model

## Goals

- SQLite is the durable source of truth for structured local application data.
- The schema should support migrations and future action/widget types.
- Secrets are referenced from SQLite but stored in secure storage.
- External API cache data may be stored as normalized rows or versioned JSON payloads; choose the simplest maintainable approach.

This is a logical schema. Exact SQL types/names may be adjusted, but semantics and relationships should remain.

## Common conventions

- Primary keys: UUID/text IDs generated in the app, or INTEGER IDs if consistently used.
- Timestamps: UTC ISO-8601 text.
- Boolean: INTEGER `0/1`.
- JSON configuration columns are acceptable for extensible action/provider payloads, but validate them with typed schemas.
- Foreign keys ON.
- Add indexes for frequently queried foreign keys, enabled alarms, and chronological history.

## 1. App settings

### `app_settings`

Key/value settings that are not secrets.

Suggested fields:

- `key TEXT PRIMARY KEY`
- `value_json TEXT NOT NULL`
- `updated_at TEXT NOT NULL`

Examples:

- theme;
- weather location;
- transit departure count;
- motion HTTP port;
- Spotify default device ID;
- Spotify playlist ID.

Alternatively use typed settings tables where that improves clarity.

## 2. WiZ

### `wiz_devices`

- `id`
- `name`
- `ip_address`
- `port` (default WiZ UDP port as implementation determines)
- `enabled`
- `is_favorite`
- `capabilities_json`
- `last_state_json`
- `last_seen_at`
- `last_error`
- `created_at`
- `updated_at`

IP address should be unique unless a concrete reason says otherwise.

### `wiz_groups`

- `id`
- `name`
- `is_favorite`
- `sort_order`
- `created_at`
- `updated_at`

### `wiz_group_devices`

Many-to-many.

- `group_id`
- `device_id`
- primary key `(group_id, device_id)`

### `wiz_scenes`

App-defined scenes.

- `id`
- `name`
- `kind` — `custom` or `native_wiz`
- `native_scene_id` nullable
- `created_at`
- `updated_at`

### `wiz_scene_targets`

Allows a scene to target multiple bulbs and/or groups.

- `id`
- `scene_id`
- `target_type` — `device` | `group`
- `target_id`
- `state_json`

`state_json` may include:

- on/off;
- brightness;
- color temperature;
- RGB/color;
- native scene parameters where applicable.

When both group and device targets could overlap, scene application must avoid surprising duplicate commands. Resolve targets deterministically.

## 3. Alarms

### `alarms`

- `id`
- `enabled`
- `schedule_type` — `recurring` | `one_time`
- `start_time_local` — `HH:mm[:ss]`
- `end_time_local`
- `one_time_date` nullable — local `YYYY-MM-DD`
- `created_at`
- `updated_at`

No custom name is required.

### `alarm_weekdays`

For recurring schedules.

- `alarm_id`
- `weekday` — ISO weekday `1..7`
- primary key `(alarm_id, weekday)`

This supports arbitrary individual weekday selection.

### `alarm_actions`

- `id`
- `alarm_id`
- `type` — initially `spotify_play_track` | `wiz_activate_scene`
- `enabled`
- `sort_order`
- `delay_ms` default `0`
- `config_json`
- `created_at`
- `updated_at`
- `archived` — preserves actions referenced by run history after removal from the alarm

Spotify config example:

```json
{
  "trackId": "...",
  "trackUri": "...",
  "deviceId": null
}
```

WiZ config example:

```json
{
  "sceneId": "..."
}
```

### `alarm_occurrences`

Persist consumed/fired occurrences.

- `id`
- `alarm_id`
- `occurrence_key` UNIQUE
- `scheduled_start_at`
- `scheduled_end_at`
- `status` — `fired` (future statuses may be added)
- `triggered_at`
- `motion_device`
- `created_at`

`occurrence_key` must uniquely identify one scheduled occurrence, e.g. `<alarm-id>:<local-date>:<start-time>` or equivalent.

The atomic insert/update of this row is the guard against duplicate firing.

### `alarm_runs`

Represents scheduled triggers and manual test runs.

- `id`
- `alarm_id`
- `occurrence_id` nullable for manual run
- `run_type` — `scheduled` | `manual`
- `started_at`
- `completed_at`
- `overall_status` — `running` | `success` | `partial_failure` | `failed`
- `trigger_source` — `motion` | `manual`
- `trigger_metadata_json`

### `alarm_action_runs`

- `id`
- `alarm_run_id`
- `alarm_action_id`
- `attempt_count`
- `started_at`
- `completed_at`
- `status` — `pending` | `success` | `failed`
- `error_code` nullable
- `error_message` nullable

Do not store secrets in error messages.

### Missed occurrences

Do not pre-create every future occurrence.

A missed window can be inferred from schedule/time. If the UI needs explicit expiry history, create a lightweight history/event record lazily, but do not require a background job solely to materialize missed occurrences.

## 4. Transit

### `transit_stops`

- `id` — provider stop ID
- `name`
- `code` nullable
- `latitude`
- `longitude`
- `platform_hint` nullable
- `is_selected`
- `sort_order`
- `metadata_json`
- `created_at`
- `updated_at`

### `transit_filters`

- `id`
- `stop_id` nullable
- `route_id` nullable
- `direction_id/headsign` nullable
- `enabled`
- `config_json`

Could be simplified into settings if filters remain trivial.

### `transit_cache`

- `cache_key PRIMARY KEY`
- `payload_json`
- `fetched_at`
- `provider`
- `schema_version`

Cache normalized departure data sufficient to render last-known-good state.

## 5. Weather

### `weather_cache`

- `cache_key PRIMARY KEY`
- `location_json`
- `payload_json`
- `fetched_at`
- `provider`
- `schema_version`

The normalized payload should contain current/hourly/daily data used by the UI.

Weather location itself may be stored in `app_settings`.

## 6. Spotify

Non-secret configuration in SQLite/settings:

- playlist ID;
- default playback device ID;
- cached device display name;
- cached playlist/track metadata as optional cache.

Secrets/tokens are stored in secure storage.

Optional:

### `spotify_track_cache`

- `track_id PRIMARY KEY`
- `uri`
- `name`
- `artists_json`
- `album_name`
- `image_url`
- `playlist_id`
- `updated_at`

## 7. Diagnostics

### `diagnostic_events`

- `id`
- `timestamp`
- `level` — `debug` | `info` | `warn` | `error`
- `category` — `wiz` | `spotify` | `weather` | `transit` | `motion` | `alarm` | `system`
- `message`
- `metadata_json`

Bound retention, e.g. max rows and/or max age.

### `integration_status`

Optional materialized status table:

- `integration PRIMARY KEY`
- `status`
- `last_success_at`
- `last_error_at`
- `last_error_summary`
- `metadata_json`

Could instead be derived from repositories/cache/diagnostics.

## 8. Secure storage keys

Suggested logical keys:

- `spotify.access_token`
- `spotify.refresh_token`
- `spotify.token_metadata`
- `motion.shared_secret`
- `weather.api_key` if needed
- `transit.api_key` if needed
- `backup.encryption_key` if needed

Do not include actual secrets in documentation or source control.

## 9. Backup representation

Export domain objects, not raw SQLite database pages.

Benefits:

- schema evolution;
- validation;
- portability;
- selective secret inclusion.

Backup should include:

- settings;
- WiZ devices/groups/scenes;
- alarms/actions;
- selected transit stops/filters;
- relevant non-secret Spotify config;
- optionally history/logs (decide whether useful; configuration backup should not require them).

Caches generally do not need export.

Full backup may additionally include secure-store secrets in an encrypted secrets section.

## 10. Migration strategy

- Maintain integer schema version.
- One migration per version.
- Migration runs before repositories are used.
- Migration failure must surface a clear fatal/setup error rather than silently resetting data.
- Backup before destructive migrations when practical.
- Tests should create databases from version 0 and upgrade through all migrations.
