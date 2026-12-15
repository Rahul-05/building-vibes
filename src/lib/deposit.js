// Security deposit checker: deterministic rules over the renter's answers. No network, no AI,
// nothing stored. Pattern language only, never a legal verdict; copy under deposit.*.
//
// Verified Dec 15, 2026 against primary sources:
// - NY General Obligations Law 7-108(1-a) (non-rent-stabilized): deposit/advance capped at one
//   month's rent; refundable except reasonable itemized costs for unpaid rent, damage beyond
//   normal wear and tear, unpaid utilities owed to the landlord, moving/storage of belongings;
//   ordinary wear and tear and prior-tenant damage may not be retained for; within 14 days
//   after vacating the landlord must provide an itemized statement and return the rest, or
//   forfeit any right to retain any portion; willful violation: actual damages plus punitive
//   damages up to twice the deposit. https://www.nysenate.gov/legislation/laws/GOB/7-108
// - GOL 7-107 (rent-stabilized) carries the same one-month cap and 14-day itemized-statement /
//   forfeiture rule. https://www.nysenate.gov/legislation/laws/GOB/7-107
// - NY Attorney General tenant pages: 14-day return, itemized receipt, up to twice the deposit
//   for deliberate violation, AG rent security complaint / mediation, small claims route.
//   https://ag.ny.gov/resources/individuals/tenants-homeowners/tenants

export const RETURN_DAYS = 14

export function parseAmount(value) {
  const n = Number(String(value ?? '').replace(/[^0-9.]/g, ''))
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null
}

const round2 = (n) => Math.round(n * 100) / 100
const DAY = 24 * 60 * 60 * 1000

// 'YYYY-MM-DD' as a UTC date, or null. Dates only, no times, so the 14-day count is stable.
export function parseDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''))
  if (!m) return null
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  return Number.isNaN(d.getTime()) ? null : d
}

export const isoDate = (d) => d.toISOString().slice(0, 10)

// answers: { stage: 'out'|'still', vacated: 'YYYY-MM-DD', deposit, rent, returned,
//   statement: 'yes'|'no'|'unsure', deductions: 'wear'|'damage'|'rent'|'other'|'unsure' }
// today: injectable for tests, defaults to now (date part only, UTC).
export function assessDeposit(answers, today = new Date()) {
  const deposit = parseAmount(answers.deposit)
  const rent = parseAmount(answers.rent)
  const returned = answers.returned === '' || answers.returned == null ? null : parseAmount(answers.returned) ?? 0
  const shortfall = deposit != null && returned != null ? round2(deposit - returned) : null
  const overCap = deposit != null && rent != null && deposit > rent ? round2(deposit - rent) : null
  const vacated = parseDate(answers.vacated)
  const deadline = vacated ? new Date(vacated.getTime() + RETURN_DAYS * DAY) : null
  const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
  const daysLeft = deadline ? Math.round((deadline.getTime() - todayUtc) / DAY) : null
  const reasons = []

  if (overCap != null && overCap > 0) reasons.push({ key: 'overCap', level: 'red' })

  if (answers.stage === 'still') {
    reasons.push({ key: 'stillLiving', level: 'yellow' })
    reasons.push({ key: 'inspection', level: 'green' })
  } else if (shortfall != null && shortfall <= 0) {
    reasons.push({ key: 'fullyReturned', level: 'green' })
  } else if (daysLeft != null && daysLeft >= 0) {
    reasons.push({ key: 'withinWindow', level: 'yellow' })
  } else if (answers.statement === 'no') {
    reasons.push({ key: 'missedDeadlineNoStatement', level: 'red' })
  } else if (answers.statement === 'yes') {
    if (answers.deductions === 'wear') reasons.push({ key: 'wearDeduction', level: 'red' })
    else reasons.push({ key: 'statementShortfall', level: 'yellow' })
  } else {
    reasons.push({ key: 'pastDeadlineUnsure', level: 'yellow' })
  }
  if (answers.stage === 'out' && shortfall != null && shortfall > 0 && answers.deductions === 'wear' && answers.statement !== 'yes') {
    reasons.push({ key: 'wearDeduction', level: 'red' })
  }

  const level = reasons.some((r) => r.level === 'red') ? 'red' : reasons.some((r) => r.level === 'yellow') ? 'yellow' : 'green'
  const mood = { red: 'worried', yellow: 'mixed', green: 'happy' }[level]
  return {
    level,
    mood,
    deposit,
    rent,
    returned,
    shortfall,
    overCap,
    vacated: vacated ? isoDate(vacated) : null,
    deadline: deadline ? isoDate(deadline) : null,
    daysLeft,
    reasons,
  }
}
