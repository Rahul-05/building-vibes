// Scam + broker truth check: deterministic pattern matching over text the
// renter pastes, plus the lease check's fee-cap arithmetic. Everything runs
// on this device: no network, no AI, nothing stored, nothing in the URL,
// and the pasted text is never copied into the receipt.
//
// Pattern language only: a flag means the listing text matches a pattern
// that rental-fraud guidance warns about, never that this listing is a
// scam. A real landlord can write one of these lines; a careful fraudster
// can write none of them. The copy at scam.flag.<id> says so each time.
//
// Fee caps are reused from src/lib/lease.js (auditInvoice), whose sources
// are verified there: FARE Act broker-fee ban for the landlord's agent,
// one-month deposit limit, $20 application-fee cap.

import { auditInvoice, parseAmount } from './lease.js'

export { parseAmount }
export const MAX_SCAM_PASTE_CHARS = 20000

// Each pattern: id (copy at scam.flag.<id>.title/.body/.ask), level when
// spotted, regex over the pasted listing/messages. Snippets are verbatim
// slices shown on this screen only.
export const SCAM_PATTERNS = [
  {
    id: 'wirePayment',
    level: 'red',
    re: /\b(wire transfer|wire the|western union|moneygram|gift cards?|itunes|steam cards?|bitcoin|cryptocurrency|crypto payment|zelle|venmo|cash ?app)\b/i,
  },
  {
    id: 'moneyBeforeLease',
    level: 'red',
    re: /(deposit|first month|payment|pay)[^.]{0,80}(before|to (?:hold|secure|reserve|lock))[^.]{0,60}(lease|viewing|tour|seeing|visit)|(?:hold|secure|reserve)[^.]{0,40}(unit|apartment)[^.]{0,60}(deposit|payment|wire|zelle|venmo)/i,
  },
  {
    id: 'noTour',
    level: 'red',
    re: /(can'?t|cannot|unable to|no (?:need|way))[^.]{0,60}(show|tour|viewing|visit|meet)|out of (?:town|country|state)[^.]{0,80}(keys?|mail|ship|send)|keys? (?:will be |to be )?(?:mailed|shipped|sent)|drive by (?:only|and)|do not (?:disturb|knock|go to)|current tenants? (?:don'?t|do not) know/i,
  },
  {
    id: 'urgency',
    level: 'yellow',
    re: /\b(act fast|won'?t last|first come|many (?:people )?interested|other applicants?|decide (?:today|now|quickly)|today only|hurry|asap|immediately)\b/i,
  },
  {
    id: 'offPlatform',
    level: 'yellow',
    re: /(text|email|whatsapp|telegram|signal) me (?:at|directly|instead)|contact (?:me )?(?:only )?(?:by|via) (?:text|email|whatsapp)|don'?t (?:message|contact) (?:me )?(?:here|through (?:the )?(?:site|app|platform))/i,
  },
  {
    id: 'noScreening',
    level: 'yellow',
    re: /no (?:credit check|background check|application|paperwork|questions)|bad credit (?:ok|okay|welcome|fine)|no (?:income|proof) (?:needed|required|check)/i,
  },
  {
    id: 'tooPerfect',
    level: 'yellow',
    re: /(all utilities included|utilities (?:are )?included)[^.]{0,60}(furnished|parking|gym)|fully furnished[^.]{0,60}utilities included/i,
  },
  {
    id: 'identityAsk',
    level: 'red',
    re: /(send|share|provide)[^.]{0,60}(passport|driver'?s licen[cs]e|social security|ssn|bank (?:statement|account)|pay ?stubs?)[^.]{0,60}(before|to (?:apply|hold|secure)|first)|photo of your (?:id|passport|licen[cs]e)/i,
  },
]

function snippetFor(text, match) {
  const start = Math.max(0, match.index - 80)
  const end = Math.min(text.length, match.index + match[0].length + 80)
  const raw = text.slice(start, end).replace(/\s+/g, ' ').trim()
  return `${start > 0 ? '…' : ''}${raw}${end < text.length ? '…' : ''}`
}

export function flagScamText(text) {
  const clean = String(text || '')
  const flags = []
  for (const p of SCAM_PATTERNS) {
    const m = clean.match(p.re)
    if (m) flags.push({ id: p.id, level: p.level, snippet: snippetFor(clean, m) })
  }
  const order = { red: 0, yellow: 1, green: 2 }
  flags.sort((x, y) => order[x.level] - order[y.level])
  return { flags, chars: clean.trim().length }
}

/**
 * Price pattern against a typical rent the renter enters for the area.
 * No market dataset is bundled: a stale or scraped figure would read as
 * authority it does not have, so the comparison rent is the renter's own.
 * Returns null when either figure is missing.
 */
export function pricePattern(rent, areaRent) {
  if (!rent || !areaRent) return null
  const ratio = rent / areaRent
  const level = ratio <= 0.6 ? 'red' : ratio <= 0.8 ? 'yellow' : 'green'
  return { rent, areaRent, ratio, level, belowBy: Math.max(0, areaRent - rent) }
}

/**
 * Whole check. amounts: { rent, deposit, broker, application } numbers or
 * null; hired: 'landlord' | 'me' | 'unsure' | null; areaRent number|null.
 * The invoice half is auditInvoice verbatim, so FARE/deposit/$20 caps can
 * never drift from the lease check.
 */
export function scamCheck({ text, amounts, hired, areaRent }) {
  const textResult = flagScamText(text)
  const invoice = auditInvoice(
    {
      rent: amounts.rent ?? null,
      deposit: amounts.deposit ?? null,
      advance: null,
      broker: amounts.broker ?? null,
      application: amounts.application ?? null,
      amenity: null,
      guarantor: null,
      other: null,
      quotedTotal: null,
    },
    hired,
  )
  const price = pricePattern(amounts.rent, areaRent)
  const levels = [
    ...textResult.flags.map((f) => f.level),
    ...invoice.flags.map((f) => f.level),
    ...(price ? [price.level] : []),
  ]
  const level = levels.includes('red') ? 'red' : levels.includes('yellow') ? 'yellow' : 'green'
  const checked = {
    text: textResult.chars >= 30,
    fees: invoice.flags.length > 0,
    price: !!price,
  }
  return { text: textResult, invoice, price, level, checked, anyChecked: checked.text || checked.fees || checked.price }
}
