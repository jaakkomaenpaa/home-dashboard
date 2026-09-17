import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { useDatabase } from '@/db/DatabaseContext';
import {
  BackupService,
  BackupSummary,
  getBackupSummary,
  serializeStandardBackup,
  StandardBackup,
} from '@/services/BackupService';
import { useTheme } from '@/theme/ThemeContext';

import { SettingsPanel } from './SettingsPanel';

type SelectedBackup = {
  backup: StandardBackup;
  fileName: string;
  summary: BackupSummary;
};

export function BackupSettings() {
  const database = useDatabase();
  const { theme } = useTheme();
  const [selectedBackup, setSelectedBackup] = useState<SelectedBackup | null>(null);
  const [isWorking, setIsWorking] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const service = useMemo(
    () => new BackupService(database, Constants.expoConfig?.version ?? 'unknown'),
    [database],
  );

  async function exportBackup(): Promise<void> {
    setIsWorking(true);
    setStatusMessage(null);
    try {
      if (!(await Sharing.isAvailableAsync())) throw new Error('Android sharing is unavailable');
      const backup = await service.createStandardBackup();
      const exportDirectory = FileSystem.cacheDirectory;
      if (exportDirectory === null) throw new Error('Backup storage is unavailable');
      const fileName = `home-hub-backup-${backup.exportedAt.slice(0, 10)}.json`;
      const fileUri = `${exportDirectory}${fileName}`;
      await FileSystem.writeAsStringAsync(fileUri, serializeStandardBackup(backup));
      await Sharing.shareAsync(fileUri, {
        dialogTitle: 'Save Home Hub backup',
        mimeType: 'application/json',
        UTI: 'public.json',
      });
      setStatusMessage('Backup created. Choose where to save it in the Android share sheet.');
    } catch (error: unknown) {
      Alert.alert('Backup export failed', errorMessage(error));
    } finally {
      setIsWorking(false);
    }
  }

  async function selectBackup(): Promise<void> {
    setIsWorking(true);
    setStatusMessage(null);
    try {
      const selection = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        multiple: false,
        type: 'application/json',
      });
      if (selection.canceled) return;
      const asset = selection.assets[0];
      if (asset === undefined) throw new Error('No backup file was selected');
      const backup = service.parseStandardBackup(await FileSystem.readAsStringAsync(asset.uri));
      setSelectedBackup({ backup, fileName: asset.name, summary: getBackupSummary(backup) });
    } catch (error: unknown) {
      setSelectedBackup(null);
      Alert.alert('Backup validation failed', errorMessage(error));
    } finally {
      setIsWorking(false);
    }
  }

  function confirmRestore(): void {
    if (selectedBackup === null) return;
    Alert.alert(
      'Replace Home Hub configuration?',
      'This replaces current settings, lights, alarms, and transit configuration. Tokens, API keys, and the motion secret are unchanged.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Replace configuration',
          style: 'destructive',
          onPress: () => void restoreBackup(),
        },
      ],
    );
  }

  async function restoreBackup(): Promise<void> {
    if (selectedBackup === null) return;
    setIsWorking(true);
    setStatusMessage(null);
    try {
      await savePreImportBackup();
      await service.restoreStandardBackup(selectedBackup.backup);
      setSelectedBackup(null);
      setStatusMessage('Configuration restored. Reload the app to apply all restored settings.');
      Alert.alert(
        'Restore complete',
        'Configuration restored. Reload the app to apply all settings.',
      );
    } catch (error: unknown) {
      Alert.alert('Restore failed', errorMessage(error));
    } finally {
      setIsWorking(false);
    }
  }

  async function savePreImportBackup(): Promise<void> {
    const backupDirectory = FileSystem.documentDirectory;
    if (backupDirectory === null) return;
    const currentBackup = await service.createStandardBackup();
    await FileSystem.writeAsStringAsync(
      `${backupDirectory}home-hub-pre-import-backup.json`,
      serializeStandardBackup(currentBackup),
    );
  }

  return (
    <View style={styles.container}>
      <SettingsPanel title="Standard backup" description="Portable configuration without secrets">
        <Text style={{ color: theme.textSecondary, lineHeight: 20 }}>
          Includes settings, WiZ devices/groups/scenes, alarms/actions, selected transit stops, and
          Spotify playlist/device configuration. Tokens, API keys, the motion secret, caches, logs,
          and alarm history are excluded.
        </Text>
        <ActionButton
          disabled={isWorking}
          label={isWorking ? 'Working…' : 'Export backup'}
          onPress={() => void exportBackup()}
        />
        <ActionButton
          disabled={isWorking}
          label="Select backup to restore"
          onPress={() => void selectBackup()}
        />
        {statusMessage !== null && <Text style={{ color: theme.success }}>{statusMessage}</Text>}
      </SettingsPanel>

      {selectedBackup !== null && (
        <SettingsPanel title="Restore preview" description={selectedBackup.fileName}>
          <Summary summary={selectedBackup.summary} />
          <Text style={{ color: theme.textSecondary }}>
            Exported {new Date(selectedBackup.backup.exportedAt).toLocaleString()} · app{' '}
            {selectedBackup.backup.appVersion}
          </Text>
          <ActionButton
            destructive
            disabled={isWorking}
            label="Replace current configuration"
            onPress={confirmRestore}
          />
        </SettingsPanel>
      )}

      <SettingsPanel title="Full backup" description="Secrets and integration credentials">
        <Text style={{ color: theme.textSecondary, lineHeight: 20 }}>
          Full secret backup is not available. Home Hub will not export credentials in plaintext;
          reconnect Spotify and re-enter local secrets after restoring a standard backup.
        </Text>
      </SettingsPanel>
    </View>
  );
}

function Summary({ summary }: { summary: BackupSummary }) {
  const { theme } = useTheme();
  const rows = [
    ['Settings', summary.settings],
    ['WiZ bulbs', summary.wizDevices],
    ['WiZ groups', summary.wizGroups],
    ['WiZ scenes', summary.wizScenes],
    ['Alarms', summary.alarms],
    ['Transit stops', summary.transitStops],
  ] as const;
  return (
    <View style={styles.summary}>
      {rows.map(([label, count]) => (
        <View key={label} style={[styles.summaryItem, { backgroundColor: theme.panelMuted }]}>
          <Text style={[styles.summaryCount, { color: theme.textPrimary }]}>{count}</Text>
          <Text style={{ color: theme.textSecondary }}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

function ActionButton({
  destructive = false,
  disabled,
  label,
  onPress,
}: {
  destructive?: boolean;
  disabled: boolean;
  label: string;
  onPress(): void;
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          borderColor: destructive ? theme.error : theme.border,
          opacity: disabled || pressed ? 0.6 : 1,
        },
      ]}
    >
      <Text style={{ color: destructive ? theme.error : theme.textPrimary, fontWeight: '700' }}>
        {label}
      </Text>
    </Pressable>
  );
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown backup error';
}

const styles = StyleSheet.create({
  container: { gap: 14 },
  button: {
    alignItems: 'center',
    borderRadius: 7,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 16,
  },
  summary: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  summaryItem: { borderRadius: 7, minWidth: 112, padding: 10 },
  summaryCount: { fontSize: 19, fontWeight: '700' },
});
