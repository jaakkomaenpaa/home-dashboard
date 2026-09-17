import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { SettingsRepository } from '@/db/repositories/SettingsRepository';
import { SpotifyRepository } from '@/db/repositories/SpotifyRepository';
import { useDatabase } from '@/db/DatabaseContext';
import { SpotifyAuthService } from '@/integrations/spotify/SpotifyAuthService';
import { SPOTIFY_REDIRECT_URI } from '@/integrations/spotify/config';
import { SpotifyDevice } from '@/integrations/spotify/types';
import { SecureStorage } from '@/security/SecureStorage';
import { SpotifyService } from '@/services/SpotifyService';
import { useTheme } from '@/theme/ThemeContext';

export function SpotifySettings() {
  const database = useDatabase();
  const { theme } = useTheme();
  const service = useMemo(
    () =>
      new SpotifyService(
        new SettingsRepository(database),
        new SpotifyRepository(database),
        new SpotifyAuthService(new SecureStorage()),
      ),
    [database],
  );
  const [clientId, setClientId] = useState('');
  const [playlistId, setPlaylistId] = useState('');
  const [connected, setConnected] = useState(false);
  const [devices, setDevices] = useState<SpotifyDevice[]>([]);
  const [defaultDeviceId, setDefaultDeviceId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      service.getClientId(),
      service.getPlaylistId(),
      service.isConnected(),
      service.getDefaultDeviceId(),
    ]).then(([savedClientId, savedPlaylistId, isConnected, savedDeviceId]) => {
      if (!mounted) return;
      setClientId(savedClientId ?? '');
      setPlaylistId(savedPlaylistId ?? '');
      setConnected(isConnected);
      setDefaultDeviceId(savedDeviceId);
    });
    return () => {
      mounted = false;
    };
  }, [service]);

  const run = async (operation: () => Promise<string>) => {
    setBusy(true);
    setFeedback(null);
    try {
      setFeedback(await operation());
    } catch (error: unknown) {
      setFeedback(error instanceof Error ? error.message : 'Spotify operation failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.panel, { backgroundColor: theme.panel, borderColor: theme.border }]}>
      <View style={styles.headingRow}>
        <View>
          <Text style={[styles.title, { color: theme.textPrimary }]}>Spotify</Text>
          <Text style={{ color: theme.textSecondary }}>Premium playback with OAuth PKCE</Text>
        </View>
        <Text
          style={{
            color: connected ? theme.success : theme.warning,
            fontWeight: '700',
          }}
        >
          {connected ? 'Connected' : 'Disconnected'}
        </Text>
      </View>
      <Label text="Spotify app client ID" />
      <Input value={clientId} onChange={setClientId} />
      <Text style={{ color: theme.textSecondary, fontSize: 12 }}>
        Add this exact redirect URI in the Spotify developer dashboard: {SPOTIFY_REDIRECT_URI}
      </Text>
      <Button
        disabled={busy}
        label={connected ? 'Reconnect Spotify' : 'Connect Spotify'}
        onPress={() =>
          void run(async () => {
            await service.connect(clientId);
            setConnected(true);
            return 'Spotify connected.';
          })
        }
      />
      <Label text="Owned or collaborative playlist ID" />
      <Input value={playlistId} onChange={setPlaylistId} />
      <Button
        disabled={busy || !connected}
        label="Validate and load playlist"
        onPress={() =>
          void run(async () => {
            const tracks = await service.configurePlaylist(playlistId);
            return `${tracks.length} tracks cached for alarms.`;
          })
        }
      />
      <View style={styles.buttonRow}>
        <Button
          disabled={busy || !connected}
          label="Refresh devices"
          onPress={() =>
            void run(async () => {
              const next = await service.refreshDevices();
              setDevices(next);
              return next.length === 0
                ? 'No available Spotify Connect devices.'
                : `${next.length} devices found.`;
            })
          }
        />
        {connected && (
          <Button
            disabled={busy}
            label="Disconnect"
            onPress={() =>
              void run(async () => {
                await service.disconnect();
                setConnected(false);
                setDevices([]);
                return 'Spotify disconnected.';
              })
            }
          />
        )}
      </View>
      <View style={styles.deviceList}>
        {devices.map((device) => (
          <Pressable
            key={device.id}
            disabled={device.isRestricted}
            onPress={() =>
              void run(async () => {
                await service.setDefaultDevice(device);
                setDefaultDeviceId(device.id);
                return `${device.name} selected for alarm playback.`;
              })
            }
            style={[
              styles.device,
              {
                borderColor: defaultDeviceId === device.id ? theme.accent : theme.border,
                backgroundColor: theme.panelMuted,
              },
            ]}
          >
            <Text style={{ color: theme.textPrimary, fontWeight: '600' }}>{device.name}</Text>
            <Text style={{ color: theme.textSecondary }}>
              {device.type}
              {device.isActive ? ' · Active' : ''}
              {device.isRestricted ? ' · Restricted' : ''}
            </Text>
          </Pressable>
        ))}
      </View>
      {feedback !== null && <Text style={{ color: theme.textSecondary }}>{feedback}</Text>}
    </View>
  );
}

function Label({ text }: { text: string }) {
  const { theme } = useTheme();
  return <Text style={[styles.label, { color: theme.textSecondary }]}>{text}</Text>;
}
function Input({ value, onChange }: { value: string; onChange(value: string): void }) {
  const { theme } = useTheme();
  return (
    <TextInput
      autoCapitalize="none"
      onChangeText={onChange}
      style={[
        styles.input,
        {
          backgroundColor: theme.panelMuted,
          borderColor: theme.border,
          color: theme.textPrimary,
        },
      ]}
      value={value}
    />
  );
}
function Button({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress(): void;
  disabled: boolean;
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, { borderColor: theme.border }, disabled && styles.disabled]}
    >
      <Text style={{ color: theme.textPrimary, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  panel: {
    borderRadius: 10,
    borderWidth: 1,
    gap: 10,
    marginTop: 20,
    maxWidth: 820,
    padding: 20,
  },
  headingRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  title: { fontSize: 20, fontWeight: '700' },
  label: { fontSize: 13, fontWeight: '600', marginTop: 8 },
  input: {
    borderRadius: 7,
    borderWidth: 1,
    minHeight: 48,
    paddingHorizontal: 12,
  },
  buttonRow: { flexDirection: 'row', gap: 8 },
  button: {
    alignItems: 'center',
    borderRadius: 7,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 46,
    paddingHorizontal: 14,
  },
  disabled: { opacity: 0.45 },
  deviceList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  device: { borderRadius: 7, borderWidth: 1, minWidth: 180, padding: 10 },
});
