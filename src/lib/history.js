// Rent-history reader: deterministic audit over year-by-year rents the renter
// types or pastes. No network, no AI, nothing stored, nothing in the URL.
// Pattern language only (larger than the guideline / matches / unclear),
// never a legal verdict; copy lives in the dictionary under history.*.
// Only DHCR/HCR or a court can decide what a specific rent should be.
//
// Verified Dec 15, 2026 against primary sources:
// - NYC Rent Guidelines Board, Apartment Orders #1 through #58 chart
//   (rentguidelinesboard.cityofnewyork.us/wp-content/uploads/2025/07/
//   RGB-Apartment-Chart.pdf): the order table below. A guideline year runs
//   Oct 1 to Sep 30; the order is keyed here by the October it starts.
//   #50 1.5/2.5, #51 1.5/2.5, #52 0 / 0 then 1, #53 0 then 1.5 / 2.5,
//   #54 3.25/5, #55 3 / 2.75 then 3.2, #56 2.75/5.25, #57 3/4.5,
//   #58 0/0 (leases commencing Oct 1, 2026 to Sep 30, 2027). No order for
//   leases commencing Oct 1, 2027 exists yet, so that year has no guideline
//   in this table and is reported as such, never guessed.
// - HCR Fact Sheet #26 (hcr.ny.gov/fact-sheet-26): the 2019 HSTPA eliminated
//   the separate vacancy rate; the same 1- or 2-year guideline adjustment
//   applies to vacancy and renewal leases, once per guideline year. Lawful
//   IAI/MCI increases may also be added, so a jump larger than the guideline
//   can have a lawful explanation that paperwork has to show.
// - HCR Fact Sheet #40 (hcr.ny.gov/fact-sheet-40): a preferential rent paid
//   on or after June 14, 2019 is retained for the life of the tenancy;
//   guideline increases apply to the preferential rent, and the higher legal
//   rent can only be collected after the tenant vacates.
// - HCR form RA-89/RA-89.1 (12/23) (hcr.ny.gov/system/files/documents/2023/
//   12/ra-89-fillable.pdf): the complaint packet asks for all supporting
//   documentation up front (leases, cancelled checks, rent receipts, signed
//   IAI consents, court decisions), two copies to DHCR and one kept, and
//   asks about rental events within the last six years; the registration
//   history printout shows rents registered within the past six years.
// - Getting the history itself reuses the protected screener's verified
//   facts (src/lib/protected.js): free from HCR online, by phone at
//   1-833-499-0343, at a borough rent office, or by form REC-1.
//
// Matching note: a row's year is the year that rent began, as the renter
// copies it. A lease beginning Jan-Sep falls under the order that started
// the previous October; Oct-Dec under that year's order. Without a month,
// the audit compares against both and only flags "larger than the
// guideline" when the increase is larger than both, so an unknown start
// month never manufactures a flag.

import { parseAmount } from './renewal.js'

// Steps are percents applied in sequence (split orders compound). Keyed by
// the calendar year the guideline year starts (Oct 1).
export const RGB_ORDERS = {
  2018: { order: 50, one: [1.5], two: [2.5] },
  2019: { order: 51, one: [1.5], two: [2.5] },
  2020: { order: 52, one: [0], two: [0, 1] },
  2021: { order: 53, one: [0, 1.5], two: [2.5] },
  2022: { order: 54, one: [3.25], two: [5] },
  2023: { order: 55, one: [3], two: [2.75, 3.2] },
  2024: { order: 56, one: [2.75], two: [5.25] },
  2025: { order: 57, one: [3], two: [4.5] },
  2026: { order: 58, one: [0], two: [0] },
}
export const RGB_FIRST_YEAR = 2018
export const RGB_LAST_YEAR = 2026
export const MAX_ROWS = 30
export const MAX_PASTE_CHARS = 20000

const compound = (steps) => (steps.reduce((acc, s) => acc * (1 + s / 100), 1) - 1) * 100
const round2 = (n) => Math.round(n * 100) / 100

// Guideline candidates for a rent that began in `year` with lease `term`
// (1, 2, or null when unknown). Returns [{guidelineYear, order, steps, pct}]
// for the two orders the start month could fall under; empty when neither
// order is in the verified table. Unknown term uses the larger of the two
// terms, again so missing detail never manufactures a flag.
export function guidelineCandidates(year, term) {
  const out = []
  for (const gy of [year - 1, year]) {
    const entry = RGB_ORDERS[gy]
    if (!entry) continue
    const steps =
      term === 1 ? entry.one
      : term === 2 ? entry.two
      : compound(entry.two) >= compound(entry.one) ? entry.two : entry.one
    out.push({ guidelineYear: gy, order: entry.order, steps, pct: round2(compound(steps)) })
  }
  return out
}

const pctChange = (from, to) =>
  from != null && to != null && from > 0 ? round2(((to - from) / from) * 100) : null

// Normalize raw form rows ({year, legal, pref, term, vacancy} as strings /
// booleans) into sorted audit rows, dropping blank rows. Returns
// {rows, problems: [{id, year?}]} where problems block the audit
// (too few rows, duplicate or out-of-range years, missing legal rent).
export function normalizeRows(raw) {
  const rows = []
  const problems = []
  for (const r of raw || []) {
    const yearText = String(r?.year ?? '').trim()
    const legalText = String(r?.legal ?? '').trim()
    const prefText = String(r?.pref ?? '').trim()
    if (!yearText && !legalText && !prefText) continue
    const year = /^\d{4}$/.test(yearText) ? Number(yearText) : null
    const legal = parseAmount(legalText)
    const pref = prefText ? parseAmount(prefText) : null
    if (year == null || year < 1984 || year > 2028) problems.push({ id: 'year', year: yearText })
    else if (legal == null) problems.push({ id: 'legal', year })
    else if (prefText && pref == null) problems.push({ id: 'pref', year })
    else rows.push({ year, legal, pref, term: r.term === 2 || r.term === '2' ? 2 : r.term === 1 || r.term === '1' ? 1 : null, vacancy: !!r.vacancy })
  }
  rows.sort((a, b) => a.year - b.year)
  const seen = new Set()
  for (const row of rows) {
    if (seen.has(row.year)) problems.push({ id: 'duplicate', year: row.year })
    seen.add(row.year)
  }
  if (rows.length < 2 && problems.length === 0) problems.push({ id: 'tooFew' })
  return { rows, problems }
}

// Audit sorted rows. Each row gains: legalPct, prefPct (vs previous row),
// candidates, guidelineMax/Min, and flags: [{id, level}] with ids mapping to
// history.flag.<id>. Levels: red = larger than every guideline the start
// month could fall under (or preferential rent ended mid-tenancy), yellow =
// unclear / date-dependent / missing, green = matches the pattern.
// Returns {level, mood, rows, flagCount, redYears, largest}.
export function auditHistory(rows) {
  const audited = rows.map((row, i) => {
    const prev = i > 0 ? rows[i - 1] : null
    const flags = []
    const legalPct = prev ? pctChange(prev.legal, row.legal) : null
    const prefPct = prev && prev.pref != null && row.pref != null ? pctChange(prev.pref, row.pref) : null
    const candidates = prev ? guidelineCandidates(row.year, row.term) : []
    const guidelineMax = candidates.length ? Math.max(...candidates.map((c) => c.pct)) : null
    const guidelineMin = candidates.length ? Math.min(...candidates.map((c) => c.pct)) : null
    const gap = prev ? row.year - prev.year : 0
    const missing = gap > 1 ? Array.from({ length: gap - 1 }, (_, k) => prev.year + 1 + k) : []

    if (row.pref != null && row.pref > row.legal) flags.push({ id: 'prefAboveLegal', level: 'yellow' })

    if (prev) {
      if (missing.length) flags.push({ id: 'missingYears', level: 'yellow', years: missing })
      // Pre-HSTPA vacancy leases could carry a separate vacancy/longevity
      // increase, so the guideline comparison does not apply to them.
      const oldVacancy = row.vacancy && row.year <= 2019
      if (oldVacancy) {
        flags.push({ id: 'vacancyOld', level: 'yellow' })
      } else if (legalPct != null && legalPct < -0.05) {
        flags.push({ id: 'rentDown', level: 'yellow' })
      } else if (legalPct != null && candidates.length === 0) {
        flags.push({ id: 'noGuideline', level: 'yellow' })
      } else if (legalPct != null && gap === 1) {
        if (candidates.length < 2 && legalPct > 0.05) {
          // One of the two orders this start month could fall under is
          // outside the verified table (before #50, or Oct 2027 onward).
          flags.push({ id: 'noGuideline', level: 'yellow' })
        } else if (legalPct > guidelineMax + 0.05) {
          flags.push({ id: row.vacancy ? 'vacancyJump' : 'aboveGuideline', level: 'red' })
        } else if (legalPct > guidelineMin + 0.05) {
          flags.push({ id: 'dateMatters', level: 'yellow' })
        } else {
          flags.push({ id: 'withinGuideline', level: 'green' })
        }
      } else if (legalPct != null && gap > 1) {
        // Several guideline years may sit inside the gap; compounding the
        // largest 1-year guideline for each missing span is the generous
        // yardstick, and anything beyond it is still only a pattern.
        let cap = 1
        let known = true
        for (let y = prev.year + 1; y <= row.year; y++) {
          const c = guidelineCandidates(y, 1)
          if (!c.length) { known = false; break }
          cap *= 1 + Math.max(...c.map((x) => x.pct)) / 100
        }
        if (!known) flags.push({ id: 'noGuideline', level: 'yellow' })
        else if (legalPct > round2((cap - 1) * 100) + 0.05) flags.push({ id: 'aboveGuidelineGap', level: 'red' })
        else flags.push({ id: 'gapWithin', level: 'yellow' })
      }

      // Preferential-rent patterns (Fact Sheet #40).
      const prefEnded =
        prev.pref != null && prev.pref < prev.legal && (row.pref == null || row.pref >= row.legal)
      if (prefEnded && !row.vacancy && row.year >= 2020) {
        flags.push({ id: 'prefEnded', level: 'red' })
      } else if (prefEnded && row.vacancy) {
        flags.push({ id: 'prefEndedVacancy', level: 'green' })
      }
      if (
        prefPct != null && guidelineMax != null && gap === 1 && !oldVacancy &&
        candidates.length === 2 && prefPct > guidelineMax + 0.05 &&
        !flags.some((f) => f.id === 'aboveGuideline' || f.id === 'vacancyJump')
      ) {
        flags.push({ id: 'prefAboveGuideline', level: 'red' })
      }
      if (prev.pref == null && row.pref != null && row.pref < row.legal) {
        flags.push({ id: 'prefStarted', level: 'green' })
      }
    }
    return { ...row, legalPct, prefPct, candidates, guidelineMax, guidelineMin, missing, flags }
  })

  const allFlags = audited.flatMap((r) => r.flags.map((f) => ({ ...f, year: r.year })))
  const level = allFlags.some((f) => f.level === 'red')
    ? 'red'
    : allFlags.some((f) => f.level === 'yellow') ? 'yellow' : 'green'
  const jumps = audited.filter((r) => r.legalPct != null)
  const largest = jumps.length ? jumps.reduce((a, b) => (b.legalPct > a.legalPct ? b : a)) : null
  return {
    level,
    mood: { red: 'worried', yellow: 'mixed', green: 'happy' }[level],
    rows: audited,
    flags: allFlags,
    flagCount: allFlags.filter((f) => f.level !== 'green').length,
    redYears: [...new Set(allFlags.filter((f) => f.level === 'red').map((f) => f.year))],
    largest: largest ? { year: largest.year, pct: largest.legalPct } : null,
    firstYear: audited[0]?.year ?? null,
    lastYear: audited[audited.length - 1]?.year ?? null,
  }
}

// Paste helper: one row per line, e.g. "2023 1850 1700", "2023, $1,850",
// "2024 $1,920 $1,750 2yr vacancy". First amount is the legal rent, second
// (when present and lower) the preferential rent. Lines without a year and
// an amount are counted as skipped, never guessed at. Purely client-side.
export function parsePastedRows(text) {
  const rows = []
  let skipped = 0
  for (const line of String(text || '').slice(0, MAX_PASTE_CHARS).split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const yearMatch = trimmed.match(/\b(19|20)\d{2}\b/)
    if (!yearMatch) { skipped++; continue }
    const year = yearMatch[0]
    const rest = trimmed.replace(yearMatch[0], ' ')
    const amounts = [...rest.matchAll(/\$?\s*(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/g)]
      .map((m) => parseAmount(m[1]))
      .filter((n) => n != null && n >= 50)
    if (!amounts.length) { skipped++; continue }
    const term = /\b2\s*(?:yr|year)/i.test(rest) ? 2 : /\b1\s*(?:yr|year)/i.test(rest) ? 1 : null
    const vacancy = /\bvacan|new tenant/i.test(rest)
    rows.push({
      year,
      legal: String(amounts[0]),
      pref: amounts[1] != null && amounts[1] < amounts[0] ? String(amounts[1]) : '',
      term,
      vacancy,
    })
    if (rows.length >= MAX_ROWS) break
  }
  return { rows, skipped }
}
