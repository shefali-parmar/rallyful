/**
 * Known SF places, and which one an event's location text points to.
 * Coordinates are checked by hand: City Hall from Wikipedia; street corners are the
 * shared node of the two streets in DataSF's street centerlines (dataset 3psu-pn9h).
 * An event that matches no venue (online, "check the agenda") is listed under the map instead.
 */

export interface Venue {
  id: string;
  name: string;
  lat: number;
  lng: number;
  /** Every pattern must match the location text. */
  match: RegExp[];
  source: string;
}

/** Most specific first: the first venue whose patterns all match wins. */
export const VENUES: readonly Venue[] = [
  {
    id: 'van-ness-ofarrell',
    name: 'Van Ness Ave & O’Farrell St',
    lat: 37.784753,
    lng: -122.421193,
    match: [/\bvan ness\b/, /\bo'?farrell\b/],
    source: 'DataSF street centerlines',
  },
  {
    id: 'mission-virginia',
    name: 'Mission St & Virginia Ave',
    lat: 37.743123,
    lng: -122.421485,
    match: [/\bmission st/, /\bvirginia ave/],
    source: 'DataSF street centerlines',
  },
  {
    id: 'city-hall',
    name: 'San Francisco City Hall',
    lat: 37.77919,
    lng: -122.41914,
    match: [/\bcity hall\b|\bgoodlett\b/],
    source: 'Wikipedia: San Francisco City Hall',
  },
];

/** Lower case, straight apostrophes, single spaces. */
export const normalize = (s: string): string =>
  s.toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();

export function locate(location: string): Venue | null {
  const text = normalize(location);
  if (!text || /^online\b/.test(text)) return null;
  return VENUES.find((v) => v.match.every((re) => re.test(text))) ?? null;
}

/** Rough box around San Francisco, for sanity checks. */
export const SF_BOUNDS = { south: 37.69, north: 37.84, west: -122.53, east: -122.34 } as const;
