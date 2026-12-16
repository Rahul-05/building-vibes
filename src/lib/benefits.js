// Benefits check: one screener, shared answers, eight programs ranked by
// urgency and value. Deterministic pattern matching only — likely / worth
// checking / unlikely patterns, never an eligibility verdict; each program
// decides its own applications. Answers stay in component state, never in a
// URL or storage, and immigration status is never asked.
//
// Verified Dec 15, 2026 against primary sources (rules date-stamped in copy):
// - ACCESS NYC program pages (access.nyc.gov, last updated Dec 2, 2026):
//   Fair Fares (50% subway/eligible bus/Access-A-Ride, ages 18-64, yearly
//   income table below, available regardless of immigration status, OMNY card
//   by mail in ~3 weeks, identity/age/residency/income documents, apply at
//   nyc.gov/fairfares + ACCESS HRA app or in person); HEAP (Regular benefit
//   opened Nov 2, 2026, Emergency opens Jan 4, 2027, apply on ACCESS HRA or
//   paper form by mail, payments go to the utility/fuel vendor, heat included
//   in rent still counts); One Shot Deal (Emergency Assistance, case-by-case,
//   arrears/shutoff/homelessness, repayment may be required, citizenship or
//   immigration status is one factor HRA lists, documents, ACCESS HRA +
//   interview, HRA Infoline 718-557-1399); Homebase (at risk of shelter, no
//   need to wait for housing court, eviction prevention / emergency rental
//   assistance / benefits help, first-appointment documents, 311 or map by
//   ZIP, help finding resources even if not eligible); IDNYC (free photo ID,
//   ages 10+, regardless of immigration status, library/membership/bank uses,
//   walk-in days + Friday appointment release).
// - NYS OTDA HEAP page (otda.ny.gov): 2026-2027 Regular benefit opened
//   Nov 2, 2026; Emergency scheduled Jan 4, 2027; base amounts $21
//   (subsidized/group home, heat included), $45-$50 (heat included in rent),
//   $400 electric/gas, $700 wood/pellets/coal, $990 oil/kerosene/propane,
//   plus $61 Tier 1 and $35 vulnerable-member (60+, under 6, permanently
//   disabled) add-ons; monthly gross income limits below (60% state median
//   income). NYC applies on ACCESS HRA, paper LDSS-3421 by mail.
// - NYC IDNYC (nyc.gov/site/idnyc) + Applicant Document Guide Rev. 07/2025:
//   free for all New Yorkers ages 10+, valid 5 years at 16+, 4 points of
//   documents (3 identity incl. photo + date of birth, 1 NYC residency),
//   the city will not ask about immigration status (Executive Orders 34/41),
//   library card in all three systems, bank accounts at select institutions.
// - DSS CityFHEPS FAQ for clients in the community (DSS-7r, Jan 23, 2026):
//   gross income at or below 200% of the federal poverty level AND one of
//   four gated routes (veteran at risk, Pathway Home, qualifying-program
//   referral, eviction in court / evicted in past year plus shelter history,
//   Adult Protective Services, or rent-controlled home); apply only through
//   a Homebase office, no self-serve form; up to four renewals (five years).
//   The screener therefore signposts CityFHEPS, never patterns it "likely".
// - Rent Freeze (SCRIE/DRIE): household income $75,000 or less, 62+ or
//   disability, rent over one-third of income, regulated home — the Freeze
//   tool checks the home type; this screener only cross-links it.
// - ACCESS NYC (access.nyc.gov/about, NYC311 KA-02541): screen for 40+
//   city/state/federal benefits in about 10 steps, 11 languages, screening
//   does not start an application.
//
// Income is asked as a band, so income patterns are honest about the band:
// entirely under a limit reads "likely", straddling it reads "worth
// checking", entirely over reads "unlikely" for that program.

export const HOUSEHOLD_SIZES = [1, 2, 3, 4, 5, 6] // 6 means 6 or more

// Fair Fares yearly income limits by household size (ACCESS NYC, Dec 2, 2026).
export const FAIR_FARES_LIMIT = { 1: 31920, 2: 43280, 3: 54640, 4: 66000, 5: 77360, 6: 88720 }
// HEAP maximum gross monthly income, 2026-2027 (OTDA).
export const HEAP_MONTHLY_LIMIT = { 1: 3563, 2: 4659, 3: 5756, 4: 6852, 5: 7948, 6: 9045 }
export const FREEZE_INCOME_LIMIT = 75000

// Band edges [low, high) in yearly household income; null high = open-ended.
export const INCOME_BANDS = {
  under20: [0, 20000],
  to32: [20000, 32000],
  to50: [32000, 50000],
  to75: [50000, 75000],
  over75: [75000, null],
  unsure: null,
}

export const BENEFIT_STEPS = ['household', 'income', 'who', 'burden', 'arrears', 'utility', 'transit']

// 'under' | 'straddle' | 'over' | 'unknown' for a band against a yearly limit.
function bandVs(band, limit) {
  const edges = INCOME_BANDS[band]
  if (!edges) return 'unknown'
  const [low, high] = edges
  if (high != null && high <= limit) return 'under'
  if (low > limit) return 'over'
  return 'straddle'
}

// answers: { household: 1..6, income: band id,
//   who: 'senior'|'disability'|'both'|'neither'|'under18'|'unsure',
//   burden: 'overHalf'|'thirdHalf'|'underThird'|'noHome'|'unsure',
//   arrears: 'none'|'behind'|'court'|'unsure',
//   utility: 'shutoff'|'behind'|'included'|'fine'|'unsure',
//   transit: 'daily'|'weekly'|'rarely'|'unsure' }
// Returns { crisis, counts: {likely, worth, unlikely}, results } with results
// ranked by urgency + value: [{ id, pattern, reasons: [ids] }].
export function assessBenefits(a) {
  const size = HOUSEHOLD_SIZES.includes(a.household) ? a.household : 1
  const ffLimit = FAIR_FARES_LIMIT[size]
  const heapAnnual = HEAP_MONTHLY_LIMIT[size] * 12
  const ffIncome = bandVs(a.income, ffLimit)
  const heapIncome = bandVs(a.income, heapAnnual)
  const freezeIncome = bandVs(a.income, FREEZE_INCOME_LIMIT)
  const seniorOrDisability = ['senior', 'disability', 'both'].includes(a.who)
  const crisis = a.arrears === 'court' || a.utility === 'shutoff'
  const housingRisk =
    a.arrears === 'court' || a.arrears === 'behind' || a.burden === 'overHalf' || a.burden === 'noHome'

  const programs = []

  // --- HEAP: seasonal, open now; shutoff/behind raises urgency ------------
  {
    const reasons = []
    let pattern
    if (heapIncome === 'over') {
      pattern = 'unlikely'
      reasons.push('heapIncomeOver')
    } else if (heapIncome === 'under') {
      pattern = 'likely'
      reasons.push('heapIncomeUnder')
    } else {
      pattern = 'worth'
      reasons.push(heapIncome === 'straddle' ? 'heapIncomeStraddle' : 'incomeUnsure')
    }
    if (a.utility === 'shutoff') reasons.push('heapShutoff')
    else if (a.utility === 'behind') reasons.push('heapBehind')
    else if (a.utility === 'included') reasons.push('heapIncluded')
    if (seniorOrDisability) reasons.push('heapVulnerable')
    const urgency = a.utility === 'shutoff' ? 40 : a.utility === 'behind' ? 22 : 8
    programs.push({ id: 'heap', pattern, reasons, score: urgency + 18 })
  }

  // --- Fair Fares: 18-64 + income table; transit need sets value ----------
  {
    const reasons = []
    let pattern
    if (a.who === 'under18') {
      pattern = 'unlikely'
      reasons.push('ffAgeUnder')
    } else if (ffIncome === 'over') {
      pattern = 'unlikely'
      reasons.push('ffIncomeOver')
    } else if (a.who === 'senior' || a.who === 'both') {
      // 62-64 still fits Fair Fares; 65+ points at MTA Reduced-Fare instead.
      pattern = 'worth'
      reasons.push('ffAgeSenior')
      if (ffIncome === 'under') reasons.push('ffIncomeUnder')
    } else if (ffIncome === 'under') {
      pattern = 'likely'
      reasons.push('ffIncomeUnder')
    } else {
      pattern = 'worth'
      reasons.push(ffIncome === 'straddle' ? 'ffIncomeStraddle' : 'incomeUnsure')
    }
    if (a.transit === 'rarely' && pattern !== 'unlikely') reasons.push('ffRarely')
    const value = a.transit === 'daily' ? 26 : a.transit === 'weekly' ? 16 : a.transit === 'rarely' ? 2 : 10
    programs.push({ id: 'fairfares', pattern, reasons, score: value })
  }

  // --- IDNYC: every NYC resident 10+; low urgency, near-universal ---------
  {
    const pattern = a.who === 'under18' ? 'worth' : 'likely'
    const reasons = [a.who === 'under18' ? 'idnycYoung' : 'idnycEveryone']
    programs.push({ id: 'idnyc', pattern, reasons, score: 4 })
  }

  // --- One Shot Deal: crisis grant, case-by-case, no published limit -----
  {
    const reasons = []
    let pattern
    const emergency = a.arrears === 'court' || a.arrears === 'behind' || a.utility === 'shutoff'
    if (emergency && a.income !== 'over75') {
      pattern = ['under20', 'to32', 'to50'].includes(a.income) ? 'likely' : 'worth'
      reasons.push(a.arrears === 'court' ? 'osdCourt' : a.arrears === 'behind' ? 'osdArrears' : 'osdShutoff')
    } else if (emergency) {
      pattern = 'worth'
      reasons.push('osdHigherIncome')
    } else if (a.arrears === 'unsure' || a.utility === 'behind') {
      pattern = 'worth'
      reasons.push('osdMaybe')
    } else {
      pattern = 'unlikely'
      reasons.push('osdNoEmergency')
    }
    const urgency = a.arrears === 'court' || a.utility === 'shutoff' ? 46 : a.arrears === 'behind' ? 34 : 0
    programs.push({ id: 'oneshot', pattern, reasons, score: urgency + 20 })
  }

  // --- Homebase: prevention before court; no hard income cutoff published -
  {
    const reasons = []
    let pattern
    if (housingRisk && a.income !== 'over75') {
      pattern = ['under20', 'to32', 'to50'].includes(a.income) ? 'likely' : 'worth'
      reasons.push(a.burden === 'noHome' ? 'hbNoHome' : a.arrears !== 'none' && a.arrears !== 'unsure' ? 'hbArrears' : 'hbBurden')
    } else if (housingRisk || a.burden === 'thirdHalf' || a.arrears === 'unsure') {
      pattern = 'worth'
      reasons.push(housingRisk ? 'hbHigherIncome' : 'hbStrain')
    } else {
      pattern = 'unlikely'
      reasons.push('hbStable')
    }
    const urgency = a.arrears === 'court' || a.burden === 'noHome' ? 42 : a.arrears === 'behind' ? 30 : a.burden === 'overHalf' ? 18 : 4
    programs.push({ id: 'homebase', pattern, reasons, score: urgency + 16 })
  }

  // --- CityFHEPS: signpost only — gated routes this screener cannot see --
  {
    const reasons = []
    let pattern
    if (ffIncome === 'over') {
      // Same 200%-of-poverty line as the Fair Fares table (DSS-7r).
      pattern = 'unlikely'
      reasons.push('cfIncomeOver')
    } else if (housingRisk) {
      pattern = 'worth'
      reasons.push('cfGated')
    } else {
      pattern = 'unlikely'
      reasons.push('cfStable')
    }
    const urgency = a.burden === 'noHome' || a.arrears === 'court' ? 30 : housingRisk ? 14 : 0
    programs.push({ id: 'cityfheps', pattern, reasons, score: urgency + 24 })
  }

  // --- Rent Freeze cross-link: 62+/disability, ≤$75k, rent over a third ---
  {
    const reasons = []
    let pattern
    const burdenFits = a.burden === 'overHalf' || a.burden === 'thirdHalf'
    if (a.who === 'neither' || a.who === 'under18') {
      pattern = 'unlikely'
      reasons.push('freezeWho')
    } else if (freezeIncome === 'over') {
      pattern = 'unlikely'
      reasons.push('freezeIncomeOver')
    } else if (seniorOrDisability && burdenFits && freezeIncome === 'under') {
      pattern = 'likely'
      reasons.push('freezeFits')
    } else if (seniorOrDisability || a.who === 'unsure') {
      pattern = 'worth'
      reasons.push(a.who === 'unsure' ? 'freezeWhoUnsure' : a.burden === 'underThird' ? 'freezeBurdenLow' : 'freezeCheck')
    } else {
      pattern = 'worth'
      reasons.push('freezeCheck')
    }
    programs.push({ id: 'freeze', pattern, reasons, score: seniorOrDisability ? 28 : 6 })
  }

  // --- ACCESS NYC: the full official screener, always worth routing to ----
  programs.push({ id: 'access', pattern: 'worth', reasons: ['accessMore'], score: 1 })

  const patternPoints = { likely: 60, worth: 30, unlikely: 0 }
  const order = ['oneshot', 'homebase', 'heap', 'cityfheps', 'freeze', 'fairfares', 'idnyc', 'access']
  const results = programs
    .map((p) => ({ ...p, total: patternPoints[p.pattern] + p.score }))
    .sort((x, y) => y.total - x.total || order.indexOf(x.id) - order.indexOf(y.id))
    .map(({ id, pattern, reasons }) => ({ id, pattern, reasons }))

  const counts = { likely: 0, worth: 0, unlikely: 0 }
  for (const r of results) counts[r.pattern]++

  return {
    crisis,
    counts,
    results,
    limits: { fairFares: ffLimit, heapMonthly: HEAP_MONTHLY_LIMIT[size], freeze: FREEZE_INCOME_LIMIT },
  }
}
