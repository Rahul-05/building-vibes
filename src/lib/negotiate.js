// Negotiation leverage card: exact asks built from (a) the building
// record's own signals and (b) rents the renter enters. No market dataset
// is bundled — HUD SAFMR needs a token-gated API or a bulk file that ages
// in the repo, and Zillow ZORI is a monthly ZIP file with per-page
// attribution; a stale figure would read as authority it does not have.
// So the comparison rents are the renter's own comps, labeled as theirs,
// and the math is median/difference arithmetic over what they typed.
// Nothing here is stored or put in the URL.

import { futureSignals } from './future.js'

export function median(values) {
  const sorted = values.filter((v) => v != null && v > 0).sort((a, b) => a - b)
  if (!sorted.length) return null
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2)
}

/**
 * inputs: { rent, renewalRent, comps: [n|null], monthsStayed }
 * Returns the numbers the card and letter quote, or nulls where the
 * renter has not entered enough. Renewal increase is only computed when
 * both rents are present and the renewal is higher.
 */
export function negotiateMath({ rent, renewalRent, comps }) {
  const compMedian = median(comps || [])
  const compCount = (comps || []).filter((v) => v != null && v > 0).length
  const increase = rent && renewalRent && renewalRent > rent ? renewalRent - rent : null
  return {
    rent: rent || null,
    renewalRent: renewalRent || null,
    increase,
    increasePct: increase && rent ? increase / rent : null,
    compMedian,
    compCount,
    vsComps: rent && compMedian ? rent - compMedian : null,
    renewalVsComps: renewalRent && compMedian ? renewalRent - compMedian : null,
  }
}

/**
 * Which record-backed asks apply, from the same transparent signals the
 * Building Future section shows plus open-violation/complaint counts.
 * Each ask id maps to negotiate.ask.<id> copy and a letter line at
 * negotiate.letter.ask.<id>. An ask only fires on a recorded input.
 */
export function recordAsks(record, now = new Date()) {
  const asks = []
  const { signals } = futureSignals(record, now)
  const has = (id) => signals.some((s) => s.id === id)
  const signal = (id) => signals.find((s) => s.id === id)

  if (has('recentSale')) asks.push({ id: 'newOwner', vars: signal('recentSale').vars })
  if (has('benefitExpiring')) asks.push({ id: 'benefitExpiry', vars: signal('benefitExpiring').vars })
  if (has('ll97OverNow') || has('ll97Over2030')) {
    asks.push({ id: 'll97Plan', vars: (signal('ll97OverNow') || signal('ll97Over2030')).vars })
  }
  if (has('activePermits') || has('conversionPermit') || has('demolitionPermit')) {
    asks.push({ id: 'constructionTerms', vars: {} })
  }
  const violations = record.violations && !record.violations.error ? record.violations : null
  if (violations?.openTotal > 0) {
    asks.push({ id: 'openViolations', vars: { count: violations.openTotal, classC: violations.openByClass?.C || 0 } })
  }
  const distress = record.distress && !record.distress.error ? record.distress : null
  if (distress?.ecb?.active > 0) asks.push({ id: 'ecbBalance', vars: { count: distress.ecb.active } })
  return asks
}
