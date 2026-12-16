import { DATASETS, NY_SOCRATA_BASE } from './config.js'
import { querySocrata, soqlString, yearsAgoIso } from './http.js'

// Chunk D2: 15-minute essentials + language/community + block record.
// Every join verified live Dec 15, 2026 against 1520 Sedgwick Ave
// (40.84699, -73.92442, BBL 2028800017, BIN 2009171, CD 205):
// - Grocery (NYS 9a8c-vfzj, data.ny.gov): within_circle(georeference)
//   works; 54 stores within 800 m there. square_footage is self-listed
//   and sometimes absurd (a deli at 140,000), so "larger store" is
//   labeled as listed size, never "supermarket".
// - Farmers markets (NYS 8vwk-6iz2): one row per market per year, so
//   rows are deduped to the latest listing per market and the year is
//   shown; listings older than last year are dropped as stale.
// - Parks (enfh-gkve): polygons only. within_box + nearest polygon
//   vertex (haversine) approximates distance to the park edge. Strips,
//   triangles and parkways under a quarter acre are excluded from the
//   count and the copy says what counts.
// - FacDB (ji82-xba5): library = PUBLIC LIBRARY, clinic = HOSPITALS AND
//   CLINICS minus school-based and dialysis, childcare = DAY CARE AND
//   PRE-KINDERGARTEN group. Locations only — no hours, seats, or
//   language claims. Updated Jul 2026 at verification.
// - Restaurants (43nn-pn8j): grade rows are inspections, not places;
//   deduped by camis to the latest graded inspection in 2 years.
//   Ungraded places are not counted and the copy says so.
// - Trees (hn5i-inap): condition counts within 300 m; shade = Excellent
//   + Good + Fair. Dead/poor trees are shown in the denominator.
// - Rodent (p937-wjvj): denominator-aware. Pass/fail inspections are
//   Passed + Failed*; bait/monitoring/stoppage visits are excluded
//   from that denominator and named. Absence of inspections is not
//   evidence about rats.
// - Sidewalk shed age: the sheds dataset (2jy7-cddj) errors on every
//   query (server-side column mismatch), so age is the DOB NOW permit
//   chain for work_type 'Sidewalk Shed' on this BIN: renewals linked
//   when the next permit was issued within 60 days of the previous
//   expiry. A permit record, not proof a shed stands today; removal
//   is not tracked.
// - Lead service line (jqfp-uff7): tbbl equals the BBL exactly;
//   material + how it was determined (record_ty) are both shown.
// - Language (ajin-gkbp): ACS 2015-2019 limited-English-proficient
//   speakers by community district (PLUTO cd). Vintage is loud in the
//   UI. The Census API itself now requires a key (verified: no-key
//   requests return a Missing Key page), so no tract-level ACS query
//   is made from the browser.
// - Laundromats: dropped. DCWP lists (ptev-4hud, w7w3-xahh) contain
//   only Industrial Laundry categories; retail laundromats are absent,
//   so any count would be a false absence. The UI says this plainly.
//
// Distances are straight-line haversine from the building point;
// walk minutes use 80 m/min and are labeled an estimate — streets
// are longer. Each sub-source is best effort; only total failure throws.

export const ESSENTIALS_RADIUS_M = 800
export const TREES_RADIUS_M = 300

const numOrNull = (v) => {
  const n = Number(v)
  return v != null && v !== '' && Number.isFinite(n) ? n : null
}

export function haversineM(lat1, lng1, lat2, lng2) {
  const R = 6371000
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

const box = (lat, lng, radiusM, latField = 'latitude', lngField = 'longitude') => {
  const dLat = radiusM / 111320
  const dLng = radiusM / (111320 * Math.cos((lat * Math.PI) / 180))
  return {
    where: `${latField} between ${lat - dLat} and ${lat + dLat} AND ${lngField} between ${lng - dLng} and ${lng + dLng}`,
    north: lat + dLat,
    south: lat - dLat,
    east: lng + dLng,
    west: lng - dLng,
  }
}

const titleCase = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim()

// Point rows -> sorted {name, address, distM} within radius.
function nearestList(rows, lat, lng, radiusM, map) {
  const items = []
  for (const r of rows) {
    const item = map(r)
    if (!item || !Number.isFinite(item.lat) || !Number.isFinite(item.lng)) continue
    const distM = Math.round(haversineM(lat, lng, item.lat, item.lng))
    if (distM > radiusM) continue
    items.push({ ...item, distM })
  }
  items.sort((a, b) => a.distM - b.distM)
  return items
}

async function fetchGrocery(lat, lng, opts) {
  const rows = await querySocrata(DATASETS.retailFood, {
    select: 'license_number,dba_name,entity_name,square_footage,street_number,street_name,georeference',
    where: `within_circle(georeference,${lat},${lng},${ESSENTIALS_RADIUS_M}) AND operation_type='Store'`,
    limit: 500,
  }, opts, NY_SOCRATA_BASE)
  const seen = new Set()
  const items = nearestList(rows, lat, lng, ESSENTIALS_RADIUS_M, (r) => {
    const key = r.license_number || `${r.dba_name}|${r.street_number}|${r.street_name}`
    if (seen.has(key)) return null
    seen.add(key)
    const coords = r.georeference?.coordinates
    return {
      name: titleCase(r.dba_name || r.entity_name),
      address: titleCase(`${r.street_number || ''} ${String(r.street_name || '').replace(/#+/g, '')}`),
      sqft: numOrNull(r.square_footage),
      lat: coords ? Number(coords[1]) : NaN,
      lng: coords ? Number(coords[0]) : NaN,
    }
  })
  const larger = items.filter((i) => i.sqft != null && i.sqft >= 5000)
  return { count: items.length, nearest: items[0] || null, largerCount: larger.length, nearestLarger: larger[0] || null }
}

async function fetchFarmers(lat, lng, opts) {
  const rows = await querySocrata(DATASETS.farmersMarkets, {
    select: 'marketname,streetaddress,latitude,longitude,daysoperation,hoursoperations,accepts_ebt,open_year_round,year',
    where: box(lat, lng, ESSENTIALS_RADIUS_M).where,
    order: 'year DESC',
    limit: 200,
  }, opts, NY_SOCRATA_BASE)
  const maxYear = Math.max(...rows.map((r) => Number(r.year) || 0), 0)
  const seen = new Set()
  const fresh = rows.filter((r) => {
    const key = `${String(r.marketname).toLowerCase().replace(/[^a-z0-9]/g, '')}|${String(r.streetaddress).toLowerCase().replace(/[^a-z0-9]/g, '')}`
    if (seen.has(key)) return false
    seen.add(key)
    return Number(r.year) >= maxYear - 1
  })
  const items = nearestList(fresh, lat, lng, ESSENTIALS_RADIUS_M, (r) => ({
    name: r.marketname,
    address: r.streetaddress,
    days: r.daysoperation || null,
    hours: r.hoursoperations || null,
    ebt: /^yes$/i.test(r.accepts_ebt || ''),
    yearRound: /^yes$/i.test(r.open_year_round || ''),
    year: Number(r.year) || null,
    lat: Number(r.latitude),
    lng: Number(r.longitude),
  }))
  return { count: items.length, nearest: items[0] || null, listYear: maxYear || null }
}

const PARK_TYPES = new Set([
  'Neighborhood Park', 'Community Park', 'Regional Park', 'Playground',
  'Garden', 'Recreation Field/Courts', 'Nature Area', 'Waterfront Facility',
  'Buildings/Institutions', 'Historic House Park', 'Cemetery', 'Mall',
])

async function fetchParks(lat, lng, opts) {
  const b = box(lat, lng, ESSENTIALS_RADIUS_M)
  const rows = await querySocrata(DATASETS.parks, {
    select: 'signname,typecategory,acres,address,multipolygon',
    where: `within_box(multipolygon,${b.north},${b.west},${b.south},${b.east}) AND retired=false`,
    limit: 80,
  }, opts)
  const items = []
  for (const r of rows) {
    const acres = numOrNull(r.acres)
    if (!PARK_TYPES.has(r.typecategory) && !(acres >= 0.25)) continue
    // Distance to the nearest polygon vertex approximates the park edge.
    let best = Infinity
    for (const poly of r.multipolygon?.coordinates || []) {
      for (const ring of poly) {
        for (const [x, y] of ring) {
          const d = haversineM(lat, lng, y, x)
          if (d < best) best = d
        }
      }
    }
    if (!Number.isFinite(best) || best > ESSENTIALS_RADIUS_M) continue
    items.push({
      name: r.signname && r.signname !== 'Park' ? r.signname : null,
      type: r.typecategory,
      acres,
      address: r.address ? titleCase(r.address) : null,
      distM: Math.round(best),
    })
  }
  items.sort((a, b2) => a.distM - b2.distM)
  const named = items.filter((i) => i.name)
  return { count: items.length, nearest: named[0] || items[0] || null, named: named.slice(0, 3) }
}

async function fetchFacilities(lat, lng, opts) {
  const rows = await querySocrata(DATASETS.facilities, {
    select: 'facname,factype,facsubgrp,facgroup,address,latitude,longitude,opname',
    where:
      `${box(lat, lng, ESSENTIALS_RADIUS_M).where} AND (` +
      `factype='PUBLIC LIBRARY' OR facsubgrp='HOSPITALS AND CLINICS' ` +
      `OR facgroup='DAY CARE AND PRE-KINDERGARTEN')`,
    limit: 400,
  }, opts)
  const split = (pred) => {
    const seen = new Set()
    return nearestList(rows.filter(pred), lat, lng, ESSENTIALS_RADIUS_M, (r) => {
      const key = String(r.address).toLowerCase().replace(/[^a-z0-9]/g, '')
      if (seen.has(key)) return null
      seen.add(key)
      return {
        name: titleCase(r.facname),
        address: titleCase(r.address),
        operator: r.opname ? titleCase(r.opname) : null,
        lat: Number(r.latitude),
        lng: Number(r.longitude),
      }
    })
  }
  const library = split((r) => r.factype === 'PUBLIC LIBRARY')
  const clinic = split(
    (r) =>
      r.facsubgrp === 'HOSPITALS AND CLINICS' &&
      !/SCHOOL BASED|DIALYSIS/i.test(`${r.factype || ''} ${r.facname || ''}`),
  )
  const childcare = split((r) => r.facgroup === 'DAY CARE AND PRE-KINDERGARTEN')
  const pack = (items) => ({ count: items.length, nearest: items[0] || null, list: items.slice(0, 3) })
  return { library: pack(library), clinic: pack(clinic), childcare: pack(childcare) }
}

async function fetchRestaurants(lat, lng, opts) {
  const since = yearsAgoIso(2)
  const rows = await querySocrata(DATASETS.restaurants, {
    select: 'camis,dba,cuisine_description,grade,inspection_date,latitude,longitude',
    where: `${box(lat, lng, ESSENTIALS_RADIUS_M).where} AND grade in('A','B','C') AND inspection_date > ${soqlString(since)}`,
    order: 'inspection_date DESC',
    limit: 2000,
  }, opts)
  const seen = new Set()
  const latest = rows.filter((r) => {
    if (seen.has(r.camis)) return false
    seen.add(r.camis)
    return true
  })
  const items = nearestList(latest, lat, lng, ESSENTIALS_RADIUS_M, (r) => ({
    name: titleCase(r.dba),
    cuisine: r.cuisine_description || null,
    grade: r.grade,
    gradeDate: r.inspection_date ? String(r.inspection_date).slice(0, 10) : null,
    lat: Number(r.latitude),
    lng: Number(r.longitude),
  }))
  const byGrade = { A: 0, B: 0, C: 0 }
  for (const i of items) if (byGrade[i.grade] != null) byGrade[i.grade] += 1
  return { count: items.length, byGrade, nearest: items[0] || null, years: 2, capped: rows.length >= 2000 }
}

async function fetchTrees(lat, lng, opts) {
  const rows = await querySocrata(DATASETS.trees, {
    select: 'tpcondition,count(*) AS n',
    where: `within_circle(location,${lat},${lng},${TREES_RADIUS_M})`,
    group: 'tpcondition',
    limit: 20,
  }, opts)
  const byCondition = {}
  let total = 0
  for (const r of rows) {
    const n = Number(r.n) || 0
    byCondition[r.tpcondition || 'Unknown'] = n
    total += n
  }
  const shade = (byCondition.Excellent || 0) + (byCondition.Good || 0) + (byCondition.Fair || 0)
  return { total, shade, byCondition, radiusM: TREES_RADIUS_M }
}

function rodentSummary(rows) {
  let passed = 0
  let failedRat = 0
  let failedOther = 0
  let otherVisits = 0
  let lastDate = null
  for (const r of rows) {
    const n = Number(r.n) || 0
    const result = r.result || ''
    if (result === 'Passed') passed += n
    else if (/Failed for Rat Activity/.test(result)) failedRat += n
    else if (/Failed/.test(result)) failedOther += n
    else otherVisits += n
    if (r.last && (!lastDate || r.last > lastDate)) lastDate = String(r.last).slice(0, 10)
  }
  return {
    passed, failedRat, failedOther, otherVisits,
    passFailTotal: passed + failedRat + failedOther,
    lastDate,
  }
}

async function fetchRodent(place, lat, lng, opts) {
  const since = yearsAgoIso(2)
  const own = querySocrata(DATASETS.rodent, {
    select: 'result,count(*) AS n,max(inspection_date) AS last',
    where: `bbl=${Number(place.bbl)} AND inspection_date > ${soqlString(since)}`,
    group: 'result',
    limit: 20,
  }, opts)
  const nearby = Number.isFinite(lat)
    ? querySocrata(DATASETS.rodent, {
        select: 'result,count(*) AS n,max(inspection_date) AS last',
        where: `${box(lat, lng, ESSENTIALS_RADIUS_M).where} AND inspection_date > ${soqlString(since)}`,
        group: 'result',
        limit: 20,
      }, opts)
    : Promise.resolve(null)
  const [ownRows, nearbyRows] = await Promise.all([own, nearby])
  return {
    own: rodentSummary(ownRows),
    nearby: nearbyRows ? rodentSummary(nearbyRows) : null,
    years: 2,
  }
}

async function fetchShed(place, lat, lng, opts) {
  const today = new Date().toISOString().slice(0, 10)
  const ownRows = place.bin
    ? await querySocrata(DATASETS.dobNowPermits, {
        select: 'permit_status,issued_date,expired_date',
        where: `bin=${soqlString(place.bin)} AND work_type='Sidewalk Shed'`,
        order: 'issued_date DESC',
        limit: 50,
      }, opts)
    : []
  const permits = ownRows
    .map((r) => ({
      status: r.permit_status || '',
      issued: r.issued_date ? String(r.issued_date).slice(0, 10) : null,
      expires: r.expired_date ? String(r.expired_date).slice(0, 10) : null,
    }))
    .filter((p) => p.issued)
  const active = permits.find(
    (p) => p.expires && p.expires > today && !/signed|complete|withdraw/i.test(p.status),
  )
  let chainStart = null
  if (active) {
    chainStart = active.issued
    let cursor = active
    for (const p of permits) {
      if (p === cursor || p.issued >= cursor.issued) continue
      const gapDays = (Date.parse(cursor.issued) - Date.parse(p.expires || p.issued)) / 86400000
      if (gapDays <= 60) {
        chainStart = p.issued
        cursor = p
      } else break
    }
  }
  let nearbyActive = null
  if (Number.isFinite(lat)) {
    const rows = await querySocrata(DATASETS.dobNowPermits, {
      select: 'bin,permit_status,latitude,longitude',
      where:
        `${box(lat, lng, ESSENTIALS_RADIUS_M).where} AND work_type='Sidewalk Shed' ` +
        `AND expired_date > ${soqlString(`${today}T00:00:00`)}`,
      limit: 1000,
    }, opts)
    const bins = new Set()
    for (const r of rows) {
      if (/signed|complete|withdraw/i.test(r.permit_status || '')) continue
      if (place.bin && String(r.bin) === String(place.bin)) continue
      const d = haversineM(lat, lng, Number(r.latitude), Number(r.longitude))
      if (d <= ESSENTIALS_RADIUS_M && r.bin) bins.add(String(r.bin))
    }
    nearbyActive = bins.size
  }
  return {
    active: Boolean(active),
    chainStart,
    issued: active?.issued || null,
    expires: active?.expires || null,
    lastIssued: permits[0]?.issued || null,
    permitCount: permits.length,
    nearbyActive,
  }
}

async function fetchLeadLine(place, opts) {
  const rows = await querySocrata(DATASETS.leadServiceLine, {
    select: 'tbbl,address,material,record_ty,city_owned',
    where: `tbbl=${soqlString(place.bbl)}`,
    limit: 5,
  }, opts)
  const r = rows[0]
  if (!r) return null
  return {
    material: r.material || null,
    recordType: r.record_ty || null,
    cityOwned: r.city_owned || null,
    address: r.address ? titleCase(r.address) : null,
  }
}

async function fetchLanguage(cd, opts) {
  if (!cd) return null
  const rows = await querySocrata(DATASETS.lepLanguages, {
    select: 'language,lep_population_estimate,of_lep_population,community_district_name,acs_5_year_data_time_period',
    where: `borough_cd_code=${Number(cd)} AND lep_population_estimate > 0`,
    order: 'lep_population_estimate DESC',
    limit: 8,
  }, opts)
  if (!rows.length) return null
  return {
    district: rows[0].community_district_name || null,
    period: rows[0].acs_5_year_data_time_period || null,
    languages: rows.map((r) => ({
      language: r.language,
      estimate: numOrNull(r.lep_population_estimate),
      sharePct: numOrNull(r.of_lep_population),
    })),
  }
}

/**
 * place: resolved building (bbl, bin, maybe lat/lng).
 * Returns { grocery, farmers, parks, facilities, restaurants, trees,
 * rodent, shed, leadLine, language, radiusM, sources } with nulls for
 * honest gaps. PLUTO supplies coordinates/CD when GeoSearch did not.
 */
export async function fetchEssentials(place, opts) {
  let cd = null
  let lat = Number.isFinite(place.lat) ? place.lat : null
  let lng = Number.isFinite(place.lng) ? place.lng : null
  try {
    const rows = await querySocrata(DATASETS.pluto, {
      select: 'cd,latitude,longitude',
      where: `bbl=${Number(place.bbl)}`,
      limit: 1,
    }, opts)
    const r = rows[0]
    if (r) {
      cd = r.cd != null && Number(r.cd) > 0 ? String(Math.round(Number(r.cd))) : null
      if (lat == null) lat = numOrNull(r.latitude)
      if (lng == null) lng = numOrNull(r.longitude)
    }
  } catch {
    // PLUTO gap: point joins degrade to null, said in the UI.
  }
  const hasPoint = Number.isFinite(lat) && Number.isFinite(lng)
  const noPoint = () => Promise.resolve(null)
  const jobs = {
    grocery: hasPoint ? fetchGrocery(lat, lng, opts) : noPoint(),
    farmers: hasPoint ? fetchFarmers(lat, lng, opts) : noPoint(),
    parks: hasPoint ? fetchParks(lat, lng, opts) : noPoint(),
    facilities: hasPoint ? fetchFacilities(lat, lng, opts) : noPoint(),
    restaurants: hasPoint ? fetchRestaurants(lat, lng, opts) : noPoint(),
    trees: hasPoint ? fetchTrees(lat, lng, opts) : noPoint(),
    rodent: fetchRodent(place, lat, lng, opts),
    shed: fetchShed(place, lat, lng, opts),
    leadLine: fetchLeadLine(place, opts),
    language: fetchLanguage(cd, opts),
  }
  const keys = Object.keys(jobs)
  const settled = await Promise.allSettled(keys.map((k) => jobs[k]))
  const out = { radiusM: ESSENTIALS_RADIUS_M, cd, sources: {} }
  keys.forEach((key, i) => {
    const s = settled[i]
    out[key] = s.status === 'fulfilled' ? s.value : null
    out.sources[key] = s.status === 'fulfilled'
  })
  if (keys.every((k) => !out.sources[k])) throw new Error('Essentials sources unavailable')
  return out
}
