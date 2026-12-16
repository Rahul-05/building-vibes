// Story-map footprints: NYC Building Footprints (5zhs-2jue) in a ~400 m box
// around the searched building. Imported ONLY by the lazy map chunk
// (StoryMapCanvas) so none of this reaches the main bundle.
//
// Measured live Dec 15, 2026 (400 m box, fields below): 13–465 buildings,
// 7–46 KB gzip, worst sampled Nostrand Ave Brooklyn (465 rows). No basemap
// tiles are fetched anywhere in the map — plain clay ground — so the only
// network cost of opening the map is this one Socrata request plus the
// lazy MapLibre chunk. Coordinates come from the searched building only;
// there is no geolocation anywhere in this feature.
import { DATASETS } from './config.js'
import { querySocrata } from './http.js'

export const MAP_BOX_HALF_M = 200 // ~400 m box, per spec §10
export const MAP_FEATURE_CAP = 1200 // render cap; nearest kept, exact always kept
const QUERY_LIMIT = 5000
const FT_TO_M = 0.3048

const isAssignedBin = (bin) => /^\d{7}$/.test(bin || '') && !/^\d000000$/.test(bin)
const isBbl = (bbl) => /^\d{10}$/.test(bbl || '')

// Height cleaning is mandatory (feature doc Part 3): height_roof is feet
// above ground, but the dataset carries zeros and corrupt values. Usable
// range 2–610 m (Empire State is ~378 m). Outside it: floors × 3 m when the
// caller knows floors for this building, else a 10 m default — either way
// flagged estimated so the UI can say so. ground_elevation is never used as
// an extrusion base (buildings would float).
export function cleanHeightM(heightRoofFt, floors) {
  const m = Number(heightRoofFt) * FT_TO_M
  if (Number.isFinite(m) && m >= 2 && m <= 610) return { heightM: m, estimated: false }
  if (floors > 0) return { heightM: Math.min(floors * 3, 610), estimated: true }
  return { heightM: 10, estimated: true }
}

// Floor band math, honesty-first: floor height is height ÷ floors only when
// that lands in a plausible 2.6–4.5 m; otherwise assume 3 m and cap the band
// inside the building. The band is schematic — unit location is not in
// public records — and the UI labels it approximate verbatim.
export function floorBand(heightM, floors, floor) {
  if (!(floors > 0) || !(floor >= 1) || floor > floors || !(heightM > 0)) return null
  const per = heightM / floors
  const floorH = per >= 2.6 && per <= 4.5 ? per : 3
  const base = Math.min((floor - 1) * floorH, Math.max(heightM - floorH, 0))
  const top = Math.min(base + floorH, heightM)
  return top > base ? { base, top } : null
}

// Rough centroid + bbox of a (Multi)Polygon: average of outer-ring vertices.
// Good enough for distance sorting, tap disambiguation, and the halo.
export function geometryStats(geometry) {
  const polys = geometry?.type === 'Polygon' ? [geometry.coordinates]
    : geometry?.type === 'MultiPolygon' ? geometry.coordinates : []
  let n = 0, sx = 0, sy = 0
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const poly of polys) {
    const ring = poly?.[0] || []
    for (const [x, y] of ring) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue
      n++; sx += x; sy += y
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
  }
  if (!n) return null
  return {
    centroid: [sx / n, sy / n],
    area: Math.max((maxX - minX) * (maxY - minY), 0),
  }
}

export function distanceM(a, b) {
  const dLat = (a[1] - b[1]) * 111320
  const dLng = (a[0] - b[0]) * 111320 * Math.cos((a[1] * Math.PI) / 180)
  return Math.hypot(dLat, dLng)
}

// One Socrata row → one renderable building. `fid` is the feature-state id:
// the BIN when assigned (multi-part buildings share it, so all parts light
// together), a synthetic unique id when unassigned (thousands of shapes
// share the placeholder BINs and must never light up as one).
export function rowToBuilding(row, index, center, exactBin, exactFloors) {
  const stats = geometryStats(row.the_geom)
  if (!stats) return null
  const bin = isAssignedBin(String(row.bin || '')) ? String(row.bin) : null
  const bbl = [row.mappluto_bbl, row.base_bbl].map((v) => String(v || '')).find(isBbl) || null
  const isExact = Boolean(bin && exactBin && bin === exactBin)
  const { heightM, estimated } = cleanHeightM(row.height_roof, isExact ? exactFloors : null)
  const year = Number(row.construction_year)
  return {
    fid: bin || `u-${index}`,
    bin,
    bbl,
    name: row.name?.trim() || null,
    yearBuilt: year >= 1600 && year <= 2100 ? year : null,
    heightM,
    heightEstimated: estimated,
    isExact,
    centroid: stats.centroid,
    area: stats.area,
    distanceM: distanceM(stats.centroid, center),
    geometry: row.the_geom,
  }
}

// Cap for rendering: nearest buildings win, the searched building is never
// dropped. Returns { kept, dropped } so the UI can be honest about it.
export function capBuildings(buildings, cap = MAP_FEATURE_CAP) {
  if (buildings.length <= cap) return { kept: buildings, dropped: 0 }
  const sorted = [...buildings].sort((a, b) => a.distanceM - b.distanceM)
  const kept = sorted.slice(0, cap)
  for (const b of buildings) {
    if (b.isExact && !kept.includes(b)) kept[kept.length - 1] = b
  }
  return { kept, dropped: buildings.length - kept.length }
}

export function buildingsToGeoJson(buildings) {
  return {
    type: 'FeatureCollection',
    features: buildings.map((b) => ({
      type: 'Feature',
      geometry: b.geometry,
      properties: {
        fid: b.fid,
        bin: b.bin || '',
        bbl: b.bbl || '',
        heightM: Math.round(b.heightM * 10) / 10,
        exact: b.isExact ? 1 : 0,
      },
    })),
  }
}

/**
 * Footprints around a center. center = [lng, lat] of the searched building.
 * Returns { buildings (capped, nearest-first), total, dropped, exact }.
 * exact is the searched building's footprint(s) merged view: first match,
 * or null when the footprint dataset has no shape for its BIN (new or
 * missing geometry — the UI says so instead of faking a highlight).
 */
export async function fetchFootprints({ center, exactBin, exactFloors }, opts) {
  const [lng, lat] = center
  const dLat = MAP_BOX_HALF_M / 111320
  const dLng = MAP_BOX_HALF_M / (111320 * Math.cos((lat * Math.PI) / 180))
  const rows = await querySocrata(DATASETS.footprints, {
    select: 'the_geom,bin,base_bbl,mappluto_bbl,height_roof,construction_year,name',
    // Socrata within_box(field, north_lat, west_lng, south_lat, east_lng)
    where: `within_box(the_geom, ${lat + dLat}, ${lng - dLng}, ${lat - dLat}, ${lng + dLng})`,
    limit: QUERY_LIMIT,
  }, opts)
  const all = rows
    .map((row, i) => rowToBuilding(row, i, center, exactBin, exactFloors))
    .filter(Boolean)
    .sort((a, b) => a.distanceM - b.distanceM)
  const { kept, dropped } = capBuildings(all)
  return {
    buildings: kept,
    total: all.length,
    dropped,
    exact: kept.find((b) => b.isExact) || null,
  }
}
