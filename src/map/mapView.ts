/**
 * The Map screen: SF base map, one pin per venue, kind filters, zoom controls and a place card.
 * Usage: `mapScreen(upcoming(events, causes, today), rerender)` returns an element to put on
 * the page; `onChange` is called when a filter changes so the app can draw the screen again.
 */
import './map.css';
import { select, type Selection } from 'd3-selection';
import 'd3-transition';
import { zoom, zoomIdentity, type D3ZoomEvent, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
import { KINDS, KIND_LABEL, type Kind } from '../data/types';
import type { Upcoming } from '../logic/events';
import { formatDay } from '../logic/dates';
import { clear, h } from '../ui/dom';
import { basemap, SIZE } from './basemap';
import { countKinds, groupByVenue, onlyKinds, type Place } from './group';
import { glyph, KIND_COLOR } from './pins';
import { sheet } from './sheet';

// Survives the app's rerenders (module state), so the map stays where the user left it.
const shown = new Set<Kind>(KINDS);
let selectedId: string | null = null;
let saved: { t: ZoomTransform; w: number; h: number } | null = null;
/** The live map's size watcher. Each redraw replaces it, so old maps can be freed. */
let observer: ResizeObserver | null = null;

const PHONE = '(max-width: 640px)';

export function mapScreen(items: Upcoming[], onChange: () => void): HTMLElement {
  const base = basemap();
  const counts = countKinds(items);
  const visible = onlyKinds(items, shown);
  const { places, unplaced } = groupByVenue(visible);
  if (selectedId && !places.some((p) => p.venue.id === selectedId)) selectedId = null;

  const pins = h('div', { class: 'm-pins' });
  const labels = h('div', { class: 'm-labels', 'aria-hidden': 'true' });
  const card = h('div', { class: 'm-card-slot' });
  const shell = h('section', { class: 'm-shell', 'aria-label': 'Event map', tabindex: '-1' }, base.el, labels, pins, card);

  // ---- zoom ----
  let w = 0;
  let hgt = 0;
  let k0 = 1; // scale that fits the whole city
  let t: ZoomTransform = zoomIdentity;
  // Explicit extent from the start: d3's default reads the SVG's % size, which throws once
  // the map has left the page (a zoom still animating when the user moves on).
  const zoomer: ZoomBehavior<SVGSVGElement, unknown> = zoom<SVGSVGElement, unknown>().extent(() => [[0, 0], [w || SIZE, hgt || SIZE]]).on('zoom', (ev: D3ZoomEvent<SVGSVGElement, unknown>) => {
    t = ev.transform;
    saved = { t, w, h: hgt };
    draw();
  });
  const sel = select(base.el) as Selection<SVGSVGElement, unknown, null, undefined>;
  sel.call(zoomer).on('dblclick.zoom', null);

  const fit = () => zoomIdentity.translate((w - SIZE * k0) / 2, (hgt - SIZE * k0) / 2).scale(k0);
  const go = (to: ZoomTransform, ms = 450) => sel.transition().duration(ms).call(zoomer.transform, to);

  function resize() {
    const r = shell.getBoundingClientRect();
    if (!r.width || !r.height || (r.width === w && r.height === hgt)) return;
    w = r.width;
    hgt = r.height;
    k0 = Math.min(w, hgt) / SIZE;
    zoomer
      .extent([[0, 0], [w, hgt]])
      .scaleExtent([k0 * 0.9, k0 * 28])
      .translateExtent([[-SIZE * 0.15, -SIZE * 0.15], [SIZE * 1.15, SIZE * 1.15]]);
    const start = saved && saved.w === w && saved.h === hgt ? saved.t : fit();
    sel.call(zoomer.transform, start);
  }
  observer?.disconnect();
  observer = new ResizeObserver(resize);
  observer.observe(shell);

  // ---- drawing on every zoom frame ----
  // Busier places are drawn last, so they sit on top when pins overlap.
  const pinEls = [...places].sort((a, b) => a.items.length - b.items.length).map((p) => ({ p, el: pinButton(p), xy: base.project(p.venue.lng, p.venue.lat) }));
  pins.append(...pinEls.map((x) => x.el));
  const labelEls = base.labels.map((l) => ({ l, el: h('span', { class: 'm-label' }, l.name) }));
  labels.append(...labelEls.map((x) => x.el));

  function draw() {
    base.layer.setAttribute('transform', t.toString());
    const rel = t.k / k0;
    shell.dataset.z = rel < 1.7 ? '1' : rel < 4 ? '2' : '3';
    const taken: [number, number, number, number][] = [];
    for (const { el, xy } of pinEls) {
      const [x, y] = t.apply(xy);
      el.style.transform = `translate(${x}px, ${y}px)`;
      taken.push([x - 22, y - 50, x + 22, y]);
    }
    // Neighborhood names: skip any that would overlap a pin or an earlier name.
    const minRel = matchMedia(PHONE).matches ? 2.2 : 1.4;
    for (const { l, el } of labelEls) {
      const [x, y] = t.apply([l.x, l.y]);
      const half = l.name.length * 3.4 + 4;
      const box: [number, number, number, number] = [x - half, y - 8, x + half, y + 8];
      const ok = rel >= minRel && x > 0 && x < w && y > 0 && y < hgt && !taken.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]);
      el.hidden = !ok;
      if (ok) {
        el.style.transform = `translate(${x}px, ${y}px)`;
        taken.push(box);
      }
    }
  }

  // ---- pins and the place card ----
  function pinButton(p: Place) {
    const first = p.items[0].event;
    const n = p.items.length;
    return h('button', {
      class: `m-pin${p.venue.id === selectedId ? ' on' : ''}`,
      type: 'button',
      style: `--c:${KIND_COLOR[first.kind]}`,
      'aria-label': `${p.venue.name}: ${n} ${n === 1 ? 'event' : 'events'}`,
      'aria-pressed': String(p.venue.id === selectedId),
      onclick: (e: Event) => {
        e.stopPropagation();
        select_(p);
      },
    },
      h('span', { class: 'm-pin-head' }, glyph(first.kind, 18), n > 1 ? h('span', { class: 'm-count' }, String(n)) : null),
      h('span', { class: 'm-pin-tail', 'aria-hidden': 'true' }),
    );
  }

  function showCard() {
    const p = places.find((x) => x.venue.id === selectedId);
    for (const { p: q, el } of pinEls) {
      el.classList.toggle('on', q === p);
      el.setAttribute('aria-pressed', String(q === p));
    }
    clear(card, p ? sheet(p, close) : null);
  }

  function select_(p: Place) {
    selectedId = p.venue.id;
    showCard();
    // Bring the pin into the open part of the screen (above the sheet / beside the card).
    const k = Math.max(t.k, k0 * 3.2);
    const [x, y] = base.project(p.venue.lng, p.venue.lat);
    const phone = matchMedia(PHONE).matches;
    const cx = phone ? w / 2 : w / 2 + Math.min(200, w * 0.18);
    const cy = phone ? hgt * 0.3 : hgt / 2;
    go(zoomIdentity.translate(cx - x * k, cy - y * k).scale(k));
  }

  function close() {
    selectedId = null;
    showCard();
    shell.focus();
  }

  base.el.onclick = () => selectedId && close();
  shell.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && selectedId) close();
  });

  // ---- controls ----
  const ctrl = (label: string, text: string, fn: () => void) =>
    h('button', { class: 'm-ctrl', type: 'button', 'aria-label': label, title: label, onclick: fn }, text);
  shell.append(
    h('div', { class: 'm-ctrls' },
      h('div', { class: 'm-ctrl-group' },
        ctrl('Zoom in', '+', () => sel.transition().duration(250).call(zoomer.scaleBy, 1.8)),
        ctrl('Zoom out', '−', () => sel.transition().duration(250).call(zoomer.scaleBy, 1 / 1.8)),
      ),
      ctrl('Show all of San Francisco', '⌖', () => go(fit())),
    ),
    h('p', { class: 'm-attr' }, 'Map data: DataSF (public domain)'),
  );

  const chips = h('div', { class: 'm-chips', role: 'group', 'aria-label': 'Show on map' },
    ...KINDS.map((k) =>
      h('button', {
        class: `m-chip${shown.has(k) ? ' on' : ''}`,
        type: 'button',
        style: `--c:${KIND_COLOR[k]}`,
        'aria-pressed': String(shown.has(k)),
        onclick: () => {
          if (shown.has(k)) shown.delete(k);
          else shown.add(k);
          if (shown.size === 0) for (const x of KINDS) shown.add(x);
          onChange();
        },
      }, h('span', { class: 'm-chip-dot' }, glyph(k, 12)), `${KIND_LABEL[k]}s`, h('span', { class: 'm-chip-n' }, String(counts[k]))),
    ),
  );
  shell.append(chips);
  showCard();

  const off = unplaced.length
    ? h('section', { class: 'm-off' },
        h('h2', { class: 'sec' }, 'No fixed place'),
        h('p', { class: 'hint' }, 'These happen online or at a place the source doesn’t name yet.'),
        h('ul', {},
          ...unplaced.map(({ event: e, day }) =>
            h('li', { style: `--c:${KIND_COLOR[e.kind]}` },
              h('span', { class: 'm-dot' }, glyph(e.kind, 14)),
              h('a', { href: `#/e/${e.id}` }, e.title),
              h('span', { class: 'm-meta' }, ` · ${KIND_LABEL[e.kind]} · ${formatDay(day)}`),
            ),
          ),
        ),
      )
    : null;

  return h('div', { class: 'm-screen' }, shell, off);
}
