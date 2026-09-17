import { PropsWithChildren } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/ThemeContext';

export function SettingsPanel({
  title,
  description,
  children,
}: PropsWithChildren<{ title: string; description?: string }>) {
  const { theme } = useTheme();
  return (
    <View style={[styles.panel, { backgroundColor: theme.panel, borderColor: theme.border }]}>
      <Text style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>
      {description !== undefined && (
        <Text style={[styles.description, { color: theme.textSecondary }]}>{description}</Text>
      )}
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: 10, borderWidth: 1, padding: 20 },
  title: { fontSize: 21, fontWeight: '700' },
  description: { fontSize: 14, marginTop: 4 },
  content: { gap: 12, marginTop: 18 },
});
