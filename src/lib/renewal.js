// Renewal increase check: deterministic rules over the renter's answers. No network, no AI,
// nothing stored. Pattern language only (consistent / unclear / matches what the rules do not
// allow), never a legal verdict; copy lives in the dictionary under renewal.*.
//
// Verified Dec 15, 2026 against primary sources:
// - NYC Rent Guidelines Board Apartment/Loft Order #58 (adopted June 25, 2026): 0% for one-year
//   and 0% for two-year rent-stabilized leases commencing Oct 1, 2026 through Sep 30, 2027,
//   "together with such further adjustments as may be authorized by law" (so a lawful surcharge
//   can still change the bill; that is why the copy asks for the basis in writing).
//   https://rentguidelinesboard.cityofnewyork.us/2026-27-apartment-loft-order-58/
// - DHCR Good Cause Eviction Law Required Notice (posted July 16, 2026, revised Aug 17, 2026):
//   NYC-area CPI change 3.38% (2024 to 2025), so the local rent standard is 3.38 + 5 = 8.38%
//   (Real Property Law 211(7)-(8), capped at 10%). Above it is presumed unreasonable in court,
//   not automatically illegal. 245% of fair market rent thresholds for NYC counties:
//   studio $6,196, 1BR $6,505, 2BR $7,130, 3BR $8,928, 4BR $9,700.
//   https://hcr.ny.gov/good-cause-eviction-law-notice-august-2026
// - Exemption signals from Real Property Law 214: small landlord (no more than 10 units in NYC),
//   owner-occupied with no more than 10 units, certificate of occupancy on/after Jan 1, 2009
//   (30 years), rent-regulated units, rent above 245% of fair market rent. The landlord's
//   Good Cause notice (RPL 231-c) is the document that says covered or exempt.

export const RGB_ORDER = 58
export const STABILIZED_CAP_PCT = 0
export const GOOD_CAUSE_STANDARD_PCT = 8.38
export const FMR_245 = { studio: 6196, br1: 6505, br2: 7130, br3: 8928, br4: 9700 }

export function parseAmount(value) {
  const n = Number(String(value ?? '').replace(/[^0-9.]/g, ''))
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null
}

const round2 = (n) => Math.round(n * 100) / 100

// answers: { status: 'stabilized'|'market'|'unsure', current, next, bedrooms,
//   start: 'window'|'before'|'after'|'unsure',
//   notice: 'covered'|'exempt'|'none'|'unsure',
//   signals: 'small'|'owner'|'new'|'none'|'unsure' }
// Returns { level, mood, current, next, diff, pct, capPct, capRent, excess, threshold,
//   overThreshold, reasons: [{key, level}] }.
export function assessRenewal(answers) {
  const current = parseAmount(answers.current)
  const next = parseAmount(answers.next)
  const diff = current != null && next != null ? round2(next - current) : null
  const pct = current && diff != null ? (diff / current) * 100 : null
  const threshold = FMR_245[answers.bedrooms] ?? null
  const overThreshold = threshold != null && current != null && current > threshold
  const reasons = []
  let capPct = null
  let capRent = null
  let excess = null

  if (diff != null && diff <= 0) {
    reasons.push({ key: 'noIncrease', level: 'green' })
  } else if (answers.status === 'stabilized') {
    if (answers.start === 'window') {
      capPct = STABILIZED_CAP_PCT
      capRent = current
      excess = diff
      reasons.push({ key: 'stabilizedZero', level: 'red' })
      reasons.push({ key: 'furtherAdjustments', level: 'yellow' })
    } else if (answers.start === 'before') {
      reasons.push({ key: 'stabilizedBefore', level: 'yellow' })
    } else if (answers.start === 'after') {
      reasons.push({ key: 'stabilizedAfter', level: 'yellow' })
    } else {
      reasons.push({ key: 'startUnsure', level: 'yellow' })
      reasons.push({ key: 'stabilizedZeroMaybe', level: 'yellow' })
    }
  } else if (answers.status === 'market') {
    capPct = GOOD_CAUSE_STANDARD_PCT
    capRent = current != null ? round2(current * (1 + GOOD_CAUSE_STANDARD_PCT / 100)) : null
    excess = next != null && capRent != null ? round2(next - capRent) : null
    const exemptSignal = overThreshold || answers.notice === 'exempt' || ['small', 'owner', 'new'].includes(answers.signals)
    if (pct != null && pct <= GOOD_CAUSE_STANDARD_PCT) {
      reasons.push({ key: 'withinStandard', level: 'green' })
      if (exemptSignal) reasons.push({ key: 'exemptSignal', level: 'yellow' })
    } else if (answers.notice === 'covered' && !overThreshold) {
      reasons.push({ key: 'aboveStandardCovered', level: 'red' })
    } else if (exemptSignal) {
      reasons.push({ key: 'aboveStandardExemptSignal', level: 'yellow' })
    } else {
      reasons.push({ key: 'aboveStandardUnknown', level: 'yellow' })
    }
    if (answers.notice === 'none') reasons.push({ key: 'noNotice', level: 'yellow' })
    if (overThreshold) reasons.push({ key: 'overThreshold', level: 'yellow' })
  } else {
    // Status unknown: show both yardsticks, decide neither.
    reasons.push({ key: 'statusUnsure', level: 'yellow' })
    if (pct != null && pct > GOOD_CAUSE_STANDARD_PCT) reasons.push({ key: 'aboveStandardUnknown', level: 'yellow' })
    else if (pct != null && pct > 0) reasons.push({ key: 'betweenZeroAndStandard', level: 'yellow' })
  }

  const level = reasons.some((r) => r.level === 'red') ? 'red' : reasons.some((r) => r.level === 'yellow') ? 'yellow' : 'green'
  const mood = { red: 'worried', yellow: 'mixed', green: 'happy' }[level]
  return { level, mood, current, next, diff, pct, capPct, capRent, excess, threshold, overThreshold, reasons }
}
