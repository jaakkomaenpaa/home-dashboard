import { DatabaseMigration } from './types';

const initialSchemaSql = `
CREATE TABLE app_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE wiz_devices (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  ip_address TEXT NOT NULL UNIQUE,
  port INTEGER NOT NULL DEFAULT 38899 CHECK (port BETWEEN 1 AND 65535),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  is_favorite INTEGER NOT NULL DEFAULT 0 CHECK (is_favorite IN (0, 1)),
  capabilities_json TEXT,
  last_state_json TEXT,
  last_seen_at TEXT,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE wiz_groups (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  is_favorite INTEGER NOT NULL DEFAULT 0 CHECK (is_favorite IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE wiz_group_devices (
  group_id TEXT NOT NULL REFERENCES wiz_groups(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL REFERENCES wiz_devices(id) ON DELETE CASCADE,
  PRIMARY KEY (group_id, device_id)
);

CREATE TABLE wiz_scenes (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('custom', 'native_wiz')),
  native_scene_id INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE wiz_scene_targets (
  id TEXT PRIMARY KEY NOT NULL,
  scene_id TEXT NOT NULL REFERENCES wiz_scenes(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('device', 'group')),
  target_id TEXT NOT NULL,
  state_json TEXT NOT NULL
);

CREATE TABLE alarms (
  id TEXT PRIMARY KEY NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  schedule_type TEXT NOT NULL CHECK (schedule_type IN ('recurring', 'one_time')),
  start_time_local TEXT NOT NULL,
  end_time_local TEXT NOT NULL,
  one_time_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (
    (schedule_type = 'recurring' AND one_time_date IS NULL) OR
    (schedule_type = 'one_time' AND one_time_date IS NOT NULL)
  )
);

CREATE TABLE alarm_weekdays (
  alarm_id TEXT NOT NULL REFERENCES alarms(id) ON DELETE CASCADE,
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  PRIMARY KEY (alarm_id, weekday)
);

CREATE TABLE alarm_actions (
  id TEXT PRIMARY KEY NOT NULL,
  alarm_id TEXT NOT NULL REFERENCES alarms(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('spotify_play_track', 'wiz_activate_scene')),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  delay_ms INTEGER NOT NULL DEFAULT 0 CHECK (delay_ms >= 0),
  config_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE alarm_occurrences (
  id TEXT PRIMARY KEY NOT NULL,
  alarm_id TEXT NOT NULL REFERENCES alarms(id) ON DELETE CASCADE,
  occurrence_key TEXT NOT NULL UNIQUE,
  scheduled_start_at TEXT NOT NULL,
  scheduled_end_at TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status = 'fired'),
  triggered_at TEXT NOT NULL,
  motion_device TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE alarm_runs (
  id TEXT PRIMARY KEY NOT NULL,
  alarm_id TEXT NOT NULL REFERENCES alarms(id) ON DELETE CASCADE,
  occurrence_id TEXT REFERENCES alarm_occurrences(id) ON DELETE SET NULL,
  run_type TEXT NOT NULL CHECK (run_type IN ('scheduled', 'manual')),
  started_at TEXT NOT NULL,
  completed_at TEXT,
  overall_status TEXT NOT NULL CHECK (
    overall_status IN ('running', 'success', 'partial_failure', 'failed')
  ),
  trigger_source TEXT NOT NULL CHECK (trigger_source IN ('motion', 'manual')),
  trigger_metadata_json TEXT NOT NULL
);

CREATE TABLE alarm_action_runs (
  id TEXT PRIMARY KEY NOT NULL,
  alarm_run_id TEXT NOT NULL REFERENCES alarm_runs(id) ON DELETE CASCADE,
  alarm_action_id TEXT NOT NULL REFERENCES alarm_actions(id) ON DELETE RESTRICT,
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  started_at TEXT,
  completed_at TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending', 'success', 'failed')),
  error_code TEXT,
  error_message TEXT
);

CREATE TABLE transit_stops (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  code TEXT,
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  platform_hint TEXT,
  is_selected INTEGER NOT NULL DEFAULT 0 CHECK (is_selected IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  metadata_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE transit_filters (
  id TEXT PRIMARY KEY NOT NULL,
  stop_id TEXT REFERENCES transit_stops(id) ON DELETE CASCADE,
  route_id TEXT,
  direction_id TEXT,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  config_json TEXT NOT NULL
);

CREATE TABLE transit_cache (
  cache_key TEXT PRIMARY KEY NOT NULL,
  payload_json TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  provider TEXT NOT NULL,
  schema_version INTEGER NOT NULL
);

CREATE TABLE weather_cache (
  cache_key TEXT PRIMARY KEY NOT NULL,
  location_json TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  provider TEXT NOT NULL,
  schema_version INTEGER NOT NULL
);

CREATE TABLE spotify_track_cache (
  track_id TEXT PRIMARY KEY NOT NULL,
  uri TEXT NOT NULL,
  name TEXT NOT NULL,
  artists_json TEXT NOT NULL,
  album_name TEXT,
  image_url TEXT,
  playlist_id TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE diagnostic_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  timestamp TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('debug', 'info', 'warn', 'error')),
  category TEXT NOT NULL CHECK (
    category IN ('system', 'database', 'motion', 'alarm', 'wiz', 'spotify', 'weather', 'transit', 'backup')
  ),
  message TEXT NOT NULL,
  metadata_json TEXT NOT NULL
);

CREATE TABLE integration_status (
  integration TEXT PRIMARY KEY NOT NULL,
  status TEXT NOT NULL,
  last_success_at TEXT,
  last_error_at TEXT,
  last_error_summary TEXT,
  metadata_json TEXT NOT NULL
);

CREATE INDEX idx_wiz_group_devices_device ON wiz_group_devices(device_id);
CREATE INDEX idx_wiz_scene_targets_scene ON wiz_scene_targets(scene_id);
CREATE INDEX idx_alarm_enabled ON alarms(enabled);
CREATE INDEX idx_alarm_actions_alarm ON alarm_actions(alarm_id, sort_order);
CREATE INDEX idx_alarm_occurrences_alarm ON alarm_occurrences(alarm_id, scheduled_start_at);
CREATE INDEX idx_alarm_runs_alarm ON alarm_runs(alarm_id, started_at DESC);
CREATE INDEX idx_alarm_action_runs_run ON alarm_action_runs(alarm_run_id);
CREATE INDEX idx_transit_stops_selected ON transit_stops(is_selected, sort_order);
CREATE INDEX idx_transit_filters_stop ON transit_filters(stop_id);
CREATE INDEX idx_spotify_track_cache_playlist ON spotify_track_cache(playlist_id);
CREATE INDEX idx_diagnostic_events_timestamp ON diagnostic_events(timestamp DESC);
CREATE INDEX idx_diagnostic_events_category ON diagnostic_events(category, timestamp DESC);
`;

export const initialSchemaMigration: DatabaseMigration = {
  version: 1,
  name: 'initial_schema',
  migrate: async (database) => database.execAsync(initialSchemaSql),
};
