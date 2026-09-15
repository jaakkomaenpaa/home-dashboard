import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useMotionListener } from '@/integrations/motion/MotionListenerContext';
import { useTheme } from '@/theme/ThemeContext';

export default function SettingsScreen() {
  const { theme } = useTheme();
  const { health, localIpAddress, configure } = useMotionListener();
  const [editedPortText, setEditedPortText] = useState<string | null>(null);
  const [sharedSecret, setSharedSecret] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const saveMotionConfiguration = async () => {
    const port = Number(editedPortText ?? health.port);
    setIsSaving(true);
    setFeedback(null);
    try {
      await configure(port, sharedSecret.length > 0 ? sharedSecret : undefined);
      setEditedPortText(null);
      setSharedSecret('');
      setFeedback('Motion listener configuration saved.');
    } catch (error: unknown) {
      setFeedback(
        error instanceof Error ? error.message : 'Unable to save configuration',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.screen}
      style={{ backgroundColor: theme.background }}
    >
      <Text style={[styles.title, { color: theme.textPrimary }]}>Settings</Text>
      <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
        Configure Home Hub integrations
      </Text>

      <View
        style={[
          styles.panel,
          { backgroundColor: theme.panel, borderColor: theme.border },
        ]}
      >
        <View style={styles.headingRow}>
          <View>
            <Text style={[styles.panelTitle, { color: theme.textPrimary }]}>
              Motion sensor
            </Text>
            <Text style={[styles.description, { color: theme.textSecondary }]}>
              ESP32 inbound HTTP listener
            </Text>
          </View>
          <Text
            style={[
              styles.status,
              { color: health.isRunning ? theme.success : theme.warning },
            ]}
          >
            {health.isRunning
              ? 'Running'
              : health.needsSharedSecret
                ? 'Needs secret'
                : 'Stopped'}
          </Text>
        </View>

        <View style={styles.statusGrid}>
          <StatusValue
            label="Tablet IP"
            value={localIpAddress ?? 'Unavailable'}
          />
          <StatusValue label="Port" value={String(health.port)} />
          <StatusValue
            label="Last motion"
            value={
              health.lastMotion === null
                ? 'None yet'
                : `${health.lastMotion.device} · ${new Date(health.lastMotion.receivedAt).toLocaleString()}`
            }
          />
        </View>

        {health.lastError !== null && (
          <Text style={[styles.error, { color: theme.error }]}>
            {health.lastError}
          </Text>
        )}

        <Text style={[styles.label, { color: theme.textSecondary }]}>
          Listener port
        </Text>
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

        <Text style={[styles.label, { color: theme.textSecondary }]}>
          Shared secret
        </Text>
        <TextInput
          accessibilityLabel="Motion shared secret"
          autoCapitalize="none"
          onChangeText={setSharedSecret}
          placeholder={
            health.needsSharedSecret
              ? 'Required'
              : 'Leave blank to keep existing secret'
          }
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
        <Text style={[styles.hint, { color: theme.textSecondary }]}>
          The saved secret is never displayed or written to diagnostics.
        </Text>

        <Pressable
          accessibilityRole="button"
          disabled={isSaving}
          onPress={() => void saveMotionConfiguration()}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: theme.accent },
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.buttonText}>
            {isSaving ? 'Saving…' : 'Save and start listener'}
          </Text>
        </Pressable>
        {feedback !== null && (
          <Text style={[styles.feedback, { color: theme.textSecondary }]}>
            {feedback}
          </Text>
        )}

        <Text style={[styles.instructions, { color: theme.textSecondary }]}>
          POST http://{localIpAddress ?? 'TABLET_IP'}:{health.port}
          /motion-detected with Content-Type: application/json and the
          X-Home-Hub-Key header.
        </Text>
      </View>
    </ScrollView>
  );
}

function StatusValue({ label, value }: { label: string; value: string }) {
  const { theme } = useTheme();
  return (
    <View style={styles.statusValue}>
      <Text style={[styles.statusLabel, { color: theme.textSecondary }]}>
        {label}
      </Text>
      <Text style={[styles.statusText, { color: theme.textPrimary }]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { paddingHorizontal: 24, paddingVertical: 22 },
  title: { fontSize: 30, fontWeight: '700' },
  subtitle: { fontSize: 16, marginTop: 5 },
  panel: {
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 20,
    maxWidth: 820,
    padding: 20,
  },
  headingRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  panelTitle: { fontSize: 20, fontWeight: '700' },
  description: { fontSize: 14, marginTop: 4 },
  status: { fontSize: 15, fontWeight: '700' },
  statusGrid: { flexDirection: 'row', gap: 18, marginTop: 22 },
  statusValue: { flex: 1 },
  statusLabel: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase' },
  statusText: { fontSize: 14, marginTop: 4 },
  error: { fontSize: 14, marginTop: 16 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6, marginTop: 18 },
  input: {
    borderRadius: 7,
    borderWidth: 1,
    fontSize: 15,
    minHeight: 48,
    paddingHorizontal: 12,
  },
  hint: { fontSize: 12, marginTop: 7 },
  button: {
    alignItems: 'center',
    borderRadius: 7,
    justifyContent: 'center',
    marginTop: 20,
    minHeight: 48,
    paddingHorizontal: 18,
  },
  buttonText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  feedback: { fontSize: 13, marginTop: 10 },
  instructions: { fontSize: 13, lineHeight: 20, marginTop: 20 },
  pressed: { opacity: 0.72 },
});
