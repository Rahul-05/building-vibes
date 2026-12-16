import { DATASETS, LOOKBACK_YEARS } from './config.js'
import { preferBin, querySocrata, soqlString, yearsAgoIso } from './http.js'

// Chunk 8b next tier. Schemas verified live against the Socrata API Dec 15, 2026:
// - DOB NOW permits (rbx6-tga4): bin + numeric bbl, work_type in words, issued_date /
//   approved_date / expired_date as timestamps, permit_status ("Permit Issued",
//   "Signed-off", ...), job_description. NO tenant protection plan field, and no
//   TPP dataset exists in the catalog: the UI must say the plan itself is not in
//   open data instead of inventing a flag.
// - BIS permit issuance (ipu4-2q9a): bin__ + numeric bbl, job_type / work_type as
//   codes, filing/issuance/expiration dates as MM/DD/YYYY text. No TPP field either.
// - Tax Lien Sale Lists (9rz4-mjek): numeric borough/block/lot, month + cycle
//   ("Final Sale" etc.), water_debt_only. Latest month in the file at verification
//   was Jun 2025, so presence is a stale pattern, never a current debt claim.
// - ECB violations (6bgk-3dad): bin, boro/block/lot (padded text), status ACTIVE or
//   RESOLVE, severity "CLASS - 1/2", balance_due, issue_date as YYYYMMDD text.
// - Speculation Watch List (adax-9mit): numeric bbl + bin, deed_date, price,
//   cap_rate vs borough_cap_rate. A small selected list (under a thousand rows
//   citywide at verification): absence means almost nothing, presence is context.

const parseUsDate = (s) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s || '')
  return m ? `${m[3]}-${m[1]}-${m[2]}` : null
}
const parseCompactDate = (s) => {
  const m = /^(\d{4})(\d{2})(\d{2})$/.exec(s || '')
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null
}
const day = (iso) => (iso ? String(iso).slice(0, 10) : null)

// BIS work type codes that show up on residential buildings, in plain words.
// Anything unlisted keeps its code, labeled as a code in the UI copy.
const BIS_WORK = {
  OT: 'Other work', PL: 'Plumbing', MH: 'Mechanical / HVAC', EL: 'Electrical',
  FA: 'Fire alarm', FP: 'Fire suppression', SD: 'Standpipe', SP: 'Sprinkler',
  BL: 'Boiler', EQ: 'Construction equipment', FN: 'Fence', SH: 'Sidewalk shed',
  SF: 'Scaffold', DM: 'Demolition', NB: 'New building', AL: 'Alteration',
  CC: 'Curb cut', MS: 'Miscellaneous', PA: 'Place of assembly',
}
const BIS_JOB = {
  A1: 'Major alteration (A1)', A2: 'Alteration (A2)', A3: 'Minor alteration (A3)',
  NB: 'New building', DM: 'Demolition', SG: 'Sign',
}

/**
 * Recent construction permits from both DOB systems, merged into one timeline.
 * Keyed by BIN when we have one (building scope), else by BBL (lot scope, said
 * out loud in the UI). Each system is best effort: one failing leaves the other.
 * Returns { items, active, scope, sources: { dobNow, bis } } newest first, or
 * null when we have neither BIN nor BBL. Item: { id, system, work, detail,
 * status, issued, expires, floor }.
 */
export async function fetchConstruction(place, opts) {
  if (!place.bin && !place.bbl) return null
  const since = yearsAgoIso(LOOKBACK_YEARS.permits)
  const cutoff = since.slice(0, 10)
  const scope = place.bin ? 'building' : 'lot'

  const nowQuery = querySocrata(DATASETS.dobNowPermits, {
    select: 'job_filing_number, work_type, permit_status, issued_date, approved_date, expired_date, job_description, work_on_floor',
    where: place.bin
      ? `bin=${soqlString(place.bin)} AND (issued_date > ${soqlString(since)} OR approved_date > ${soqlString(since)})`
      : `bbl=${Number(place.bbl)} AND (issued_date > ${soqlString(since)} OR approved_date > ${soqlString(since)})`,
    order: 'issued_date DESC',
    limit: 80,
  }, opts).catch(() => null)

  // BIS dates are MM/DD/YYYY text and an unfiltered BIN scan took 24s live;
  // a year suffix filter on issuance_date brought the same query under a second.
  const years = []
  for (let y = Number(cutoff.slice(0, 4)); y <= new Date().getFullYear(); y++) years.push(`issuance_date like '%/${y}'`)
  const bisWhere = `${place.bin ? `bin__=${soqlString(place.bin)}` : `bbl=${Number(place.bbl)}`} AND (${years.join(' OR ')})`
  const bisQuery = querySocrata(DATASETS.dobBisPermits, {
    select: 'job__, job_type, work_type, permit_status, filing_date, issuance_date, expiration_date',
    where: bisWhere,
    limit: 200,
  }, opts).catch(() => null)

  const [nowRows, bisRows] = await Promise.all([nowQuery, bisQuery])
  if (!nowRows && !bisRows) throw new Error('Permit sources unavailable')

  const today = new Date().toISOString().slice(0, 10)
  const items = []
  for (const r of nowRows || []) {
    const issued = day(r.issued_date) || day(r.approved_date)
    if (!issued || issued < cutoff) continue
    const expires = day(r.expired_date)
    items.push({
      id: `now-${r.job_filing_number}-${issued}`,
      system: 'dobNow',
      work: r.work_type || 'Permitted work',
      detail: (r.job_description || '').trim() || null,
      status: r.permit_status || null,
      issued,
      expires,
      floor: r.work_on_floor || null,
      active: !!expires && expires >= today && !/signed|complete|withdraw/i.test(r.permit_status || ''),
    })
  }
  for (const r of bisRows || []) {
    const issued = parseUsDate(r.issuance_date) || parseUsDate(r.filing_date)
    if (!issued || issued < cutoff) continue
    const expires = parseUsDate(r.expiration_date)
    items.push({
      id: `bis-${r.job__}-${issued}`,
      system: 'bis',
      work: BIS_WORK[r.work_type] || BIS_JOB[r.job_type] || `Permitted work (${r.work_type || r.job_type || 'code unknown'})`,
      detail: BIS_JOB[r.job_type] && BIS_WORK[r.work_type] ? BIS_JOB[r.job_type] : null,
      status: r.permit_status || null,
      issued,
      expires,
      floor: null,
      active: !!expires && expires >= today && /issued/i.test(r.permit_status || ''),
    })
  }
  items.sort((a, b) => b.issued.localeCompare(a.issued))
  return {
    items,
    total: items.length,
    active: items.filter((i) => i.active).length,
    scope,
    sources: { dobNow: !!nowRows, bis: !!bisRows },
    // Honest TPP state: neither permit dataset carries a tenant protection plan
    // field (verified Dec 15, 2026), so there is no flag to read. The UI explains
    // where the plan lives instead of guessing.
    tppInOpenData: false,
  }
}

// Dataset level as of dates, fetched once per session and shared. These are the
// staleness labels: a tax lien list whose newest month is a year old must read
// that way next to the flag, not as today's debt.
let asOfPromise = null
function fetchAsOf(opts) {
  if (!asOfPromise) {
    asOfPromise = Promise.all([
      querySocrata(DATASETS.taxLienSale, { select: 'max(month) AS m' }, opts).catch(() => null),
      querySocrata(DATASETS.speculationWatch, { select: 'max(deed_date) AS m, count(*) AS n' }, opts).catch(() => null),
      querySocrata(DATASETS.ecbViolations, { select: 'max(issue_date) AS m' }, opts).catch(() => null),
    ]).then(([lien, spec, ecb]) => ({
      taxLien: day(lien?.[0]?.m),
      speculation: day(spec?.[0]?.m),
      speculationCitywide: spec?.[0]?.n != null ? Number(spec[0].n) : null,
      ecb: parseCompactDate(ecb?.[0]?.m),
    }))
  }
  return asOfPromise
}

/**
 * Distress pattern flags, each with its dataset as of date and a denominator.
 * Every list is best effort on its own; the block only fails if all three do.
 * Returns { taxLien, ecb, speculation, asOf } where each flag is null when the
 * building is not on that list (absence copy differs per list in the UI).
 */
export async function fetchDistress(place, opts) {
  const lienQuery = querySocrata(DATASETS.taxLienSale, {
    select: 'month, cycle, water_debt_only',
    where: `borough=${Number(place.boroId)} AND block=${Number(place.block)} AND lot=${Number(place.lot)}`,
    order: 'month DESC',
    limit: 60,
  }, opts).catch(() => null)

  // ECB is keyed by BIN; fall back to padded boro/block/lot when there is no BIN.
  const ecbWhere = place.bin
    ? `bin=${soqlString(place.bin)}`
    : `boro=${soqlString(place.boroId)} AND block=${soqlString(String(place.block).padStart(5, '0'))} AND lot=${soqlString(String(place.lot).padStart(4, '0'))}`
  const ecbQuery = querySocrata(DATASETS.ecbViolations, {
    select: 'ecb_violation_number, ecb_violation_status, issue_date, severity, balance_due, violation_description',
    where: ecbWhere,
    order: 'issue_date DESC',
    limit: 100,
  }, opts).catch(() => null)

  // ECB totals server side, so a building past the row cap still gets a true
  // denominator and balance. Best effort: row counts stand in if it fails.
  const ecbAggQuery = Promise.all([
    querySocrata(DATASETS.ecbViolations, { select: 'count(*) AS n', where: ecbWhere }, opts),
    querySocrata(DATASETS.ecbViolations, {
      select: 'count(*) AS n, sum(balance_due) AS balance',
      where: `${ecbWhere} AND ecb_violation_status=${soqlString('ACTIVE')}`,
    }, opts),
  ]).catch(() => null)

  const specQuery = querySocrata(DATASETS.speculationWatch, {
    select: 'bin, deed_date, price, cap_rate, borough_cap_rate, grantee',
    where: `bbl=${Number(place.bbl)}`,
    order: 'deed_date DESC',
    limit: 20,
  }, opts).catch(() => null)

  const [lienRows, ecbRows, ecbAgg, specRows, asOf] = await Promise.all([lienQuery, ecbQuery, ecbAggQuery, specQuery, fetchAsOf(opts)])
  if (!lienRows && !ecbRows && !specRows) throw new Error('Distress sources unavailable')

  let taxLien = null
  if (lienRows?.length) {
    const months = [...new Set(lienRows.map((r) => day(r.month)).filter(Boolean))].sort()
    taxLien = {
      listings: lienRows.length,
      cycles: months.length,
      latestMonth: months[months.length - 1] || null,
      earliestMonth: months[0] || null,
      latestCycle: lienRows[0].cycle || null,
      waterDebtOnly: lienRows[0].water_debt_only === 'Y',
    }
  }

  let ecb = null
  if (ecbRows?.length) {
    const active = ecbRows.filter((r) => /active/i.test(r.ecb_violation_status || ''))
    ecb = {
      total: ecbAgg ? Number(ecbAgg[0]?.[0]?.n || ecbRows.length) : ecbRows.length,
      active: ecbAgg ? Number(ecbAgg[1]?.[0]?.n || 0) : active.length,
      balanceDue: ecbAgg
        ? Number(ecbAgg[1]?.[0]?.balance || 0)
        : active.reduce((sum, r) => sum + (Number(r.balance_due) || 0), 0),
      latest: parseCompactDate(ecbRows[0].issue_date),
      scope: place.bin ? 'building' : 'lot',
      items: ecbRows.slice(0, 6).map((r) => ({
        id: r.ecb_violation_number,
        date: parseCompactDate(r.issue_date),
        severity: (r.severity || '').replace(/\s+/g, ' ').trim() || null,
        active: /active/i.test(r.ecb_violation_status || ''),
        balance: Number(r.balance_due) || 0,
        description: (r.violation_description || '').trim() || null,
      })),
    }
  }

  let speculation = null
  if (specRows?.length) {
    const pick = preferBin(specRows, place.bin)
    const r = pick.rows[0]
    speculation = {
      scope: pick.scope,
      deedDate: day(r.deed_date),
      price: Number(r.price) || null,
      capRate: r.cap_rate != null ? Number(r.cap_rate) : null,
      boroughCapRate: r.borough_cap_rate != null ? Number(r.borough_cap_rate) : null,
      listings: specRows.length,
    }
  }

  return {
    taxLien,
    ecb,
    speculation,
    asOf,
    sources: { taxLien: !!lienRows, ecb: !!ecbRows, speculation: !!specRows },
    present: [taxLien, ecb, speculation].filter(Boolean).length,
  }
}
