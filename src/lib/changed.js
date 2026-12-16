// What changed since a date the visitor picks, computed only from dates already
// in the loaded building record. No storage, no history backend: the date can
// ride in the URL (?since=YYYY-MM-DD) because a date says nothing about who
// picked it, and that is what makes the revisit link bookmarkable.
//
// Honest denominators, because the record is a summary, not a full dump:
// - HPD violations: the loaded list is open violations, most telling first,
//   capped. New since counts those, and says of how many loaded.
// - 311: the record keeps the latest date per complaint type, so this counts
//   types with activity since the date, never total complaints.
// - DOB complaints, permits, ECB: dated items as loaded.
// Anything without a usable date is skipped, never guessed.

const day = (iso) => (iso ? String(iso).slice(0, 10) : null)
const validDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !Number.isNaN(Date.parse(`${s}T12:00:00`))

export function isValidSince(s, today = new Date()) {
  if (!validDay(s)) return false
  const t = today.toISOString().slice(0, 10)
  return s <= t && s >= '2010-01-01'
}

export function daysAgoIso(days, today = new Date()) {
  const d = new Date(today)
  d.setDate(d.getDate() - days)
  return d.toISOString().slice(0, 10)
}

/**
 * record + since (YYYY-MM-DD) → grouped new items, newest first per group.
 * Groups: violations, complaints311 (types), dob, permits, ecb.
 * Each group: { id, items: [{ date, label, detail }], loaded } where loaded is
 * the denominator the count came from. label/detail are city text or keys the
 * component translates (kind), never verdicts.
 */
export function whatChanged(record, since) {
  const groups = []

  const viol = record.violations && !record.violations.error ? record.violations : null
  if (viol) {
    const items = (viol.openItems || [])
      .filter((v) => day(v.date) && day(v.date) > since)
      .map((v) => ({ date: day(v.date), kind: 'violation', cls: v.class, label: v.description, unit: v.apartment }))
      .sort((a, b) => b.date.localeCompare(a.date))
    groups.push({ id: 'violations', items, loaded: (viol.openItems || []).length, openTotal: viol.openTotal })
  }

  const c311 = record.complaints311 && !record.complaints311.error ? record.complaints311 : null
  if (c311) {
    const items = (c311.byType || [])
      .filter((c) => day(c.lastDate) && day(c.lastDate) > since)
      .map((c) => ({ date: day(c.lastDate), kind: 'complaintType', type: c.type, count: c.count }))
      .sort((a, b) => b.date.localeCompare(a.date))
    groups.push({ id: 'complaints311', items, loaded: (c311.byType || []).length })
  }

  const dob = record.dob && !record.dob.error ? record.dob : null
  if (dob) {
    const items = (dob.items || [])
      .filter((c) => c.date && c.date > since)
      .map((c) => ({ date: c.date, kind: 'dob', label: c.label, status: c.status }))
      .sort((a, b) => b.date.localeCompare(a.date))
    groups.push({ id: 'dob', items, loaded: (dob.items || []).length })
  }

  const construction = record.construction && !record.construction.error ? record.construction : null
  if (construction) {
    const items = (construction.items || [])
      .filter((p) => p.issued && p.issued > since)
      .map((p) => ({ date: p.issued, kind: 'permit', label: p.work, status: p.status }))
      .sort((a, b) => b.date.localeCompare(a.date))
    groups.push({ id: 'permits', items, loaded: (construction.items || []).length })
  }

  const ecb = record.distress && !record.distress.error ? record.distress.ecb : null
  if (ecb) {
    const items = (ecb.items || [])
      .filter((e) => e.date && e.date > since)
      .map((e) => ({ date: e.date, kind: 'ecb', label: e.description, severity: e.severity, active: e.active }))
      .sort((a, b) => b.date.localeCompare(a.date))
    groups.push({ id: 'ecb', items, loaded: ecb.total })
  }

  return {
    since,
    groups,
    total: groups.reduce((n, g) => n + g.items.length, 0),
  }
}
