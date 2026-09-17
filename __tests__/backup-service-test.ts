import { migrateDatabase } from '@/db/migrations';
import {
  BACKUP_FORMAT_VERSION,
  BackupService,
  getBackupSummary,
  serializeStandardBackup,
} from '@/services/BackupService';

import { TestDatabaseConnection } from '../test-support/TestDatabaseConnection';

const exportedAt = new Date('2026-09-17T18:00:00.000Z');

describe('BackupService', () => {
  let database: TestDatabaseConnection;
  let service: BackupService;

  beforeEach(async () => {
    database = new TestDatabaseConnection();
    await migrateDatabase(database);
    service = new BackupService(database, '0.1.0', () => exportedAt);
  });

  afterEach(() => database.close());

  test('exports and validates portable configuration without caches, history, or secrets', async () => {
    await seedConfiguration(database);
    const backup = await service.createStandardBackup();
    const parsed = service.parseStandardBackup(serializeStandardBackup(backup));

    expect(parsed).toEqual(backup);
    expect(parsed).toMatchObject({
      format: 'home-hub-backup',
      version: BACKUP_FORMAT_VERSION,
      includesSecrets: false,
      appVersion: '0.1.0',
      exportedAt: exportedAt.toISOString(),
    });
    expect(getBackupSummary(parsed)).toEqual({
      settings: 2,
      wizDevices: 1,
      wizGroups: 1,
      wizScenes: 1,
      alarms: 1,
      transitStops: 1,
    });
    expect(JSON.stringify(parsed)).not.toContain('access-token');
    expect(JSON.stringify(parsed)).not.toContain('cached forecast');
    expect(JSON.stringify(parsed)).not.toContain('alarm-run-1');
  });

  test('replaces configuration atomically while preserving caches and diagnostics', async () => {
    await seedConfiguration(database);
    const backup = await service.createStandardBackup();
    await database.runAsync("UPDATE app_settings SET value_json = '\"light\"' WHERE key = 'theme'");
    await database.runAsync(
      "INSERT INTO app_settings VALUES ('obsolete', 'true', ?)",
      exportedAt.toISOString(),
    );

    await service.restoreStandardBackup(backup);

    await expect(
      database.getFirstAsync('SELECT value_json FROM app_settings WHERE key = ?', 'theme'),
    ).resolves.toEqual({ value_json: '"dark"' });
    await expect(
      database.getFirstAsync('SELECT key FROM app_settings WHERE key = ?', 'obsolete'),
    ).resolves.toBeNull();
    await expect(database.getFirstAsync('SELECT payload_json FROM weather_cache')).resolves.toEqual(
      { payload_json: '"cached forecast"' },
    );
    await expect(database.getFirstAsync('SELECT id FROM alarm_runs')).resolves.toBeNull();
    await expect(
      database.getFirstAsync('SELECT COUNT(*) AS count FROM diagnostic_events'),
    ).resolves.toEqual({ count: 3 });
  });

  test('rolls back all replacement changes when an imported record violates the schema', async () => {
    await seedConfiguration(database);
    const backup = await service.createStandardBackup();
    backup.data.wizDevices.push({ ...backup.data.wizDevices[0], id: 'wiz-duplicate-ip' });

    await expect(service.restoreStandardBackup(backup)).rejects.toThrow(
      'existing configuration was preserved',
    );
    await expect(
      database.getFirstAsync('SELECT name FROM wiz_devices WHERE id = ?', 'wiz-1'),
    ).resolves.toEqual({ name: 'Kitchen' });
    await expect(
      database.getFirstAsync('SELECT COUNT(*) AS count FROM wiz_devices'),
    ).resolves.toEqual({ count: 1 });
  });

  test('rejects malformed, newer, secret-containing, and broken-reference backups before import', async () => {
    expect(() => service.parseStandardBackup('{')).toThrow('not valid JSON');
    expect(() =>
      service.parseStandardBackup(JSON.stringify({ format: 'home-hub-backup', version: 99 })),
    ).toThrow('newer');

    await seedConfiguration(database);
    const backup = await service.createStandardBackup();
    expect(() =>
      service.parseStandardBackup(JSON.stringify({ ...backup, includesSecrets: true })),
    ).toThrow('not supported');
    backup.data.wizGroupDevices[0]!.device_id = 'missing';
    expect(() => service.parseStandardBackup(JSON.stringify(backup))).toThrow('references missing');
  });
});

async function seedConfiguration(database: TestDatabaseConnection): Promise<void> {
  const now = exportedAt.toISOString();
  await database.runAsync("INSERT INTO app_settings VALUES ('theme', '\"dark\"', ?)", now);
  await database.runAsync(
    "INSERT INTO app_settings VALUES ('spotify.playlist_id', '\"playlist-1\"', ?)",
    now,
  );
  await database.runAsync(
    `INSERT INTO wiz_devices (id, name, ip_address, port, enabled, is_favorite, capabilities_json, created_at, updated_at)
     VALUES ('wiz-1', 'Kitchen', '192.168.1.20', 38899, 1, 1, '{}', ?, ?)`,
    now,
    now,
  );
  await database.runAsync(
    "INSERT INTO wiz_groups VALUES ('group-1', 'Downstairs', 1, 0, ?, ?)",
    now,
    now,
  );
  await database.runAsync("INSERT INTO wiz_group_devices VALUES ('group-1', 'wiz-1')");
  await database.runAsync(
    "INSERT INTO wiz_scenes VALUES ('scene-1', 'Morning', 'custom', NULL, ?, ?)",
    now,
    now,
  );
  await database.runAsync(
    "INSERT INTO wiz_scene_targets VALUES ('target-1', 'scene-1', 'group', 'group-1', '{\"isOn\":true}')",
  );
  await database.runAsync(
    "INSERT INTO alarms VALUES ('alarm-1', 1, 'recurring', '07:00', '08:00', NULL, ?, ?)",
    now,
    now,
  );
  await database.runAsync("INSERT INTO alarm_weekdays VALUES ('alarm-1', 1)");
  await database.runAsync(
    `INSERT INTO alarm_actions (id, alarm_id, type, enabled, sort_order, delay_ms, config_json, created_at, updated_at, archived)
     VALUES ('action-1', 'alarm-1', 'wiz_activate_scene', 1, 0, 0, '{"type":"wiz_activate_scene","sceneId":"scene-1"}', ?, ?, 0)`,
    now,
    now,
  );
  await database.runAsync(
    "INSERT INTO transit_stops VALUES ('stop-1', 'Central Square', '001', 61.5, 23.76, NULL, 1, 0, '{}', ?, ?)",
    now,
    now,
  );
  await database.runAsync(
    "INSERT INTO transit_filters VALUES ('filter-1', 'stop-1', '3', NULL, 1, '{}')",
  );
  await database.runAsync(
    "INSERT INTO weather_cache VALUES ('weather', 'null', '\"cached forecast\"', ?, 'open-meteo', 1)",
    now,
  );
  await database.runAsync(
    "INSERT INTO alarm_runs VALUES ('alarm-run-1', 'alarm-1', NULL, 'manual', ?, ?, 'success', 'manual', '{}')",
    now,
    now,
  );
  await database.runAsync(
    "INSERT INTO alarm_action_runs VALUES ('action-run-1', 'alarm-run-1', 'action-1', 1, ?, ?, 'success', NULL, NULL)",
    now,
    now,
  );
  await database.runAsync(
    "INSERT INTO diagnostic_events (timestamp, level, category, message, metadata_json) VALUES (?, 'info', 'system', 'access-token must never be exported', '{}')",
    now,
  );
}
