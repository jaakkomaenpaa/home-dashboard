import Constants from 'expo-constants';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import ExpoDedicatedDevice, {
  DedicatedDeviceStatus,
} from '../../../modules/expo-dedicated-device/src/ExpoDedicatedDeviceModule';
import { useTheme } from '@/theme/ThemeContext';

import { SettingsPanel } from './SettingsPanel';

export function DedicatedTabletSettings() {
  const { theme } = useTheme();
  const [status, setStatus] = useState<DedicatedDeviceStatus>(() =>
    ExpoDedicatedDevice.getStatus(),
  );

  const refresh = useCallback(() => setStatus(ExpoDedicatedDevice.getStatus()), []);

  async function openHomeSettings(): Promise<void> {
    try {
      await ExpoDedicatedDevice.openHomeSettings();
    } catch (error: unknown) {
      Alert.alert('Could not open Home app settings', errorMessage(error));
    }
  }

  async function openBatterySettings(): Promise<void> {
    try {
      await ExpoDedicatedDevice.openBatteryOptimizationSettings();
    } catch (error: unknown) {
      Alert.alert('Could not open battery settings', errorMessage(error));
    }
  }

  async function startLockTask(): Promise<void> {
    try {
      await ExpoDedicatedDevice.startLockTaskIfPermitted();
      refresh();
    } catch (error: unknown) {
      Alert.alert('Lock task is not available', errorMessage(error));
    }
  }

  return (
    <View style={styles.stack}>
      <SettingsPanel title="Dedicated tablet" description="Foreground reliability and kiosk status">
        <Status label="App version" value={Constants.expoConfig?.version ?? 'Unknown'} isReady />
        <Status label="Clock" value="24-hour · seconds enabled" isReady />
        <Status label="Keep screen awake" value="Active while Home Hub is open" isReady />
        <Status label="Orientation" value="Landscape locked" isReady />
        <Status
          label="System bars"
          value="Immersive · swipe from an edge to reveal temporarily"
          isReady
        />
        <Status
          label="Default Home app"
          value={status?.isDefaultHome ? 'Home Hub · starts after boot' : 'Not configured'}
          isReady={status?.isDefaultHome === true}
        />
        <Status
          label="Battery optimization"
          value={status?.isIgnoringBatteryOptimizations ? 'Unrestricted' : 'Android-managed'}
          isReady={status?.isIgnoringBatteryOptimizations === true}
        />
        <Status
          label="Lock task / device owner"
          value={
            status?.isInLockTaskMode
              ? 'Active'
              : status?.isLockTaskPermitted
                ? 'Allowlisted · ready to start'
                : 'Not provisioned'
          }
          isReady={status?.isInLockTaskMode === true}
        />
        <Text style={{ color: theme.textSecondary, lineHeight: 20 }}>
          For reliable boot and process recovery, choose Home Hub as the default Home app. Strong
          lock-task kiosk mode additionally requires Android device-owner provisioning.
        </Text>
        <View style={styles.actions}>
          <Action label="Choose default Home app" onPress={() => void openHomeSettings()} />
          <Action label="Review battery optimization" onPress={() => void openBatterySettings()} />
          {status?.isLockTaskPermitted === true && !status.isInLockTaskMode && (
            <Action label="Start lock task mode" onPress={() => void startLockTask()} />
          )}
          <Action label="Refresh status" onPress={refresh} />
        </View>
      </SettingsPanel>
    </View>
  );
}

function Status({ label, value, isReady }: { label: string; value: string; isReady: boolean }) {
  const { theme } = useTheme();
  return (
    <View style={styles.statusRow}>
      <Text style={{ color: theme.textSecondary, width: 180 }}>{label}</Text>
      <Text style={{ color: isReady ? theme.success : theme.warning, flex: 1, fontWeight: '700' }}>
        {value}
      </Text>
    </View>
  );
}

function Action({ label, onPress }: { label: string; onPress(): void }) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        { borderColor: theme.border, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Android settings could not be opened';
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  statusRow: { alignItems: 'center', flexDirection: 'row', minHeight: 34 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: {
    alignItems: 'center',
    borderRadius: 7,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 46,
    paddingHorizontal: 14,
  },
});
