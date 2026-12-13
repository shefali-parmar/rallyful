/**
 * "Donate" links. The app never takes payments: these are plain links to the organizer's
 * own donation page, checked by hand (see `donate` in src/data/types.ts).
 */
import type { CivicEvent } from '../data/types';
import { h, safeHref } from './dom';

/** A donate link we're willing to show: hand-checked data, https, never on live-search items. */
export function donateFor(e: CivicEvent): CivicEvent['donate'] | null {
  const d = e.donate;
  if (!d || e.live) return null;
  return safeHref(d.url) === '#' || !d.url.startsWith('https://') ? null : d;
}

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

/** Small green link for event cards (kept out of the button row). */
export function donatePill(e: CivicEvent): HTMLElement | null {
  const d = donateFor(e);
  return d ? h('a', { class: 'donate-link', href: d.url, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Donate to ${d.to} (opens ${host(d.url)})` }, '💚 Donate') : null;
}

/** Full panel for the event page. */
export function donatePanel(e: CivicEvent): HTMLElement | null {
  const d = donateFor(e);
  if (!d) return null;
  return h('section', { class: 'panel donate-panel' },
    h('h2', { class: 'sec' }, `💚 Support ${d.to}`),
    h('p', {}, d.note),
    h('div', { class: 'row' },
      h('a', { class: 'pill hot', href: d.url, target: '_blank', rel: 'noopener noreferrer' }, `Donate on ${host(d.url)}`),
    ),
    h('p', { class: 'meta' }, 'You give on their site. Rallyful never sees or handles your payment, and takes no cut.'),
  );
}
