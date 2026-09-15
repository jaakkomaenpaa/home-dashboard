export const DEFAULT_MOTION_HTTP_PORT = 8765;
export const MOTION_HTTP_PORT_SETTING_KEY = 'motion.http_port';

export type MotionEvent = {
  device: string;
  receivedAt: string;
};

export type MotionListenerHealth = {
  isRunning: boolean;
  port: number;
  lastError: string | null;
  needsSharedSecret: boolean;
  lastMotion: MotionEvent | null;
};
