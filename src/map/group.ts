import type { Kind } from '../data/types';
import type { Upcoming } from '../logic/events';
import { locate, type Venue } from './venues';

/** One pin: a venue and its upcoming items, soonest first. */
export interface Place {
  venue: Venue;
  items: Upcoming[];
}

/** Puts items on venues, keeping their order. Items with no known place go to `unplaced`. */
export function groupByVenue(items: Upcoming[]): { places: Place[]; unplaced: Upcoming[] } {
  const byId = new Map<string, Place>();
  const unplaced: Upcoming[] = [];
  for (const u of items) {
    const venue = locate(u.event.location);
    if (!venue) {
      unplaced.push(u);
      continue;
    }
    const place = byId.get(venue.id);
    if (place) place.items.push(u);
    else byId.set(venue.id, { venue, items: [u] });
  }
  return { places: [...byId.values()], unplaced };
}

/** Items whose kind is switched on. */
export const onlyKinds = (items: Upcoming[], kinds: ReadonlySet<Kind>): Upcoming[] =>
  items.filter((u) => kinds.has(u.event.kind));

/** How many items of each kind. */
export function countKinds(items: Upcoming[]): Record<Kind, number> {
  const out: Record<Kind, number> = { protest: 0, hearing: 0, ordinance: 0, deadline: 0 };
  for (const u of items) out[u.event.kind]++;
  return out;
}
