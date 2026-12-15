import { DATASETS, LOOKBACK_YEARS } from './config.js'
import { querySocrata, soqlString, yearsAgoIso } from './http.js'

// Heat season runs Oct 1 to May 31. The season a date belongs to is named by its start year:
// Oct-Dec belong to that year, Jan-May to the year before, Jun-Sep to no season.
export function heatSeasonStart(iso) {
  const y = Number(iso.slice(0, 4))
  const m = Number(iso.slice(5, 7))
  if (m >= 10) return y
  if (m <= 5) return y - 1
  return null
}

/**
 * 311 requests at this BBL over the lookback window, grouped by complaint type.
 * Returns { total, byType: [{ type, count, lastDate }] } sorted by count desc, plus
 * heat: { seasons: [{ startYear, count }] newest first (last 3 seasons), entireBuilding,
 * apartmentOnly, total, lastDate } from HEAT/HOT WATER descriptor + monthly grouping
 * (descriptor values verified live Dec 15, 2026: ENTIRE BUILDING / APARTMENT ONLY).
 * Heat is best-effort: a failure leaves it null instead of sinking the 311 source.
 */
export async function fetch311Complaints(place, opts) {
  const since = yearsAgoIso(LOOKBACK_YEARS.complaints311)
  const now = new Date()
  const currentSeason = heatSeasonStart(now.toISOString()) ?? now.getFullYear() - (now.getMonth() < 9 ? 1 : 0)
  const heatSince = `${currentSeason - 2}-10-01T00:00:00`
  const heatWhere = `bbl=${soqlString(place.bbl)} AND complaint_type=${soqlString('HEAT/HOT WATER')} AND created_date >= ${soqlString(heatSince)}`

  const heatQuery = Promise.all([
    querySocrata(DATASETS.serviceRequests311, {
      select: 'descriptor, count(*) AS n, max(created_date) AS last_date',
      where: heatWhere,
      group: 'descriptor',
    }, opts),
    querySocrata(DATASETS.serviceRequests311, {
      select: 'date_extract_y(created_date) AS y, date_extract_m(created_date) AS m, count(*) AS n',
      where: heatWhere,
      group: 'y, m',
      order: 'y, m',
      limit: 50,
    }, opts),
  ]).catch(() => null)

  const [rows, heatRows] = await Promise.all([
    querySocrata(DATASETS.serviceRequests311, {
      select: 'complaint_type, count(*) AS n, max(created_date) AS last_date',
      where: `bbl=${soqlString(place.bbl)} AND created_date > ${soqlString(since)}`,
      group: 'complaint_type',
      order: 'n DESC',
      limit: 50,
    }, opts),
    heatQuery,
  ])

  const byType = rows.map((r) => ({
    type: r.complaint_type || 'Other',
    count: Number(r.n),
    lastDate: r.last_date || null,
  }))

  let heat = null
  if (heatRows) {
    const [descriptorRows, monthRows] = heatRows
    const bySeason = new Map()
    for (const r of monthRows) {
      const start = heatSeasonStart(`${r.y}-${String(r.m).padStart(2, '0')}-01`)
      if (start != null) bySeason.set(start, (bySeason.get(start) || 0) + Number(r.n))
    }
    const seasons = [currentSeason, currentSeason - 1, currentSeason - 2].map((startYear) => ({
      startYear,
      count: bySeason.get(startYear) || 0,
    }))
    const desc = (name) => Number(descriptorRows.find((r) => r.descriptor === name)?.n || 0)
    heat = {
      seasons,
      entireBuilding: desc('ENTIRE BUILDING'),
      apartmentOnly: desc('APARTMENT ONLY'),
      total: seasons.reduce((sum, s) => sum + s.count, 0),
      lastDate: descriptorRows.map((r) => r.last_date).filter(Boolean).sort().pop() || null,
    }
  }

  return { total: byType.reduce((sum, t) => sum + t.count, 0), byType, heat }
}
