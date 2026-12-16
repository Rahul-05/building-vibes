import { DATASETS } from './config.js'
import { querySocrata, soqlString } from './http.js'

// Chunk D3 Building Future. Every join verified live Dec 15, 2026:
// - ACRIS Legals (8h5j-fqxa, borough/block/lot -> document_id) then Master
//   (bnx9-e6tj, doc_type/document_date/document_amt) then Parties
//   (636b-3b5g, party_type/name) for the newest deed and mortgage. Demo lot
//   1520 Sedgwick: 74 documents, newest a Jun 2025 mortgage package
//   (MTGE $9,789,570.15 + AL&R + AGMTs, parties read back correctly).
//   Doc-type meanings from DOF's own Document Control Codes (7isb-wh4c):
//   MTGE/M&CON mortgage, SAT/PSAT satisfaction, ASST assignment of mortgage,
//   AL&R assignment of leases and rents, TLS tax lien sale certificate,
//   JUDG judgment, FL federal (IRS) lien, LOCC lien of common charges.
//   Lis pendens is NOT in ACRIS: it is filed with the County Clerk /
//   NYSCEF, so there is no honest bulk join and the UI says where it lives
//   instead of implying a check happened. ACRIS also does not cover
//   Staten Island (Richmond County Clerk keeps those records).
//   document_amt on a mortgage is the principal at recording, never the
//   current balance, and one document can cover several lots.
// - DOF Property Abatement Detail (rgyu-ii48): parid is the 10-digit BBL.
//   tccode values citywide are CONDO/J51/SOLAR/COOP/ICAP/BBP/MCI/421G/... —
//   there is no 421A abatement code; 421-a is an exemption (below). Rows
//   repeat per quarterly extract, so the latest extract per tax year wins.
//   J51/421G rows carry yrbegdt/yrenddt (benefit window); MCI rows are the
//   tax-abatement side of major capital improvements.
// - DOF Property Exemption Detail (muvi-b6kx): parid is the BBL;
//   nys_exmp_code 48806 is 421A (verified against DOF assessment rolls,
//   which print "48806 | 421A"). benftstart + no_years gives the benefit
//   window; the phase-out schedule and percent fields are not reliable in
//   this file (percent_1 reads 0 on live 421-a rows), so expiry is labeled
//   as start-plus-years from the file, nothing finer.
// - Condo buildings: benefits and deeds often sit on unit lots, not the
//   building lot, so a miss reads "no row for this lot", never "no
//   benefit". Same honesty rule as the LL84 miss in life.js.
// - LL84 (5zyy-y8am) GHG: total_location_based_ghg is metric tons CO2e,
//   property_gfa_self_reported is sq ft. The LL97 estimate math lives in
//   src/lib/future.js with its sources; this file only fetches inputs.

const DEED_TYPES = ['DEED', 'DEEDO', 'DEED, RC', 'DEEDP']
const MORTGAGE_TYPES = ['MTGE', 'M&CON']
const WATCH_TYPES = [
  ...DEED_TYPES, ...MORTGAGE_TYPES,
  'SAT', 'PSAT', 'ASST', 'AGMT', 'AL&R', 'TLS', 'JUDG', 'FL', 'LOCC',
]
const BATCH = 120
const day = (iso) => (iso ? String(iso).slice(0, 10) : null)
const num = (v) => {
  const n = Number(v)
  return v != null && v !== '' && Number.isFinite(n) ? n : null
}

async function fetchAcris(place, opts) {
  if (String(place.boroId) === '5') return { covered: false, docs: [], totalDocs: 0 }
  const legals = await querySocrata(DATASETS.acrisLegals, {
    select: 'document_id',
    where: `borough=${Number(place.boroId)} AND block=${Number(place.block)} AND lot=${Number(place.lot)}`,
    limit: 2000,
  }, opts)
  const ids = [...new Set(legals.map((l) => l.document_id).filter(Boolean))]
  if (!ids.length) return { covered: true, docs: [], totalDocs: 0, truncated: false }
  const types = WATCH_TYPES.map(soqlString).join(',')
  const batches = []
  for (let i = 0; i < ids.length; i += BATCH) batches.push(ids.slice(i, i + BATCH))
  const rows = (await Promise.all(batches.map((batch) => querySocrata(DATASETS.acrisMaster, {
    select: 'document_id, doc_type, document_date, recorded_datetime, document_amt',
    where: `document_id in(${batch.map(soqlString).join(',')}) AND doc_type in(${types})`,
    limit: 500,
  }, opts)))).flat()
  const docs = rows
    .map((r) => ({
      id: r.document_id,
      type: r.doc_type,
      date: day(r.document_date) || day(r.recorded_datetime),
      recorded: day(r.recorded_datetime),
      amount: num(r.document_amt) || 0,
    }))
    .filter((d) => d.date)
    .sort((a, b) => b.date.localeCompare(a.date))

  // Parties for the newest deed and newest mortgage only: two document ids,
  // one query. Names are public record; addresses are not fetched.
  const newest = (list) => docs.find((d) => list.includes(d.type))
  const partyDocs = [newest(DEED_TYPES), newest(MORTGAGE_TYPES)].filter(Boolean)
  const parties = {}
  if (partyDocs.length) {
    const partyRows = await querySocrata(DATASETS.acrisParties, {
      select: 'document_id, party_type, name',
      where: `document_id in(${partyDocs.map((d) => soqlString(d.id)).join(',')})`,
      limit: 50,
    }, opts).catch(() => [])
    for (const r of partyRows) {
      if (!r.name) continue
      parties[r.document_id] = parties[r.document_id] || { party1: [], party2: [] }
      const side = String(r.party_type) === '2' ? 'party2' : 'party1'
      if (!parties[r.document_id][side].includes(r.name)) parties[r.document_id][side].push(r.name)
    }
  }
  for (const d of partyDocs) d.parties = parties[d.id] || null

  // A priced deed/mortgage can cover several lots; count them so the amount
  // is never read as this building alone.
  const priced = partyDocs.filter((d) => d.amount > 0)
  if (priced.length) {
    const lots = await querySocrata(DATASETS.acrisLegals, {
      select: 'document_id, borough, block, lot',
      where: `document_id in(${priced.map((d) => soqlString(d.id)).join(',')})`,
      limit: 2000,
    }, opts).catch(() => [])
    for (const d of priced) {
      d.lots = new Set(lots.filter((l) => l.document_id === d.id).map((l) => `${l.borough}-${l.block}-${l.lot}`)).size || 1
    }
  }
  return { covered: true, docs, totalDocs: ids.length, truncated: ids.length >= 2000 }
}

async function fetchAbatements(place, opts) {
  const rows = await querySocrata(DATASETS.abatement, {
    select: 'taxyr, tccode, tcsubcode, appstat, yrbegdt, yrenddt, appliedabt, mcicost, extractdt',
    where: `parid=${soqlString(place.bbl)} AND tccode in('J51','421G','MCI')`,
    order: 'taxyr DESC, extractdt DESC',
    limit: 60,
  }, opts)
  // Latest tax year, latest extract inside it, one row per benefit code.
  const byCode = new Map()
  for (const r of rows) {
    const prev = byCode.get(r.tccode)
    if (!prev || r.taxyr > prev.taxyr || (r.taxyr === prev.taxyr && (r.extractdt || '') > (prev.extractdt || ''))) {
      byCode.set(r.tccode, r)
    }
  }
  return [...byCode.values()].map((r) => ({
    code: r.tccode,
    taxYear: r.taxyr || null,
    begins: day(r.yrbegdt),
    ends: day(r.yrenddt),
    applied: num(r.appliedabt),
    mciCost: num(r.mcicost),
    asOf: day(r.extractdt),
  }))
}

async function fetchExemption421a(place, opts) {
  const rows = await querySocrata(DATASETS.exemption, {
    select: 'year, exmp_code, benftstart, no_years, curexmptot, extractdt',
    where: `parid=${soqlString(place.bbl)} AND nys_exmp_code='48806'`,
    order: 'year DESC',
    limit: 10,
  }, opts)
  const r = rows[0]
  if (!r) return null
  const start = num(String(r.benftstart || '').replace('+', ''))
  const years = num(r.no_years)
  return {
    taxYear: r.year || null,
    benefitStart: start && start > 1900 ? start : null,
    benefitYears: years && years > 0 ? years : null,
    // Start plus years is all this file supports; the phase-out steps live
    // in the DOF benefit schedule, not here.
    endsYear: start && years ? start + years : null,
    exemptValue: num(r.curexmptot),
    asOf: r.extractdt ? `${String(r.extractdt).slice(0, 4)}-${String(r.extractdt).slice(4, 6)}-${String(r.extractdt).slice(6, 8)}` : null,
  }
}

async function fetchGhg(place, opts) {
  const where = place.bin
    ? `nyc_borough_block_and_lot=${soqlString(place.bbl)} OR nyc_building_identification=${soqlString(place.bin)}`
    : `nyc_borough_block_and_lot=${soqlString(place.bbl)}`
  const rows = await querySocrata(DATASETS.ll84, {
    select: 'report_year, primary_property_type, property_gfa_self_reported, total_location_based_ghg, energy_star_score',
    where,
    order: 'report_year DESC',
    limit: 8,
  }, opts)
  const parsed = rows.map((r) => ({
    reportYear: num(r.report_year),
    propertyType: r.primary_property_type || null,
    grossSqFt: num(r.property_gfa_self_reported),
    ghgTons: num(r.total_location_based_ghg),
    energyStar: num(r.energy_star_score),
  }))
  return parsed.find((r) => r.ghgTons != null && r.grossSqFt) || parsed[0] || null
}

/**
 * Building Future inputs. Each sub-source is best effort; only a total
 * failure throws, matching the life/essentials layers.
 * Returns { acris, abatements, exemption421a, ghg, sources }.
 */
export async function fetchFuture(place, opts) {
  const jobs = {
    acris: fetchAcris(place, opts),
    abatements: fetchAbatements(place, opts),
    exemption421a: fetchExemption421a(place, opts),
    ghg: fetchGhg(place, opts),
  }
  const keys = Object.keys(jobs)
  const settled = await Promise.allSettled(keys.map((k) => jobs[k]))
  const out = { sources: {} }
  keys.forEach((key, i) => {
    const s = settled[i]
    out[key] = s.status === 'fulfilled' ? s.value : null
    out.sources[key] = s.status === 'fulfilled'
  })
  if (keys.every((k) => !out.sources[k])) throw new Error('Building Future sources unavailable')
  return out
}
