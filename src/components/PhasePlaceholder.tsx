import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/ThemeContext';

type PhasePlaceholderProps = { title: string; description: string };

export function PhasePlaceholder({
  title,
  description,
}: PhasePlaceholderProps) {
  const { theme } = useTheme();

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <Text style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>
      <Text style={[styles.description, { color: theme.textSecondary }]}>
        {description}
      </Text>
      <View
        style={[
          styles.panel,
          { backgroundColor: theme.panel, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.panelTitle, { color: theme.textPrimary }]}>
          Phase 0 shell
        </Text>
        <Text style={[styles.panelBody, { color: theme.textSecondary }]}>
          This route is ready for its feature phase. Product behavior has not
          been mocked or implemented ahead of schedule.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 28, paddingVertical: 24 },
  title: { fontSize: 30, fontWeight: '700' },
  description: { fontSize: 16, marginTop: 6 },
  panel: {
    borderWidth: 1,
    borderRadius: 10,
    marginTop: 24,
    padding: 22,
    maxWidth: 680,
  },
  panelTitle: { fontSize: 18, fontWeight: '600' },
  panelBody: { fontSize: 15, lineHeight: 22, marginTop: 8 },
});
