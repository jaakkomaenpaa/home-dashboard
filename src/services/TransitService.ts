import { TransitRepository } from '@/db/repositories/TransitRepository';
import { SettingsRepository } from '@/db/repositories/SettingsRepository';
import {
  JourneyItinerary,
  TransitRouteShape,
  TransitSnapshot,
  TransitStop,
} from '@/domain/transit/types';
import { DIGITRANSIT_API_KEY } from '@/integrations/transit/config';
import { DigitransitClient } from '@/integrations/transit/DigitransitClient';
import { SecureStorage } from '@/security/SecureStorage';

export const TRANSIT_REFRESH_INTERVAL_MS = 45_000;
const TRANSIT_CACHE_KEY = 'selected-stops';
const TRANSIT_COUNT_SETTING = 'transit.departure_count';

export class TransitService {
  public constructor(
    private readonly repository: TransitRepository,
    private readonly settingsRepository: SettingsRepository,
    private readonly secureStorage: SecureStorage,
    private readonly client: DigitransitClient,
    private readonly getCurrentDate: () => Date = () => new Date(),
    private readonly environmentApiKey: string | null = DIGITRANSIT_API_KEY,
  ) {}

  public async getDepartureCount(): Promise<number> {
    const setting = await this.settingsRepository.get(TRANSIT_COUNT_SETTING);
    return typeof setting?.value === 'number' && setting.value >= 5 && setting.value <= 30
      ? Math.round(setting.value)
      : 10;
  }

  public async setDepartureCount(count: number): Promise<void> {
    const normalizedCount = Math.max(5, Math.min(30, Math.round(count)));
    await this.settingsRepository.set(TRANSIT_COUNT_SETTING, normalizedCount);
  }

  public async hasApiKey(): Promise<boolean> {
    return (await this.getApiKey()) !== null;
  }

  public async saveApiKey(apiKey: string): Promise<void> {
    const normalizedKey = apiKey.trim();
    if (normalizedKey.length === 0) throw new Error('Digitransit API key is required');
    await this.secureStorage.set('transit.api_key', normalizedKey);
  }

  public async searchStops(query: string): Promise<TransitStop[]> {
    return this.client.searchStops(query, await this.requireApiKey());
  }

  public async planJourney(
    origin: TransitStop,
    destination: TransitStop,
  ): Promise<JourneyItinerary[]> {
    if (origin.id === destination.id) throw new Error('Choose two different stops');
    return this.client.planJourney(origin, destination, await this.requireApiKey());
  }

  public async getTripRoute(tripId: string): Promise<TransitRouteShape> {
    return this.client.fetchTripRoute(tripId, await this.requireApiKey());
  }

  public async load(forceRefresh = false): Promise<TransitSnapshot> {
    const selectedStops = await this.repository.listSelectedStops();
    const cachedBoard = await this.repository.getCachedBoard(TRANSIT_CACHE_KEY);
    if (selectedStops.length === 0) {
      return {
        board: cachedBoard ?? emptyBoard(this.getCurrentDate().toISOString()),
        selectedStops,
        isStale: false,
        lastError: null,
      };
    }
    const isCacheFresh =
      cachedBoard !== null &&
      this.getCurrentDate().getTime() - new Date(cachedBoard.fetchedAt).getTime() <
        TRANSIT_REFRESH_INTERVAL_MS;
    if (!forceRefresh && isCacheFresh) {
      return { board: cachedBoard, selectedStops, isStale: false, lastError: null };
    }
    try {
      const board = await this.client.fetchBoard(selectedStops, await this.requireApiKey());
      await this.repository.replaceCachedBoard(TRANSIT_CACHE_KEY, board);
      return { board, selectedStops, isStale: false, lastError: null };
    } catch (reason: unknown) {
      if (cachedBoard !== null) {
        return {
          board: cachedBoard,
          selectedStops,
          isStale: true,
          lastError: errorMessage(reason),
        };
      }
      throw reason;
    }
  }

  public async addStop(stop: TransitStop): Promise<TransitSnapshot> {
    await this.repository.selectStop(stop);
    return this.load(true);
  }

  public async removeStop(stopId: string): Promise<TransitSnapshot> {
    await this.repository.removeStop(stopId);
    return this.load(true);
  }

  private async requireApiKey(): Promise<string> {
    const apiKey = await this.getApiKey();
    if (apiKey === null) {
      throw new Error('Add your Digitransit API key to configure transit');
    }
    return apiKey;
  }

  private async getApiKey(): Promise<string | null> {
    return this.environmentApiKey ?? (await this.secureStorage.get('transit.api_key'));
  }
}

function emptyBoard(fetchedAt: string) {
  return {
    provider: 'digitransit' as const,
    schemaVersion: 1 as const,
    departures: [],
    alerts: [],
    fetchedAt,
  };
}

function errorMessage(reason: unknown): string {
  return reason instanceof Error ? reason.message : 'Transit refresh failed';
}
