/** Tests for the code-review findings (Dec 13, 2026). Each failed before its fix. */
import { describe, expect, it } from 'vitest';
import { commentPrompt } from './comment';
import { EVENTS } from '../data/events';
import { MAX_PICKS, suggest } from './interests';
import { hitsFrom, liveStatusText, validateLiveEvents } from './live';
import { fillBlanks } from './profile';

const TODAY = '2026-12-12';
const hits = hitsFrom({
  results: [
    { url: 'https://example.org/a', title: 'A', content: 'x' },
    { url: 'https://example.org/b', title: 'B', content: 'y' },
  ],
});
const item = (title: string, sourceUrl = 'https://example.org/a', date = '2026-12-20') => ({
  title, date, time: '', location: 'Civic Center', kind: 'protest', causes: ['environment'], summary: 's', sourceUrl,
});

describe('#1 live-event ids are unique across searches', () => {
  it('a second search never reuses an id from the first', () => {
    const first = validateLiveEvents(JSON.stringify([item('Rally A')]), hits, TODAY, []);
    const second = validateLiveEvents(JSON.stringify([item('Hearing B', 'https://example.org/b')]), hits, TODAY, [...EVENTS, ...first]);
    expect(second).toHaveLength(1);
    expect(second[0].id).not.toBe(first[0].id);
  });
  it('the same event gets the same id every time', () => {
    const a = validateLiveEvents(JSON.stringify([item('Rally A')]), hits, TODAY, []);
    const b = validateLiveEvents(JSON.stringify([item('Rally A')]), hits, TODAY, []);
    expect(a[0].id).toBe(b[0].id);
    expect(a[0].id).toMatch(/^live-[\w-]+$/);
  });
});

describe('#7 several events from one page are all kept', () => {
  it('keeps different events that share a source page', () => {
    const out = validateLiveEvents(JSON.stringify([item('Rally A'), item('Rally B'), item('Rally C')]), hits, TODAY, []);
    expect(out.map((e) => e.title)).toEqual(['Rally A', 'Rally B', 'Rally C']);
  });
  it('still drops a repeat of a bundled event from the same page and day', () => {
    const bundled = EVENTS.find((e) => e.date)!;
    const h2 = hitsFrom({ results: [{ url: bundled.sourceUrl, title: 't', content: 'c' }] });
    const dup = { ...item('Same thing, other words', bundled.sourceUrl, bundled.date) };
    expect(validateLiveEvents(JSON.stringify([dup]), h2, bundled.date!, EVENTS)).toEqual([]);
  });
});

describe('#6 malformed search links', () => {
  it('drops hits whose URL cannot be parsed, so validation never throws', () => {
    const bad = hitsFrom({ results: [{ url: 'https://exa mple.com/x', title: 'X', content: 'c' }, { url: 'https://', title: 'Y', content: 'c' }] });
    expect(bad).toEqual([]);
  });
});

describe('#2 live status counts only what the list shows', () => {
  it('says when found items are hidden by the picks', () => {
    expect(liveStatusText(3, 3)).toBe('Added 3 new items, marked “Found live”.');
    expect(liveStatusText(3, 0)).toMatch(/Found 3 new items, but none match your picks/);
    expect(liveStatusText(3, 1)).toMatch(/Added 1 new item.*2 more are hidden by your picks/);
    expect(liveStatusText(0, 0)).toBe('No new dated events in the results.');
  });
});

describe('#5 anonymous mode handles common draft wordings', () => {
  const anon = { name: 'Sam', district: 3, anonymous: true };
  it.each([
    ['My name is ____ and I live in District ____.', 'I live in District 3.'],
    ['My name is ____, and I live in District ____.', 'I live in District 3.'],
    ['Supervisors. My name is [Your name] and I live in District ____.', 'Supervisors. I live in District 3.'],
    ['My name is ____. I live in District ____.', 'I live in District 3.'],
  ])('%j', (text, want) => {
    expect(fillBlanks(text, anon)).toBe(want);
  });
  it('asks Claude for the exact name-and-district line', () => {
    expect(commentPrompt(EVENTS[0], 'yes')).toContain('My name is ____ and I live in District ____.');
  });
});

describe('#9 the 30-pick limit is explained', () => {
  it('offers nothing and says why once 30 are picked', () => {
    const full = Array.from({ length: MAX_PICKS }, (_, i) => `custom:word${String.fromCharCode(97 + (i % 26))}${i}`);
    const r = suggest('schools', full);
    expect(r.options).toEqual([]);
    expect(r.add).toBeNull();
    expect(r.full).toBe(true);
    expect(suggest('schools', []).full).toBe(false);
  });
});
