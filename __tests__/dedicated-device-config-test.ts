import fs from 'node:fs';
import path from 'node:path';

describe('dedicated tablet native configuration', () => {
  const repositoryRoot = path.resolve(__dirname, '..');
  const moduleManifest = fs.readFileSync(
    path.join(repositoryRoot, 'modules/expo-dedicated-device/android/src/main/AndroidManifest.xml'),
    'utf8',
  );
  const nativeModule = fs.readFileSync(
    path.join(
      repositoryRoot,
      'modules/expo-dedicated-device/android/src/main/java/fi/homehub/expodedicateddevice/ExpoDedicatedDeviceModule.kt',
    ),
    'utf8',
  );

  test('registers Home Hub as an eligible landscape Home activity', () => {
    expect(moduleManifest).toContain('android.intent.category.HOME');
    expect(moduleManifest).toContain('android:screenOrientation="landscape"');
    expect(moduleManifest).toContain('android:lockTaskMode="if_whitelisted"');
  });

  test('reports provisioning state without attempting unrestricted lock task mode', () => {
    expect(nativeModule).toContain('isLockTaskPermitted');
    expect(nativeModule).toContain('isIgnoringBatteryOptimizations');
    expect(nativeModule).toContain('if (!devicePolicyManager.isLockTaskPermitted');
  });

  test('uses immersive-sticky flags to hide both Android system bars', () => {
    expect(nativeModule).toContain('SYSTEM_UI_FLAG_IMMERSIVE_STICKY');
    expect(nativeModule).toContain('SYSTEM_UI_FLAG_FULLSCREEN');
    expect(nativeModule).toContain('SYSTEM_UI_FLAG_HIDE_NAVIGATION');
  });
});
