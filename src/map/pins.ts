/** Apple-Maps-style markers: a colored disc with a white glyph and a small tail. */
import type { Kind } from '../data/types';
import { svg } from '../ui/dom';

/** Apple system colors. */
export const KIND_COLOR: Record<Kind, string> = {
  protest: '#FF3B30',
  hearing: '#007AFF',
  ordinance: '#AF52DE',
  deadline: '#FF9500',
};

const W = { fill: 'none', stroke: '#fff', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };

const GLYPHS: Record<Kind, () => SVGElement[]> = {
  // Megaphone
  protest: () => [
    svg('path', { d: 'M3.5 10v4h3l7.5 4.5v-13L6.5 10z', fill: '#fff' }),
    svg('path', { ...W, d: 'M17.5 9.2a4 4 0 0 1 0 5.6' }),
    svg('path', { ...W, d: 'M7 14.5l1.2 4.5' }),
  ],
  // Building with columns
  hearing: () => [
    svg('path', { d: 'M12 3 3 7.8V10h18V7.8z', fill: '#fff' }),
    ...[5.2, 10.75, 16.3].map((x) => svg('rect', { x, y: 11.2, width: 2.5, height: 6, rx: 0.4, fill: '#fff' })),
    svg('rect', { x: 3, y: 18.4, width: 18, height: 2.4, rx: 0.6, fill: '#fff' }),
  ],
  // Document with a folded corner
  ordinance: () => [
    svg('path', { d: 'M6.5 3h8l4 4v13.2a.8.8 0 0 1-.8.8H6.5a.8.8 0 0 1-.8-.8V3.8a.8.8 0 0 1 .8-.8z', fill: '#fff' }),
    svg('path', { d: 'M9 11h6.5M9 14.2h6.5M9 17.4h4', fill: 'none', stroke: 'var(--c)', 'stroke-width': 1.6, 'stroke-linecap': 'round' }),
  ],
  // Clock
  deadline: () => [svg('circle', { ...W, cx: 12, cy: 12, r: 8.2, 'stroke-width': 2.2 }), svg('path', { ...W, d: 'M12 7.5V12l3 2' })],
};

export function glyph(kind: Kind, size = 18): SVGElement {
  return svg('svg', { viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true', focusable: 'false' }, ...GLYPHS[kind]());
}
