/**
 * The San Francisco base map, drawn once as SVG from bundled DataSF geodata
 * (src/map/geo/sf.topo.json, built by scripts/build-geo.sh). No tiles, no network.
 */
import { geoMercator, geoPath, type GeoProjection } from 'd3-geo';
import type { Feature, FeatureCollection, Geometry, Point } from 'geojson';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { svg } from '../ui/dom';
import raw from './geo/sf.topo.json?raw';

/** The map is laid out in a SIZE × SIZE space; the zoom transform fits it to the screen. */
export const SIZE = 1000;

export interface Label {
  name: string;
  x: number;
  y: number;
}

export interface Basemap {
  el: SVGSVGElement;
  /** Gets the zoom transform. */
  layer: SVGGElement;
  project: (lng: number, lat: number) => [number, number];
  labels: Label[];
}

/** Road classes, drawn bottom to top. Codes are DataSF `classcode`. */
const ROADS: { cls: string; codes: number[] }[] = [
  { cls: 'minor', codes: [4, 5] },
  { cls: 'arterial', codes: [3] },
  { cls: 'major', codes: [2] },
  { cls: 'freeway', codes: [1, 6] },
];

let cached: Basemap | null = null;

export function basemap(): Basemap {
  if (cached) return cached;
  const topo = JSON.parse(raw) as Topology<Record<'land' | 'parks' | 'streets' | 'labels', GeometryCollection>>;
  const layer = (name: keyof typeof topo.objects) => feature(topo, topo.objects[name]) as FeatureCollection<Geometry, Record<string, unknown>>;
  const land = layer('land');
  const parks = layer('parks');
  const streets = layer('streets');
  const hoods = layer('labels') as FeatureCollection<Point, { nhood?: string }>;

  const projection: GeoProjection = geoMercator().fitExtent([[24, 24], [SIZE - 24, SIZE - 24]], land);
  const path = geoPath(projection);
  const d = (features: Feature[]) => path({ type: 'FeatureCollection', features }) ?? '';

  const g = svg('g', { class: 'm-base' }) as SVGGElement;
  g.append(svg('path', { class: 'm-land', d: d(land.features) }), svg('path', { class: 'm-park', d: d(parks.features) }));
  for (const road of ROADS) {
    const dd = d(streets.features.filter((f) => road.codes.includes(Number(f.properties?.cls))));
    g.append(svg('path', { class: `m-road m-${road.cls} m-casing`, d: dd }), svg('path', { class: `m-road m-${road.cls}`, d: dd }));
  }

  const el = svg('svg', { class: 'm-svg', role: 'img', 'aria-label': 'Map of San Francisco' }) as SVGSVGElement;
  el.append(svg('rect', { class: 'm-water', x: -SIZE, y: -SIZE, width: SIZE * 3, height: SIZE * 3 }), g);

  const labels: Label[] = [];
  for (const f of hoods.features) {
    const p = projection(f.geometry.coordinates as [number, number]);
    if (p && f.properties?.nhood) labels.push({ name: f.properties.nhood, x: p[0], y: p[1] });
  }

  cached = {
    el,
    layer: g,
    project: (lng, lat) => projection([lng, lat]) ?? [SIZE / 2, SIZE / 2],
    labels,
  };
  return cached;
}
