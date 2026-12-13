/** The frosted place card: bottom sheet on phones, floating card on wide screens. */
import { KIND_LABEL } from '../data/types';
import { formatDay, formatTime } from '../logic/dates';
import { h } from '../ui/dom';
import { donateFor } from '../ui/donate';
import type { Place } from './group';
import { glyph, KIND_COLOR } from './pins';

export function sheet(place: Place, onClose: () => void): HTMLElement {
  const { venue, items } = place;
  const n = items.length;
  // Plain link to Apple Maps with only the venue's public coordinates.
  const appleMaps = `https://maps.apple.com/?ll=${venue.lat},${venue.lng}&q=${encodeURIComponent(venue.name)}`;
  return h('aside', { class: 'm-sheet', 'aria-label': `${venue.name}, ${n} ${n === 1 ? 'event' : 'events'}` },
    h('div', { class: 'm-grabber', 'aria-hidden': 'true' }),
    h('header', { class: 'm-sheet-head' },
      h('div', {},
        h('h2', {}, venue.name),
        h('p', { class: 'm-sub' }, `${n} upcoming ${n === 1 ? 'event' : 'events'}`),
      ),
      h('button', { class: 'm-x', type: 'button', 'aria-label': 'Close', onclick: onClose }, '×'),
    ),
    h('div', { class: 'm-actions' },
      h('a', { class: 'm-action', href: appleMaps, target: '_blank', rel: 'noopener noreferrer' }, 'Directions'),
      h('a', { class: 'm-action ghost', href: `#/e/${items[0].event.id}` }, 'Details'),
    ),
    h('ol', { class: 'm-items' },
      ...items.map(({ event: e, day }) =>
        h('li', { class: 'm-item', style: `--c:${KIND_COLOR[e.kind]}` },
          h('span', { class: 'm-dot' }, glyph(e.kind, 16)),
          h('div', { class: 'm-item-body' },
            h('p', { class: 'm-kind' }, KIND_LABEL[e.kind], e.live ? ' · Found live — check the source' : '', e.status === 'expected' && !e.live ? ' · Expected' : ''),
            h('h3', {}, h('a', { href: `#/e/${e.id}` }, e.title)),
            h('p', { class: 'm-meta' }, formatDay(day), e.time ? ` · ${formatTime(e.time)}` : ''),
            h('p', { class: 'm-meta' }, e.location),
            h('p', { class: 'm-src' }, 'Source: ', h('a', { href: e.sourceUrl, target: '_blank', rel: 'noopener noreferrer' }, e.sourceName)),
            donateFor(e) ? h('p', { class: 'm-src' }, h('a', { href: donateFor(e)!.url, target: '_blank', rel: 'noopener noreferrer' }, `💚 Donate to ${donateFor(e)!.to}`)) : null,
          ),
        ),
      ),
    ),
  );
}
