import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { buildCurrentRadarHtml } from '@/features/weather/buildCurrentRadarHtml';
import { getLatestRadarFrame, RadarFrame } from '@/integrations/weather/RainViewerClient';
import { useTheme } from '@/theme/ThemeContext';

type RadarMapProps = { latitude: number; longitude: number; locationLabel: string };

export function RadarMap({ latitude, longitude, locationLabel }: RadarMapProps) {
  const { theme } = useTheme();
  const [frame, setFrame] = useState<RadarFrame | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    void getLatestRadarFrame()
      .then((nextFrame) => {
        if (isMounted) setFrame(nextFrame);
      })
      .catch(() => {
        if (isMounted) setError('Current radar could not be loaded.');
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const html = useMemo(
    () =>
      frame === null ? null : buildCurrentRadarHtml(frame, latitude, longitude, locationLabel),
    [frame, latitude, locationLabel, longitude],
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.panelMuted }]}>
      {html === null ? (
        <View style={styles.status}>
          {error === null && <ActivityIndicator color={theme.accent} />}
          <Text style={{ color: error === null ? theme.textSecondary : theme.warning }}>
            {error ?? 'Loading current radar…'}
          </Text>
        </View>
      ) : (
        <WebView
          accessibilityLabel={`Current precipitation radar for ${locationLabel}`}
          domStorageEnabled
          javaScriptEnabled
          originWhitelist={['https://*']}
          setSupportMultipleWindows={false}
          source={{ html }}
          style={styles.webView}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: 8, height: 210, overflow: 'hidden' },
  status: { alignItems: 'center', flex: 1, gap: 8, justifyContent: 'center' },
  webView: { backgroundColor: 'transparent', flex: 1 },
});
