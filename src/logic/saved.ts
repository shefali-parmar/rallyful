import { isCause, type Cause } from '../data/types';

/**
 * Saved data comes from the browser and may be anything: an older format, a hand edit,
 * or junk. Turn it into a clean list, or an empty one, and never throw.
 */
const MAX_ITEMS = 500;

export function stringList(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.slice(0, MAX_ITEMS).filter((x): x is string => typeof x === 'string' && x.length <= 200))];
}

export function causeList(v: unknown): Cause[] {
  return stringList(v).filter(isCause);
}
