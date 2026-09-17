import { TransitDeparture, TransitFilters } from './types';
import { effectiveDeparture, sortDepartures } from '@/integrations/transit/normalization';

export function filterDepartures(
  departures: TransitDeparture[],
  filters: TransitFilters,
): TransitDeparture[] {
  const routeFilter = filters.route.trim().toLocaleLowerCase();
  const headsignFilter = filters.headsign.trim().toLocaleLowerCase();
  return sortDepartures(departures).filter((departure) => {
    const matchesRoute =
      routeFilter.length === 0 ||
      departure.routeShortName.toLocaleLowerCase().includes(routeFilter);
    const matchesHeadsign =
      headsignFilter.length === 0 ||
      departure.headsign.toLocaleLowerCase().includes(headsignFilter);
    return matchesRoute && matchesHeadsign;
  });
}

export function departureMinutes(departure: TransitDeparture, now: Date): number {
  return Math.ceil((new Date(effectiveDeparture(departure)).getTime() - now.getTime()) / 60_000);
}
