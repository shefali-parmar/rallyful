import { describe, expect, it } from 'vitest';
import { safeHref } from './dom';

// Every link goes through safeHref, including source URLs from event data and live search.
describe('safeHref: only safe links are allowed', () => {
  it('keeps in-app, relative and https links', () => {
    expect(safeHref('#/listing/d01')).toBe('#/listing/d01');
    expect(safeHref('./help.html')).toBe('./help.html');
    expect(safeHref('https://example.com/sample-listings/d01')).toBe('https://example.com/sample-listings/d01');
  });

  it.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    ' javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'http://example.com/not-encrypted',
    'file:///etc/passwd',
    '//evil.example/path',
    '/absolute/path',
    'not a url',
    '',
  ])('blocks %j', (url) => {
    expect(safeHref(url)).toBe('#');
  });
});
