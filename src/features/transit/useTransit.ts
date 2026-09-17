import { useCallback, useEffect, useMemo, useState } from 'react';

import { DatabaseConnection } from '@/db/connection';
import { TransitRepository } from '@/db/repositories/TransitRepository';
import { SettingsRepository } from '@/db/repositories/SettingsRepository';
import { TransitSnapshot, TransitStop } from '@/domain/transit/types';
import { DigitransitClient } from '@/integrations/transit/DigitransitClient';
import { SecureStorage } from '@/security/SecureStorage';
import { TRANSIT_REFRESH_INTERVAL_MS, TransitService } from '@/services/TransitService';

export function useTransit(database: DatabaseConnection) {
  const service = useMemo(
    () =>
      new TransitService(
        new TransitRepository(database),
        new SettingsRepository(database),
        new SecureStorage(),
        new DigitransitClient(),
      ),
    [database],
  );
  const [snapshot, setSnapshot] = useState<TransitSnapshot | null>(null);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(
    async (forceRefresh = false) => {
      setIsLoading(true);
      setError(null);
      try {
        const keyIsConfigured = await service.hasApiKey();
        setHasApiKey(keyIsConfigured);
        setSnapshot(await service.load(forceRefresh));
      } catch (reason: unknown) {
        setError(reason instanceof Error ? reason.message : 'Transit refresh failed');
      } finally {
        setIsLoading(false);
      }
    },
    [service],
  );

  useEffect(() => {
    let isMounted = true;
    const loadTransit = async () => {
      try {
        const keyIsConfigured = await service.hasApiKey();
        const nextSnapshot = await service.load();
        if (isMounted) {
          setHasApiKey(keyIsConfigured);
          setSnapshot(nextSnapshot);
          setError(null);
        }
      } catch (reason: unknown) {
        if (isMounted) {
          setError(reason instanceof Error ? reason.message : 'Transit refresh failed');
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };
    void loadTransit();
    const timer = setInterval(() => void loadTransit(), TRANSIT_REFRESH_INTERVAL_MS);
    return () => {
      isMounted = false;
      clearInterval(timer);
    };
  }, [service]);

  const saveApiKey = async (apiKey: string) => {
    await service.saveApiKey(apiKey);
    setHasApiKey(true);
    await refresh(true);
  };

  const addStop = async (stop: TransitStop) => setSnapshot(await service.addStop(stop));
  const removeStop = async (stopId: string) => setSnapshot(await service.removeStop(stopId));

  return {
    service,
    snapshot,
    hasApiKey,
    isLoading,
    error,
    refresh,
    saveApiKey,
    addStop,
    removeStop,
  };
}
