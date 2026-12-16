// Affordable lottery pre-check: deterministic band pattern, no network, nothing
// stored, and it never applies for anyone. It places a household income against
// HPD's published AMI ceilings so a visitor can tell which lottery bands are
// worth reading on Housing Connect, where every listing sets its own minimum
// and maximum and is the only word that counts.
//
// Verified Dec 15, 2026 against HPD's 2026 income eligibility chart
// (https://www.nyc.gov/assets/hpd/downloads/pdfs/services/affordable-housing-income-eligibility.pdf):
// 100% AMI by household size 1 to 8 below; band ceilings are that figure times
// the band percent (30% for 1 person: $35,640, 165% for 8: $369,435, matching
// the chart). Band names are HPD's: extremely low 0 to 30, very low 31 to 50,
// low 51 to 80, moderate 81 to 120, middle 121 to 165. Occupancy pattern from
// HPD's lottery guidance: studio 1 to 2 people, 1 bed 1 to 3, 2 bed 2 to 5,
// 3 bed 3 to 7, 4 bed 4 to 9. Figures are a dated snapshot: AMI resets yearly,
// so the UI dates them and sends people to the listing for current numbers.
export const AMI_YEAR = 2026
export const AMI_100 = { 1: 118800, 2: 135700, 3: 152700, 4: 169600, 5: 183200, 6: 196800, 7: 210400, 8: 223900 }
export const AMI_BANDS = [30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 165]
export const HOUSEHOLD_SIZES = [1, 2, 3, 4, 5, 6, 7, 8]

export function bandName(pctAmi) {
  if (pctAmi <= 30) return 'extremelyLow'
  if (pctAmi <= 50) return 'veryLow'
  if (pctAmi <= 80) return 'low'
  if (pctAmi <= 120) return 'moderate'
  if (pctAmi <= 165) return 'middle'
  return 'above'
}

// Apartment sizes whose occupancy pattern fits this household size.
export function unitSizesFor(household) {
  const sizes = [
    { id: 'studio', min: 1, max: 2 },
    { id: 'oneBed', min: 1, max: 3 },
    { id: 'twoBed', min: 2, max: 5 },
    { id: 'threeBed', min: 3, max: 7 },
    { id: 'fourBed', min: 4, max: 9 },
  ]
  return sizes.filter((s) => household >= s.min && household <= s.max).map((s) => s.id)
}

/**
 * answers: { household (1..8, 8 means 8 or more), income (gross yearly $) }
 * Returns the income as a percent of AMI for that household size, the HPD band
 * name, and every lottery band whose ceiling the income sits under. Sitting
 * under a ceiling is necessary, not sufficient: listings also set minimums
 * (usually tied to the rent), asset limits, and preferences. Copy says so.
 */
export function assessLottery({ household, income }) {
  const size = Math.min(8, Math.max(1, Math.round(household || 1)))
  const gross = Math.max(0, Number(income) || 0)
  const base = AMI_100[size]
  const pctAmi = base ? Math.round((gross / base) * 100) : 0
  const ceilings = AMI_BANDS.map((band) => ({
    band,
    ceiling: Math.round((base * band) / 100),
    under: gross <= Math.round((base * band) / 100),
  }))
  const lowestBand = ceilings.find((c) => c.under)?.band ?? null
  return {
    household: size,
    income: gross,
    base,
    pctAmi,
    bandName: bandName(pctAmi),
    ceilings,
    lowestBand,
    aboveAll: lowestBand === null,
    unitSizes: unitSizesFor(size),
    level: lowestBand === null ? 'yellow' : 'green',
    mood: lowestBand === null ? 'mixed' : 'happy',
  }
}
