import { DatabaseConnection, DatabaseValue } from '@/db/connection';
import { currentDatabaseVersion } from '@/db/migrations';
import { DiagnosticEventRepository } from '@/db/repositories/DiagnosticEventRepository';
import { parseStoredJson } from '@/db/repositories/json';

export const BACKUP_FORMAT = 'home-hub-backup';
export const BACKUP_FORMAT_VERSION = 1;

type BackupRecord = Record<string, DatabaseValue>;

export type StandardBackupData = {
  settings: BackupRecord[];
  wizDevices: BackupRecord[];
  wizGroups: BackupRecord[];
  wizGroupDevices: BackupRecord[];
  wizScenes: BackupRecord[];
  wizSceneTargets: BackupRecord[];
  alarms: BackupRecord[];
  alarmWeekdays: BackupRecord[];
  alarmActions: BackupRecord[];
  transitStops: BackupRecord[];
  transitFilters: BackupRecord[];
};

export type StandardBackup = {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_FORMAT_VERSION;
  exportedAt: string;
  includesSecrets: false;
  appVersion: string;
  databaseVersion: number;
  data: StandardBackupData;
};

export type BackupSummary = {
  settings: number;
  wizDevices: number;
  wizGroups: number;
  wizScenes: number;
  alarms: number;
  transitStops: number;
};

type TableDefinition = {
  key: keyof StandardBackupData;
  table: string;
  columns: readonly string[];
  select?: string;
};

const tableDefinitions: readonly TableDefinition[] = [
  {
    key: 'settings',
    table: 'app_settings',
    columns: ['key', 'value_json', 'updated_at'],
  },
  {
    key: 'wizDevices',
    table: 'wiz_devices',
    columns: [
      'id',
      'name',
      'ip_address',
      'port',
      'enabled',
      'is_favorite',
      'capabilities_json',
      'created_at',
      'updated_at',
    ],
  },
  {
    key: 'wizGroups',
    table: 'wiz_groups',
    columns: ['id', 'name', 'is_favorite', 'sort_order', 'created_at', 'updated_at'],
  },
  {
    key: 'wizGroupDevices',
    table: 'wiz_group_devices',
    columns: ['group_id', 'device_id'],
  },
  {
    key: 'wizScenes',
    table: 'wiz_scenes',
    columns: ['id', 'name', 'kind', 'native_scene_id', 'created_at', 'updated_at'],
  },
  {
    key: 'wizSceneTargets',
    table: 'wiz_scene_targets',
    columns: ['id', 'scene_id', 'target_type', 'target_id', 'state_json'],
  },
  {
    key: 'alarms',
    table: 'alarms',
    columns: [
      'id',
      'enabled',
      'schedule_type',
      'start_time_local',
      'end_time_local',
      'one_time_date',
      'created_at',
      'updated_at',
    ],
  },
  {
    key: 'alarmWeekdays',
    table: 'alarm_weekdays',
    columns: ['alarm_id', 'weekday'],
  },
  {
    key: 'alarmActions',
    table: 'alarm_actions',
    columns: [
      'id',
      'alarm_id',
      'type',
      'enabled',
      'sort_order',
      'delay_ms',
      'config_json',
      'created_at',
      'updated_at',
      'archived',
    ],
    select: 'WHERE archived = 0',
  },
  {
    key: 'transitStops',
    table: 'transit_stops',
    columns: [
      'id',
      'name',
      'code',
      'latitude',
      'longitude',
      'platform_hint',
      'is_selected',
      'sort_order',
      'metadata_json',
      'created_at',
      'updated_at',
    ],
    select: 'WHERE is_selected = 1',
  },
  {
    key: 'transitFilters',
    table: 'transit_filters',
    columns: ['id', 'stop_id', 'route_id', 'direction_id', 'enabled', 'config_json'],
  },
];

const deletionOrder = [
  'alarm_action_runs',
  'alarm_runs',
  'alarm_occurrences',
  'alarm_actions',
  'alarm_weekdays',
  'alarms',
  'wiz_scene_targets',
  'wiz_group_devices',
  'wiz_scenes',
  'wiz_groups',
  'wiz_devices',
  'transit_filters',
  'transit_stops',
  'app_settings',
] as const;

export class BackupService {
  private readonly diagnostics: DiagnosticEventRepository;

  public constructor(
    private readonly database: DatabaseConnection,
    private readonly appVersion: string,
    private readonly getCurrentDate: () => Date = () => new Date(),
  ) {
    this.diagnostics = new DiagnosticEventRepository(database, getCurrentDate);
  }

  public async createStandardBackup(): Promise<StandardBackup> {
    const data = {} as StandardBackupData;
    for (const definition of tableDefinitions) {
      data[definition.key] = await this.database.getAllAsync<BackupRecord>(
        `SELECT ${definition.columns.join(', ')} FROM ${definition.table} ${definition.select ?? ''}`,
      );
    }
    const backup: StandardBackup = {
      format: BACKUP_FORMAT,
      version: BACKUP_FORMAT_VERSION,
      exportedAt: this.getCurrentDate().toISOString(),
      includesSecrets: false,
      appVersion: this.appVersion,
      databaseVersion: currentDatabaseVersion,
      data,
    };
    validateStandardBackup(backup);
    await this.diagnostics.add({
      level: 'info',
      category: 'backup',
      message: 'Standard backup exported',
    });
    return backup;
  }

  public parseStandardBackup(serializedBackup: string): StandardBackup {
    let value: unknown;
    try {
      value = JSON.parse(serializedBackup) as unknown;
    } catch {
      throw new Error('The selected file is not valid JSON');
    }
    validateStandardBackup(value);
    return value;
  }

  public async restoreStandardBackup(backup: StandardBackup): Promise<void> {
    validateStandardBackup(backup);
    try {
      await this.database.withExclusiveTransactionAsync(async (transaction) => {
        for (const table of deletionOrder) await transaction.runAsync(`DELETE FROM ${table}`);
        for (const definition of tableDefinitions) {
          for (const record of backup.data[definition.key]) {
            const placeholders = definition.columns.map(() => '?').join(', ');
            await transaction.runAsync(
              `INSERT INTO ${definition.table} (${definition.columns.join(', ')}) VALUES (${placeholders})`,
              ...definition.columns.map((column) => record[column] ?? null),
            );
          }
        }
      });
    } catch (error: unknown) {
      await this.diagnostics.add({
        level: 'error',
        category: 'backup',
        message: 'Backup restore failed',
      });
      throw new Error(
        `Backup restore failed; existing configuration was preserved. ${errorMessage(error)}`,
      );
    }
    await this.diagnostics.add({ level: 'info', category: 'backup', message: 'Backup restored' });
  }
}

export function getBackupSummary(backup: StandardBackup): BackupSummary {
  return {
    settings: backup.data.settings.length,
    wizDevices: backup.data.wizDevices.length,
    wizGroups: backup.data.wizGroups.length,
    wizScenes: backup.data.wizScenes.length,
    alarms: backup.data.alarms.length,
    transitStops: backup.data.transitStops.length,
  };
}

export function serializeStandardBackup(backup: StandardBackup): string {
  validateStandardBackup(backup);
  return JSON.stringify(backup, null, 2);
}

export function validateStandardBackup(value: unknown): asserts value is StandardBackup {
  const envelope = requireRecord(value, 'Backup');
  if (envelope.format !== BACKUP_FORMAT) throw new Error('This is not a Home Hub backup');
  if (envelope.version !== BACKUP_FORMAT_VERSION) {
    throw new Error(
      typeof envelope.version === 'number' && envelope.version > BACKUP_FORMAT_VERSION
        ? `Backup version ${envelope.version} is newer than this app supports`
        : 'Unsupported backup version',
    );
  }
  if (envelope.includesSecrets !== false)
    throw new Error('Secret-containing backups are not supported');
  requireIsoTimestamp(envelope.exportedAt, 'Backup export time');
  requireString(envelope.appVersion, 'Backup app version');
  requireInteger(envelope.databaseVersion, 'Backup database version');
  const data = requireRecord(envelope.data, 'Backup data');
  for (const definition of tableDefinitions) {
    const records = data[definition.key];
    if (!Array.isArray(records)) throw new Error(`Backup ${definition.key} must be an array`);
    records.forEach((record, index) => validateRecord(definition, record, index));
  }
  validateRelationships(data as StandardBackupData);
}

function validateRecord(definition: TableDefinition, value: unknown, index: number): void {
  const record = requireRecord(value, `${definition.key}[${index}]`);
  const keys = Object.keys(record);
  if (
    keys.length !== definition.columns.length ||
    keys.some((key) => !definition.columns.includes(key))
  ) {
    throw new Error(`${definition.key}[${index}] has unexpected or missing fields`);
  }
  for (const column of definition.columns) {
    const field = record[column];
    if (!isDatabaseValue(field))
      throw new Error(`${definition.key}[${index}].${column} is invalid`);
    if (column.endsWith('_json') && field !== null)
      validateJsonString(field, `${definition.key}[${index}].${column}`);
  }
  validateRequiredFields(definition.key, record, index);
}

function validateRequiredFields(
  key: keyof StandardBackupData,
  record: Record<string, unknown>,
  index: number,
): void {
  const context = `${key}[${index}]`;
  const requiredStrings: Partial<Record<keyof StandardBackupData, readonly string[]>> = {
    settings: ['key', 'value_json', 'updated_at'],
    wizDevices: ['id', 'name', 'ip_address', 'created_at', 'updated_at'],
    wizGroups: ['id', 'name', 'created_at', 'updated_at'],
    wizGroupDevices: ['group_id', 'device_id'],
    wizScenes: ['id', 'name', 'kind', 'created_at', 'updated_at'],
    wizSceneTargets: ['id', 'scene_id', 'target_type', 'target_id', 'state_json'],
    alarms: [
      'id',
      'schedule_type',
      'start_time_local',
      'end_time_local',
      'created_at',
      'updated_at',
    ],
    alarmWeekdays: ['alarm_id'],
    alarmActions: ['id', 'alarm_id', 'type', 'config_json', 'created_at', 'updated_at'],
    transitStops: ['id', 'name', 'metadata_json', 'created_at', 'updated_at'],
    transitFilters: ['id', 'config_json'],
  };
  for (const field of requiredStrings[key] ?? [])
    requireString(record[field], `${context}.${field}`);
  if (key === 'settings') parseStoredJson(record.value_json as string, context);
  if (key === 'wizDevices') {
    requireIntegerInRange(record.port, `${context}.port`, 1, 65_535);
    requireBooleanInteger(record.enabled, `${context}.enabled`);
    requireBooleanInteger(record.is_favorite, `${context}.is_favorite`);
  }
  if (key === 'alarmWeekdays') requireIntegerInRange(record.weekday, `${context}.weekday`, 1, 7);
  if (key === 'alarmActions') {
    requireBooleanInteger(record.enabled, `${context}.enabled`);
    requireBooleanInteger(record.archived, `${context}.archived`);
    requireIntegerInRange(record.delay_ms, `${context}.delay_ms`, 0, Number.MAX_SAFE_INTEGER);
  }
  if (key === 'transitStops') {
    requireFiniteNumber(record.latitude, `${context}.latitude`);
    requireFiniteNumber(record.longitude, `${context}.longitude`);
    requireBooleanInteger(record.is_selected, `${context}.is_selected`);
  }
}

function validateRelationships(data: StandardBackupData): void {
  const deviceIds = uniqueIds(data.wizDevices, 'id', 'WiZ device');
  const groupIds = uniqueIds(data.wizGroups, 'id', 'WiZ group');
  const sceneIds = uniqueIds(data.wizScenes, 'id', 'WiZ scene');
  const alarmIds = uniqueIds(data.alarms, 'id', 'alarm');
  const stopIds = uniqueIds(data.transitStops, 'id', 'transit stop');
  uniqueIds(data.alarmActions, 'id', 'alarm action');
  for (const membership of data.wizGroupDevices) {
    requireReference(groupIds, membership.group_id, 'WiZ group membership');
    requireReference(deviceIds, membership.device_id, 'WiZ group membership');
  }
  for (const target of data.wizSceneTargets) {
    requireReference(sceneIds, target.scene_id, 'WiZ scene target');
    const targetIds =
      target.target_type === 'device'
        ? deviceIds
        : target.target_type === 'group'
          ? groupIds
          : null;
    if (targetIds === null) throw new Error('WiZ scene target type is invalid');
    requireReference(targetIds, target.target_id, 'WiZ scene target');
  }
  for (const weekday of data.alarmWeekdays)
    requireReference(alarmIds, weekday.alarm_id, 'Alarm weekday');
  for (const action of data.alarmActions)
    requireReference(alarmIds, action.alarm_id, 'Alarm action');
  for (const filter of data.transitFilters) {
    if (filter.stop_id !== null) requireReference(stopIds, filter.stop_id, 'Transit filter');
  }
}

function uniqueIds(records: BackupRecord[], field: string, label: string): Set<string> {
  const ids = new Set<string>();
  for (const record of records) {
    const id = requireString(record[field], `${label} ID`);
    if (ids.has(id)) throw new Error(`Backup contains duplicate ${label} ID ${id}`);
    ids.add(id);
  }
  return ids;
}

function requireReference(ids: Set<string>, value: unknown, label: string): void {
  if (typeof value !== 'string' || !ids.has(value))
    throw new Error(`${label} references missing configuration`);
}

function requireRecord(value: unknown, label: string): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    throw new Error(`${label} must be an object`);
  return value as Record<string, unknown>;
}

function requireString(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.trim() === '')
    throw new Error(`${label} must be a non-empty string`);
  return value;
}

function requireInteger(value: unknown, label: string): void {
  if (typeof value !== 'number' || !Number.isInteger(value))
    throw new Error(`${label} must be an integer`);
}

function requireIntegerInRange(
  value: unknown,
  label: string,
  minimum: number,
  maximum: number,
): void {
  requireInteger(value, label);
  if ((value as number) < minimum || (value as number) > maximum)
    throw new Error(`${label} is out of range`);
}

function requireBooleanInteger(value: unknown, label: string): void {
  if (value !== 0 && value !== 1) throw new Error(`${label} must be 0 or 1`);
}

function requireFiniteNumber(value: unknown, label: string): void {
  if (typeof value !== 'number' || !Number.isFinite(value))
    throw new Error(`${label} must be a finite number`);
}

function requireIsoTimestamp(value: unknown, label: string): void {
  requireString(value, label);
  if (Number.isNaN(Date.parse(value as string)))
    throw new Error(`${label} must be an ISO timestamp`);
}

function validateJsonString(value: unknown, label: string): void {
  if (typeof value !== 'string') throw new Error(`${label} must be JSON text`);
  try {
    JSON.parse(value);
  } catch {
    throw new Error(`${label} is not valid JSON`);
  }
}

function isDatabaseValue(value: unknown): value is DatabaseValue {
  return (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  );
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown import error';
}
