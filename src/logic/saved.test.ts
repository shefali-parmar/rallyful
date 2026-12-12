import { describe, expect, it } from 'vitest';
import { causeList, stringList } from './saved';

// Found by the stress test: a saved value that was JSON but not a list blanked the app on load.
describe('saved data never crashes the app', () => {
  it.each([{ a: 1 }, 'environment', 42, null, undefined, true])('treats %j as empty', (v) => {
    expect(stringList(v)).toEqual([]);
    expect(causeList(v)).toEqual([]);
  });
  it('keeps only known causes, once each', () => {
    expect(causeList(['environment', 'crypto', 1, null, 'environment', 'housing'])).toEqual(['environment', 'housing']);
  });
  it('caps a huge list', () => {
    expect(stringList(Array.from({ length: 5000 }, (_, i) => `id-${i}`))).toHaveLength(500);
  });
});
