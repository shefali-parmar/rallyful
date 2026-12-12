import { describe, expect, it } from 'vitest';
import { EVENTS } from '../data/events';
import { templateComment } from './comment';
import { cleanName, cleanPhoto, cleanProfile, fillBlanks, squareCrop } from './profile';

describe('profile', () => {
  it.each([null, undefined, 'Sam', 42, [], { name: 7, district: 'five' }])('turns junk %j into an empty profile', (v) => {
    expect(cleanProfile(v)).toEqual({ name: '', district: 0 });
  });
  it('keeps a valid profile and rejects districts outside 1–11', () => {
    expect(cleanProfile({ name: ' Sam ', district: 5 })).toEqual({ name: 'Sam', district: 5 });
    expect(cleanProfile({ name: 'Sam', district: 12 }).district).toBe(0);
    expect(cleanProfile({ name: 'Sam', district: 2.5 }).district).toBe(0);
  });
  it('cleans names', () => {
    expect(cleanName('  Ana \n  María  ')).toBe('Ana María');
    expect(cleanName('a'.repeat(100))).toHaveLength(40);
    expect(cleanName('___')).toBe('');
  });
  it('fills the template blanks, and leaves them when unset', () => {
    const t = templateComment(EVENTS[4], 'Fund it');
    expect(fillBlanks(t, { name: 'Sam', district: 9 })).toContain('My name is Sam and I live in District 9.');
    expect(fillBlanks(t, { name: '', district: 0 })).toBe(t);
  });
  it('fills a Claude-style draft with short blanks too', () => {
    expect(fillBlanks('My name is __ and I live in District __.', { name: 'Sam', district: 3 })).toBe('My name is Sam and I live in District 3.');
  });
  it('treats special characters in a name as plain text', () => {
    expect(fillBlanks('My name is ____.', { name: '$& <b>', district: 0 })).toBe('My name is $& <b>.');
  });
});

describe('profile photo', () => {
  it('accepts a small image data URL', () => {
    expect(cleanPhoto('data:image/jpeg;base64,/9j/4AAQSkZJRg==')).toBe('data:image/jpeg;base64,/9j/4AAQSkZJRg==');
  });
  it.each([
    '',
    42,
    'https://example.com/me.jpg',
    'javascript:alert(1)',
    'data:text/html;base64,PHNjcmlwdD4=',
    'data:image/svg+xml;base64,PHN2Zz4=',
    'data:image/jpeg;base64,abc"onerror=alert(1)',
    'data:image/jpeg;base64,' + 'A'.repeat(400_000),
  ])('rejects %j', (v) => {
    expect(cleanPhoto(v)).toBe('');
  });
  it('crops to the centre square', () => {
    expect(squareCrop(400, 300)).toEqual({ sx: 50, sy: 0, size: 300 });
    expect(squareCrop(300, 500)).toEqual({ sx: 0, sy: 100, size: 300 });
  });
});
