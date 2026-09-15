import {
  createGetPilotRequest,
  createSetPilotRequest,
  parseWizAcknowledgement,
  parseWizStateResponse,
} from './protocol';
import { UdpTransport } from './UdpTransport';
import {
  DEFAULT_WIZ_TIMEOUT_MS,
  WizDevice,
  WizDeviceState,
  WizStateUpdate,
} from './types';

export class WizClient {
  private nextRequestId = 1;

  public constructor(private readonly transport: UdpTransport) {}

  public async getState(
    device: Pick<WizDevice, 'ipAddress' | 'port'>,
  ): Promise<WizDeviceState> {
    const response = await this.transport.sendUdp(
      device.ipAddress,
      device.port,
      createGetPilotRequest(this.getRequestId()),
      DEFAULT_WIZ_TIMEOUT_MS,
    );
    if (response === null)
      throw new Error(`WiZ bulb at ${device.ipAddress} did not respond`);
    return parseWizStateResponse(response.data);
  }

  public async setState(
    device: Pick<WizDevice, 'ipAddress' | 'port'>,
    update: WizStateUpdate,
  ): Promise<void> {
    const response = await this.transport.sendUdp(
      device.ipAddress,
      device.port,
      createSetPilotRequest(this.getRequestId(), update),
      DEFAULT_WIZ_TIMEOUT_MS,
    );
    if (response === null)
      throw new Error(`WiZ bulb at ${device.ipAddress} did not respond`);
    if (!parseWizAcknowledgement(response.data))
      throw new Error(`WiZ bulb at ${device.ipAddress} rejected the command`);
  }

  private getRequestId(): number {
    const id = this.nextRequestId;
    this.nextRequestId =
      this.nextRequestId === 2_147_483_647 ? 1 : this.nextRequestId + 1;
    return id;
  }
}
