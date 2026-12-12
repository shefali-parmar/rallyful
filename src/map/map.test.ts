import { describe, expect, it } from 'vitest';
import { EVENTS } from '../data/events';
import { KINDS, KIND_LABEL, type CivicEvent } from '../data/types';
import { upcoming } from '../logic/events';
import { countKinds, groupByVenue, onlyKinds } from './group';
import { locate, SF_BOUNDS, VENUES } from './venues';

describe('locate', () => {
  it.each([
    ['SF City Hall, 1 Dr. Carlton B. Goodlett Place', 'city-hall'],
    ['City Hall, Room 408 (usual room; check the agenda on sfenvironment.org)', 'city-hall'],
    ['1 Dr Carlton B Goodlett Pl', 'city-hall'],
    ['Van Ness Ave & O’Farrell St', 'van-ness-ofarrell'],
    ["van ness ave and ofarrell", 'van-ness-ofarrell'],
    ['Mission St & Virginia Ave (Mission / Bernal)', 'mission-virginia'],
  ])('%s → %s', (text, id) => {
    expect(locate(text)?.id).toBe(id);
  });

  it.each(['Online — Police Commission website', 'Check the agenda', '', 'Van Ness Ave & Geary St', 'Mission St & 24th St'])(
    'no place for %j',
    (text) => expect(locate(text)).toBeNull(),
  );

  it('keeps every venue inside San Francisco', () => {
    for (const v of VENUES) {
      expect(v.lat).toBeGreaterThan(SF_BOUNDS.south);
      expect(v.lat).toBeLessThan(SF_BOUNDS.north);
      expect(v.lng).toBeGreaterThan(SF_BOUNDS.west);
      expect(v.lng).toBeLessThan(SF_BOUNDS.east);
    }
  });
});

const ev = (id: string, kind: CivicEvent['kind'], location: string, date: string): CivicEvent => ({
  id, kind, location, date, title: id, host: 'h', causes: ['housing'], summary: 's', howToJoin: [], status: 'confirmed', sourceName: 's', sourceUrl: 'https://example.org',
});

describe('groupByVenue', () => {
  const items = upcoming(
    [
      ev('a', 'hearing', 'City Hall, Room 250', '2026-12-16'),
      ev('b', 'protest', 'SF City Hall', '2026-12-13'),
      ev('c', 'deadline', 'Online', '2026-12-20'),
      ev('d', 'protest', 'Van Ness & O’Farrell', '2026-12-14'),
    ],
    [],
    '2026-12-12',
  );

  it('puts items at the same place on one pin, soonest first', () => {
    const { places, unplaced } = groupByVenue(items);
    const hall = places.find((p) => p.venue.id === 'city-hall')!;
    expect(hall.items.map((u) => u.event.id)).toEqual(['b', 'a']);
    expect(places).toHaveLength(2);
    expect(unplaced.map((u) => u.event.id)).toEqual(['c']);
  });

  it('filters and counts by kind', () => {
    expect(onlyKinds(items, new Set(['protest'])).map((u) => u.event.id)).toEqual(['b', 'd']);
    expect(countKinds(items)).toEqual({ protest: 2, hearing: 1, ordinance: 0, deadline: 1 });
  });
});

describe('kinds', () => {
  it('labels every kind, ordinance included', () => {
    for (const k of KINDS) expect(KIND_LABEL[k]).toBeTruthy();
    expect(KINDS).toContain('ordinance');
  });

  it('places every bundled in-person event on the map', () => {
    const { unplaced } = groupByVenue(upcoming(EVENTS, [], '2026-12-12'));
    expect(unplaced.map((u) => u.event.id)).toEqual(['sfpd-dgo-522']);
  });
});
