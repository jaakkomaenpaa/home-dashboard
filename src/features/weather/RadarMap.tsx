import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { useTheme } from '@/theme/ThemeContext';
import { buildRadarMapHtml, RadarMapContent } from '@/features/weather/buildRadarMapHtml';

type RadarMapProps = RadarMapContent;

export function RadarMap({ frame, latitude, longitude, locationLabel }: RadarMapProps) {
  const { theme } = useTheme();
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  return (
    <View style={[styles.container, { backgroundColor: theme.panelMuted }]}>
      <WebView
        accessibilityLabel={`Precipitation radar for ${locationLabel}`}
        domStorageEnabled
        javaScriptEnabled
        onError={() => {
          setHasError(true);
          setIsLoading(false);
        }}
        onLoadEnd={() => setIsLoading(false)}
        originWhitelist={['https://*']}
        setSupportMultipleWindows={false}
        source={{ html: buildRadarMapHtml({ frame, latitude, longitude, locationLabel }) }}
        style={styles.webView}
      />
      {isLoading && (
        <View pointerEvents="none" style={styles.statusOverlay}>
          <ActivityIndicator color={theme.accent} />
          <Text style={{ color: theme.textSecondary }}>Loading radar map…</Text>
        </View>
      )}
      {hasError && (
        <View pointerEvents="none" style={styles.statusOverlay}>
          <Text style={{ color: theme.warning }}>Radar map could not be loaded.</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: 8, height: 210, overflow: 'hidden' },
  webView: { backgroundColor: 'transparent', flex: 1 },
  statusOverlay: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    alignItems: 'center',
    gap: 8,
    justifyContent: 'center',
  },
});
