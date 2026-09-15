import { navigationRoutes } from '@/navigation/routes';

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
});
