import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import ExpoMotionHttp from '../../../modules/expo-motion-http/src/ExpoMotionHttpModule';
import { useDatabase } from '@/db/DatabaseContext';
import { DiagnosticEventRepository } from '@/db/repositories/DiagnosticEventRepository';
import { AlarmRepository } from '@/db/repositories/AlarmRepository';
import { SettingsRepository } from '@/db/repositories/SettingsRepository';
import { SecureStorage } from '@/security/SecureStorage';
import {
  AlarmActionRunner,
  FakeAlarmActionExecutor,
} from '@/services/AlarmActionRunner';
import { AlarmEngine } from '@/services/AlarmEngine';

import { MotionListenerService } from './MotionListenerService';
import {
  DEFAULT_MOTION_HTTP_PORT,
  MotionEvent,
  MotionListenerHealth,
} from './types';

type MotionListenerContextValue = {
  health: MotionListenerHealth;
  localIpAddress: string | null;
  configure(port: number, sharedSecret?: string): Promise<void>;
};

const initialHealth: MotionListenerHealth = {
  isRunning: false,
  port: DEFAULT_MOTION_HTTP_PORT,
  lastError: null,
  needsSharedSecret: true,
  lastMotion: null,
};

const MotionListenerContext = createContext<MotionListenerContextValue | null>(
  null,
);

export function MotionListenerProvider({ children }: PropsWithChildren) {
  const database = useDatabase();
  const [health, setHealth] = useState(initialHealth);
  const [localIpAddress] = useState<string | null>(() =>
    ExpoMotionHttp.getLocalIpAddress(),
  );
  const service = useMemo(
    () =>
      (() => {
        const alarmRepository = new AlarmRepository(database);
        const diagnostics = new DiagnosticEventRepository(database);
        const fakeExecutor = new FakeAlarmActionExecutor();
        const alarmEngine = new AlarmEngine(
          alarmRepository,
          new AlarmActionRunner(alarmRepository, {
            spotify_play_track: fakeExecutor,
            wiz_activate_scene: fakeExecutor,
          }),
          diagnostics,
        );
        return new MotionListenerService(
          ExpoMotionHttp,
          new SettingsRepository(database),
          new SecureStorage(),
          diagnostics,
          async (event: MotionEvent) => {
            await alarmEngine.handleMotion(event);
          },
          setHealth,
        );
      })(),
    [database],
  );

  useEffect(() => {
    void service.initialize();
    return () => {
      void service.dispose();
    };
  }, [service]);

  const configure = useCallback(
    async (port: number, sharedSecret?: string) => {
      await service.configure(port, sharedSecret);
    },
    [service],
  );

  return (
    <MotionListenerContext.Provider
      value={{ health, localIpAddress, configure }}
    >
      {children}
    </MotionListenerContext.Provider>
  );
}

export function useMotionListener(): MotionListenerContextValue {
  const context = useContext(MotionListenerContext);
  if (context === null) {
    throw new Error(
      'useMotionListener must be used inside MotionListenerProvider',
    );
  }
  return context;
}
