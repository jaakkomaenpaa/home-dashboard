import { SettingsRepository } from '@/db/repositories/SettingsRepository';
import { TransitRepository } from '@/db/repositories/TransitRepository';
import { DigitransitClient } from '@/integrations/transit/DigitransitClient';
import { SecureStorage, SecureStorageDriver } from '@/security/SecureStorage';
import { TransitService } from '@/services/TransitService';
import { normalizeDepartures } from '@/integrations/transit/normalization';
import { transitPayload, transitStop } from '@/../test-support/transit';

describe('TransitService', () => {
  test('gives the environment key priority over secure storage', async () => {
    const repository = {
      listSelectedStops: jest.fn().mockResolvedValue([transitStop]),
      getCachedBoard: jest.fn().mockResolvedValue(null),
      replaceCachedBoard: jest.fn(),
    } as unknown as TransitRepository;
    const board = normalizeDepartures(transitPayload(), [transitStop], '2026-01-01T00:00:00.000Z');
    const client = {
      fetchBoard: jest.fn().mockResolvedValue(board),
    } as unknown as DigitransitClient;
    const service = new TransitService(
      repository,
      {} as SettingsRepository,
      new SecureStorage(memorySecureStorage({ 'transit.api_key': 'stored-key' })),
      client,
      () => new Date('2026-01-01T00:00:00.000Z'),
      'environment-key',
    );

    await expect(service.hasApiKey()).resolves.toBe(true);
    await service.load(true);
    expect(client.fetchBoard).toHaveBeenCalledWith([transitStop], 'environment-key');
  });

  test('keeps last-known-good departures when refresh fails', async () => {
    const board = normalizeDepartures(transitPayload(), [transitStop], '2026-01-01T00:00:00.000Z');
    const repository = {
      listSelectedStops: jest.fn().mockResolvedValue([transitStop]),
      getCachedBoard: jest.fn().mockResolvedValue(board),
      replaceCachedBoard: jest.fn(),
    } as unknown as TransitRepository;
    const client = {
      fetchBoard: jest.fn().mockRejectedValue(new Error('offline')),
    } as unknown as DigitransitClient;
    const secureStorage = new SecureStorage(memorySecureStorage({ 'transit.api_key': 'secret' }));
    const service = new TransitService(
      repository,
      {} as SettingsRepository,
      secureStorage,
      client,
      () => new Date('2026-01-01T00:10:00.000Z'),
      null,
    );

    const snapshot = await service.load(true);
    expect(snapshot.board).toEqual(board);
    expect(snapshot.isStale).toBe(true);
    expect(snapshot.lastError).toBe('offline');
  });
});

function memorySecureStorage(initial: Record<string, string>): SecureStorageDriver {
  const values = new Map(Object.entries(initial));
  return {
    deleteItemAsync: async (key) => void values.delete(key),
    getItemAsync: async (key) => values.get(key) ?? null,
    isAvailableAsync: async () => true,
    setItemAsync: async (key, value) => void values.set(key, value),
  };
}
