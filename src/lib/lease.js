// Lease + invoice check: deterministic pattern matching only. The invoice
// audit is arithmetic over amounts the renter types; the clause flagger is
// keyword/regex matching over text the renter pastes. No network, no AI,
// nothing stored, nothing in the URL. Pattern language only (matches /
// unclear / consistent), never a legal verdict; copy lives in the
// dictionary under lease.*.
//
// Verified Dec 15, 2026 against primary sources:
// - NYC DCWP FARE Act FAQ (nyc.gov/site/dca/about/FAQ-Broker-Fees.page):
//   Local Law 119 of 2024, in effect June 11, 2025. A landlord's agent,
//   including a listing agent who publishes with the landlord's permission,
//   may not charge the prospective tenant a broker fee; nobody may condition
//   a rental on hiring a broker; a tenant may still choose to hire and pay
//   their own broker. Landlords/agents must give an itemized written
//   disclosure of all fees before the tenant signs the lease.
// - NY Attorney General tenant pages (ag.ny.gov/resources/individuals/
//   tenants-homeowners/tenants): security deposit limited to one month's
//   rent, and that limit means a landlord cannot ask for last month's rent
//   plus a deposit; before signing, at most $20 for a credit/background
//   check (copy + invoice required, waived with your own recent check);
//   late fee at most $50 or 5% of monthly rent, whichever is less.
// - HCR leases page (hcr.ny.gov/leases): stabilized security deposit no
//   more than one month's rent (no more than the preferential rent when one
//   is charged); see Fact Sheet #9.
// Anything not verified above (amenity/guarantor/other fees) is flagged only
// as "ask what this covers", with no cap claimed.

import { parseAmount } from './fare.js'

export { parseAmount }
export const APPLICATION_FEE_CAP = 20
export const MAX_PASTE_CHARS = 200000
// Absence ("not spotted") is only claimed when enough text was pasted that
// a disclosure could plausibly have been in it.
export const ABSENCE_MIN_CHARS = 500

export const INVOICE_FIELDS = [
  'rent', 'deposit', 'advance', 'broker', 'application', 'amenity', 'guarantor', 'other',
]

// amounts: { rent, deposit, advance, broker, application, amenity,
// guarantor, other, quotedTotal } as numbers or null (blank).
// hired: 'landlord' | 'me' | 'unsure' | null (who hired the broker).
// Returns { flags: [{ id, level, vars }], sum, level } — flags most
// telling first (red, then yellow, then green), copy at lease.flag.<id>.
export function auditInvoice(amounts, hired) {
  const a = {}
  for (const f of [...INVOICE_FIELDS, 'quotedTotal']) a[f] = amounts[f] ?? null
  const sum = INVOICE_FIELDS.reduce((s, f) => s + (a[f] || 0), 0)
  const flags = []
  const push = (id, level, vars = {}) => flags.push({ id, level, vars })

  if (a.rent) {
    if (a.deposit && a.deposit > a.rent) {
      push('depositOver', 'red', { amount: a.deposit, rent: a.rent, over: round2(a.deposit - a.rent) })
    } else if (a.deposit) {
      push('depositOk', 'green', { amount: a.deposit, rent: a.rent })
    }
    // One month covers deposit + advance together (AG): last month's rent
    // on top of a full deposit matches the pattern the limit describes.
    const held = (a.deposit || 0) + (a.advance || 0)
    if (a.advance && held > a.rent) {
      push('advanceOver', 'red', { advance: a.advance, deposit: a.deposit || 0, rent: a.rent, over: round2(held - a.rent) })
    } else if (a.advance) {
      push('advanceOk', 'green', { advance: a.advance, rent: a.rent })
    }
  }

  if (a.application) {
    if (a.application > APPLICATION_FEE_CAP) {
      push('applicationOver', 'red', { amount: a.application, cap: APPLICATION_FEE_CAP, over: round2(a.application - APPLICATION_FEE_CAP) })
    } else {
      push('applicationOk', 'green', { amount: a.application, cap: APPLICATION_FEE_CAP })
    }
  }

  if (a.broker) {
    if (hired === 'landlord') push('brokerLandlord', 'red', { amount: a.broker })
    else if (hired === 'me') push('brokerOwn', 'green', { amount: a.broker })
    else push('brokerUnsure', 'yellow', { amount: a.broker })
  }

  for (const f of ['amenity', 'guarantor', 'other']) {
    if (a[f]) push(`${f}Ask`, 'yellow', { amount: a[f] })
  }

  if (a.quotedTotal) {
    const diff = round2(a.quotedTotal - sum)
    if (diff !== 0) push('mathOff', 'yellow', { sum: round2(sum), quoted: a.quotedTotal, diff: Math.abs(diff) })
    else push('mathOk', 'green', { sum: round2(sum) })
  }

  const order = { red: 0, yellow: 1, green: 2 }
  flags.sort((x, y) => order[x.level] - order[y.level])
  const level = flags.some((f) => f.level === 'red') ? 'red'
    : flags.some((f) => f.level === 'yellow') ? 'yellow' : 'green'
  return { flags, sum: round2(sum), level }
}

const round2 = (n) => Math.round(n * 100) / 100

// ------------------------------------------------------------ clause flagger
// Each pattern: id (copy at lease.clause.<id>.title/.body/.ask), level when
// spotted, regex over the pasted text. `presence: true` patterns are
// disclosures riders a renter wants to see: spotted = green, and when a
// long enough text does not contain them, a yellow "not spotted" flag with
// the same copy (the ask still fits). Snippets are verbatim slices of the
// pasted text, shown on this screen only, never in the receipt or letter.
export const CLAUSE_PATTERNS = [
  { id: 'confession', level: 'red', re: /confession of judgment|confess(?:es|ed)? judgment/i },
  { id: 'rightsWaiver', level: 'red', re: /waiv\w*[^.]{0,120}(rent stabilization|rent stabilisation|dhcr|hcr\b|good cause|rights under|tenant'?s rights)|(?:rent stabilization|dhcr|good cause)[^.]{0,80}waiv\w*/i },
  { id: 'juryWaiver', level: 'yellow', re: /waiv\w*[^.]{0,80}jury|jury[^.]{0,80}waiv\w*/i },
  { id: 'lateFee', level: 'yellow', re: /late (?:fee|charge|payment)[^.]{0,120}/i },
  { id: 'autoRenew', level: 'yellow', re: /automatically renew|renew(?:s|ed)? automatically|evergreen|automatic renewal/i },
  { id: 'entry', level: 'yellow', re: /(?:landlord|owner|lessor|agent)[^.]{0,80}(?:enter|entry|access)[^.]{0,80}(?:apartment|premises|unit|dwelling)|right (?:of|to) (?:enter|entry|access)/i },
  { id: 'repairShift', level: 'yellow', re: /tenant[^.]{0,80}(?:responsible for|shall (?:make|perform|pay for))[^.]{0,60}(?:repairs?|maintenance)|as[- ]is condition|accepts? the (?:apartment|premises) as[- ]is/i },
  { id: 'attorneyFees', level: 'yellow', re: /(?:tenant|lessee)[^.]{0,80}(?:attorney|legal) (?:fees|costs)|(?:attorney|legal) fees[^.]{0,80}(?:tenant|lessee) (?:shall|will|agrees)/i },
  { id: 'preferential', level: 'yellow', re: /preferential rent/i },
  { id: 'subletBan', level: 'yellow', re: /(?:shall not|may not|must not|no|not permitted to|prohibited from)[^.]{0,40}(?:sublet|sub[- ]?lease|assign)|(?:sublet|assignment)[^.]{0,60}(?:prohibited|not permitted|forbidden)/i },
  { id: 'earlyTermination', level: 'yellow', re: /early termination (?:fee|charge)|termination fee|fee[^.]{0,60}(?:early termination|break(?:ing)? (?:the )?lease)/i },
  { id: 'pet', level: 'yellow', re: /\bpets?\b[^.]{0,80}(?:not (?:permitted|allowed)|prohibited|fee|deposit|no pets)|no pets/i },
  { id: 'smoking', level: 'yellow', re: /no smoking|smoking (?:is )?(?:prohibited|not permitted|not allowed)|smoke[- ]free/i },
  { id: 'bedbug', level: 'green', presence: true, re: /bed ?bugs?/i },
  { id: 'lead', level: 'green', presence: true, re: /lead[- ]based paint|lead paint/i },
  { id: 'goodCauseNotice', level: 'green', presence: true, re: /good cause eviction/i },
  { id: 'rider', level: 'green', presence: true, re: /ra[- ]?lr1|lease rider for rent stabilized|rent stabilized (?:lease )?rider/i },
]

function snippetFor(text, match) {
  const start = Math.max(0, match.index - 90)
  const end = Math.min(text.length, match.index + match[0].length + 90)
  const raw = text.slice(start, end).replace(/\s+/g, ' ').trim()
  return `${start > 0 ? '…' : ''}${raw}${end < text.length ? '…' : ''}`
}

// text: pasted lease text (already capped by the caller).
// Returns { flags: [{ id, level, found, snippet }], chars, longEnough }.
export function flagClauses(text) {
  const clean = String(text || '')
  const chars = clean.trim().length
  const longEnough = chars >= ABSENCE_MIN_CHARS
  const flags = []
  for (const p of CLAUSE_PATTERNS) {
    const m = clean.match(p.re)
    if (m) {
      flags.push({ id: p.id, level: p.level, found: true, snippet: snippetFor(clean, m) })
    } else if (p.presence && longEnough) {
      flags.push({ id: p.id, level: 'yellow', found: false, snippet: null })
    }
  }
  const order = { red: 0, yellow: 1, green: 2 }
  flags.sort((x, y) => order[x.level] - order[y.level])
  return { flags, chars, longEnough }
}

// Overall outcome across both halves. No paste and a clean invoice is
// green; the copy says what was and was not checked.
export function overallLevel(invoice, clauses) {
  const levels = [invoice.level, ...clauses.flags.map((f) => f.level)]
  if (levels.includes('red')) return 'red'
  if (levels.includes('yellow')) return 'yellow'
  return 'green'
}
