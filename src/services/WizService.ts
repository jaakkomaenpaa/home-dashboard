import { DiagnosticEventRepository } from '@/db/repositories/DiagnosticEventRepository';
import {
  SaveWizDeviceInput,
  WizRepository,
} from '@/db/repositories/WizRepository';
import { WizClient } from '@/integrations/wiz/WizClient';
import {
  WizDevice,
  WizDeviceState,
  WizGroup,
  WizScene,
  WizStateUpdate,
} from '@/integrations/wiz/types';
import { createEntityId } from '@/utils/createEntityId';

export type DeviceCommandResult = {
  deviceId: string;
  isSuccess: boolean;
  errorMessage: string | null;
};
export type GroupCommandResult = {
  groupId: string;
  results: DeviceCommandResult[];
  isPartialFailure: boolean;
};
export type SceneCommandResult = {
  sceneId: string;
  results: DeviceCommandResult[];
  isPartialFailure: boolean;
};

export class WizService {
  public constructor(
    private readonly repository: WizRepository,
    private readonly client: WizClient,
    private readonly diagnostics: DiagnosticEventRepository,
    private readonly getCurrentDate: () => Date = () => new Date(),
  ) {}

  public async addDevice(name: string, ipAddress: string): Promise<WizDevice> {
    const normalizedName = name.trim();
    const normalizedAddress = ipAddress.trim();
    if (normalizedName.length === 0) throw new Error('Bulb name is required');
    validateHost(normalizedAddress);

    const input: SaveWizDeviceInput = {
      id: createEntityId('wiz'),
      name: normalizedName,
      ipAddress: normalizedAddress,
    };
    const state = await this.client.getState({
      ipAddress: normalizedAddress,
      port: 38_899,
    });
    await this.repository.saveDevice(input);
    await this.repository.updateDeviceState(
      input.id,
      state,
      this.getCurrentDate().toISOString(),
    );
    const device = await this.repository.getDevice(input.id);
    if (device === null)
      throw new Error('Saved WiZ bulb could not be reloaded');
    return device;
  }

  public async updateDevice(
    device: WizDevice,
    name: string,
    ipAddress: string,
  ): Promise<WizDevice> {
    const normalizedName = name.trim();
    const normalizedAddress = ipAddress.trim();
    if (normalizedName.length === 0) throw new Error('Bulb name is required');
    validateHost(normalizedAddress);
    const state = await this.client.getState({
      ipAddress: normalizedAddress,
      port: device.port,
    });
    await this.repository.saveDevice({
      id: device.id,
      name: normalizedName,
      ipAddress: normalizedAddress,
      port: device.port,
      isEnabled: device.isEnabled,
    });
    await this.repository.updateDeviceState(
      device.id,
      state,
      this.getCurrentDate().toISOString(),
    );
    const updatedDevice = await this.repository.getDevice(device.id);
    if (updatedDevice === null)
      throw new Error('Updated WiZ bulb could not be reloaded');
    return updatedDevice;
  }

  public async testConnection(
    ipAddress: string,
    port = 38_899,
  ): Promise<WizDeviceState> {
    validateHost(ipAddress.trim());
    return this.client.getState({ ipAddress: ipAddress.trim(), port });
  }

  public async refreshDevice(device: WizDevice): Promise<WizDeviceState> {
    try {
      const state = await this.client.getState(device);
      await this.repository.updateDeviceState(
        device.id,
        state,
        this.getCurrentDate().toISOString(),
      );
      return state;
    } catch (error: unknown) {
      const message = getSafeErrorMessage(error);
      await this.repository.updateDeviceError(device.id, message);
      await this.diagnostics.add({
        level: 'warn',
        category: 'wiz',
        message: 'WiZ state refresh failed',
        metadata: { deviceId: device.id },
      });
      throw error;
    }
  }

  public async refreshAllDevices(
    devices: WizDevice[],
  ): Promise<DeviceCommandResult[]> {
    return Promise.all(
      devices
        .filter((device) => device.isEnabled)
        .map(async (device) => {
          try {
            await this.refreshDevice(device);
            return { deviceId: device.id, isSuccess: true, errorMessage: null };
          } catch (error: unknown) {
            return {
              deviceId: device.id,
              isSuccess: false,
              errorMessage: getSafeErrorMessage(error),
            };
          }
        }),
    );
  }

  public async setDeviceState(
    device: WizDevice,
    update: WizStateUpdate,
  ): Promise<WizDeviceState> {
    try {
      await this.client.setState(device, update);
      return await this.refreshDevice(device);
    } catch (error: unknown) {
      const message = getSafeErrorMessage(error);
      await this.repository.updateDeviceError(device.id, message);
      await this.diagnostics.add({
        level: 'error',
        category: 'wiz',
        message: 'WiZ command failed',
        metadata: { deviceId: device.id },
      });
      throw error;
    }
  }

  public async setGroupState(
    group: WizGroup,
    update: WizStateUpdate,
  ): Promise<GroupCommandResult> {
    const results = await this.setDevicesState(group.deviceIds, update);
    return {
      groupId: group.id,
      results,
      isPartialFailure: results.some((result) => !result.isSuccess),
    };
  }

  public async activateScene(scene: WizScene): Promise<SceneCommandResult> {
    const groups = await this.repository.listGroups();
    const updates = new Map<string, WizStateUpdate>();

    // Expand groups first. Explicit device targets then override their group-derived state.
    for (const target of scene.targets.filter(
      (item) => item.targetType === 'group',
    )) {
      const group = groups.find((item) => item.id === target.targetId);
      group?.deviceIds.forEach((deviceId) =>
        updates.set(deviceId, target.state),
      );
    }
    for (const target of scene.targets.filter(
      (item) => item.targetType === 'device',
    )) {
      updates.set(target.targetId, target.state);
    }
    if (scene.kind === 'native_wiz' && scene.nativeSceneId !== null) {
      updates.forEach((_update, deviceId) =>
        updates.set(deviceId, { sceneId: scene.nativeSceneId ?? undefined }),
      );
    }

    const results = await Promise.all(
      [...updates].map(([deviceId, update]) =>
        this.setOneDevice(deviceId, update),
      ),
    );
    return {
      sceneId: scene.id,
      results,
      isPartialFailure: results.some((result) => !result.isSuccess),
    };
  }

  private async setDevicesState(
    deviceIds: string[],
    update: WizStateUpdate,
  ): Promise<DeviceCommandResult[]> {
    return Promise.all(
      [...new Set(deviceIds)].map((deviceId) =>
        this.setOneDevice(deviceId, update),
      ),
    );
  }

  private async setOneDevice(
    deviceId: string,
    update: WizStateUpdate,
  ): Promise<DeviceCommandResult> {
    const device = await this.repository.getDevice(deviceId);
    if (device === null)
      return {
        deviceId,
        isSuccess: false,
        errorMessage: 'Bulb no longer exists',
      };
    try {
      await this.setDeviceState(device, update);
      return { deviceId, isSuccess: true, errorMessage: null };
    } catch (error: unknown) {
      return {
        deviceId,
        isSuccess: false,
        errorMessage: getSafeErrorMessage(error),
      };
    }
  }
}

function validateHost(host: string): void {
  if (
    host.length === 0 ||
    host.length > 253 ||
    !/^[a-zA-Z0-9.-]+$/.test(host)
  ) {
    throw new Error('Enter a valid IPv4 address or hostname');
  }
}

function getSafeErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown WiZ error';
}
