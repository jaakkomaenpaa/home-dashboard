import { Href } from 'expo-router';

export type NavigationRoute = {
  href: Href;
  label: string;
  description: string;
};

export const navigationRoutes: readonly NavigationRoute[] = [
  { href: '/', label: 'Overview', description: 'At-a-glance home status' },
  {
    href: '/lights',
    label: 'Lights',
    description: 'WiZ devices, groups, and scenes',
  },
  {
    href: '/alarms',
    label: 'Alarms',
    description: 'Motion-triggered time windows',
  },
  {
    href: '/weather',
    label: 'Weather',
    description: 'Current conditions and forecast',
  },
  { href: '/transit', label: 'Transit', description: 'Tampere departures' },
  {
    href: '/settings',
    label: 'Settings',
    description: 'Home Hub configuration',
  },
] as const;
