// Succession screener + source-of-income kit: deterministic pattern checks
// over the visitor's own answers. No network, no AI, nothing stored. Pattern
// language only: a match is not a ruling that rights exist. Copy lives under
// succ.* / soi.* in the dictionaries.
//
// Facts verified Dec 15, 2026 against primary sources (see succ.sources /
// soi.sources):
// - Succession (HCR Fact Sheet #30, 11/2023, and HCR succession page): for
//   rent-stabilized and rent-controlled homes, a family member who resided
//   with the tenant as a primary resident for 2 years immediately before the
//   tenant's death or permanent departure may have the right to a renewal
//   lease (stabilized) or protection from eviction (controlled); 1 year if
//   the family member is a senior citizen (62 or older) or a disabled person
//   (permanent impairment, medically demonstrable, substantially limiting a
//   major life activity). Living there from the start of the tenancy or the
//   relationship also counts if shorter. "Family member" lists spouse, son,
//   daughter, stepchildren, parents, stepparents, siblings, grandparents,
//   grandchildren and in-laws, plus any other person who can prove emotional
//   and financial commitment and interdependence. Form RA-23.5 lets the tenant
//   notify the owner of family members who may be entitled; the owner may ask
//   no more than once in 12 months.
// - Source of income (NYC Human Rights Law, Admin Code 8-107(5); HRA SOI
//   page; NY State Human Rights Law Exec Law 292(36) + 296(5), DHR guidance
//   2020): refusing to rent or show a home because rent is paid with CityFHEPS,
//   FHEPS, Section 8, Cash Assistance or another lawful source is unlawful.
//   NYC: owners of buildings with at least 3 units, and brokers working with
//   them, must screen voucher holders the same way; state law applies to all
//   landlords with very limited exceptions. Warning patterns (HRA): extra
//   cash deposit or guarantor beyond the security voucher, minimum income or
//   credit score demanded when the voucher covers the full rent, refusing to
//   show units within the voucher level. CCHR complaints must be filed within
//   1 year of the last act (CCHR file-a-complaint page); CCHR (212) 416-0197;
//   HRA Rental Assistance Hotline via DSS OneNumber 718-557-1399.

export const RELATIONSHIPS = ['spouse', 'child', 'parent', 'sibling', 'grand', 'inlaw', 'other']
export const EVIDENCE_ITEMS = [
  'idAddress', 'mail', 'taxes', 'voter', 'bills', 'bank', 'medical', 'school', 'photos',
]

const monthsBetween = (from, to) => {
  if (!from || !to) return null
  const a = Date.parse(from)
  const b = Date.parse(to)
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) return null
  return Math.floor((b - a) / (86400000 * 30.4375))
}

// answers: { regulated, relationship, movedIn, tenantLeft, tenantStatus,
// seniorDisabled: 'yes'|'no', fromStart: 'yes'|'no', evidence: [] }
export function assessSuccession(answers = {}, todayIso = '') {
  const requiredYears = answers.seniorDisabled === 'yes' ? 1 : 2
  const end = answers.tenantStatus === 'still' ? todayIso : answers.tenantLeft || todayIso
  const months = monthsBetween(answers.movedIn, end)
  const listed = RELATIONSHIPS.includes(answers.relationship) && answers.relationship !== 'other'
  const otherPerson = answers.relationship === 'other'
  const timeMet =
    answers.fromStart === 'yes' || (months != null && months >= requiredYears * 12)
  const close =
    !timeMet && months != null && months >= requiredYears * 12 - 6
  let pattern
  if (answers.regulated === 'no') pattern = 'notRegulated'
  else if (answers.regulated !== 'yes') pattern = 'unsureRegulated'
  else if (timeMet && listed) pattern = 'strong'
  else if (timeMet && otherPerson) pattern = 'proveBond'
  else if (close) pattern = 'close'
  else pattern = 'gaps'
  return {
    requiredYears, months, listed, otherPerson, timeMet, close, pattern,
    evidenceCount: (answers.evidence || []).length,
  }
}

export const VOUCHERS = ['cityfheps', 'fheps', 'section8', 'cash', 'other']
export const DENIAL_PATTERNS = [
  'noVouchers', 'wontShow', 'extraDeposit', 'minIncome', 'creditScore', 'ghosted', 'other',
]

const filledDenial = (e) => Boolean(e && (e.date || e.what?.trim() || e.who?.trim()))
export const filledDenials = (entries = []) => entries.filter(filledDenial)

export function tallySoi(entries = [], patterns = []) {
  const filled = filledDenials(entries)
  const dates = filled.map((e) => e.date).filter(Boolean).sort()
  const last = dates[dates.length - 1] || ''
  // CCHR: complaint within 1 year of the last alleged act.
  let deadline = ''
  if (last) {
    const d = new Date(`${last}T12:00:00`)
    d.setFullYear(d.getFullYear() + 1)
    deadline = d.toISOString().slice(0, 10)
  }
  const pattern =
    filled.length === 0 && patterns.length === 0
      ? 'empty'
      : filled.length >= 2 || patterns.length >= 2
        ? 'pattern'
        : 'starting'
  return { count: filled.length, patterns, last, deadline, pattern }
}
