// Buyout evaluator + roommate + sublet/assignment: three small calculators
// in one overlay. Deterministic math only, pattern language, never a verdict
// on whether to take an offer, charge a share, or sign anything. Answers stay
// in component state, never in a URL or storage. Market rent is always the
// visitor's own estimate; this file invents no rent source.
//
// Verified Dec 15, 2026 against primary sources (rules date-stamped in copy):
// - NYC HPD Tenant Harassment page (nyc.gov/site/hpd): a buyout offer counts
//   as harassment when made with threats, intimidation or obscene language,
//   at the workplace without written permission, or with false information,
//   and contacting a tenant about a buyout without the required written
//   disclosures (purpose and owner contact, right to reject and stay, right
//   to a lawyer and HPD legal services info, the 180 day no-contact right
//   after written refusal, median asking rent in the community district).
//   HPD: do not sign without legal assistance; tenants can reject and stay;
//   free legal help for low-income tenants; report via 311.
// - NYS Attorney General, Tenant harassment NYC (ag.ny.gov): same written
//   disclosure list plus local rent information and a statement that a
//   buyout may mean relocating and that employment or credit history may
//   affect renting again; missing writing or missing items, or contact
//   within 180 days of written refusal, is harassment; HP proceeding in
//   Housing Court; HCR complaint route for regulated tenants
//   (1-866-275-3427).
// - HPD Buyout Agreement Law page (Local Law 102 of 2019): after a signed
//   buyout agreement the owner must email HPD within 90 days with owner
//   name, unit address, amount or other consideration, execution date, and
//   months left on the lease (unlimited when the tenant has renewal rights).
// - Real Property Law 235-f (nysenate.gov/legislation/laws/RPP/235-F): a
//   lease cannot restrict occupancy to the tenant(s) and immediate family;
//   one named tenant may have immediate family, one additional occupant and
//   that occupant's dependent children; with two or more named tenants,
//   tenants plus occupants may not exceed the number named on the lease;
//   tenant or spouse must live there as primary residence; tenant tells the
//   landlord the occupant's name within 30 days of move-in or of a request;
//   an occupant gains no right to stay after the tenant leaves without the
//   landlord's express written permission; waiver clauses are void; code
//   and overcrowding limits still apply.
// - Rent Stabilization Code 2525.7(b) and HCR Leases page (hcr.ny.gov/leases):
//   in a stabilized home a roommate may not be charged more than a
//   proportionate share: legal regulated rent divided by tenants named on
//   the lease plus occupants (spouse, tenant family member and occupant's
//   dependent child excluded from the count); one roommate means at most
//   half. Overcharge complaint to HCR. Rent control: roommate charge may
//   not exceed the legal rent. Named tenants stay liable for the full rent.
// - Real Property Law 226-b (nysenate.gov/legislation/laws/RPP/226-B):
//   assignment needs owner written consent, which may be withheld without
//   cause; if unreasonably withheld the sole remedy is release from the
//   lease on 30 days notice at the tenant's request. Sublet right applies
//   in dwellings of four or more units: advance written consent, not to be
//   unreasonably withheld; request by certified mail, return receipt
//   requested, with term, subtenant name and addresses, reason, tenant's
//   address during the sublet, cotenant or guarantor consent, lease and
//   proposed sublease copies; landlord may ask for more information within
//   10 days after mailing; landlord must send consent or reasons within
//   30 days after the request mailing or the added information, whichever
//   is later; silence is deemed consent; prime tenant stays liable;
//   noncompliant sublet or assignment is a substantial breach of lease.
// - HCR Fact Sheet #7, Sublets, Assignments and Illusory Tenancies
//   (FS-07, 07/2022): stabilized request mailed no less than 30 days before
//   the proposed sublet; sublet allowance only as set by the Rent
//   Guidelines Board order on a renewal lease and may be passed on; fully
//   furnished sublet may add at most 10 percent of lawful rent; no key
//   money or overcharge, subtenant may file form RA-89 and HCR orders
//   three times an overcharge refunded; sublease may run past the prime
//   lease term and the prime tenant keeps renewal rights; no more than
//   two years of subletting in the four-year period before the sublease
//   end date; assignment conveys all rights, sublet is a temporary absence
//   with intent to return; rent control sublet rules differ (owner written
//   consent, primary residence, no set time limit, no allowance without
//   HCR approval).
// - NYC HRA Legal Services for Tenants (nyc.gov/site/hra): free Right to
//   Counsel help in every ZIP code regardless of immigration status for
//   eviction cases; other housing questions via 311 Tenant Helpline and
//   Housing Court Answers 718-557-1379 / 212-962-4795.

export const BUYOUT_FLAGS = ['sameDay', 'threats', 'cash', 'noWriting', 'workplace', 'repeat', 'falseInfo']
// Flags that match the HPD/AG harassment list on their face. Same-day
// pressure and cash are pressure patterns, shown as red flags to slow down,
// not stated as harassment by themselves.
export const HARASSMENT_PATTERN_FLAGS = ['threats', 'noWriting', 'workplace', 'falseInfo']

const num = (v) => {
  const n = Number(String(v ?? '').replace(/[^0-9.]/g, ''))
  return Number.isFinite(n) ? n : 0
}
export const parseMoney = num

// Buyout math. monthlyDiff is market minus current (the visitor's estimate);
// surrendered is that difference over the years they would likely stay.
// Pattern: 'pressure' when a harassment-list flag is present, else how much
// of (surrendered + moving) the offer covers. Never "take it" or "refuse".
export function assessBuyout({ offer, current, market, years, moving, regulated, flags = [] }) {
  const o = num(offer)
  const cur = num(current)
  const mkt = num(market)
  const yrs = Math.max(0, num(years))
  const move = num(moving)
  const monthlyDiff = mkt - cur
  const surrendered = Math.max(0, monthlyDiff) * 12 * yrs
  const netOffer = o - move
  const monthsCovered = monthlyDiff > 0 ? netOffer / monthlyDiff : null
  const yearsCovered = monthsCovered == null ? null : monthsCovered / 12
  const totalCost = surrendered + move
  const gap = totalCost - o
  const pressure = flags.some((f) => HARASSMENT_PATTERN_FLAGS.includes(f))
  const anyFlag = flags.length > 0
  let pattern
  if (pressure) pattern = 'pressure'
  else if (monthlyDiff <= 0) pattern = 'nodiff'
  else if (o >= totalCost) pattern = 'covers'
  else if (o >= totalCost / 2) pattern = 'part'
  else pattern = 'small'
  return {
    offer: o, current: cur, market: mkt, years: yrs, moving: move, regulated,
    monthlyDiff, surrendered, netOffer, monthsCovered, yearsCovered,
    totalCost, gap, pressure, anyFlag, pattern,
    flagCount: flags.length,
  }
}

// Roommate share. Stabilized cap per RSC 2525.7(b): rent divided by
// (tenants named + occupants). The visitor enters those two counts already
// excluding spouse, family and dependent children, as the copy explains.
export function assessRoommate({ rent, named, occupants, charged, regulated }) {
  const r = num(rent)
  const n = Math.max(1, Math.round(num(named)) || 1)
  const occ = Math.max(1, Math.round(num(occupants)) || 1)
  const ch = num(charged)
  const people = n + occ
  const cap = r > 0 ? r / people : 0
  const over = regulated === 'stabilized' && ch > 0 ? ch - cap : 0
  // 235-f occupancy pattern: one named tenant, one occupant; more named
  // tenants, tenants plus occupants no more than the number named.
  const within235f = n === 1 ? occ <= 1 : people <= n
  let pattern
  if (!within235f) pattern = 'overcrowd'
  else if (regulated === 'stabilized' && ch > cap && ch > 0) pattern = 'overCap'
  else if (regulated === 'stabilized') pattern = 'withinCap'
  else pattern = 'noCap'
  return { rent: r, named: n, occupants: occ, charged: ch, regulated, people, cap, over, within235f, pattern }
}

const DAY = 86400000
function addDays(iso, days) {
  if (!iso) return null
  const d = new Date(`${iso}T12:00:00Z`)
  if (Number.isNaN(d.getTime())) return null
  return new Date(d.getTime() + days * DAY).toISOString().slice(0, 10)
}
export { addDays }

// Sublet timeline (RPL 226-b + HCR Fact Sheet #7 for stabilized homes).
// mailDate: day the certified request is mailed. extraDate: day any added
// information the landlord reasonably asked for is sent (optional).
// startDate: proposed sublet start. months: proposed length.
// priorMonths: months already sublet inside the four years before the
// proposed end date (stabilized two-of-four pattern).
export function assessSublet({ mailDate, extraDate, startDate, months, priorMonths, rent, charged, furnished, regulated }) {
  const m = Math.max(0, num(months))
  const prior = Math.max(0, num(priorMonths))
  const r = num(rent)
  const ch = num(charged)
  const askBy = addDays(mailDate, 10)
  const replyBase = extraDate && extraDate > (mailDate || '') ? extraDate : mailDate
  const replyBy = addDays(replyBase, 30)
  const mailBy = addDays(startDate, -30)
  const mailLate = Boolean(mailDate && mailBy && mailDate > mailBy)
  const cap = regulated === 'stabilized' && r > 0 ? r * (furnished === 'yes' ? 1.1 : 1) : null
  const overCap = cap != null && ch > cap ? ch - cap : 0
  const totalMonths = m + prior
  const overTwoOfFour = regulated === 'stabilized' && totalMonths > 24
  let pattern
  if (overTwoOfFour) pattern = 'overTwo'
  else if (overCap > 0) pattern = 'overCap'
  else if (mailLate) pattern = 'tight'
  else pattern = 'timeline'
  return {
    mailDate, extraDate, startDate, months: m, priorMonths: prior,
    rent: r, charged: ch, furnished, regulated,
    askBy, replyBy, mailBy, mailLate, cap, overCap, totalMonths, overTwoOfFour, pattern,
  }
}
