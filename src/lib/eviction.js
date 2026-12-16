// Eviction paper decoder: deterministic pattern matching only. Guided
// answers plus keyword matching over text the renter pastes, all on this
// device. No network, no AI, nothing stored, nothing in the URL. Pattern
// language only (matches / unclear), never a legal verdict; copy lives in
// the dictionary under eviction.*.
//
// Verified Dec 15, 2026 against primary sources:
// - NY Courts, Starting a Nonpayment Case (nycourts.gov/new-york-city-
//   housing-court/starting-nonpayment-case): written rent demand delivered
//   at least 14 days before the case is started.
// - NY Courts, Answering a Case in NYC Housing Court (nycourts.gov/new-
//   york-city-housing-court/answering-case-nyc-housing-court): nonpayment
//   answer within 10 days after receiving the notice of petition; holdover
//   answer generally in the courtroom on the hearing date, or at least
//   3 days before when the notice of petition (served at least 8 days
//   prior) asks for that.
// - NY Courts, Being Evicted (nycourts.gov/help/homes-evictions/being-
//   evicted) and Illegal Lock-Outs (nycourts.gov/new-york-city-housing-
//   court/illegal-lock-outs): only a marshal, sheriff or constable can
//   evict, after a court judgment; 14 day Notice of Eviction; business
//   day, daylight; landlord lock change after 30 days occupancy without
//   a court order is a crime, call 911.
// - Real Property Law 226-c (nysenate.gov/legislation/laws/RPP/226-C):
//   nonrenewal or 5 percent plus increase notice is 30, 60 or 90 days by
//   occupancy length and lease term. Termination papers vary by tenancy
//   type, so the calculator shows the 226-c pattern only and says verify.
// - NYC HRA legal services page and NY Courts Universal Access page:
//   Right to Counsel free in every ZIP code regardless of immigration
//   status; full representation pattern is household income at or below
//   200 percent of the federal poverty guidelines (OCJ reports). The
//   courts chart found in search carried older dollar figures, so no
//   dollar figure is shown here; the chart is linked instead.
// - ACCESS NYC (One Shot Deal, Homebase, FHEPS) and HRA Homebase pages:
//   arrears doors. No ERAP: that program is not presented as open.
// Anything not verified above is described without a number.

export const MAX_PASTE_CHARS = 200000

export const PAPER_TYPES = [
  'lockout', 'marshal', 'warrant', 'default', 'nonpayment', 'holdover',
  'termination', 'rentDemand', 'courtDate', 'stipulation', 'hp', 'dhcr',
]

// Severity for the outcome dot only: papers that can end in a marshal
// visit soonest read red; the rest read yellow. Nothing here is green:
// no eviction paper is reassurance.
export const PAPER_LEVEL = {
  lockout: 'red', marshal: 'red', warrant: 'red', default: 'red',
  nonpayment: 'yellow', holdover: 'yellow', termination: 'yellow',
  rentDemand: 'yellow', courtDate: 'yellow', stipulation: 'yellow',
  hp: 'yellow', dhcr: 'yellow', unclear: 'yellow',
}

export const CRISIS_TYPES = ['lockout', 'marshal', 'warrant']

// Keyword patterns over pasted text. Strong title phrases score more than
// loose words, so a petition that merely mentions a warrant does not read
// as a warrant. Snippets are never shown for eviction papers: the paste
// can carry names and case numbers, and the match alone is the point.
const KEYWORDS = [
  ['lockout', 6, /locked out|lock ?out|locks? (?:were |was )?changed|shut ?off|utility (?:shut|terminat)|disconnected (?:the )?(?:electric|gas|water)/i],
  ['marshal', 6, /notice of eviction|marshal'?s notice|sheriff'?s notice/i],
  ['marshal', 3, /\bmarshal\b|\bsheriff\b|\bconstable\b/i],
  ['warrant', 6, /warrant of eviction/i],
  ['warrant', 3, /\bwarrant\b/i],
  ['default', 6, /default judgment|judgment by default|judgment on default/i],
  ['default', 3, /failed to (?:appear|answer)|did not appear/i],
  ['nonpayment', 6, /notice of petition[^.]{0,60}nonpayment|nonpayment[^.]{0,60}petition|petition[^.]{0,60}nonpayment|notice of court date: rent not paid/i],
  ['nonpayment', 3, /\bnonpayment\b|rent not paid|back rent/i],
  ['holdover', 6, /notice of petition[^.]{0,60}holdover|holdover[^.]{0,60}petition|notice of holdover/i],
  ['holdover', 3, /\bholdover\b/i],
  ['termination', 6, /notice of termination|termination notice|notice to quit|notice of nonrenewal|nonrenewal notice/i],
  ['termination', 3, /tenancy (?:is |will be )?terminated|terminate (?:your|the) tenancy|vacate (?:the )?(?:premises|apartment) (?:on|by)/i],
  ['rentDemand', 6, /rent demand|demand for rent|written demand|demand is hereby made/i],
  ['rentDemand', 3, /pay (?:the )?(?:rent|arrears)[^.]{0,60}or vacate|fourteen \(?14\)? days|14 days[^.]{0,60}(?:pay|rent)/i],
  ['courtDate', 5, /court date|return date|adjourn(?:ment|ed)|postcard from the court|appear (?:in court )?on/i],
  ['stipulation', 6, /\bstipulation\b|so ordered/i],
  ['hp', 6, /\bhp action\b|order to correct|housing maintenance code/i],
  ['hp', 3, /\bdhpd\b|\bhpd\b[^.]{0,60}inspect|inspector[^.]{0,60}violation/i],
  ['dhcr', 6, /\bdhcr\b|division of housing and community renewal|rent overcharge|rent administrator/i],
  ['dhcr', 3, /\bhcr\b|docket (?:no|number)|rent stabilized[^.]{0,60}complaint/i],
]

// Guided answer scoring: who sent it, and what it asks for.
const SENDER_SCORE = {
  landlord: { rentDemand: 3, termination: 3, nonpayment: 1, holdover: 1 },
  court: { nonpayment: 3, holdover: 3, courtDate: 3, default: 2, stipulation: 2, hp: 2, warrant: 1 },
  marshal: { marshal: 5, warrant: 3 },
  agency: { dhcr: 4, hp: 2 },
  unsure: {},
}
const ASK_SCORE = {
  pay: { rentDemand: 3, nonpayment: 3, default: 1 },
  leave: { termination: 3, holdover: 2, marshal: 2, warrant: 1 },
  court: { nonpayment: 2, holdover: 2, courtDate: 3, hp: 1 },
  agreement: { stipulation: 5 },
  repairs: { hp: 4 },
  rentAmount: { dhcr: 4 },
  unsure: {},
}

// answers: { crisis, sender, ask, paste }
// Returns { matches: [{ id, score }] best first, top, clear }.
// clear means the top match stands apart; otherwise the copy says the
// pattern is unclear and lists the close matches instead of picking one.
export function identifyPaper({ crisis, sender, ask, paste } = {}) {
  const scores = new Map()
  const add = (id, n) => scores.set(id, (scores.get(id) || 0) + n)
  if (crisis === 'lockout' || crisis === 'shutoff') add('lockout', 8)
  if (crisis === 'marshalSoon') { add('marshal', 5); add('warrant', 3) }
  for (const [id, n] of Object.entries(SENDER_SCORE[sender] || {})) add(id, n)
  for (const [id, n] of Object.entries(ASK_SCORE[ask] || {})) add(id, n)
  const text = String(paste || '').slice(0, MAX_PASTE_CHARS)
  if (text.trim()) {
    for (const [id, weight, re] of KEYWORDS) {
      if (re.test(text)) add(id, weight)
    }
  }
  const matches = [...scores.entries()]
    .map(([id, score]) => ({ id, score }))
    .sort((a, b) => b.score - a.score || PAPER_TYPES.indexOf(a.id) - PAPER_TYPES.indexOf(b.id))
  const top = matches[0] || null
  const second = matches[1] || null
  const clear = !!top && top.score >= 5 && (!second || top.score - second.score >= 3)
  return { matches, top, clear }
}

// ------------------------------------------------------------ date pattern
// Plain calendar math in UTC so time zones never shift a date. This is a
// pattern, not the court's count: service method, mailing days, weekends
// and court holidays can move a real deadline, and the copy says so.

const DAY_MS = 86400000

export function parseDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return null
  const d = new Date(`${iso}T00:00:00Z`)
  return Number.isNaN(d.getTime()) ? null : d
}

export function addDays(iso, days) {
  const d = parseDate(iso)
  if (!d) return null
  return new Date(d.getTime() + days * DAY_MS).toISOString().slice(0, 10)
}

export function daysBetween(fromIso, toIso) {
  const a = parseDate(fromIso)
  const b = parseDate(toIso)
  if (!a || !b) return null
  return Math.round((b.getTime() - a.getTime()) / DAY_MS)
}

export function isWeekend(iso) {
  const d = parseDate(iso)
  if (!d) return false
  const day = d.getUTCDay()
  return day === 0 || day === 6
}

export const NOTICE_DAYS = { under1: 30, oneTo2: 60, over2: 90 }

// Returns { rows: [{ id, date, days, weekend }] } — each row is a pattern
// date to verify, never a promise. Rows with no date carry days only
// (the termination pattern when tenure is unsure).
export function deadlinePattern({ type, paperDate, courtDate, tenure } = {}) {
  const rows = []
  const push = (id, date, days) => rows.push({ id, date: date || null, days: days ?? null, weekend: date ? isWeekend(date) : false })
  if (courtDate && parseDate(courtDate)) push('courtDay', courtDate)
  if (paperDate && parseDate(paperDate)) {
    if (type === 'rentDemand') push('rentDemand14', addDays(paperDate, 14), 14)
    if (type === 'nonpayment') push('answer10', addDays(paperDate, 10), 10)
    if (type === 'marshal' || type === 'warrant') push('marshal14', addDays(paperDate, 14), 14)
    if (type === 'termination') {
      const days = NOTICE_DAYS[tenure]
      if (days) push('noticeEnd', addDays(paperDate, days), days)
      else for (const d of [30, 60, 90]) push('noticeMaybe', addDays(paperDate, d), d)
    }
  }
  if (type === 'holdover' && courtDate && parseDate(courtDate)) {
    push('holdoverAnswer', addDays(courtDate, -3), 3)
  }
  return { rows }
}

export function validZip(zip) {
  return /^\d{5}$/.test(String(zip || '').trim())
}
