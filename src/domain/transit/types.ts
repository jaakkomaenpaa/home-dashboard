export type TransitStop = {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  latitude: number;
  longitude: number;
  platformCode: string | null;
  sortOrder: number;
};

export type TransitDeparture = {
  id: string;
  tripId: string | null;
  routeId: string | null;
  routeShortName: string;
  headsign: string;
  stopId: string;
  stopName: string;
  stopCode: string | null;
  platformCode: string | null;
  scheduledDeparture: string;
  realtimeDeparture: string | null;
  delaySeconds: number | null;
  isRealtime: boolean;
  isCancelled: boolean;
};

export type TransitAlert = {
  id: string;
  header: string;
  description: string;
  severity: 'info' | 'warning' | 'severe' | 'unknown';
  url: string | null;
  routeIds: string[];
  stopIds: string[];
};

export type TransitBoard = {
  provider: 'digitransit';
  schemaVersion: 1;
  departures: TransitDeparture[];
  alerts: TransitAlert[];
  fetchedAt: string;
};

export type TransitFilters = {
  route: string;
  headsign: string;
};

export type TransitSnapshot = {
  board: TransitBoard;
  selectedStops: TransitStop[];
  isStale: boolean;
  lastError: string | null;
};

export type JourneyLeg = {
  mode: string;
  fromName: string;
  toName: string;
  startTime: string;
  endTime: string;
  distanceMeters: number;
  routeShortName: string | null;
  headsign: string | null;
};

export type JourneyItinerary = {
  id: string;
  startTime: string;
  endTime: string;
  durationSeconds: number;
  walkDistanceMeters: number;
  legs: JourneyLeg[];
};

export type TransitRoutePoint = { latitude: number; longitude: number };

export type TransitRouteStop = TransitRoutePoint & {
  id: string;
  name: string;
  code: string | null;
};

export type TransitRouteShape = {
  tripId: string;
  points: TransitRoutePoint[];
  stops: TransitRouteStop[];
};
