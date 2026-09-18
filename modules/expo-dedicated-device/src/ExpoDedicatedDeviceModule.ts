import { NativeModule, requireNativeModule } from 'expo';

export type DedicatedDeviceStatus = {
  isDefaultHome: boolean;
  isLockTaskPermitted: boolean;
  isInLockTaskMode: boolean;
  isIgnoringBatteryOptimizations: boolean;
};

declare class DedicatedDeviceModule extends NativeModule {
  getStatus(): DedicatedDeviceStatus;
  openHomeSettings(): Promise<void>;
  openBatteryOptimizationSettings(): Promise<void>;
  startLockTaskIfPermitted(): Promise<void>;
  hideSystemBars(): Promise<void>;
}

export default requireNativeModule<DedicatedDeviceModule>('ExpoDedicatedDevice');
