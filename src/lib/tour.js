// Tour checklist + move-in condition record: deterministic structure and
// tallies over the visitor's own marks. No network, no AI, nothing stored.
// Pattern language only: a flag is something the visitor marked on the tour,
// never a verdict on the apartment. Copy lives under tour.* in the dictionaries.
//
// Disclosure facts behind the ask list, verified Dec 15, 2026 against primary
// sources (see tour.sources):
// - Bedbugs: NYC Housing Maintenance Code 27-2018.1 — at a vacancy lease the
//   owner furnishes the DBB-N notice of the building's and unit's bedbug
//   history for the previous year (HCR Fact Sheet #5, 11/2024). Owners of
//   multiple dwellings also file an annual bedbug report with HPD (Dec 1–31,
//   covering Nov 1–Oct 31) and give tenants a copy or post it (HPD/311).
// - Lead: Local Law 1 of 2004 — pre-1960 buildings (1960–1978 if the owner
//   knows of lead paint) presume lead paint; at lease signing the owner gives
//   the Lease/Commencement of Occupancy Notice (child-under-6 inquiry +
//   turnover-work certification) and the Lead Paint Hazards in the Home
//   pamphlet; tenants may request turnover documentation (HPD lead page).
//   Federal rule: most pre-1978 rentals get the EPA pamphlet, known-lead
//   disclosure, and available records before signing (EPA disclosure page).
// - Window guards: owner provides/installs approved guards where a child 10
//   or younger lives (annual inquiry, multiple dwellings) (HPD bulletins).
// - Stove knobs: owner provides covers or locking safety knobs where a child
//   under six resides, or on the tenant's written request; annual notice of
//   availability (HPD December 2025 bulletin).
// - Heat/hot water: heat season Oct 1–May 31; 68°F days when below 55°F
//   outside, 62°F overnight; hot water at least 120°F year-round (HPD).
// - Move-in/out inspections: NY General Obligations Law 7-108(1-a)(c) — after
//   signing, before occupancy, the landlord offers a joint inspection; on
//   request both sign a written condition agreement noting defects, and the
//   deposit may not be kept for anything noted there. 7-108(1-a)(d) — the
//   move-out inspection right (request window two weeks to one week before
//   the end, 48 hours' written notice, itemized proposed deductions, chance
//   to cure); 7-108(1-a)(e) — itemized statement and balance within 14 days.

// Room-by-room tour checks. level: 'red' = the serious pattern class (heat,
// water, locks, pests, mold/leak signs, peeling paint), 'yellow' = the rest.
// The level only sorts the visitor's own flags; it never grades the home.
export const TOUR_ROOMS = [
  {
    id: 'entry',
    items: [
      { id: 'locks', level: 'red' },
      { id: 'doorClose', level: 'yellow' },
      { id: 'intercom', level: 'yellow' },
      { id: 'hallLight', level: 'yellow' },
    ],
  },
  {
    id: 'living',
    items: [
      { id: 'windows', level: 'yellow' },
      { id: 'radiator', level: 'red' },
      { id: 'outlets', level: 'yellow' },
      { id: 'daylight', level: 'yellow' },
      { id: 'noise', level: 'yellow' },
      { id: 'signal', level: 'yellow' },
      { id: 'paint', level: 'red' },
      { id: 'stains', level: 'red' },
      { id: 'pests', level: 'red' },
    ],
  },
  {
    id: 'kitchen',
    items: [
      { id: 'water', level: 'red' },
      { id: 'stove', level: 'red' },
      { id: 'fridge', level: 'yellow' },
      { id: 'sinkLeak', level: 'red' },
      { id: 'outletsK', level: 'yellow' },
      { id: 'ventK', level: 'yellow' },
    ],
  },
  {
    id: 'bath',
    items: [
      { id: 'waterB', level: 'red' },
      { id: 'hotWait', level: 'yellow' },
      { id: 'flush', level: 'yellow' },
      { id: 'drain', level: 'yellow' },
      { id: 'mold', level: 'red' },
      { id: 'ventB', level: 'yellow' },
    ],
  },
  {
    id: 'bedroom',
    items: [
      { id: 'windowsB', level: 'yellow' },
      { id: 'radiatorB', level: 'red' },
      { id: 'outletsB', level: 'yellow' },
      { id: 'noiseB', level: 'yellow' },
      { id: 'lightB', level: 'yellow' },
      { id: 'signalB', level: 'yellow' },
      { id: 'paintB', level: 'red' },
      { id: 'pestsB', level: 'red' },
    ],
  },
  {
    id: 'building',
    items: [
      { id: 'entrySec', level: 'red' },
      { id: 'elevator', level: 'yellow' },
      { id: 'laundry', level: 'yellow' },
      { id: 'trash', level: 'yellow' },
      { id: 'stairs', level: 'yellow' },
      { id: 'mail', level: 'yellow' },
    ],
  },
]

// Questions to ask the broker or landlord, each tied to a disclosure or a
// paper the visitor can ask to see. Marks: 'paper' (saw it in writing),
// 'asked' (asked, no paper yet), unmarked (not asked).
export const ASK_ITEMS = [
  'bedbugForm',
  'bedbugAnnual',
  'lead',
  'guards',
  'knobs',
  'heatWho',
  'utilities',
  'regulated',
  'repairs',
  'super',
  'fees',
]

export const TOUR_TOTAL = TOUR_ROOMS.reduce((n, r) => n + r.items.length, 0)

// marks: { [itemId]: 'fine' | 'flag' } — unmarked means not checked.
export function tallyTour(marks = {}) {
  let fine = 0
  let red = 0
  let yellow = 0
  const flagged = []
  for (const room of TOUR_ROOMS) {
    for (const item of room.items) {
      const mark = marks[item.id]
      if (mark === 'fine') fine++
      else if (mark === 'flag') {
        if (item.level === 'red') red++
        else yellow++
        flagged.push({ room: room.id, item: item.id, level: item.level })
      }
    }
  }
  const flaggedCount = red + yellow
  const checked = fine + flaggedCount
  const pattern =
    checked === 0 ? 'unchecked' : red > 0 ? 'serious' : flaggedCount > 0 ? 'some' : 'clear'
  return {
    total: TOUR_TOTAL,
    checked,
    fine,
    flagged: flaggedCount,
    red,
    yellow,
    skipped: TOUR_TOTAL - checked,
    flaggedItems: flagged,
    pattern,
  }
}

export function tallyAsk(askMarks = {}) {
  let paper = 0
  let asked = 0
  for (const id of ASK_ITEMS) {
    if (askMarks[id] === 'paper') paper++
    else if (askMarks[id] === 'asked') asked++
  }
  return { total: ASK_ITEMS.length, paper, asked, open: ASK_ITEMS.length - paper - asked }
}

// Move-in condition record: rooms the visitor picks, one condition each,
// plus their own note. Conditions are observations, not legal findings.
export const MOVE_ROOMS = ['entry', 'living', 'kitchen', 'bath', 'bed1', 'bed2', 'hall', 'other']
export const CONDITIONS = ['fine', 'wear', 'damage', 'broken']

// rooms: { [roomId]: { present, condition, note } }
export function assessMove(rooms = {}) {
  const present = MOVE_ROOMS.filter((id) => rooms[id]?.present)
  const noted = present.filter((id) => {
    const r = rooms[id]
    return (r.condition && r.condition !== 'fine') || (r.note || '').trim()
  })
  const broken = present.filter((id) => rooms[id].condition === 'broken')
  const damage = present.filter((id) => rooms[id].condition === 'damage')
  return { present, noted, broken, damage, pattern: broken.length || damage.length ? 'noted' : noted.length ? 'wear' : 'clear' }
}
