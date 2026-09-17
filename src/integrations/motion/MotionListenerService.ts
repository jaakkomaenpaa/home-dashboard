import { DiagnosticEventRepository } from '@/db/repositories/DiagnosticEventRepository';
import { SettingsRepository } from '@/db/repositories/SettingsRepository';
import { SecureStorage } from '@/security/SecureStorage';

import { MOTION_SHARED_SECRET } from './config';

import {
  DEFAULT_MOTION_HTTP_PORT,
  MotionEvent,
  MotionListenerHealth,
  MOTION_HTTP_PORT_SETTING_KEY,
} from './types';

type EventSubscription = { remove(): void };

export interface NativeMotionListener {
  addListener(
    eventName: 'onMotionDetected',
    listener: (event: MotionEvent) => void,
  ): EventSubscription;
  getStatus(): {
    isRunning: boolean;
    port: number | null;
    lastError: string | null;
  };
  start(
    port: number,
    sharedSecret: string,
  ): Promise<{
    isRunning: boolean;
    port: number | null;
    lastError: string | null;
  }>;
  stop(): Promise<unknown>;
}

export type MotionDomainHandler = (event: MotionEvent) => Promise<void> | void;

type MotionSettings = Pick<SettingsRepository, 'get' | 'set'>;
type MotionSecureStorage = Pick<SecureStorage, 'get' | 'set'>;
type MotionDiagnostics = Pick<DiagnosticEventRepository, 'add'>;

export class MotionListenerService {
  private eventSubscription: EventSubscription | null = null;
  private health: MotionListenerHealth = {
    isRunning: false,
    port: DEFAULT_MOTION_HTTP_PORT,
    lastError: null,
    needsSharedSecret: true,
    lastMotion: null,
  };

  public constructor(
    private readonly nativeListener: NativeMotionListener,
    private readonly settingsRepository: MotionSettings,
    private readonly secureStorage: MotionSecureStorage,
    private readonly diagnosticRepository: MotionDiagnostics,
    private readonly handleDomainMotion: MotionDomainHandler,
    private readonly notifyHealthChanged: (health: MotionListenerHealth) => void,
    private readonly environmentSharedSecret: string | null = MOTION_SHARED_SECRET,
  ) {}

  public async initialize(): Promise<MotionListenerHealth> {
    this.eventSubscription ??= this.nativeListener.addListener(
      'onMotionDetected',
      (event) => void this.handleMotionSafely(event),
    );

    const port = await this.loadConfiguredPort();
    const sharedSecret = await this.getSharedSecret();
    if (sharedSecret === null) {
      return this.updateHealth({
        ...this.health,
        port,
        isRunning: false,
        needsSharedSecret: true,
      });
    }

    return this.startListener(port, sharedSecret);
  }

  public async configure(port: number, newSharedSecret?: string): Promise<MotionListenerHealth> {
    this.validatePort(port);
    if (newSharedSecret !== undefined) {
      if (newSharedSecret.trim().length === 0) {
        throw new Error('Motion shared secret must not be blank');
      }
      await this.secureStorage.set('motion.shared_secret', newSharedSecret);
    }

    const sharedSecret = await this.getSharedSecret();
    if (sharedSecret === null) {
      throw new Error('Set a shared secret before starting the motion listener');
    }
    await this.settingsRepository.set(MOTION_HTTP_PORT_SETTING_KEY, port);
    return this.startListener(port, sharedSecret);
  }

  public getHealth(): MotionListenerHealth {
    return this.health;
  }

  public async dispose(): Promise<void> {
    this.eventSubscription?.remove();
    this.eventSubscription = null;
    await this.nativeListener.stop();
  }

  private async startListener(port: number, sharedSecret: string): Promise<MotionListenerHealth> {
    try {
      const nativeHealth = await this.nativeListener.start(port, sharedSecret);
      await this.diagnosticRepository.add({
        level: 'info',
        category: 'motion',
        message: 'Motion listener started',
        metadata: { port },
      });
      return this.updateHealth({
        ...this.health,
        isRunning: nativeHealth.isRunning,
        port: nativeHealth.port ?? port,
        lastError: nativeHealth.lastError,
        needsSharedSecret: false,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Motion listener failed';
      await this.diagnosticRepository.add({
        level: 'error',
        category: 'motion',
        message: 'Motion listener failed to start',
        metadata: { port, reason: message },
      });
      return this.updateHealth({
        ...this.health,
        isRunning: false,
        port,
        lastError: message,
        needsSharedSecret: false,
      });
    }
  }

  private async handleValidMotion(event: MotionEvent): Promise<void> {
    const safeEvent = this.validateNativeEvent(event);
    this.updateHealth({ ...this.health, lastMotion: safeEvent });
    await this.diagnosticRepository.add({
      level: 'info',
      category: 'motion',
      message: 'Valid motion event received',
      metadata: {
        device: safeEvent.device,
        receivedAt: safeEvent.receivedAt,
      },
    });
    await this.handleDomainMotion(safeEvent);
  }

  private async handleMotionSafely(event: MotionEvent): Promise<void> {
    try {
      await this.handleValidMotion(event);
    } catch (error: unknown) {
      await this.diagnosticRepository.add({
        level: 'error',
        category: 'alarm',
        message: 'Motion event could not be processed by the alarm engine',
        metadata: {
          reason: error instanceof Error ? error.message : 'Unknown alarm error',
        },
      });
    }
  }

  private async loadConfiguredPort(): Promise<number> {
    const setting = await this.settingsRepository.get(MOTION_HTTP_PORT_SETTING_KEY);
    const port = setting?.value ?? DEFAULT_MOTION_HTTP_PORT;
    if (typeof port !== 'number' || !Number.isInteger(port)) {
      return DEFAULT_MOTION_HTTP_PORT;
    }
    try {
      this.validatePort(port);
      return port;
    } catch {
      return DEFAULT_MOTION_HTTP_PORT;
    }
  }

  private async getSharedSecret(): Promise<string | null> {
    return this.environmentSharedSecret ?? (await this.secureStorage.get('motion.shared_secret'));
  }

  private validatePort(port: number): void {
    if (!Number.isInteger(port) || port < 1 || port > 65_535) {
      throw new Error('Motion listener port must be between 1 and 65535');
    }
  }

  private validateNativeEvent(event: MotionEvent): MotionEvent {
    if (
      typeof event.device !== 'string' ||
      event.device.trim().length === 0 ||
      typeof event.receivedAt !== 'string' ||
      Number.isNaN(Date.parse(event.receivedAt))
    ) {
      throw new Error('Native motion listener emitted an invalid event');
    }
    return { device: event.device.trim(), receivedAt: event.receivedAt };
  }

  private updateHealth(health: MotionListenerHealth): MotionListenerHealth {
    this.health = health;
    this.notifyHealthChanged(health);
    return health;
  }
}
