/**
 * Causes the user can pick: the 4 core causes, more specific SF topics, their own words,
 * or a place (neighborhood) to see events near it.
 * Code decides which events match: core causes by the event's cause tags, everything else
 * by whole-word keywords in the event's title, summary and host.
 */
import type { Cause, CivicEvent } from '../data/types';
import { isNear, isPlaceId, placeFor, suggestPlaces, type PlaceSpot } from './places';
import { stringList } from './saved';

export interface Interest {
  id: string;
  label: string;
  /** Core causes match events tagged with this cause. */
  core?: Cause;
  /** Nearest core cause, used to steer live search. */
  cause?: Cause;
  keywords: string[];
  /** Set for places: matches events within about a mile. */
  place?: PlaceSpot;
}

export const INTERESTS: readonly Interest[] = [
  { id: 'environment', label: 'Environment', core: 'environment', cause: 'environment', keywords: [] },
  { id: 'civil-rights', label: 'Civil rights', core: 'civil-rights', cause: 'civil-rights', keywords: [] },
  { id: 'housing', label: 'Housing & land use', core: 'housing', cause: 'housing', keywords: [] },
  { id: 'policing', label: 'Policing & safety', core: 'policing', cause: 'policing', keywords: [] },
  { id: 'tenants', label: 'Tenants’ rights', cause: 'housing', keywords: ['tenant', 'tenants', 'eviction', 'evictions', 'rent control', 'renters'] },
  { id: 'homelessness', label: 'Homelessness', cause: 'housing', keywords: ['homeless', 'homelessness', 'unhoused', 'shelter', 'shelters'] },
  { id: 'zoning', label: 'Zoning & development', cause: 'housing', keywords: ['zoning', 'rezoning', 'land use', 'development', 'pdr', 'planning commission'] },
  { id: 'climate', label: 'Climate', cause: 'environment', keywords: ['climate', 'emissions', 'carbon', 'clean energy', 'resilience'] },
  { id: 'transit', label: 'Transit & streets', cause: 'environment', keywords: ['muni', 'transit', 'sfmta', 'bike', 'bikes', 'streets', 'traffic', 'bart'] },
  { id: 'parks', label: 'Parks & open space', cause: 'environment', keywords: ['park', 'parks', 'rec & park', 'open space', 'trees'] },
  { id: 'immigration', label: 'Immigration', cause: 'civil-rights', keywords: ['immigrant', 'immigrants', 'immigration', 'ice', 'sanctuary', 'deportation'] },
  { id: 'lgbtq', label: 'LGBTQ+ rights', cause: 'civil-rights', keywords: ['lgbtq', 'transgender', 'gender-variant', 'non-binary', 'queer', 'gay', 'pride'] },
  { id: 'racial-justice', label: 'Racial justice', cause: 'civil-rights', keywords: ['racial', 'racism', 'hate crime', 'asian american', 'black'] },
  { id: 'democracy', label: 'Democracy & voting', cause: 'civil-rights', keywords: ['democracy', 'election', 'elections', 'voting', 'trump administration', 'indivisible'] },
  { id: 'police-oversight', label: 'Police oversight', cause: 'policing', keywords: ['police commission', 'sfpd', 'accountability', 'general order'] },
  { id: 'public-safety', label: 'Public safety', cause: 'policing', keywords: ['public safety', 'violence', 'crime', 'attack'] },
  { id: 'budget', label: 'City budget & taxes', keywords: ['budget', 'tax', 'taxes', 'funding', 'finance'] },
  { id: 'labor', label: 'Workers & jobs', keywords: ['workers', 'labor', 'union', 'unions', 'wage', 'wages', 'jobs', 'blue-collar'] },
  { id: 'health', label: 'Public health',keywords: ['public health', 'health', 'overdose', 'hospital', 'mental health'] },
  { id: 'schools', label: 'Schools & education', keywords: ['school', 'schools', 'sfusd', 'education', 'students'] },
];

const CUSTOM = 'custom:';
export const MAX_CUSTOM = 30;
/** Most causes and places one person can pick. */
export const MAX_PICKS = 30;
const byId = new Map(INTERESTS.map((i) => [i.id, i]));

/** Clean a typed cause: letters, numbers, spaces and & ' - only; lower case; capped. */
export function cleanCustom(s: string): string {
  return s
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^\p{L}\p{N} &'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_CUSTOM)
    .trim();
}

export const customId = (text: string): string => CUSTOM + cleanCustom(text);

/** The interest for an id: a catalog entry, a custom word, or null for junk. */
export function interestFor(id: string): Interest | null {
  const known = byId.get(id);
  if (known) return known;
  if (isPlaceId(id)) {
    const place = placeFor(id);
    return place ? { id: place.id, label: place.name, keywords: [], place } : null;
  }
  if (!id.startsWith(CUSTOM)) return null;
  const word = cleanCustom(id.slice(CUSTOM.length));
  return word.length >= 2 ? { id: CUSTOM + word, label: word, keywords: [word] } : null;
}

/** Saved ids → clean ids. Falls back to old saved core causes the first time. */
export function interestList(saved: unknown, oldCauses: readonly Cause[] = []): string[] {
  const ids = Array.isArray(saved) ? stringList(saved) : [...oldCauses];
  return [...new Set(ids.map((id) => interestFor(id)?.id).filter((x): x is string => Boolean(x)))].slice(0, MAX_PICKS);
}

/** Core causes behind the chosen interests (for live search and old code paths). */
export function interestCauses(ids: readonly string[]): Cause[] {
  const out = new Set<Cause>();
  for (const id of ids) {
    const c = interestFor(id)?.cause;
    if (c) out.add(c);
  }
  return [...out];
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordRe = new Map<string, RegExp>();
function hasWord(text: string, kw: string): boolean {
  let re = wordRe.get(kw);
  if (!re) {
    re = new RegExp(`(^|[^\\p{L}\\p{N}])${escape(kw)}($|[^\\p{L}\\p{N}])`, 'iu');
    wordRe.set(kw, re);
  }
  return re.test(text);
}

export function matches(e: CivicEvent, it: Interest): boolean {
  if (it.core && e.causes.includes(it.core)) return true;
  const text = `${e.title} ${e.summary} ${e.host}`.replace(/[’‘]/g, "'");
  return it.keywords.some((kw) => hasWord(text, kw));
}

/**
 * Events for the chosen causes and places: any chosen cause AND near any chosen place.
 * No causes chosen = every cause; no places chosen = anywhere.
 */
export function byInterests<T extends { event: CivicEvent }>(items: T[], ids: readonly string[]): T[] {
  const chosen = ids.map(interestFor).filter((x): x is Interest => Boolean(x));
  const causes = chosen.filter((it) => !it.place);
  const places = chosen.map((it) => it.place).filter((p): p is PlaceSpot => Boolean(p));
  return items.filter(
    (u) => (causes.length === 0 || causes.some((it) => matches(u.event, it))) && (places.length === 0 || places.some((p) => isNear(u.event, p))),
  );
}

/** Dropdown options for a query: best matches first, chosen ones left out, then "Add …". */
export function suggest(query: string, chosen: readonly string[], max = 8): { options: Interest[]; add: string | null; full: boolean } {
  if (chosen.length >= MAX_PICKS) return { options: [], add: null, full: true };
  const q = cleanCustom(query);
  const taken = new Set(chosen);
  const free = INTERESTS.filter((i) => !taken.has(i.id));
  if (!q) return { options: free.slice(0, max), add: null, full: false };
  const score = (i: Interest) => {
    const label = i.label.toLowerCase().replace(/[’‘]/g, "'");
    if (label.startsWith(q)) return 0;
    if (label.split(/[\s&+-]+/).some((w) => w.startsWith(q))) return 1;
    if (label.includes(q)) return 2;
    if (i.keywords.some((k) => k.startsWith(q) || k.includes(` ${q}`))) return 3;
    return 9;
  };
  const causes = free.map((i) => [i, score(i)] as const).filter(([, s]) => s < 9).sort((a, b) => a[1] - b[1]).map(([i]) => i);
  const places = suggestPlaces(q, taken).map((p) => interestFor(p.id)).filter((x): x is Interest => Boolean(x));
  // Leave room for places when both fit the query.
  const options = [...causes.slice(0, Math.max(max - places.length, 4)), ...places].slice(0, max);
  const exact =
    INTERESTS.some((i) => i.label.toLowerCase() === q) || places.some((p) => p.label.toLowerCase() === q) || taken.has(customId(q));
  return { options, add: q.length >= 2 && !exact ? q : null, full: false };
}
