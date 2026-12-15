import { DATASETS } from './config.js'
import { querySocrata } from './http.js'

const num = (v) => (v === undefined || v === null || v === '' ? null : Number(v))

/**
 * Building facts for this tax lot from PLUTO: apartment count, year built, building class.
 * PLUTO is one row per tax lot, keyed by a numeric `bbl`. Counts cover the whole lot, the
 * same scope as the HPD violation and 311 counts they're divided into.
 * Returns { unitsRes, unitsTotal, yearBuilt, buildingClass, buildings, version }, or null when
 * PLUTO has no row for the lot. Zero values (unknown or none) come back as null.
 */
export async function fetchBuildingFacts(place, opts) {
  const rows = await querySocrata(DATASETS.pluto, {
    select: 'unitsres, unitstotal, yearbuilt, bldgclass, numbldgs, version',
    where: `bbl=${Number(place.bbl)}`,
    limit: 1,
  }, opts)
  const r = rows[0]
  if (!r) return null
  const positive = (v) => (num(v) > 0 ? num(v) : null)
  return {
    unitsRes: positive(r.unitsres),
    unitsTotal: positive(r.unitstotal),
    yearBuilt: positive(r.yearbuilt),
    buildingClass: r.bldgclass || null,
    buildings: positive(r.numbldgs),
    version: r.version || null,
  }
}

// PLUTO borough codes → names, for rebuilding a place from a shared link's BBL.
const BOROUGH_NAMES = { MN: 'Manhattan', BX: 'Bronx', BK: 'Brooklyn', QN: 'Queens', SI: 'Staten Island' }
const BOROUGH_IDS = { MN: '1', BX: '2', BK: '3', QN: '4', SI: '5' }

/**
 * Rebuild a place (same shape featureToPlace returns) from a BBL, for
 * refresh/deep-link restore. Address fields verified against PLUTO
 * 2026-12-15: address, zipcode, borough (code), block, lot.
 * Returns null when PLUTO has no row for the lot.
 */
export async function fetchPlaceByBbl(bbl, bin, opts) {
  const s = String(bbl || '')
  if (!/^\d{10}$/.test(s)) return null
  const rows = await querySocrata(DATASETS.pluto, {
    select: 'address, zipcode, borough, block, lot',
    where: `bbl=${Number(s)}`,
    limit: 1,
  }, opts)
  const r = rows[0]
  if (!r?.address) return null
  const borough = BOROUGH_NAMES[r.borough] || null
  const cleanBin = /^\d{7}$/.test(bin || '') && !/^\d000000$/.test(bin) ? bin : null
  return {
    label: [r.address, borough, r.zipcode ? `NY ${r.zipcode}` : 'NY'].filter(Boolean).join(', '),
    name: r.address,
    borough,
    bbl: s,
    boroId: BOROUGH_IDS[r.borough] || s.slice(0, 1),
    block: String(Number(r.block)),
    lot: String(Number(r.lot)),
    bin: cleanBin,
  }
}
