import { describe, expect, it } from 'vitest';
import { EVENTS } from '../data/events';
import { upcoming } from './events';
import { byInterests, cleanCustom, customId, interestCauses, interestFor, interestList, suggest } from './interests';

const all = upcoming(EVENTS, [], '2026-12-12');
const ids = (xs: { event: { id: string } }[]) => xs.map((u) => u.event.id).sort();

describe('interestList', () => {
  it('starts from the old saved causes the first time', () => {
    expect(interestList(undefined, ['housing', 'policing'])).toEqual(['housing', 'policing']);
  });
  it('drops junk and duplicates, keeps custom words', () => {
    expect(interestList(['tenants', 'nope', 7, 'tenants', 'custom:Bike  Lanes!', 'custom:x'])).toEqual(['tenants', 'custom:bike lanes']);
  });
  it('treats a saved empty list as "nothing chosen"', () => {
    expect(interestList([], ['housing'])).toEqual([]);
  });
});

describe('matching', () => {
  it('shows everything when nothing is chosen', () => {
    expect(byInterests(all, [])).toHaveLength(all.length);
  });
  it('matches core causes by tag', () => {
    expect(ids(byInterests(all, ['environment']))).toEqual(['budget-finance-dec16', 'commission-environment-jan13']);
  });
  it('matches specific causes by whole words', () => {
    expect(ids(byInterests(all, ['lgbtq']))).toEqual(['sfpd-dgo-522']);
    expect(ids(byInterests(all, ['zoning']))).toEqual(['bos-lab-zoning']);
    expect(ids(byInterests(all, ['budget']))).toEqual(['budget-finance-dec16', 'transfer-tax-ordinance-261318']);
  });
  it('matches custom words, but not inside other words', () => {
    expect(ids(byInterests(all, [customId('chef')]))).toEqual(['jacky-liang-day']);
    expect(byInterests(all, [customId('ice')]).map((u) => u.event.id)).not.toContain('sfpd-dgo-522'); // "police" has "ice" inside
  });
  it('maps interests to core causes for live search', () => {
    expect(interestCauses(['tenants', 'transit', 'budget', customId('bees')]).sort()).toEqual(['environment', 'housing']);
  });
});

describe('suggest', () => {
  it('ranks label starts first and hides chosen causes', () => {
    const r = suggest('ten', []);
    expect(r.options[0].id).toBe('tenants');
    expect(suggest('ten', ['tenants']).options.map((o) => o.id)).not.toContain('tenants');
  });
  it('finds causes by keyword', () => {
    expect(suggest('muni', []).options.map((o) => o.id)).toContain('transit');
  });
  it('offers to add a new cause unless it already exists', () => {
    expect(suggest('Bike lanes', []).add).toBe('bike lanes');
    expect(suggest('climate', []).add).toBeNull();
    expect(suggest('b', []).add).toBeNull();
  });
  it('cleans typed causes', () => {
    expect(cleanCustom('  <b>Rent</b>  Board!! ')).toBe('b rent b board');
    expect(interestFor('custom:')).toBeNull();
  });
});
