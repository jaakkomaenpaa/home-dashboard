import { useCallback, useEffect, useMemo, useState } from 'react';

import { SettingsRepository } from '@/db/repositories/SettingsRepository';
import { WeatherRepository } from '@/db/repositories/WeatherRepository';
import { DatabaseConnection } from '@/db/connection';
import { WeatherLocation, WeatherSnapshot } from '@/domain/weather/types';
import { OpenMeteoClient } from '@/integrations/weather/OpenMeteoClient';
import { WEATHER_REFRESH_INTERVAL_MS, WeatherService } from '@/services/WeatherService';

export function useWeather(database: DatabaseConnection) {
  const service = useMemo(
    () =>
      new WeatherService(
        new SettingsRepository(database),
        new WeatherRepository(database),
        new OpenMeteoClient(),
      ),
    [database],
  );
  const [snapshot, setSnapshot] = useState<WeatherSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(
    async (forceRefresh = false) => {
      setIsLoading(true);
      setError(null);
      try {
        setSnapshot(await service.load(forceRefresh));
      } catch (reason: unknown) {
        setError(reason instanceof Error ? reason.message : 'Weather refresh failed');
      } finally {
        setIsLoading(false);
      }
    },
    [service],
  );

  useEffect(() => {
    let isMounted = true;
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    const loadAndScheduleNextRefresh = async () => {
      let nextDelay = WEATHER_REFRESH_INTERVAL_MS;
      try {
        const nextSnapshot = await service.load();
        if (isMounted) setSnapshot(nextSnapshot);
        if (nextSnapshot.lastError !== null) nextDelay *= 2;
      } catch (reason: unknown) {
        nextDelay *= 2;
        if (isMounted) {
          setError(reason instanceof Error ? reason.message : 'Weather refresh failed');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
          refreshTimer = setTimeout(() => void loadAndScheduleNextRefresh(), nextDelay);
        }
      }
    };
    void loadAndScheduleNextRefresh();
    return () => {
      isMounted = false;
      if (refreshTimer !== null) clearTimeout(refreshTimer);
    };
  }, [service]);

  const selectLocation = async (location: WeatherLocation) => {
    setIsLoading(true);
    setError(null);
    try {
      setSnapshot(await service.setLocation(location));
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'Unable to change weather location');
    } finally {
      setIsLoading(false);
    }
  };

  return { service, snapshot, isLoading, error, refresh, selectLocation };
}
