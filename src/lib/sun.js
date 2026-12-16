// Sunlight at breakfast: solar position + footprint ray-cast, computed on
// the device. Solar math follows the standard NOAA solar-calculator
// equations (fractional year, equation of time, declination, hour angle),
// implemented here from those published formulas — no library, and not
// SunCalc code. Accuracy is minutes-level, which is all the UI claims:
// windows are rounded to about a quarter hour and totals are ranges.
//
// The ray-cast is deliberately simple and its misses are stated in the UI:
// buildings are flat-topped extrusions of their footprint at roof height,
// the window sits on the facing wall at mid-floor height, and trees,
// setbacks, scaffolds, window inset, and the building's own wings are not
// modeled. Direct sun also requires the sun to be in front of the window
// wall (within 80 degrees of the facing direction).

const RAD = Math.PI / 180
const DEG = 180 / Math.PI

export const FACINGS = [
  { id: 'n', azimuth: 0 },
  { id: 'ne', azimuth: 45 },
  { id: 'e', azimuth: 90 },
  { id: 'se', azimuth: 135 },
  { id: 's', azimuth: 180 },
  { id: 'sw', azimuth: 225 },
  { id: 'w', azimuth: 270 },
  { id: 'nw', azimuth: 315 },
]

// Sun altitude + azimuth (degrees, azimuth clockwise from north) for a
// local wall-clock moment in New York. `date` is a JS Date; its local
// components are read in the visitor's timezone, so callers build dates
// from year/month/day/hour parts and the offset below converts New York
// wall time to UTC using the visitor-independent America/New_York offset
// for that date. Simpler and timezone-safe: pass utcMs directly.
export function sunPositionUtc(utcMs, lat, lng) {
  const d = new Date(utcMs)
  const start = Date.UTC(d.getUTCFullYear(), 0, 0)
  const dayOfYear = Math.floor((utcMs - start) / 86400000)
  const hourUtc = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600
  // Fractional year (NOAA), using UTC hour; the equation-of-time and
  // declination series are slow-moving, so UTC vs local hour is immaterial.
  const gamma = ((2 * Math.PI) / 365) * (dayOfYear - 1 + (hourUtc - 12) / 24)
  const eqTimeMin =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma))
  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma)
  // True solar time in minutes (UTC clock + equation of time + longitude).
  const tstMin = hourUtc * 60 + eqTimeMin + 4 * lng
  let hourAngleDeg = tstMin / 4 - 180
  if (hourAngleDeg < -180) hourAngleDeg += 360
  const ha = hourAngleDeg * RAD
  const phi = lat * RAD
  const cosZenith =
    Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(ha)
  const zenith = Math.acos(Math.min(1, Math.max(-1, cosZenith)))
  const altitude = 90 - zenith * DEG
  // Azimuth clockwise from north (NOAA form).
  const azDenom = Math.cos(phi) * Math.sin(zenith)
  let azimuth
  if (Math.abs(azDenom) < 1e-9) {
    azimuth = hourAngleDeg > 0 ? 270 : 90
  } else {
    const cosAz =
      (Math.sin(phi) * Math.cos(zenith) - Math.sin(decl)) / azDenom
    const azFromNorth = Math.acos(Math.min(1, Math.max(-1, cosAz))) * DEG
    azimuth = hourAngleDeg > 0 ? (azFromNorth + 180) % 360 : (540 - azFromNorth) % 360
  }
  return { altitude, azimuth }
}

// America/New_York UTC offset (hours) for a calendar date, via Intl so DST
// rules stay correct without a table. Returns e.g. -5 (EST) or -4 (EDT).
export function nyOffsetHours(year, month, day) {
  const probe = new Date(Date.UTC(year, month - 1, day, 12))
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    hourCycle: 'h23',
    year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric',
  }).formatToParts(probe)
  const get = (type) => Number(parts.find((p) => p.type === type)?.value)
  // Local date at 12:00 UTC; offset = local hour - 12, adjusted if the
  // local calendar day differs from the UTC day.
  let offset = get('hour') - 12
  if (get('day') !== day) offset += get('day') > day ? 24 : -24
  return offset
}

// UTC ms for a New York wall-clock time (minutes after midnight).
export function nyWallToUtcMs(year, month, day, minutes) {
  const offset = nyOffsetHours(year, month, day)
  return Date.UTC(year, month - 1, day) + (minutes - offset * 60) * 60000
}

const angleDiff = (a, b) => {
  const d = Math.abs(((a - b) % 360 + 360) % 360)
  return d > 180 ? 360 - d : d
}

// --- Geometry in a local meter grid around the searched building. --------
export function toLocalM([lng, lat], [lng0, lat0]) {
  return [
    (lng - lng0) * 111320 * Math.cos(lat0 * RAD),
    (lat - lat0) * 111320,
  ]
}

function ringsOf(geometry) {
  if (!geometry) return []
  const polys =
    geometry.type === 'Polygon' ? [geometry.coordinates]
    : geometry.type === 'MultiPolygon' ? geometry.coordinates
    : []
  return polys.map((poly) => poly?.[0] || []).filter((ring) => ring.length > 2)
}

// Distance from point p along unit direction dir to the first crossing of a
// ring segment, or null. Standard ray/segment intersection.
function rayRingDistance(p, dir, ringM) {
  let best = null
  for (let i = 0; i < ringM.length - 1; i++) {
    const a = ringM[i]
    const b = ringM[i + 1]
    const ex = b[0] - a[0]
    const ey = b[1] - a[1]
    const denom = dir[0] * ey - dir[1] * ex
    if (Math.abs(denom) < 1e-12) continue
    const dx = a[0] - p[0]
    const dy = a[1] - p[1]
    const t = (dx * ey - dy * ex) / denom
    const u = (dx * dir[1] - dy * dir[0]) / denom
    if (t > 0.01 && u >= 0 && u <= 1 && (best == null || t < best)) best = t
  }
  return best
}

// Window point: from the exact building's centroid toward the facing
// direction to its wall, then half a meter out so the ray starts clear of
// its own footprint. Falls back to the centroid when no exact shape exists.
export function windowPointM(exact, center, facingAzimuth) {
  const dir = [Math.sin(facingAzimuth * RAD), Math.cos(facingAzimuth * RAD)]
  if (!exact?.geometry) return { point: [0, 0], onWall: false }
  const centroidM = toLocalM(exact.centroid, center)
  let dist = null
  for (const ring of ringsOf(exact.geometry)) {
    const ringM = ring.map((c) => toLocalM(c, center))
    const d = rayRingDistance(centroidM, dir, ringM)
    if (d != null && (dist == null || d < dist)) dist = d
  }
  if (dist == null) return { point: centroidM, onWall: false }
  return {
    point: [centroidM[0] + dir[0] * (dist + 0.5), centroidM[1] + dir[1] * (dist + 0.5)],
    onWall: true,
  }
}

// Prepare neighbor obstructions once per facing/floor change: each building
// (not the searched BIN) as local-meter rings + roof height.
export function prepareObstructions(buildings, center, exactBin) {
  const out = []
  for (const b of buildings || []) {
    if (exactBin && b.bin === exactBin) continue
    if (b.isExact) continue
    const ringsM = ringsOf(b.geometry).map((ring) => ring.map((c) => toLocalM(c, center)))
    if (!ringsM.length) continue
    out.push({ ringsM, heightM: b.heightM, estimated: b.heightEstimated, distanceM: b.distanceM })
  }
  return out
}

// Is direct sun reaching the window at this moment? Blocked when any
// neighbor's roof, seen from the window, rises above the sun's altitude
// along the sun's azimuth.
export function directSunAt({ utcMs, lat, lng, facingAzimuth, windowM, windowHeightM, obstructions }) {
  const sun = sunPositionUtc(utcMs, lat, lng)
  if (sun.altitude <= 0.5) return { direct: false, sun, blockedBy: null }
  if (angleDiff(sun.azimuth, facingAzimuth) > 80) return { direct: false, sun, blockedBy: null }
  const dir = [Math.sin(sun.azimuth * RAD), Math.cos(sun.azimuth * RAD)]
  let worst = null
  for (const ob of obstructions) {
    if (ob.heightM <= windowHeightM) continue
    // Cheap reject: even at its nearest possible edge the roof angle is low.
    for (const ringM of ob.ringsM) {
      const dist = rayRingDistance(windowM, dir, ringM)
      if (dist == null || dist > 600) continue
      const angle = Math.atan2(ob.heightM - windowHeightM, dist) * DEG
      if (angle > sun.altitude && (!worst || angle > worst.angle)) {
        worst = { angle, dist, heightM: ob.heightM, estimated: ob.estimated }
      }
    }
  }
  return { direct: !worst, sun, blockedBy: worst }
}

export const PRESETS = [
  { id: 'today' },
  { id: 'summer', month: 6, day: 21 },
  { id: 'equinox', month: 3, day: 20 },
  { id: 'winter', month: 12, day: 21 },
]

// Direct-sun windows for one calendar day, sampled every 10 minutes of
// New York wall time. Returns merged windows in minutes-after-midnight,
// total direct minutes, sunrise/sunset minutes (altitude crossing 0), and
// whether any direct sun lands before 10am (the breakfast question).
export function sunWindowsForDay({ year, month, day, lat, lng, facingAzimuth, windowM, windowHeightM, obstructions }) {
  const STEP = 10
  const samples = []
  let sunrise = null
  let sunset = null
  for (let m = 0; m < 1440; m += STEP) {
    const utcMs = nyWallToUtcMs(year, month, day, m)
    const { direct, sun } = directSunAt({
      utcMs, lat, lng, facingAzimuth, windowM, windowHeightM, obstructions,
    })
    // Sunrise/sunset use the conventional -0.8 degree horizon (refraction +
    // solar disc); direct-sun windows above use a stricter altitude.
    if (sun.altitude > -0.8 && sunrise == null) sunrise = m
    if (sun.altitude > -0.8) sunset = m
    samples.push({ m, direct })
  }
  const windows = []
  let open = null
  for (const s of samples) {
    if (s.direct && open == null) open = s.m
    if (!s.direct && open != null) {
      windows.push({ start: open, end: s.m })
      open = null
    }
  }
  if (open != null) windows.push({ start: open, end: 1440 })
  // Merge flicker: gaps and windows under 20 minutes are sampling noise at
  // this model's honesty level, not a sun window a renter can plan around.
  const merged = []
  for (const w of windows) {
    const last = merged[merged.length - 1]
    if (last && w.start - last.end <= 20) last.end = w.end
    else merged.push({ ...w })
  }
  const kept = merged.filter((w) => w.end - w.start >= 20)
  const totalMinutes = kept.reduce((sum, w) => sum + (w.end - w.start), 0)
  const breakfast = kept.some((w) => w.start < 600 && w.end > 360)
  return { windows: kept, totalMinutes, sunrise, sunset, breakfast }
}

// Floor height from roof height + floor count when plausible, else 3 m.
// Window height is mid-floor.
export function windowHeightForFloor({ floor, floors, heightM }) {
  const per = heightM > 0 && floors > 0 ? heightM / floors : null
  const floorH = per != null && per >= 2.6 && per <= 4.5 ? per : 3
  return { heightM: (Math.max(1, floor) - 0.5) * floorH, floorH, assumed: per == null || floorH !== per }
}
