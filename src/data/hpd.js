import { DATASETS, LOOKBACK_YEARS } from './config.js'
import { querySocrata, soqlString, yearsAgoIso } from './http.js'

// HPD violations are keyed by boroid/block/lot (numeric columns, unpadded).
function buildingWhere({ boroId, block, lot }) {
  return `boroid=${Number(boroId)} AND block=${Number(block)} AND lot=${Number(lot)}`
}

/**
 * Returns:
 *  openByClass: { A, B, C, I } counts of currently open violations (any age)
 *  recentTotal: all violations (open or closed) issued in the lookback window
 *  openItems:   most telling open violations, Class C first, newest first
 */
export async function fetchHpdViolations(place, opts) {
  const where = buildingWhere(place)
  const since = yearsAgoIso(LOOKBACK_YEARS.violations)
  const id = DATASETS.hpdViolations

  // Lead split by HPD order number (verified live Dec 15, 2026): 616 presumed lead paint
  // hazard, 617 tested positive, 624 inconclusive test, 621/623 vacant-unit proof orders.
  // Best-effort: a failure here leaves lead null instead of sinking the violations source.
  const leadQuery = querySocrata(id, {
    select: 'ordernumber, violationstatus, count(*) AS n, max(inspectiondate) AS latest',
    where: `${where} AND ordernumber IN ('616','617','621','623','624')`,
    group: 'ordernumber, violationstatus',
  }, opts).catch(() => null)

  const [openGroups, recentCount, openItems, leadRows] = await Promise.all([
    querySocrata(id, {
      select: 'class, count(*) AS n',
      where: `${where} AND violationstatus=${soqlString('Open')}`,
      group: 'class',
    }, opts),
    querySocrata(id, {
      select: 'count(*) AS n',
      where: `${where} AND inspectiondate > ${soqlString(since)}`,
    }, opts),
    querySocrata(id, {
      select: 'violationid, class, novdescription, currentstatus, inspectiondate, apartment, rentimpairing',
      where: `${where} AND violationstatus=${soqlString('Open')}`,
      order: 'class DESC, inspectiondate DESC',
      limit: 60,
    }, opts),
    leadQuery,
  ])

  const openByClass = { A: 0, B: 0, C: 0, I: 0 }
  for (const row of openGroups) {
    if (row.class in openByClass) openByClass[row.class] = Number(row.n)
  }

  let lead = null
  if (leadRows) {
    lead = { open: { '616': 0, '617': 0, '624': 0 }, proofOpen: 0, closed: 0, latestOpen: null }
    for (const row of leadRows) {
      const n = Number(row.n)
      if (row.violationstatus === 'Open') {
        if (row.ordernumber in lead.open) lead.open[row.ordernumber] += n
        else lead.proofOpen += n
        if (row.ordernumber in lead.open && row.latest && (!lead.latestOpen || row.latest > lead.latestOpen)) lead.latestOpen = row.latest
      } else if (row.ordernumber in lead.open) lead.closed += n
    }
    lead.openTotal = lead.open['616'] + lead.open['617'] + lead.open['624']
  }

  return {
    lead,
    openByClass,
    openTotal: openByClass.A + openByClass.B + openByClass.C,
    recentTotal: Number(recentCount[0]?.n || 0),
    openItems: openItems.map((r) => ({
      id: r.violationid,
      class: r.class,
      description: r.novdescription || '',
      status: r.currentstatus || '',
      date: r.inspectiondate || null,
      apartment: r.apartment || null,
      rentImpairing: r.rentimpairing === 'Y',
    })),
  }
}
