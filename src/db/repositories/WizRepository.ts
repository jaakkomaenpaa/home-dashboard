import { DatabaseConnection } from '@/db/connection';
import {
  DEFAULT_WIZ_PORT,
  WizDevice,
  WizDeviceState,
  WizGroup,
  WizScene,
  WizSceneTarget,
} from '@/integrations/wiz/types';

type WizDeviceRow = {
  id: string;
  name: string;
  ip_address: string;
  port: number;
  enabled: number;
  is_favorite: number;
  last_state_json: string | null;
  last_seen_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
};

type WizGroupRow = {
  id: string;
  name: string;
  is_favorite: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

type DeviceIdRow = { device_id: string };
type WizSceneRow = {
  id: string;
  name: string;
  kind: 'custom' | 'native_wiz';
  native_scene_id: number | null;
  created_at: string;
  updated_at: string;
};
type WizSceneTargetRow = {
  id: string;
  target_type: 'device' | 'group';
  target_id: string;
  state_json: string;
};

export type SaveWizDeviceInput = {
  id: string;
  name: string;
  ipAddress: string;
  port?: number;
  isEnabled?: boolean;
};

export type SaveWizGroupInput = {
  id: string;
  name: string;
  isFavorite: boolean;
  sortOrder: number;
  deviceIds: string[];
};

export type SaveWizSceneInput = Omit<WizScene, 'createdAt' | 'updatedAt'>;

export class WizRepository {
  public constructor(
    private readonly database: DatabaseConnection,
    private readonly getCurrentDate: () => Date = () => new Date(),
  ) {}

  public async listDevices(): Promise<WizDevice[]> {
    const rows = await this.database.getAllAsync<WizDeviceRow>(
      `SELECT id, name, ip_address, port, enabled, is_favorite, last_state_json,
              last_seen_at, last_error, created_at, updated_at
       FROM wiz_devices ORDER BY name COLLATE NOCASE`,
    );
    return rows.map((row) => this.toDevice(row));
  }

  public async getDevice(id: string): Promise<WizDevice | null> {
    const row = await this.database.getFirstAsync<WizDeviceRow>(
      `SELECT id, name, ip_address, port, enabled, is_favorite, last_state_json,
              last_seen_at, last_error, created_at, updated_at
       FROM wiz_devices WHERE id = ?`,
      id,
    );
    return row === null ? null : this.toDevice(row);
  }

  public async saveDevice(input: SaveWizDeviceInput): Promise<void> {
    const now = this.getCurrentDate().toISOString();
    await this.database.runAsync(
      `INSERT INTO wiz_devices
        (id, name, ip_address, port, enabled, is_favorite, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name, ip_address = excluded.ip_address, port = excluded.port,
         enabled = excluded.enabled, updated_at = excluded.updated_at`,
      input.id,
      input.name.trim(),
      input.ipAddress.trim(),
      input.port ?? DEFAULT_WIZ_PORT,
      input.isEnabled === false ? 0 : 1,
      now,
      now,
    );
  }

  public async updateDeviceState(
    id: string,
    state: WizDeviceState,
    observedAt: string,
  ): Promise<void> {
    await this.database.runAsync(
      `UPDATE wiz_devices
       SET last_state_json = ?, last_seen_at = ?, last_error = NULL, updated_at = ?
       WHERE id = ?`,
      JSON.stringify(state),
      observedAt,
      observedAt,
      id,
    );
  }

  public async updateDeviceError(id: string, message: string): Promise<void> {
    await this.database.runAsync(
      'UPDATE wiz_devices SET last_error = ?, updated_at = ? WHERE id = ?',
      message,
      this.getCurrentDate().toISOString(),
      id,
    );
  }

  public async deleteDevice(id: string): Promise<void> {
    await this.database.withExclusiveTransactionAsync(async (transaction) => {
      const reference = await transaction.getFirstAsync<{ id: string }>(
        `SELECT id FROM wiz_scene_targets
         WHERE target_type = 'device' AND target_id = ? LIMIT 1`,
        id,
      );
      if (reference !== null)
        throw new Error(
          'Device is referenced by a scene and cannot be deleted',
        );
      await transaction.runAsync('DELETE FROM wiz_devices WHERE id = ?', id);
    });
  }

  public async setDeviceFavorite(
    id: string,
    isFavorite: boolean,
  ): Promise<void> {
    await this.database.runAsync(
      'UPDATE wiz_devices SET is_favorite = ?, updated_at = ? WHERE id = ?',
      isFavorite ? 1 : 0,
      this.getCurrentDate().toISOString(),
      id,
    );
  }

  public async listGroups(): Promise<WizGroup[]> {
    const groups = await this.database.getAllAsync<WizGroupRow>(
      `SELECT id, name, is_favorite, sort_order, created_at, updated_at
       FROM wiz_groups ORDER BY sort_order, name COLLATE NOCASE`,
    );
    return Promise.all(groups.map((group) => this.hydrateGroup(group)));
  }

  public async getGroup(id: string): Promise<WizGroup | null> {
    const group = await this.database.getFirstAsync<WizGroupRow>(
      `SELECT id, name, is_favorite, sort_order, created_at, updated_at
       FROM wiz_groups WHERE id = ?`,
      id,
    );
    return group === null ? null : this.hydrateGroup(group);
  }

  public async saveGroup(input: SaveWizGroupInput): Promise<void> {
    const now = this.getCurrentDate().toISOString();
    await this.database.withExclusiveTransactionAsync(async (transaction) => {
      await transaction.runAsync(
        `INSERT INTO wiz_groups (id, name, is_favorite, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name,
           is_favorite = excluded.is_favorite, sort_order = excluded.sort_order,
           updated_at = excluded.updated_at`,
        input.id,
        input.name.trim(),
        input.isFavorite ? 1 : 0,
        input.sortOrder,
        now,
        now,
      );
      await transaction.runAsync(
        'DELETE FROM wiz_group_devices WHERE group_id = ?',
        input.id,
      );
      for (const deviceId of [...new Set(input.deviceIds)]) {
        await transaction.runAsync(
          'INSERT INTO wiz_group_devices (group_id, device_id) VALUES (?, ?)',
          input.id,
          deviceId,
        );
      }
    });
  }

  public async deleteGroup(id: string): Promise<void> {
    await this.database.withExclusiveTransactionAsync(async (transaction) => {
      const reference = await transaction.getFirstAsync<{ id: string }>(
        `SELECT id FROM wiz_scene_targets
         WHERE target_type = 'group' AND target_id = ? LIMIT 1`,
        id,
      );
      if (reference !== null)
        throw new Error('Group is referenced by a scene and cannot be deleted');
      await transaction.runAsync('DELETE FROM wiz_groups WHERE id = ?', id);
    });
  }

  public async listScenes(): Promise<WizScene[]> {
    const scenes = await this.database.getAllAsync<WizSceneRow>(
      `SELECT id, name, kind, native_scene_id, created_at, updated_at
       FROM wiz_scenes ORDER BY name COLLATE NOCASE`,
    );
    return Promise.all(scenes.map((scene) => this.hydrateScene(scene)));
  }

  public async saveScene(input: SaveWizSceneInput): Promise<void> {
    const now = this.getCurrentDate().toISOString();
    await this.database.withExclusiveTransactionAsync(async (transaction) => {
      await transaction.runAsync(
        `INSERT INTO wiz_scenes (id, name, kind, native_scene_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, kind = excluded.kind,
           native_scene_id = excluded.native_scene_id, updated_at = excluded.updated_at`,
        input.id,
        input.name.trim(),
        input.kind,
        input.nativeSceneId,
        now,
        now,
      );
      await transaction.runAsync(
        'DELETE FROM wiz_scene_targets WHERE scene_id = ?',
        input.id,
      );
      for (const target of input.targets) {
        await this.validateTarget(transaction, target);
        await transaction.runAsync(
          `INSERT INTO wiz_scene_targets (id, scene_id, target_type, target_id, state_json)
           VALUES (?, ?, ?, ?, ?)`,
          target.id,
          input.id,
          target.targetType,
          target.targetId,
          JSON.stringify(target.state),
        );
      }
    });
  }

  public async deleteScene(id: string): Promise<void> {
    const references = await this.database.getAllAsync<{ config_json: string }>(
      `SELECT config_json FROM alarm_actions WHERE type = 'wiz_activate_scene'`,
    );
    const isReferenced = references.some((reference) => {
      const config = parseObject(
        reference.config_json,
        'Stored WiZ alarm action',
      );
      return config.sceneId === id;
    });
    if (isReferenced)
      throw new Error('Scene is referenced by an alarm and cannot be deleted');
    await this.database.runAsync('DELETE FROM wiz_scenes WHERE id = ?', id);
  }

  private async hydrateGroup(row: WizGroupRow): Promise<WizGroup> {
    const devices = await this.database.getAllAsync<DeviceIdRow>(
      'SELECT device_id FROM wiz_group_devices WHERE group_id = ? ORDER BY device_id',
      row.id,
    );
    return {
      id: row.id,
      name: row.name,
      isFavorite: row.is_favorite === 1,
      sortOrder: row.sort_order,
      deviceIds: devices.map((device) => device.device_id),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private async hydrateScene(row: WizSceneRow): Promise<WizScene> {
    const targets = await this.database.getAllAsync<WizSceneTargetRow>(
      `SELECT id, target_type, target_id, state_json
       FROM wiz_scene_targets WHERE scene_id = ? ORDER BY id`,
      row.id,
    );
    return {
      id: row.id,
      name: row.name,
      kind: row.kind,
      nativeSceneId: row.native_scene_id,
      targets: targets.map((target) => ({
        id: target.id,
        targetType: target.target_type,
        targetId: target.target_id,
        state: parseStoredState(target.state_json),
      })),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private toDevice(row: WizDeviceRow): WizDevice {
    return {
      id: row.id,
      name: row.name,
      ipAddress: row.ip_address,
      port: row.port,
      isEnabled: row.enabled === 1,
      isFavorite: row.is_favorite === 1,
      state:
        row.last_state_json === null
          ? null
          : parseStoredDeviceState(row.last_state_json),
      lastSeenAt: row.last_seen_at,
      lastError: row.last_error,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private async validateTarget(
    database: DatabaseConnection,
    target: WizSceneTarget,
  ): Promise<void> {
    const table = target.targetType === 'device' ? 'wiz_devices' : 'wiz_groups';
    const row = await database.getFirstAsync<{ id: string }>(
      `SELECT id FROM ${table} WHERE id = ?`,
      target.targetId,
    );
    if (row === null)
      throw new Error(`Scene target ${target.targetId} does not exist`);
  }
}

function parseStoredDeviceState(value: string): WizDeviceState {
  const parsed = parseObject(value, 'Stored WiZ device state');
  if (typeof parsed.isOn !== 'boolean')
    throw new Error('Stored WiZ device state is invalid');
  return {
    isOn: parsed.isOn,
    brightness: readNullableNumber(parsed.brightness),
    colorTemperature: readNullableNumber(parsed.colorTemperature),
    color: parseColor(parsed.color),
    sceneId: readNullableNumber(parsed.sceneId),
    signalStrength: readNullableNumber(parsed.signalStrength),
  };
}

function parseStoredState(value: string): WizSceneTarget['state'] {
  const parsed = parseObject(value, 'Stored WiZ scene state');
  const state: WizSceneTarget['state'] = {};
  if (parsed.isOn !== undefined) {
    if (typeof parsed.isOn !== 'boolean')
      throw new Error('Stored WiZ scene power state is invalid');
    state.isOn = parsed.isOn;
  }
  if (parsed.brightness !== undefined)
    state.brightness = readNumber(parsed.brightness);
  if (parsed.colorTemperature !== undefined)
    state.colorTemperature = readNumber(parsed.colorTemperature);
  if (parsed.sceneId !== undefined) state.sceneId = readNumber(parsed.sceneId);
  if (parsed.color !== undefined) {
    const color = parseColor(parsed.color);
    if (color === null) throw new Error('Stored WiZ scene color is invalid');
    state.color = color;
  }
  return state;
}

function parseObject(value: string, context: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value) as unknown;
  } catch {
    throw new Error(`${context} is not valid JSON`);
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`${context} must be an object`);
  }
  return parsed as Record<string, unknown>;
}

function readNumber(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value))
    throw new Error('Stored WiZ number is invalid');
  return value;
}

function readNullableNumber(value: unknown): number | null {
  return value === null || value === undefined ? null : readNumber(value);
}

function parseColor(value: unknown): WizDeviceState['color'] {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'object' || Array.isArray(value))
    throw new Error('Stored WiZ color is invalid');
  const record = value as Record<string, unknown>;
  return {
    red: readNumber(record.red),
    green: readNumber(record.green),
    blue: readNumber(record.blue),
  };
}
