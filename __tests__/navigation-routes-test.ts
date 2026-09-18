import { navigationRoutes } from '@/navigation/routes';
import fs from 'node:fs';
import path from 'node:path';

describe('sidebar navigation', () => {
  test('contains every product route in the required order', () => {
    expect(navigationRoutes.map((route) => route.label)).toEqual([
      'Overview',
      'Lights',
      'Alarms',
      'Weather',
      'Transit',
      'Settings',
    ]);
  });

  test('uses a unique path for every route', () => {
    const paths = navigationRoutes.map((route) => route.href.toString());
    expect(new Set(paths).size).toBe(paths.length);
  });

  test('renders an icon-led reference sidebar with accessible tabs', () => {
    const shell = fs.readFileSync(
      path.resolve(__dirname, '..', 'src', 'components', 'AppShell.tsx'),
      'utf8',
    );
    expect(shell).toContain('MaterialCommunityIcons');
    expect(shell).toContain('accessibilityRole="tab"');
    expect(shell).toContain('accessibilityState={{ selected: isActive }}');
  });
});
