import { migrateDatabase } from '@/db/migrations';
import { DiagnosticEventRepository } from '@/db/repositories/DiagnosticEventRepository';
import { WizRepository } from '@/db/repositories/WizRepository';
import { UdpTransport } from '@/integrations/wiz/UdpTransport';
import { WizClient } from '@/integrations/wiz/WizClient';
import { WizService } from '@/services/WizService';

import { TestDatabaseConnection } from '../test-support/TestDatabaseConnection';

class FakeUdpTransport implements UdpTransport {
  public readonly requestedHosts: string[] = [];

  public async sendUdp(host: string, port: number, message: string) {
    this.requestedHosts.push(host);
    if (host.endsWith('.102')) return null;
    const request = JSON.parse(message) as { method: string };
    return {
      host,
      port,
      data:
        request.method === 'setPilot'
          ? '{"result":{"success":true}}'
          : '{"result":{"state":true,"dimming":70,"temp":4000,"rssi":-50}}',
    };
  }
}

describe('WizService group behavior', () => {
  let database: TestDatabaseConnection;

  beforeEach(async () => {
    database = new TestDatabaseConnection();
    await migrateDatabase(database);
  });

  afterEach(() => database.close());

  test('continues group fan-out and reports an individual bulb failure', async () => {
    const repository = new WizRepository(database);
    await repository.saveDevice({
      id: 'bulb-1',
      name: 'Reachable',
      ipAddress: '192.168.1.101',
    });
    await repository.saveDevice({
      id: 'bulb-2',
      name: 'Offline',
      ipAddress: '192.168.1.102',
    });
    await repository.saveGroup({
      id: 'group-1',
      name: 'Room',
      isFavorite: false,
      sortOrder: 0,
      deviceIds: ['bulb-1', 'bulb-2'],
    });
    const transport = new FakeUdpTransport();
    const service = new WizService(
      repository,
      new WizClient(transport),
      new DiagnosticEventRepository(database),
    );
    const group = await repository.getGroup('group-1');
    if (group === null) throw new Error('Test group was not saved');

    const result = await service.setGroupState(group, { isOn: true });

    expect(result.isPartialFailure).toBe(true);
    expect(result.results).toEqual([
      { deviceId: 'bulb-1', isSuccess: true, errorMessage: null },
      {
        deviceId: 'bulb-2',
        isSuccess: false,
        errorMessage: 'WiZ bulb at 192.168.1.102 did not respond',
      },
    ]);
    expect(transport.requestedHosts).toContain('192.168.1.101');
    expect(transport.requestedHosts).toContain('192.168.1.102');
  });
});
