import { DATASETS } from './config.js'
import { preferBin, querySocrata, soqlString } from './http.js'

// City-escalated heat/root-cause lists, keyed by BBL with BIN when known.
// Schemas verified live Dec 15, 2026: both carry bbl, bin, current_status;
// heat sensors add program_start_date, underlying conditions add order_issue_date.
// Selected cohorts only: absence from these lists means little, presence means the
// city already escalated this building. The UI says so.
export async function fetchHealthHeat(place, opts) {
  const where = `bbl=${soqlString(place.bbl)}`
  const [sensors, underlying] = await Promise.all([
    querySocrata(DATASETS.heatSensors, {
      select: 'bin, bbl, current_status, program_start_date, total_units',
      where,
      limit: 20,
    }, opts),
    querySocrata(DATASETS.underlyingConditions, {
      select: 'bin, bbl, current_status, order_issue_date, total_units',
      where,
      order: 'order_issue_date DESC',
      limit: 20,
    }, opts),
  ])

  const sensorPick = preferBin(sensors, place.bin)
  const underlyingPick = preferBin(underlying, place.bin)
  const active = (rows) => rows.filter((r) => /active/i.test(r.current_status || ''))

  return {
    heatSensor: sensorPick.rows.length
      ? {
          scope: sensorPick.scope,
          active: active(sensorPick.rows).length > 0,
          status: sensorPick.rows[0].current_status || null,
          since: sensorPick.rows.map((r) => r.program_start_date).filter(Boolean).sort()[0] || null,
        }
      : null,
    underlying: underlyingPick.rows.length
      ? {
          scope: underlyingPick.scope,
          active: active(underlyingPick.rows).length > 0,
          status: underlyingPick.rows[0].current_status || null,
          latestOrder: underlyingPick.rows[0].order_issue_date || null,
          orders: underlyingPick.rows.length,
        }
      : null,
  }
}
