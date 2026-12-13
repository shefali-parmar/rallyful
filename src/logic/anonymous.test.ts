import { expect, it } from 'vitest';
import { cleanProfile, fillBlanks, shownName } from './profile';

const line = 'My name is ____ and I live in District ____.';

it('drops the name line in anonymous mode but keeps the district', () => {
  expect(fillBlanks(line, { name: 'Sam', district: 9, anonymous: true })).toBe('I live in District 9.');
  expect(fillBlanks(line, { name: 'Sam', district: 0, anonymous: true })).toBe('I live in District ____.');
  expect(fillBlanks(line, { name: 'Sam', district: 9 })).toBe('My name is Sam and I live in District 9.');
});

it('never puts the name in a draft when anonymous', () => {
  expect(fillBlanks(`Hello.\n${line}\nThanks.`, { name: 'Sam', district: 3, anonymous: true })).not.toContain('Sam');
});

it('saves the flag only when it is really on, and hides the name', () => {
  expect(cleanProfile({ name: 'Sam', district: 1, anonymous: true })).toEqual({ name: 'Sam', district: 1, anonymous: true });
  expect(cleanProfile({ name: 'Sam', district: 1, anonymous: 'yes' })).toEqual({ name: 'Sam', district: 1 });
  expect(shownName({ name: 'Sam', district: 1, anonymous: true })).toBe('');
  expect(shownName({ name: 'Sam', district: 1 })).toBe('Sam');
});
