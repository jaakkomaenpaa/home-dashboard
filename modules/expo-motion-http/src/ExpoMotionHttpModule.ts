import { NativeModule, requireNativeModule } from 'expo';

export type NativeMotionEvent = {
  device: string;
  receivedAt: string;
};

export type NativeMotionListenerStatus = {
  isRunning: boolean;
  port: number | null;
  lastError: string | null;
};

type MotionHttpModuleEvents = {
  onMotionDetected(event: NativeMotionEvent): void;
};

declare class MotionHttpModule extends NativeModule<MotionHttpModuleEvents> {
  getStatus(): NativeMotionListenerStatus;
  getLocalIpAddress(): string | null;
  start(
    port: number,
    sharedSecret: string,
  ): Promise<NativeMotionListenerStatus>;
  stop(): Promise<NativeMotionListenerStatus>;
}

export default requireNativeModule<MotionHttpModule>('ExpoMotionHttp');
