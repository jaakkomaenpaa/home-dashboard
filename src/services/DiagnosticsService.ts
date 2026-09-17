import { DatabaseConnection } from '@/db/connection';
import { currentDatabaseVersion } from '@/db/migrations';
import { SettingsRepository } from '@/db/repositories/SettingsRepository';
import { WizRepository } from '@/db/repositories/WizRepository';
import { SecureStorage } from '@/security/SecureStorage';

export type IntegrationHealth = {
  appVersion: string;
  databaseVersion: number;
  internet: 'online' | 'offline';
  spotifyConnected: boolean;
  spotifyDefaultDevice: string | null;
  spotifyLastError: string | null;
  wizReachable: number;
  wizTotal: number;
  wizLastRefresh: string | null;
  weatherLastSuccess: string | null;
  weatherLastError: string | null;
  transitLastSuccess: string | null;
  transitLastError: string | null;
};

type TimestampRow = { fetched_at: string };
type ErrorRow = { message: string };

export class DiagnosticsService {
  public constructor(
    private readonly database: DatabaseConnection,
    private readonly secureStorage: SecureStorage,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  public async getHealth(appVersion: string): Promise<IntegrationHealth> {
    const settings = new SettingsRepository(this.database);
    const devices = await new WizRepository(this.database).listDevices();
    const [
      internet,
      spotifyRefreshToken,
      defaultDevice,
      weather,
      transit,
      spotifyError,
      weatherError,
      transitError,
    ] = await Promise.all([
      this.checkInternet(),
      this.secureStorage.get('spotify.refresh_token'),
      settings.get('spotify.default_device_name'),
      this.database.getFirstAsync<TimestampRow>(
        'SELECT fetched_at FROM weather_cache ORDER BY fetched_at DESC LIMIT 1',
      ),
      this.database.getFirstAsync<TimestampRow>(
        'SELECT fetched_at FROM transit_cache ORDER BY fetched_at DESC LIMIT 1',
      ),
      this.getLastError('spotify'),
      this.getLastError('weather'),
      this.getLastError('transit'),
    ]);
    const reachableDevices = devices.filter(
      (device) => device.lastError === null && device.lastSeenAt !== null,
    );
    const lastRefresh = reachableDevices
      .flatMap((device) => (device.lastSeenAt === null ? [] : [device.lastSeenAt]))
      .sort()
      .at(-1);
    return {
      appVersion,
      databaseVersion: currentDatabaseVersion,
      internet,
      spotifyConnected: spotifyRefreshToken !== null,
      spotifyDefaultDevice: typeof defaultDevice?.value === 'string' ? defaultDevice.value : null,
      spotifyLastError: spotifyError?.message ?? null,
      wizReachable: reachableDevices.length,
      wizTotal: devices.length,
      wizLastRefresh: lastRefresh ?? null,
      weatherLastSuccess: weather?.fetched_at ?? null,
      weatherLastError: weatherError?.message ?? null,
      transitLastSuccess: transit?.fetched_at ?? null,
      transitLastError: transitError?.message ?? null,
    };
  }

  private async getLastError(
    category: 'spotify' | 'weather' | 'transit',
  ): Promise<ErrorRow | null> {
    return this.database.getFirstAsync<ErrorRow>(
      `SELECT message FROM diagnostic_events
       WHERE category = ? AND level = 'error'
       ORDER BY timestamp DESC, id DESC LIMIT 1`,
      category,
    );
  }

  private async checkInternet(): Promise<'online' | 'offline'> {
    try {
      const response = await this.fetcher(
        'https://api.open-meteo.com/v1/forecast?latitude=61.5&longitude=23.8&current=temperature_2m',
      );
      return response.ok ? 'online' : 'offline';
    } catch {
      return 'offline';
    }
  }
}
