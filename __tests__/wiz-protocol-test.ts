import {
  createGetPilotRequest,
  createSetPilotRequest,
  parseWizAcknowledgement,
  parseWizStateResponse,
} from '@/integrations/wiz/protocol';

describe('WiZ protocol', () => {
  test('constructs a getPilot request', () => {
    expect(JSON.parse(createGetPilotRequest(7))).toEqual({
      id: 7,
      method: 'getPilot',
      params: {},
    });
  });

  test('constructs setPilot state, brightness, temperature, RGB, and scene parameters', () => {
    expect(
      JSON.parse(
        createSetPilotRequest(8, {
          isOn: true,
          brightness: 70,
          colorTemperature: 4000,
          color: { red: 10, green: 20, blue: 30 },
          sceneId: 4,
        }),
      ),
    ).toEqual({
      id: 8,
      method: 'setPilot',
      params: {
        state: true,
        dimming: 70,
        temp: 4000,
        r: 10,
        g: 20,
        b: 30,
        sceneId: 4,
      },
    });
  });

  test('rejects empty and invalid state updates before transport', () => {
    expect(() => createSetPilotRequest(1, {})).toThrow('at least one field');
    expect(() => createSetPilotRequest(1, { brightness: 0 })).toThrow(
      'between 1 and 100',
    );
    expect(() =>
      createSetPilotRequest(1, { color: { red: 256, green: 0, blue: 0 } }),
    ).toThrow('between 0 and 255');
  });

  test('normalizes a getPilot response', () => {
    expect(
      parseWizStateResponse(
        JSON.stringify({
          method: 'getPilot',
          result: {
            state: true,
            dimming: 58,
            temp: 3200,
            r: 1,
            g: 2,
            b: 3,
            sceneId: 0,
            rssi: -61,
          },
        }),
      ),
    ).toEqual({
      isOn: true,
      brightness: 58,
      colorTemperature: 3200,
      color: { red: 1, green: 2, blue: 3 },
      sceneId: 0,
      signalStrength: -61,
    });
  });

  test('validates responses and acknowledgements', () => {
    expect(parseWizAcknowledgement('{"result":{"success":true}}')).toBe(true);
    expect(parseWizAcknowledgement('{"result":{"success":false}}')).toBe(false);
    expect(() => parseWizStateResponse('{"result":{"state":"on"}}')).toThrow(
      'field state must be boolean',
    );
    expect(() => parseWizStateResponse('not-json')).toThrow('not valid JSON');
  });
});
