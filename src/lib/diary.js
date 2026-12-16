// Harassment diary + HP packet: deterministic tallies over the visitor's own
// entries. No network, no AI, nothing stored. Pattern language only: an entry
// is something the visitor recorded, never a finding that harassment occurred.
// Copy lives under diary.* / hp.* in the dictionaries.
//
// Facts verified Dec 15, 2026 against primary sources (see diary.sources /
// hp.sources):
// - Harassment (HPD tenant harassment FAQ, Jan 2023; NYC311 KA-01042): any act
//   or omission by or on behalf of an owner that causes or is intended to
//   cause a tenant to surrender or waive rights in their unit. Examples:
//   threats/intimidation incl. late-night calls, repeated interruptions of
//   heat/water/electric, failure to repair reported conditions, unjustified
//   eviction notices or illegal lockouts, repeated buyout pressure, threats
//   over immigration status. File complaints with 311 and say you believe you
//   are being harassed; HPD Anti-Harassment Unit via 311; Tenant Helpline via
//   311 for free legal help; tenants can bring a harassment claim in Housing
//   Court. Call 911 for lockouts or willful deprivation of essential services
//   (NYC311).
// - CONH (HPD Certification of No Harassment page): owners of SROs, certain
//   special-district buildings, and buildings on the CONH pilot program list
//   (pilot extended to Sep 27, 2026) must get a CONH before DOB permits for
//   demolition or change of use/occupancy; HPD notifies tenants and
//   investigates harassment during the inquiry period. It is the owner's
//   application, not the tenant's — the diary is evidence if asked.
// - HP case (NY Courts, NYC Housing Court Q&A + fees + forms pages): a tenant
//   can start an HP case for repairs in the home or public areas; list every
//   condition on the HP Petition and ask for a housing inspection; issuing a
//   notice of petition costs $45; fees payable by cash (exact change),
//   certified check, money order or bank check to "Clerk of the Civil Court";
//   fee waiver (poor person's relief) exists, form CIV-GP-15; HP forms include
//   Order to Show Cause + Verified Petition CIV-LT-66 and Inspection Request
//   CIV-LT-61. First notify the landlord/super; call 311 for an HPD inspection.
// - Borough Housing Courts (NY Courts help-center + county pages): Bronx
//   1118 Grand Concourse 10456; Brooklyn 141 Livingston St 11201; Manhattan
//   111 Centre St 10013; Queens 89-17 Sutphin Blvd, Jamaica 11435; Staten
//   Island 927 Castleton Ave 10310.

export const INCIDENT_TYPES = [
  'threats', 'services', 'repairs', 'lockout', 'buyout', 'visits', 'notices', 'other',
]
// Types that match the urgent pattern class (lockout / shutoff / threats).
export const URGENT_TYPES = ['lockout', 'services', 'threats']
export const EVIDENCE_KINDS = ['photo', 'text', 'voicemail', 'letter', 'video', 'none']

const filled = (e) => Boolean(e && (e.date || e.what?.trim() || e.type))
export const filledIncidents = (incidents = []) => incidents.filter(filled)

export function tallyDiary(incidents = []) {
  const entries = filledIncidents(incidents)
  const types = [...new Set(entries.map((e) => e.type).filter(Boolean))]
  const urgent = entries.filter((e) => URGENT_TYPES.includes(e.type)).length
  const withEvidence = entries.filter((e) =>
    (e.evidence || []).some((k) => k && k !== 'none'),
  ).length
  const withWitness = entries.filter((e) => e.witness?.trim()).length
  const reported = entries.filter((e) => e.reported?.trim()).length
  const dates = entries.map((e) => e.date).filter(Boolean).sort()
  const spanDays =
    dates.length > 1
      ? Math.round((Date.parse(dates[dates.length - 1]) - Date.parse(dates[0])) / 86400000)
      : 0
  const pattern =
    entries.length === 0
      ? 'empty'
      : urgent > 0
        ? 'urgent'
        : entries.length >= 3 || types.length >= 2
          ? 'pattern'
          : 'starting'
  return {
    count: entries.length, types, urgent, withEvidence, withWitness,
    reported, spanDays, first: dates[0] || '', last: dates[dates.length - 1] || '',
    pattern,
  }
}

export const HP_CONDITIONS = [
  'heat', 'hotWater', 'leak', 'mold', 'pests', 'electric', 'gas', 'water',
  'windows', 'locks', 'ceiling', 'elevator', 'trash', 'other',
]
// Conditions in the serious pattern class for sorting the packet.
export const HP_SERIOUS = ['heat', 'hotWater', 'electric', 'gas', 'water', 'locks', 'ceiling']

export const BOROUGHS = ['bronx', 'brooklyn', 'manhattan', 'queens', 'statenIsland']
export const COURTS = {
  bronx: '1118 Grand Concourse, Bronx, NY 10456',
  brooklyn: '141 Livingston Street, Brooklyn, NY 11201',
  manhattan: '111 Centre Street, New York, NY 10013',
  queens: '89-17 Sutphin Boulevard, Jamaica, NY 11435',
  statenIsland: '927 Castleton Avenue, Staten Island, NY 10310',
}
export const HP_FEE = 45

export function assessHp(answers = {}) {
  const conditions = HP_CONDITIONS.filter((c) => (answers.conditions || []).includes(c))
  const serious = conditions.filter((c) => HP_SERIOUS.includes(c))
  const srs = (answers.srs || '').split(/[\s,;]+/).filter(Boolean)
  const told = Boolean(answers.toldDate || answers.toldHow?.trim())
  const pattern =
    conditions.length === 0 ? 'empty' : serious.length > 0 ? 'serious' : 'listed'
  return { conditions, serious, srs, told, pattern }
}
