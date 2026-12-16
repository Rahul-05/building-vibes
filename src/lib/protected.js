// "Am I protected?" screener: deterministic pattern matching over the renter's
// answers. No network, no AI, nothing stored. Pattern language only (matches /
// unclear / points away), never a legal verdict; copy lives in the dictionary
// under protected.*. Only DHCR/HCR or a court can confirm a specific home.
//
// Verified Dec 15, 2026 against primary sources:
// - NYC rent-increase guide (nyc.gov/main/services/rent-increase-guide): a home
//   is more likely rent-stabilized if the building has six or more units and
//   was built before 1974; meeting both does not prove it, and some newer
//   buildings are stabilized (tax-benefit programs). Check the lease, then
//   request the rent history: call HCR 1-833-499-0343, menu "tenant apartment
//   rent history", full address + apartment number.
// - HCR "Most Common Rent Regulation Issues for Tenants"
//   (hcr.ny.gov/most-common-rent-regulation-issues-tenants): owners register
//   rents annually with DHCR; rent history is confidential, released only to
//   the legal tenant/owner/representative; request online (mailed to the
//   apartment), at a borough rent office by appointment with photo ID + proof
//   of tenancy, or by form REC-1 with proof of tenancy. Stabilized tenants
//   must be offered a 1- or 2-year renewal at Rent Guidelines Board rates.
// - HCR Fact Sheet #1 (hcr.ny.gov/fact-sheet-1): stabilization generally
//   covers buildings built after 1947 and before 1974, plus J-51/421-a/421-g
//   tax-benefit buildings; renewal for 1 or 2 years at the tenant's choice;
//   eviction only on grounds allowed by law.
// - NYC HPD Good Cause page (nyc.gov/site/hpd/services-and-information/
//   good-cause-eviction.page): law in effect April 20, 2024 for some
//   unregulated homes; no written lease needed; good-cause reasons listed
//   (nonpayment unless unreasonable increase, substantial lease violation,
//   nuisance/damage, vacate order, illegal use, refused access, owner/family
//   move-in with 65+/disability exception, demolition, off-market, refused
//   reasonable lease changes); local rent standard = inflation + 5%, max 10%,
//   currently 8.38% as of May 4, 2026, court decides reasonableness;
//   exemptions: small landlord (10 or fewer units statewide), owner-occupied
//   building with 10 or fewer units, condo/co-op, built on/after Jan 1, 2009
//   (covered 30 years after certificate of occupancy), rent above 245% of
//   Fair Market Rent, already-regulated and income-restricted homes, job-
//   provided, seasonal, hotel, dormitory, manufactured, religious, and care
//   homes; landlord must give the Good Cause applicability notice (RPL 231-c)
//   on new/renewal lease, nonrenewal, increase over 5%, rent demand, filing.
// - DHCR Good Cause notice, Aug 2026 (hcr.ny.gov/good-cause-eviction-law-
//   notice-august-2026): 245% FMR thresholds and 8.38% standard, shared with
//   src/lib/renewal.js so the figures have one home.

import { FMR_245, GOOD_CAUSE_STANDARD_PCT, parseAmount } from './renewal.js'

export { FMR_245, GOOD_CAUSE_STANDARD_PCT }

// Good Cause questions only matter when the home is not already regulated:
// a stabilized or otherwise regulated home sits outside Good Cause, and a
// condo/co-op is exempt on its face. Everyone else gets the full set.
export function stepsFor(answers) {
  const base = ['lease', 'built', 'units', 'kind']
  if (answers.lease === 'stabilized' || answers.kind === 'regulated' || answers.kind === 'condoCoop') return base
  return [...base, 'owner', 'notice', 'rent']
}

// answers: { lease: 'stabilized'|'market'|'unsure',
//   built: 'before1974'|'mid'|'after2009'|'unsure',
//   units: 'sixPlus'|'underSix'|'unsure',
//   kind: 'rental'|'condoCoop'|'regulated'|'unsure',
//   owner: 'ownerSmall'|'smallLandlord'|'bigger'|'unsure',
//   notice: 'covered'|'exempt'|'none'|'unsure', rent, bedrooms }
// Returns { level, mood, stabilized: {pattern, reasons}, goodCause:
// {pattern, reasons, exemptions: [ids matched]}, threshold, overThreshold }.
// Reason/exemption ids map to protected.reason.<id> / protected.exempt.<id>.
export function assessProtected(answers) {
  const rent = parseAmount(answers.rent)
  const threshold = FMR_245[answers.bedrooms] ?? null
  const overThreshold = threshold != null && rent != null && rent > threshold

  // --- Rent-stabilized pattern ---------------------------------------------
  const stabReasons = []
  let stabPattern
  if (answers.lease === 'stabilized') {
    stabPattern = 'strong'
    stabReasons.push({ id: 'stabLease', level: 'green' })
  } else if (answers.built === 'before1974' && answers.units === 'sixPlus') {
    stabPattern = 'strong'
    stabReasons.push({ id: 'stabClassic', level: 'green' })
    if (answers.lease === 'market') stabReasons.push({ id: 'stabLeaseMarket', level: 'yellow' })
  } else if (
    (answers.built === 'before1974' && answers.units === 'unsure') ||
    (answers.units === 'sixPlus' && answers.built === 'unsure')
  ) {
    stabPattern = 'possible'
    stabReasons.push({ id: 'stabHalf', level: 'yellow' })
  } else if (answers.built === 'unsure' && answers.units === 'unsure') {
    stabPattern = 'unclear'
    stabReasons.push({ id: 'stabUnknown', level: 'yellow' })
  } else {
    stabPattern = 'weak'
    if (answers.units === 'underSix') stabReasons.push({ id: 'stabFewUnits', level: 'yellow' })
    if (answers.built === 'mid' || answers.built === 'after2009') stabReasons.push({ id: 'stabNewer', level: 'yellow' })
    if (answers.lease === 'market') stabReasons.push({ id: 'stabLeaseMarket', level: 'yellow' })
  }
  // Newer buildings can still be stabilized through tax-benefit programs.
  if (stabPattern !== 'strong' && (answers.built === 'mid' || answers.built === 'after2009')) {
    stabReasons.push({ id: 'stabTaxBenefit', level: 'yellow' })
  }
  if (answers.kind === 'condoCoop') stabReasons.push({ id: 'stabCondo', level: 'yellow' })

  // --- Good Cause pattern ----------------------------------------------------
  const exemptions = []
  if (answers.owner === 'smallLandlord') exemptions.push('small')
  if (answers.owner === 'ownerSmall') exemptions.push('ownerSmall')
  if (answers.built === 'after2009') exemptions.push('newBuild')
  if (answers.kind === 'condoCoop') exemptions.push('condo')
  if (answers.kind === 'regulated' || answers.lease === 'stabilized') exemptions.push('regulated')
  if (overThreshold) exemptions.push('highRent')

  const gcReasons = []
  let gcPattern
  if (answers.lease === 'stabilized' || answers.kind === 'regulated') {
    gcPattern = 'regulated'
    gcReasons.push({ id: 'gcRegulated', level: 'green' })
  } else if (answers.notice === 'covered' && exemptions.length === 0) {
    gcPattern = 'covered'
    gcReasons.push({ id: 'gcNoticeCovered', level: 'green' })
  } else if (answers.notice === 'covered' && exemptions.length > 0) {
    // The landlord's own notice and the facts point different ways: verify.
    gcPattern = 'unclear'
    gcReasons.push({ id: 'gcConflict', level: 'yellow' })
  } else if (exemptions.length > 0) {
    gcPattern = 'exempt'
    gcReasons.push({ id: 'gcExemptSignal', level: 'yellow' })
    if (answers.notice === 'exempt') gcReasons.push({ id: 'gcNoticeExempt', level: 'yellow' })
    if (answers.notice === 'none') gcReasons.push({ id: 'gcNoNotice', level: 'yellow' })
  } else if (
    answers.built !== 'unsure' &&
    answers.owner === 'bigger' &&
    answers.kind === 'rental' &&
    rent != null &&
    !overThreshold
  ) {
    gcPattern = 'covered'
    gcReasons.push({ id: 'gcNoExemption', level: 'green' })
    if (answers.notice === 'none') gcReasons.push({ id: 'gcNoNotice', level: 'yellow' })
    if (answers.notice === 'unsure') gcReasons.push({ id: 'gcNoticeUnsure', level: 'yellow' })
  } else {
    gcPattern = 'unclear'
    gcReasons.push({ id: 'gcUnknown', level: 'yellow' })
    if (answers.notice === 'none') gcReasons.push({ id: 'gcNoNotice', level: 'yellow' })
    if (answers.notice === 'exempt') gcReasons.push({ id: 'gcNoticeExempt', level: 'yellow' })
    if (rent == null) gcReasons.push({ id: 'gcRentSkipped', level: 'yellow' })
  }
  if (overThreshold) gcReasons.push({ id: 'gcOverThreshold', level: 'yellow' })

  const matched = stabPattern === 'strong' || gcPattern === 'covered' || gcPattern === 'regulated'
  const away = stabPattern === 'weak' && gcPattern === 'exempt'
  const level = matched ? 'green' : 'yellow'
  return {
    level,
    mood: matched ? 'happy' : 'mixed',
    outcome: matched ? 'match' : away ? 'away' : 'unclear',
    stabilized: { pattern: stabPattern, reasons: stabReasons },
    goodCause: { pattern: gcPattern, reasons: gcReasons, exemptions },
    rent,
    threshold,
    overThreshold,
    standard: GOOD_CAUSE_STANDARD_PCT,
  }
}
