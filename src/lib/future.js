// Building Future signals: transparent pattern list, never a prediction.
// Every signal names its input (dataset, date, amount) so the renter can
// see exactly why it fired. There is no total score and no default/foreclosure
// claim: a mortgage, a sale, or a benefit expiry is a recorded fact with a
// date, and what it means for rent or stability is not in the data.
//
// LL97 estimate, verified Dec 15, 2026 against primary sources:
// - Penalty: NYC DOB Local Law 97 enforcement material (nyc.gov) states the
//   Article 320 penalty as (reported emissions - limit) x $268 per metric
//   ton CO2e over the limit, per year; the statute sets it as a maximum and
//   DOB mitigation / good-faith pathways can reduce or defer it.
// - Multifamily Housing limits (1 RCNY 103-14 property-type factors):
//   0.00675 tCO2e/sq ft for 2024-2029, 0.003346640 for 2030-2034.
// - Inputs are LL84 self-reported whole-building GHG and gross floor area.
//   LL84/Portfolio Manager coefficients differ from LL97 coefficients, the
//   building may follow the Article 321 affordable-housing pathway, and
//   mixed-use space splits are not in the row we read. So the dollar figure
//   is an exposure estimate labeled as such, never a fine owed. Only the
//   Multifamily Housing factor is applied; other property types get their
//   GHG and floor area shown with no limit math, because their factors were
//   not verified here.

export const LL97_PENALTY_PER_TON = 268
export const LL97_MULTIFAMILY = { limit2029: 0.00675, limit2030: 0.00334664 }

export function ll97Estimate(ghg) {
  if (!ghg || ghg.ghgTons == null || !ghg.grossSqFt) return null
  const base = {
    reportYear: ghg.reportYear,
    propertyType: ghg.propertyType,
    grossSqFt: ghg.grossSqFt,
    ghgTons: ghg.ghgTons,
    energyStar: ghg.energyStar ?? null,
    intensityKgSqFt: (ghg.ghgTons * 1000) / ghg.grossSqFt,
  }
  if (ghg.propertyType !== 'Multifamily Housing') return { ...base, multifamily: false }
  const period = (factor) => {
    const limitTons = ghg.grossSqFt * factor
    const overTons = Math.max(0, ghg.ghgTons - limitTons)
    return { limitTons, overTons, exposure: overTons * LL97_PENALTY_PER_TON }
  }
  return {
    ...base,
    multifamily: true,
    through2029: period(LL97_MULTIFAMILY.limit2029),
    from2030: period(LL97_MULTIFAMILY.limit2030),
  }
}

const DEED_TYPES = ['DEED', 'DEEDO', 'DEED, RC', 'DEEDP']
const MORTGAGE_TYPES = ['MTGE', 'M&CON']
const yearsBetween = (iso, now) => (now - new Date(`${iso}T12:00:00`)) / (365.25 * 24 * 3600 * 1000)

/**
 * record -> { signals: [{ id, vars }], checked: [ids with no pattern] }
 * Signal copy lives at future.signal.<id> with the inputs as vars.
 * `now` is injectable for SSR checks.
 */
export function futureSignals(record, now = new Date()) {
  const future = record.future && !record.future.error ? record.future : null
  const distress = record.distress && !record.distress.error ? record.distress : null
  const construction = record.construction && !record.construction.error ? record.construction : null
  const signals = []
  const checked = []
  const push = (id, vars = {}) => signals.push({ id, vars })
  const quiet = (id) => checked.push(id)

  const docs = future?.acris?.docs || []
  const ofType = (types) => docs.filter((d) => types.includes(d.type))
  const deeds = ofType(DEED_TYPES)
  const mortgages = ofType(MORTGAGE_TYPES)
  const pricedDeed = deeds.find((d) => d.amount > 0)
  const latestMortgage = mortgages[0] || null

  if (future?.acris?.covered === false) {
    // Staten Island: no ACRIS check happened; say so as its own signal line.
    push('acrisNotCovered')
  } else if (future?.sources?.acris) {
    if (pricedDeed && yearsBetween(pricedDeed.date, now) <= 3) {
      push('recentSale', { date: pricedDeed.date, amount: pricedDeed.amount, lots: pricedDeed.lots || 1 })
    } else quiet('recentSale')

    if (latestMortgage && yearsBetween(latestMortgage.date, now) <= 3) {
      push('recentMortgage', { date: latestMortgage.date, amount: latestMortgage.amount, lots: latestMortgage.lots || 1 })
    } else quiet('recentMortgage')

    const assignments = ofType(['ASST']).filter((d) => yearsBetween(d.date, now) <= 5)
    if (assignments.length >= 2) push('loanAssignments', { count: assignments.length, date: assignments[0].date })
    else quiet('loanAssignments')

    const liens = ofType(['TLS', 'JUDG', 'FL', 'LOCC'])
    if (liens.length) {
      push('recordedLiens', {
        count: liens.length,
        types: [...new Set(liens.map((d) => d.type))].join(', '),
        date: liens[0].date,
      })
    } else quiet('recordedLiens')
  }

  // Benefit expiry inside five years: J51/421G abatement windows and the
  // 421-a exemption window. Expiry changes the owner's tax bill and, for
  // 421-a/J51, is tied to rent-regulation terms; the signal only dates it.
  const horizon = new Date(now)
  horizon.setFullYear(horizon.getFullYear() + 5)
  let benefitSignal = false
  for (const a of future?.abatements || []) {
    if (a.ends && new Date(`${a.ends}T12:00:00`) <= horizon && new Date(`${a.ends}T12:00:00`) >= now) {
      push('benefitExpiring', { code: a.code, date: a.ends })
      benefitSignal = true
    }
  }
  const ex = future?.exemption421a
  if (ex?.endsYear && ex.endsYear <= horizon.getFullYear() && ex.endsYear >= now.getFullYear()) {
    push('benefitExpiring', { code: '421-a', date: `${ex.endsYear}-06-30`, yearOnly: true })
    benefitSignal = true
  }
  if (future?.sources?.abatements || future?.sources?.exemption421a) {
    if (!benefitSignal) quiet('benefitExpiring')
  }

  const estimate = ll97Estimate(future?.ghg)
  if (estimate?.multifamily) {
    if (estimate.through2029.overTons > 0) {
      push('ll97OverNow', { tons: Math.round(estimate.through2029.overTons), exposure: Math.round(estimate.through2029.exposure), year: estimate.reportYear })
    } else if (estimate.from2030.overTons > 0) {
      push('ll97Over2030', { tons: Math.round(estimate.from2030.overTons), exposure: Math.round(estimate.from2030.exposure), year: estimate.reportYear })
    } else quiet('ll97')
  }

  if (construction) {
    const demolition = construction.items.find((i) => i.active && /demolition/i.test(i.work))
    const conversion = construction.items.find(
      (i) => i.active && /new building|major alteration/i.test(`${i.work} ${i.detail || ''}`),
    )
    if (demolition) push('demolitionPermit', { date: demolition.issued })
    if (conversion) push('conversionPermit', { work: conversion.work, date: conversion.issued })
    if (!demolition && !conversion) {
      if (construction.active > 0) push('activePermits', { count: construction.active })
      else quiet('activePermits')
    }
  }

  if (distress?.taxLien) push('taxLienList', { date: distress.taxLien.latestMonth })
  if (distress?.ecb?.active > 0 && distress.ecb.balanceDue > 0) {
    push('ecbBalance', { count: distress.ecb.active, amount: Math.round(distress.ecb.balanceDue) })
  }

  return { signals, checked, estimate, deeds, mortgages, latestMortgage, pricedDeed }
}
