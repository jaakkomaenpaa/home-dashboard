import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useMotionListener } from '@/integrations/motion/MotionListenerContext';
import { useTheme } from '@/theme/ThemeContext';

import { SettingsPanel } from './SettingsPanel';

export function MotionSettings() {
  const { theme } = useTheme();
  const { health, localIpAddress, configure } = useMotionListener();
  const [editedPortText, setEditedPortText] = useState<string | null>(null);
  const [sharedSecret, setSharedSecret] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const save = async () => {
    setIsSaving(true);
    setFeedback(null);
    try {
      await configure(Number(editedPortText ?? health.port), sharedSecret || undefined);
      setEditedPortText(null);
      setSharedSecret('');
      setFeedback('Motion listener configuration saved.');
    } catch (reason: unknown) {
      setFeedback(reason instanceof Error ? reason.message : 'Unable to save configuration');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SettingsPanel title="Motion sensor" description="ESP32 inbound HTTP listener">
      <View style={styles.headingRow}>
        <Status label="Tablet IP" value={localIpAddress ?? 'Unavailable'} />
        <Status label="Port" value={String(health.port)} />
        <Status
          label="Listener"
          value={
            health.isRunning ? 'Running' : health.needsSharedSecret ? 'Needs secret' : 'Stopped'
          }
        />
        <Status
          label="Last motion"
          value={
            health.lastMotion === null
              ? 'None'
              : new Date(health.lastMotion.receivedAt).toLocaleString()
          }
        />
      </View>
      {health.lastError !== null && <Text style={{ color: theme.error }}>{health.lastError}</Text>}
      <Text style={[styles.label, { color: theme.textSecondary }]}>Listener port</Text>
      <TextInput
        accessibilityLabel="Motion listener port"
        keyboardType="number-pad"
        onChangeText={setEditedPortText}
        style={[
          styles.input,
          {
            backgroundColor: theme.panelMuted,
            borderColor: theme.border,
            color: theme.textPrimary,
          },
        ]}
        value={editedPortText ?? String(health.port)}
      />
      <Text style={[styles.label, { color: theme.textSecondary }]}>New shared secret</Text>
      <TextInput
        accessibilityLabel="Motion shared secret"
        autoCapitalize="none"
        onChangeText={setSharedSecret}
        placeholder={health.needsSharedSecret ? 'Required' : 'Leave blank to keep existing secret'}
        placeholderTextColor={theme.textSecondary}
        secureTextEntry
        style={[
          styles.input,
          {
            backgroundColor: theme.panelMuted,
            borderColor: theme.border,
            color: theme.textPrimary,
          },
        ]}
        value={sharedSecret}
      />
      <Text style={{ color: theme.textSecondary, fontSize: 12 }}>
        Existing secrets are never displayed or logged. An environment secret takes priority when
        configured.
      </Text>
      <Pressable
        disabled={isSaving}
        onPress={() => void save()}
        style={[styles.button, { backgroundColor: theme.accent }]}
      >
        <Text style={styles.buttonText}>{isSaving ? 'Saving…' : 'Save and start listener'}</Text>
      </Pressable>
      {feedback !== null && <Text style={{ color: theme.textSecondary }}>{feedback}</Text>}
      <Text style={{ color: theme.textSecondary, lineHeight: 20 }}>
        POST http://{localIpAddress ?? 'TABLET_IP'}:{health.port}/motion-detected with JSON and the
        X-Home-Hub-Key header.
      </Text>
    </SettingsPanel>
  );
}

function Status({ label, value }: { label: string; value: string }) {
  const { theme } = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <Text style={[styles.statusLabel, { color: theme.textSecondary }]}>{label}</Text>
      <Text numberOfLines={2} style={{ color: theme.textPrimary, marginTop: 3 }}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  headingRow: { flexDirection: 'row', gap: 14 },
  statusLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  label: { fontSize: 13, fontWeight: '600' },
  input: { borderRadius: 7, borderWidth: 1, minHeight: 48, paddingHorizontal: 12 },
  button: {
    alignItems: 'center',
    borderRadius: 7,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 18,
  },
  buttonText: { color: '#ffffff', fontWeight: '700' },
});
