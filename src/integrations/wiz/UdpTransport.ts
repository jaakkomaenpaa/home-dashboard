import ExpoUdp, {
  UdpResponse,
} from '../../../modules/expo-udp/src/ExpoUdpModule';

export interface UdpTransport {
  sendUdp(
    host: string,
    port: number,
    message: string,
    timeoutMs?: number,
  ): Promise<UdpResponse | null>;
}

export const nativeUdpTransport: UdpTransport = ExpoUdp;
