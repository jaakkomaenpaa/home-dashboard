import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { TransitStop } from '@/domain/transit/types';
import { buildTransitMapHtml } from '@/features/transit/buildTransitMapHtml';
import { useTheme } from '@/theme/ThemeContext';

export function TransitMap({
  stops,
  onInteractionChange,
}: {
  stops: TransitStop[];
  onInteractionChange?: (isInteracting: boolean) => void;
}) {
  const { theme } = useTheme();
  const html = useMemo(() => buildTransitMapHtml(stops), [stops]);
  return (
    <View style={[styles.container, { backgroundColor: theme.panelMuted }]}>
      <WebView
        accessibilityLabel="Map of saved transit stops"
        javaScriptEnabled
        nestedScrollEnabled
        onTouchCancel={() => onInteractionChange?.(false)}
        onTouchEnd={() => onInteractionChange?.(false)}
        onTouchStart={() => onInteractionChange?.(true)}
        originWhitelist={['https://*']}
        setSupportMultipleWindows={false}
        source={{ html }}
        style={styles.map}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: 8, flex: 1, minHeight: 220, overflow: 'hidden' },
  map: { backgroundColor: 'transparent', flex: 1 },
});
