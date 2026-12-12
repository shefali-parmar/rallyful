#!/usr/bin/env bash
# Builds src/map/geo/sf.topo.json from raw DataSF GeoJSON (public domain, PDDL).
# Usage: scripts/build-geo.sh <folder with raw files>
# Raw files (download into a folder outside the repo):
#   hoods.geojson   Analysis Neighborhoods  https://data.sf.gov/resource/j2bu-swwd  (?method=export via api/geospatial)
#   parks.geojson   RPD Parks               https://data.sf.gov/api/v3/views/3nje-yn2u/query.geojson?accessType=DOWNLOAD
#   streets.geojson Streets, active only    https://data.sf.gov/resource/3psu-pn9h.geojson?$select=streetname,classcode,line&$where=active=true&$limit=50000
# Land is the neighborhoods merged into one shape (they're already clipped to the shoreline).
set -euo pipefail
RAW="${1:?give the folder with the raw GeoJSON files}"
OUT="$(cd "$(dirname "$0")/.." && pwd)/src/map/geo/sf.topo.json"
mkdir -p "$(dirname "$OUT")"
BBOX="-122.53,37.69,-122.34,37.84"   # SF proper (drops Camp Mather and the Farallones)

npx mapshaper \
  -i "$RAW/hoods.geojson" "$RAW/parks.geojson" "$RAW/streets.geojson" combine-files \
  -rename-layers hoods,parks,streets \
  -clip bbox=$BBOX target=* \
  -filter-fields nhood target=hoods \
  -points inner + name=labels target=hoods \
  -dissolve + name=land target=hoods \
  -drop target=hoods \
  -filter-fields map_park_n target=parks \
  -rename-fields name=map_park_n target=parks \
  -filter 'Number(classcode) >= 1' target=streets \
  -each 'cls = Number(classcode); delete classcode; delete streetname' target=streets \
  -simplify 12% keep-shapes target=land,parks \
  -simplify 35% target=streets \
  -o "$OUT" format=topojson quantization=60000 target=land,parks,streets,labels

ls -lh "$OUT"
