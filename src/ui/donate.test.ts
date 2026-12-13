import { describe, expect, it } from 'vitest';
import { EVENTS } from '../data/events';
import type { CivicEvent } from '../data/types';
import { donateFor } from './donate';

const byId = (id: string) => EVENTS.find((e) => e.id === id)!;

describe('donate', () => {
  it('every bundled donate link is https and has who and a note', () => {
    for (const e of EVENTS.filter((x) => x.donate)) {
      expect(e.donate!.url).toMatch(/^https:\/\//);
      expect(e.donate!.to.length).toBeGreaterThan(2);
      expect(e.donate!.note.length).toBeGreaterThan(10);
    }
  });

  it('never offers donations for city bodies', () => {
    for (const e of EVENTS.filter((x) => x.kind !== 'protest')) expect(donateFor(e)).toBeNull();
  });

  it('only shows checked links: not live items, not unsafe urls', () => {
    const base = byId('indivisible-saturday');
    expect(donateFor(base)?.to).toBe('Indivisible SF');
    expect(donateFor({ ...base, live: true })).toBeNull();
    const bad: CivicEvent = { ...base, donate: { ...base.donate!, url: 'javascript:alert(1)' } };
    expect(donateFor(bad)).toBeNull();
    expect(donateFor({ ...base, donate: { ...base.donate!, url: 'http://example.org' } })).toBeNull();
  });

});
