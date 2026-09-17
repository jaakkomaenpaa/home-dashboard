import {
  MotionListenerService,
  NativeMotionListener,
} from '@/integrations/motion/MotionListenerService';
import { MotionEvent } from '@/integrations/motion/types';

function createHarness(
  options: { secret?: string | null; environmentSecret?: string | null } = {},
) {
  let eventListener: ((event: MotionEvent) => void) | null = null;
  const nativeListener: NativeMotionListener = {
    addListener: jest.fn((_name, listener) => {
      eventListener = listener;
      return { remove: jest.fn() };
    }),
    getStatus: jest.fn(() => ({
      isRunning: false,
      port: null,
      lastError: null,
    })),
    start: jest.fn(async (port) => ({
      isRunning: true,
      port,
      lastError: null,
    })),
    stop: jest.fn(async () => undefined),
  };
  const settings = {
    get: jest.fn(async () => null),
    set: jest.fn(async (key: string, value: number) => ({
      key,
      value,
      updatedAt: '2026-09-15T09:00:00.000Z',
    })),
  };
  const secure = {
    get: jest.fn(async () => options.secret ?? null),
    set: jest.fn(async () => undefined),
  };
  const diagnostics = { add: jest.fn(async () => 1) };
  const domainHandler = jest.fn(async () => undefined);
  const healthChanged = jest.fn();
  const service = new MotionListenerService(
    nativeListener,
    settings,
    secure,
    diagnostics,
    domainHandler,
    healthChanged,
    options.environmentSecret ?? null,
  );
  return {
    service,
    nativeListener,
    settings,
    secure,
    diagnostics,
    domainHandler,
    emit: (event: MotionEvent) => {
      if (eventListener === null) throw new Error('Listener was not registered');
      eventListener(event);
    },
  };
}

describe('MotionListenerService', () => {
  it('waits for secure configuration before starting', async () => {
    const harness = createHarness();
    const health = await harness.service.initialize();
    expect(health.needsSharedSecret).toBe(true);
    expect(harness.nativeListener.start).not.toHaveBeenCalled();
  });

  it('starts on the configured default and never logs the secret', async () => {
    const harness = createHarness({ secret: 'highly-private' });
    const health = await harness.service.initialize();
    expect(health).toMatchObject({
      isRunning: true,
      port: 8765,
      needsSharedSecret: false,
    });
    expect(harness.nativeListener.start).toHaveBeenCalledWith(8765, 'highly-private');
    expect(JSON.stringify(harness.diagnostics.add.mock.calls)).not.toContain('highly-private');
  });

  it('gives the environment secret priority over secure storage', async () => {
    const harness = createHarness({
      secret: 'stored-secret',
      environmentSecret: 'environment-secret',
    });
    await harness.service.initialize();
    expect(harness.nativeListener.start).toHaveBeenCalledWith(8765, 'environment-secret');
  });

  it('persists changes and restarts with a replaced secret', async () => {
    const harness = createHarness({ secret: 'new-secret' });
    await harness.service.configure(9000, 'new-secret');
    expect(harness.secure.set).toHaveBeenCalledWith('motion.shared_secret', 'new-secret');
    expect(harness.settings.set).toHaveBeenCalledWith('motion.http_port', 9000);
    expect(harness.nativeListener.start).toHaveBeenCalledWith(9000, 'new-secret');
  });

  it('records valid native events and hands them to the domain boundary', async () => {
    const harness = createHarness({ secret: 'secret' });
    await harness.service.initialize();
    const event = {
      device: 'esp32_alarm',
      receivedAt: '2026-09-15T09:01:00.000Z',
    };
    harness.emit(event);
    await Promise.resolve();
    await Promise.resolve();
    expect(harness.domainHandler).toHaveBeenCalledWith(event);
    expect(harness.service.getHealth().lastMotion).toEqual(event);
    expect(harness.diagnostics.add).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'motion',
        message: 'Valid motion event received',
      }),
    );
  });

  it('rejects invalid ports before changing persisted configuration', async () => {
    const harness = createHarness({ secret: 'secret' });
    await expect(harness.service.configure(70_000)).rejects.toThrow('between 1 and 65535');
    expect(harness.settings.set).not.toHaveBeenCalled();
  });
});
