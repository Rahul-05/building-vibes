// True monthly cost: rent is only one line. Every other line is an
// editable monthly guess, and the total is a range, never a point: each
// category carries a swing (how far a real month can plausibly land from
// the guess) and the range sums the swings. One-time fees are spread over
// the lease term; a refundable deposit is not a cost and is never added.
// Defaults are starting guesses for the visitor to change, not published
// prices — the UI labels them that way and shows the assumptions.

export const COST_LINES = [
  { id: 'utilities', swing: 0.3, fallback: 150 },
  { id: 'transit', swing: 0.15, fallback: 130 },
  { id: 'laundry', swing: 0.4, fallback: 40 },
  { id: 'groceries', swing: 0.2, fallback: 450 },
  { id: 'pet', swing: 0.25, fallback: 0 },
  { id: 'childcare', swing: 0.1, fallback: 0 },
  { id: 'feesMonthly', swing: 0.1, fallback: 0 },
]

export const DEFAULT_COSTS = {
  rent: '',
  utilities: '150',
  transit: '130',
  laundry: '40',
  groceries: '450',
  pet: '0',
  childcare: '0',
  feesMonthly: '0',
  feesOnce: '0',
  leaseMonths: '12',
}

const amount = (v) => {
  const n = Number(String(v ?? '').replace(/[^0-9.]/g, ''))
  return Number.isFinite(n) && n > 0 ? n : 0
}

/**
 * values: string fields from DEFAULT_COSTS shape.
 * Returns { rent, lines: [{id, amount, low, high}], feesOnceMonthly,
 * leaseMonths, extraLow, extraHigh, totalLow, totalHigh } or null when no
 * rent is entered yet. Ranges round to the nearest $10 in the UI.
 */
export function trueMonthlyCost(values) {
  const rent = amount(values.rent)
  if (!rent) return null
  const leaseMonths = Math.min(36, Math.max(1, Math.round(amount(values.leaseMonths) || 12)))
  const lines = COST_LINES.map(({ id, swing }) => {
    const amt = amount(values[id])
    return { id, amount: amt, low: amt * (1 - swing), high: amt * (1 + swing), swing }
  })
  const feesOnceMonthly = amount(values.feesOnce) / leaseMonths
  const extraLow = lines.reduce((s, l) => s + l.low, 0) + feesOnceMonthly
  const extraHigh = lines.reduce((s, l) => s + l.high, 0) + feesOnceMonthly
  return {
    rent,
    lines,
    feesOnce: amount(values.feesOnce),
    feesOnceMonthly,
    leaseMonths,
    extraLow,
    extraHigh,
    totalLow: rent + extraLow,
    totalHigh: rent + extraHigh,
  }
}

export const round10 = (n) => Math.round(n / 10) * 10
