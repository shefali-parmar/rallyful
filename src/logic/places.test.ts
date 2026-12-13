import { describe, expect, it } from 'vitest';
import { EVENTS } from '../data/events';
import { NEIGHBORHOODS } from '../data/neighborhoods';
import { upcoming } from './events';
import { byInterests, interestFor, suggest } from './interests';
import { distanceKm, PLACES, suggestPlaces } from './places';

const all = upcoming(EVENTS, [], '2026-12-12');
const ids = (xs: { event: { id: string } }[]) => xs.map((u) => u.event.id).sort();
const HALL = ['bos-lab-zoning', 'budget-finance-dec16', 'commission-environment-jan13', 'jacky-liang-day', 'transfer-tax-ordinance-261318'];

describe('places', () => {
  it('has all 41 neighborhoods plus Civic Center, with unique ids', () => {
    expect(NEIGHBORHOODS).toHaveLength(41);
    expect(new Set(PLACES.map((p) => p.id)).size).toBe(42);
  });

  it('measures distance in km', () => {
    // City Hall to Van Ness & O'Farrell is about 0.64 km.
    expect(distanceKm({ lat: 37.77919, lng: -122.41914 }, { lat: 37.784753, lng: -122.421193 })).toBeCloseTo(0.64, 1);
  });

  it('finds events within about a mile', () => {
    expect(ids(byInterests(all, ['place:civic-center']))).toEqual([...HALL, 'indivisible-saturday'].sort());
    expect(ids(byInterests(all, ['place:bernal-heights']))).toEqual(['indivisible-tuesday']);
  });

  it('also matches a place the location names', () => {
    // Mission & Virginia is ~2 km from the Mission's center point, but the listing says "Mission / Bernal".
    expect(ids(byInterests(all, ['place:mission']))).toEqual(['indivisible-tuesday']);
  });

  it('never puts online events in a place', () => {
    for (const p of PLACES) expect(ids(byInterests(all, [p.id]))).not.toContain('sfpd-dgo-522');
  });

  it('ANDs causes with places, ORs within each', () => {
    expect(ids(byInterests(all, ['place:civic-center', 'environment']))).toEqual(['budget-finance-dec16', 'commission-environment-jan13']);
    expect(ids(byInterests(all, ['place:bernal-heights', 'place:tenderloin']))).toEqual([...HALL, 'indivisible-saturday', 'indivisible-tuesday'].sort());
  });
});

describe('place search', () => {
  it('finds neighborhoods by name and nickname', () => {
    expect(suggestPlaces('soma', new Set())[0].name).toBe('South of Market');
    expect(suggestPlaces('fidi', new Set())[0].name).toBe('Financial District/South Beach');
    expect(suggestPlaces('mission', new Set()).map((p) => p.name)).toEqual(['Mission', 'Mission Bay', 'Outer Mission']);
  });

  it('shows places in the dropdown and does not offer to "add" a real place', () => {
    const r = suggest('hayes', []);
    expect(r.options.map((o) => o.id)).toContain('place:hayes-valley');
    expect(suggest('tenderloin', []).add).toBeNull();
  });

  it('turns a saved place id into a chip, and junk into nothing', () => {
    expect(interestFor('place:noe-valley')?.label).toBe('Noe Valley');
    expect(interestFor('place:atlantis')).toBeNull();
  });
});
