/**
 * Places you can search for: SF's neighborhoods (plus common nicknames) and Civic Center.
 * An event is "near" a place when its venue (src/map/venues.ts) is within about a mile.
 * Events with no known venue (online, "check the agenda") match no place.
 */
import { NEIGHBORHOODS } from '../data/neighborhoods';
import type { CivicEvent } from '../data/types';
import { locate } from '../map/venues';

export interface PlaceSpot {
  id: string;
  name: string;
  lat: number;
  lng: number;
  /** Other names people search for. */
  aliases: string[];
}

const PREFIX = 'place:';
/** About a mile. */
export const NEAR_KM = 1.6;

const ALIASES: Record<string, string[]> = {
  'South of Market': ['soma'],
  'Financial District/South Beach': ['fidi', 'financial district', 'south beach', 'embarcadero'],
  'Castro/Upper Market': ['castro', 'upper market'],
  'Sunset/Parkside': ['sunset', 'outer sunset', 'parkside'],
  'Outer Richmond': ['richmond'],
  'Bayview Hunters Point': ['bayview', 'hunters point'],
  'Haight Ashbury': ['haight', 'the haight'],
  'Oceanview/Merced/Ingleside': ['ingleside', 'oceanview', 'merced'],
  'Lone Mountain/USF': ['usf', 'lone mountain'],
  'Mission': ['the mission'],
  'Tenderloin': ['tl'],
};

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const PLACES: readonly PlaceSpot[] = [
  // Civic Center isn't one of the 41 neighborhoods, but it's where hearings happen.
  { id: `${PREFIX}civic-center`, name: 'Civic Center', lat: 37.77919, lng: -122.41914, aliases: ['city hall', 'un plaza'] },
  ...NEIGHBORHOODS.map((n) => ({ id: PREFIX + slug(n.name), name: n.name, lat: n.lat, lng: n.lng, aliases: ALIASES[n.name] ?? [] })),
];

const byId = new Map(PLACES.map((p) => [p.id, p]));
export const isPlaceId = (id: string): boolean => id.startsWith(PREFIX);
export const placeFor = (id: string): PlaceSpot | null => byId.get(id) ?? null;

/** Great-circle distance in km. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const dLat = r(b.lat - a.lat);
  const dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

const nameRes = new Map<string, RegExp>();
/** Does the location text name this place (or a nickname) as whole words? */
function names(location: string, p: PlaceSpot): boolean {
  let re = nameRes.get(p.id);
  if (!re) {
    const alts = [p.name, ...p.name.split('/'), ...p.aliases].map((s) => s.trim().toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).filter((s) => s.length >= 3);
    re = new RegExp(`(^|[^a-z])(${alts.join('|')})($|[^a-z])`, 'i');
    nameRes.set(p.id, re);
  }
  return re.test(location);
}

/** Within about a mile of the place, or the location names it ("Mission / Bernal"). */
export function isNear(e: CivicEvent, p: PlaceSpot): boolean {
  const v = locate(e.location);
  if (v !== null && distanceKm(v, p) <= NEAR_KM) return true;
  return names(e.location, p);
}

/** Places whose name or nickname fits the query, best first. */
export function suggestPlaces(q: string, chosen: ReadonlySet<string>, max = 5): PlaceSpot[] {
  if (q.length < 2) return [];
  const words = (s: string) => s.toLowerCase().split(/[\s/]+/);
  const score = (p: PlaceSpot) => {
    const name = p.name.toLowerCase();
    if (name.startsWith(q) || p.aliases.some((a) => a.startsWith(q))) return 0;
    if (words(p.name).some((w) => w.startsWith(q)) || p.aliases.some((a) => words(a).some((w) => w.startsWith(q)))) return 1;
    if (name.includes(q)) return 2;
    return 9;
  };
  return PLACES.filter((p) => !chosen.has(p.id))
    .map((p) => [p, score(p)] as const)
    .filter(([, s]) => s < 9)
    .sort((a, b) => a[1] - b[1] || a[0].name.localeCompare(b[0].name))
    .map(([p]) => p)
    .slice(0, max);
}
