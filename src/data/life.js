import { DATASETS, LOOKBACK_YEARS } from './config.js'
import { querySocrata, soqlString, yearsAgoIso } from './http.js'

// Chunk D1 life layer: sleep + climate + energy context for one building.
// Every join verified live Dec 15, 2026:
// - LL84 (5zyy-y8am): exact match on nyc_borough_block_and_lot = BBL or
//   nyc_building_identification = BIN (both ~0.3-0.6s). A contains-scan for
//   multi-lot rows ("1021380040;1021380030;...") took 12s live, so it is
//   NOT run per building: a miss reads "no row matched this lot/building",
//   never "not covered". Coverage is buildings over 25,000 sq ft, annual,
//   report years 2023-2025 at verification; EUI is whole-building.
// - Heat Vulnerability Index (4mhf-duep): one row per ZCTA, hvi 1-5.
//   Joined by the PLUTO zipcode. Dataset updated Sep 2024.
// - Flood Vulnerability Index (mrjc-v9pm): census-tract polygons, point
//   intersects query (~0.25s). fshri is the composite; ss_*/tid_* are
//   storm-surge / tidal bands for current/2050s/2080s and are often blank
//   inland — blank means the coastal model does not score the tract, not
//   that rain flooding is impossible. Updated Mar 2024.
// - NYCCAS air (c3uy-2p5r): annual means by community district;
//   geo_join_id equals PLUTO's cd (verified: Sedgwick cd 205 = Fordham and
//   University Heights CD5). Latest period 2024 at verification. Modeled
//   annual averages, never live AQI.
// - 311 noise at this BBL (erm2-nwe9): complaint_type like %NOISE%, grouped
//   by type and by hour, 2-year window. Complaints are reports, not
//   decibels; reporting habits differ by block. The UI says so.
// - Nearby active DOB NOW permits (rbx6-tga4): latitude/longitude box of
//   about 250 m, expired_date in the future (~0.4s). Permit counts include
//   sidewalk sheds; deduped by building + work type in the UI summary.
//
// Each sub-source is best effort: a failure leaves that card with an honest
// gap instead of sinking the record. Only a total failure throws.

const numOrNull = (v) => {
  const n = Number(v)
  return v != null && v !== '' && Number.isFinite(n) ? n : null
}

async function fetchEnergy(place, opts) {
  const where = place.bin
    ? `nyc_borough_block_and_lot=${soqlString(place.bbl)} OR nyc_building_identification=${soqlString(place.bin)}`
    : `nyc_borough_block_and_lot=${soqlString(place.bbl)}`
  const rows = await querySocrata(DATASETS.ll84, {
    select:
      'report_year, nyc_borough_block_and_lot, nyc_building_identification, address_1, ' +
      'primary_property_type, site_eui_kbtu_ft, weather_normalized_site_eui, ' +
      'national_median_site_eui, energy_star_score, property_gfa_self_reported',
    where,
    order: 'report_year DESC',
    limit: 12,
  }, opts)
  if (!rows.length) return null
  // Latest report year that carries a numeric EUI wins; otherwise the
  // latest row, with EUI null (filed but not usable — said out loud).
  const parsed = rows.map((r) => ({
    reportYear: numOrNull(r.report_year),
    eui: numOrNull(r.site_eui_kbtu_ft),
    weatherEui: numOrNull(r.weather_normalized_site_eui),
    nationalMedianEui: numOrNull(r.national_median_site_eui),
    energyStar: numOrNull(r.energy_star_score),
    propertyType: r.primary_property_type || null,
    grossSqFt: numOrNull(r.property_gfa_self_reported),
    matchedBy: String(r.nyc_borough_block_and_lot) === place.bbl ? 'lot' : 'building',
  }))
  return parsed.find((r) => r.eui != null) || parsed[0]
}

async function fetchHeat(zip, opts) {
  if (!zip) return null
  const rows = await querySocrata(DATASETS.heatVulnerability, {
    select: 'zcta20, hvi',
    where: `zcta20=${soqlString(zip)}`,
    limit: 1,
  }, opts)
  const hvi = numOrNull(rows[0]?.hvi)
  return hvi == null ? null : { hvi, zip }
}

async function fetchFlood(lat, lng, opts) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  const rows = await querySocrata(DATASETS.floodVulnerability, {
    select: 'geoid, fshri, ss_cur, ss_50s, ss_80s, tid_20s, tid_50s, tid_80s',
    where: `intersects(the_geom, 'POINT(${lng} ${lat})')`,
    limit: 1,
  }, opts)
  const r = rows[0]
  if (!r) return null
  return {
    tract: r.geoid || null,
    composite: numOrNull(r.fshri),
    surgeNow: numOrNull(r.ss_cur),
    surge2050s: numOrNull(r.ss_50s),
    surge2080s: numOrNull(r.ss_80s),
    tidal2020s: numOrNull(r.tid_20s),
    tidal2050s: numOrNull(r.tid_50s),
    tidal2080s: numOrNull(r.tid_80s),
  }
}

async function fetchAir(cd, opts) {
  if (!cd) return null
  const select = 'name, geo_join_id, geo_place_name, time_period, data_value, measure_info'
  const [districtRows, cityRows] = await Promise.all([
    querySocrata(DATASETS.airQuality, {
      select,
      where: `geo_type_name='CD' AND geo_join_id=${soqlString(cd)} AND measure='Annual mean'`,
      order: 'time_period DESC',
      limit: 12,
    }, opts),
    querySocrata(DATASETS.airQuality, {
      select,
      where: `geo_type_name='Citywide' AND measure='Annual mean'`,
      order: 'time_period DESC',
      limit: 12,
    }, opts).catch(() => []),
  ])
  if (!districtRows.length) return null
  const latestPeriod = districtRows[0].time_period
  const pick = (rows, name) => {
    const r = rows.find((x) => x.time_period === latestPeriod && x.name === name)
    return r ? numOrNull(r.data_value) : null
  }
  return {
    period: latestPeriod,
    placeName: districtRows[0].geo_place_name || null,
    pm25: pick(districtRows, 'Fine particles (PM 2.5)'),
    no2: pick(districtRows, 'Nitrogen dioxide (NO2)'),
    cityPm25: pick(cityRows, 'Fine particles (PM 2.5)'),
    cityNo2: pick(cityRows, 'Nitrogen dioxide (NO2)'),
  }
}

async function fetchNoise(place, opts) {
  const since = yearsAgoIso(LOOKBACK_YEARS.complaints311)
  const where =
    `bbl=${soqlString(place.bbl)} AND upper(complaint_type) like '%NOISE%' ` +
    `AND created_date > ${soqlString(since)}`
  const [typeRows, hourRows] = await Promise.all([
    querySocrata(DATASETS.serviceRequests311, {
      select: 'complaint_type, descriptor, count(*) AS n, max(created_date) AS last_date',
      where,
      group: 'complaint_type, descriptor',
      order: 'n DESC',
      limit: 12,
    }, opts),
    querySocrata(DATASETS.serviceRequests311, {
      select: 'date_extract_hh(created_date) AS h, count(*) AS n',
      where,
      group: 'h',
      order: 'h',
      limit: 30,
    }, opts),
  ])
  const byType = typeRows.map((r) => ({
    type: r.complaint_type || 'Noise',
    descriptor: r.descriptor || null,
    count: Number(r.n) || 0,
    lastDate: r.last_date || null,
  }))
  const byHour = Array.from({ length: 24 }, () => 0)
  for (const r of hourRows) {
    const h = Number(r.h)
    if (h >= 0 && h < 24) byHour[h] = Number(r.n) || 0
  }
  const total = byType.reduce((s, t) => s + t.count, 0)
  const night = byHour.reduce((s, n, h) => s + (h >= 22 || h < 6 ? n : 0), 0)
  return {
    total,
    byType,
    byHour,
    night,
    nightShare: total ? night / total : null,
    years: LOOKBACK_YEARS.complaints311,
    lastDate: byType.map((t) => t.lastDate).filter(Boolean).sort().pop() || null,
  }
}

async function fetchNearbyPermits(place, lat, lng, opts) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  const dLat = 250 / 111320
  const dLng = 250 / (111320 * Math.cos((lat * Math.PI) / 180))
  const today = new Date().toISOString().slice(0, 10)
  const rows = await querySocrata(DATASETS.dobNowPermits, {
    select: 'bin, bbl, work_type, permit_status, issued_date, expired_date, latitude, longitude',
    where:
      `latitude between ${lat - dLat} and ${lat + dLat} ` +
      `AND longitude between ${lng - dLng} and ${lng + dLng} ` +
      `AND expired_date > ${soqlString(`${today}T00:00:00`)}`,
    order: 'issued_date DESC',
    limit: 80,
  }, opts)
  const seen = new Set()
  const items = []
  for (const r of rows) {
    if (/signed|complete|withdraw/i.test(r.permit_status || '')) continue
    const key = `${r.bin}|${r.work_type}`
    if (seen.has(key)) continue
    seen.add(key)
    items.push({
      bin: r.bin || null,
      work: r.work_type || 'Permitted work',
      ownBuilding: Boolean(place.bin && String(r.bin) === String(place.bin)),
      expires: r.expired_date ? String(r.expired_date).slice(0, 10) : null,
    })
  }
  const nearby = items.filter((i) => !i.ownBuilding)
  return {
    activeNearby: nearby.length,
    buildingsNearby: new Set(nearby.map((i) => i.bin).filter(Boolean)).size,
    ownActive: items.filter((i) => i.ownBuilding).length,
    workTypes: [...new Set(nearby.map((i) => i.work))].slice(0, 4),
    radiusM: 250,
  }
}

/**
 * place: resolved building (bbl, bin, maybe lat/lng).
 * Returns { energy, heat, flood, air, noise, nearbyPermits, zip, cd,
 * sources } with nulls for honest gaps. PLUTO supplies zip/cd/coordinates
 * when GeoSearch did not; that lookup failing still leaves noise + energy.
 */
export async function fetchLife(place, opts) {
  let zip = null
  let cd = null
  let lat = Number.isFinite(place.lat) ? place.lat : null
  let lng = Number.isFinite(place.lng) ? place.lng : null
  try {
    const rows = await querySocrata(DATASETS.pluto, {
      select: 'zipcode, cd, latitude, longitude',
      where: `bbl=${Number(place.bbl)}`,
      limit: 1,
    }, opts)
    const r = rows[0]
    if (r) {
      zip = r.zipcode ? String(r.zipcode).slice(0, 5) : null
      cd = r.cd != null && Number(r.cd) > 0 ? String(Math.round(Number(r.cd))) : null
      if (lat == null) lat = numOrNull(r.latitude)
      if (lng == null) lng = numOrNull(r.longitude)
    }
  } catch {
    // PLUTO gap: zip/CD/point joins below degrade to null, said in the UI.
  }

  const jobs = {
    energy: fetchEnergy(place, opts),
    heat: fetchHeat(zip, opts),
    flood: fetchFlood(lat, lng, opts),
    air: fetchAir(cd, opts),
    noise: fetchNoise(place, opts),
    nearbyPermits: fetchNearbyPermits(place, lat, lng, opts),
  }
  const keys = Object.keys(jobs)
  const settled = await Promise.allSettled(keys.map((k) => jobs[k]))
  const out = { zip, cd, sources: {} }
  keys.forEach((key, i) => {
    const s = settled[i]
    out[key] = s.status === 'fulfilled' ? s.value : null
    out.sources[key] = s.status === 'fulfilled'
  })
  if (keys.every((k) => !out.sources[k])) throw new Error('Life-layer sources unavailable')
  return out
}
