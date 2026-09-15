import { NativeModule, requireNativeModule } from 'expo';

export type UdpResponse = { data: string; host: string; port: number };

declare class ExpoUdpModule extends NativeModule {
  sendUdp(
    host: string,
    port: number,
    message: string,
    timeoutMs?: number,
  ): Promise<UdpResponse | null>;
}

export default requireNativeModule<ExpoUdpModule>('ExpoUdp');
