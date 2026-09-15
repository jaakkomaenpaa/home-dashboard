import { migrateDatabase } from '@/db/migrations';
import { WizRepository } from '@/db/repositories/WizRepository';

import { TestDatabaseConnection } from '../test-support/TestDatabaseConnection';

describe('WizRepository', () => {
  let database: TestDatabaseConnection;
  let repository: WizRepository;

  beforeEach(async () => {
    database = new TestDatabaseConnection();
    await migrateDatabase(database);
    repository = new WizRepository(
      database,
      () => new Date('2026-09-15T09:00:00.000Z'),
    );
    await repository.saveDevice({
      id: 'bulb-1',
      name: 'Desk',
      ipAddress: '192.168.1.101',
    });
    await repository.saveDevice({
      id: 'bulb-2',
      name: 'Corner',
      ipAddress: '192.168.1.102',
    });
  });

  afterEach(() => database.close());

  test('persists devices and normalized last-known state', async () => {
    await repository.updateDeviceState(
      'bulb-1',
      {
        isOn: true,
        brightness: 70,
        colorTemperature: 4000,
        color: null,
        sceneId: null,
        signalStrength: -50,
      },
      '2026-09-15T09:01:00.000Z',
    );
    await repository.setDeviceFavorite('bulb-1', true);

    await expect(repository.getDevice('bulb-1')).resolves.toMatchObject({
      name: 'Desk',
      ipAddress: '192.168.1.101',
      isFavorite: true,
      state: { isOn: true, brightness: 70, colorTemperature: 4000 },
      lastSeenAt: '2026-09-15T09:01:00.000Z',
      lastError: null,
    });
  });

  test('persists many-to-many group membership atomically', async () => {
    await repository.saveGroup({
      id: 'group-1',
      name: 'Living room',
      isFavorite: true,
      sortOrder: 0,
      deviceIds: ['bulb-1', 'bulb-2', 'bulb-1'],
    });

    await expect(repository.getGroup('group-1')).resolves.toMatchObject({
      name: 'Living room',
      isFavorite: true,
      deviceIds: ['bulb-1', 'bulb-2'],
    });
  });

  test('persists custom scene targets and protects referenced devices', async () => {
    await repository.saveScene({
      id: 'scene-1',
      name: 'Reading',
      kind: 'custom',
      nativeSceneId: null,
      targets: [
        {
          id: 'target-1',
          targetType: 'device',
          targetId: 'bulb-1',
          state: { isOn: true, brightness: 60, colorTemperature: 3000 },
        },
      ],
    });

    await expect(repository.listScenes()).resolves.toMatchObject([
      {
        name: 'Reading',
        targets: [{ targetId: 'bulb-1', state: { brightness: 60 } }],
      },
    ]);
    await expect(repository.deleteDevice('bulb-1')).rejects.toThrow(
      'referenced by a scene',
    );
  });

  test('rolls back a group update when a member does not exist', async () => {
    await expect(
      repository.saveGroup({
        id: 'group-1',
        name: 'Invalid',
        isFavorite: false,
        sortOrder: 0,
        deviceIds: ['missing-device'],
      }),
    ).rejects.toThrow();
    await expect(repository.getGroup('group-1')).resolves.toBeNull();
  });
});
