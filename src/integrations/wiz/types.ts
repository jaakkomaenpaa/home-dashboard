export const DEFAULT_WIZ_PORT = 38_899;
export const DEFAULT_WIZ_TIMEOUT_MS = 1_500;

export type WizColor = { red: number; green: number; blue: number };

export type WizDeviceState = {
  isOn: boolean;
  brightness: number | null;
  colorTemperature: number | null;
  color: WizColor | null;
  sceneId: number | null;
  signalStrength: number | null;
};

export type WizStateUpdate = {
  isOn?: boolean;
  brightness?: number;
  colorTemperature?: number;
  color?: WizColor;
  sceneId?: number;
};

export type WizDevice = {
  id: string;
  name: string;
  ipAddress: string;
  port: number;
  isEnabled: boolean;
  isFavorite: boolean;
  state: WizDeviceState | null;
  lastSeenAt: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
};

export type WizGroup = {
  id: string;
  name: string;
  isFavorite: boolean;
  sortOrder: number;
  deviceIds: string[];
  createdAt: string;
  updatedAt: string;
};

export type WizSceneTarget = {
  id: string;
  targetType: 'device' | 'group';
  targetId: string;
  state: WizStateUpdate;
};

export type WizScene = {
  id: string;
  name: string;
  kind: 'custom' | 'native_wiz';
  nativeSceneId: number | null;
  targets: WizSceneTarget[];
  createdAt: string;
  updatedAt: string;
};
