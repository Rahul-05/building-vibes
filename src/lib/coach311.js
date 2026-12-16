// 311 coach + repair letter: deterministic routing over the renter's answers.
// No network, no AI, nothing stored. Pattern language only, never a legal
// verdict; copy lives under coach.* in the dictionaries. This module decides
// the 311 category, the agency pattern, the correction-clock pattern, and how
// urgent the next step looks. The city decides the rest.
//
// Verified Dec 15, 2026 against official NYC sources:
// - Heat season Oct 1–May 31. 6am–10pm: at least 68°F inside when it is below
//   55°F outside. 10pm–6am: at least 62°F inside regardless of outside.
//   Hot water at least 120°F, 24 hours a day, 365 days a year.
//   https://www.nyc.gov/site/hpd/services-and-information/heat-and-hot-water-information.page
// - Lead: Local Law 1 duties center on a child under 6 who resides in the unit
//   (routinely 10+ hours a week), mainly in buildings built before 1960.
//   https://www.nyc.gov/site/hpd/services-and-information/lead-based-paint.page
// - HPD complaint flow: contact the owner first; if unresponsive, file with
//   311 (call 311, TTY 212-504-4115, 311ONLINE / 311MOBILE), keep the Service
//   Request number, HPD contacts the managing agent, then may inspect.
//   Correction clocks from notice: Class A 90 days, Class B 30 days,
//   Class C lead / window guards / mold / mice-cockroaches-rats 21 days,
//   Class C self-closing door 14 days, Class C heat/hot water immediately,
//   all other Class C 24 hours. Which class a condition gets is the
//   inspector's call, so the UI shows these as patterns, not promises.
//   https://www.nyc.gov/site/hpd/services-and-information/report-a-maintenance-issue.page
// - 311 category names below are the portal's own wording (Report Problems /
//   category lists, portal.311.nyc.gov): Heat or Hot Water Complaint in a
//   Residential Building, Water Leak in a Building, Residential Pest
//   Complaint, Mold Complaint, Lead Paint, Apartment Maintenance Complaint,
//   Electrical Complaint, Elevator or Escalator Complaint, Noise from
//   Neighbor, Noise from Construction, Building Construction Complaint,
//   Trash, Recycling, or Compost Storage Complaint, Sewage Leak or Odor
//   Indoors. Gas leak / carbon monoxide / immediate danger: call 911.
// - Elevator concerns go to 311 / DOB; emergencies 911; DOB inspects, it does
//   not repair. https://www.nyc.gov/site/buildings/tenant/elevator-issues.page
// - 311 from outside NYC (or VoIP/TTY/VRS): 212-NEW-YORK (212-639-9675).
//   https://portal.311.nyc.gov/article/?kanumber=KA-02498
// - If repairs still do not happen: re-report, HPD inspection, then an HP
//   Action in Housing Court asks a judge to order repairs; free legal help
//   via 311 and ask for the Tenant Helpline.
//   https://www.nyc.gov/site/hpd/services-and-information/tenants-rights-and-responsibilities.page
// - Housing type routing (chunk 8b, verified Dec 15, 2026): NYCHA residents
//   request repairs as work orders first, through MyNYCHA or the Customer
//   Contact Center at 718-707-7771 (24/7 emergencies, routine Mon to Fri
//   6am to midnight), keeping the work order number. A 311/HPD complaint is
//   still possible and HPD can cite NYCHA, but it is not the repair queue.
//   https://www.nyc.gov/site/nycha/residents/customer-contact-center.page
//   Co-op and condo homes route through the board and managing agent first
//   (proprietary lease / bylaws and house rules govern who repairs what);
//   311 still takes code conditions, and an HP action is a tenant remedy, so
//   shareholders are pointed at the board, the agent, and legal advice rather
//   than promised the rental path.

export const PROBLEMS = [
  'heat',
  'leak',
  'pests',
  'mold',
  'lead',
  'utility',
  'elevator',
  'locks',
  'sanitation',
  'noise',
  'other',
]

// Optional second question, only where the answer changes the routing or the
// urgency. Everything else goes straight to duration.
export const DETAIL_CHOICES = {
  heat: ['noHeat', 'noHotWater', 'both', 'lowHeat'],
  lead: ['childYes', 'childNo', 'childUnsure'],
  utility: ['gasOut', 'electricOut', 'bothOut', 'smellGas'],
  elevator: ['trapped', 'outOfService', 'unreliable'],
  noise: ['neighbor', 'construction'],
  sanitation: ['inside', 'outside'],
}

export const DURATIONS = ['today', 'days', 'weeks', 'months']
export const TOLD = ['no', 'written', 'verbal', 'both']
export const TOLD_WHEN = ['thisWeek', 'weeksAgo', 'monthsAgo']
export const HOUSING = ['rental', 'nycha', 'coopCondo', 'unsure']
export const SAFETY = ['danger', 'vulnerable', 'wholeBuilding', 'contained', 'unsure']

// Exact 311 portal category wording, kept in English in every language: it is
// what the visitor searches for on the portal or says to the operator.
const CATEGORIES = {
  heat: 'Heat or Hot Water Complaint in a Residential Building',
  leak: 'Water Leak in a Building',
  pests: 'Residential Pest Complaint',
  mold: 'Mold Complaint',
  lead: 'Lead Paint',
  utility: 'Apartment Maintenance Complaint',
  elevator: 'Elevator or Escalator Complaint',
  locks: 'Apartment Maintenance Complaint',
  sanitation: 'Apartment Maintenance Complaint',
  noise: 'Noise from Neighbor',
  other: 'Apartment Maintenance Complaint',
}

// Agency pattern + correction-clock pattern per problem. clock keys map to
// coach.clock.* copy; 'varies' is the honest answer where the class depends
// on what the inspector finds.
const ROUTING = {
  heat: { agency: 'hpd', clock: 'immediate' },
  leak: { agency: 'hpd', clock: 'varies' },
  pests: { agency: 'hpd', clock: 'days21' },
  mold: { agency: 'hpd', clock: 'days21' },
  lead: { agency: 'hpd', clock: 'days21' },
  utility: { agency: 'hpd', clock: 'varies' },
  elevator: { agency: 'dob', clock: 'dob' },
  locks: { agency: 'hpd', clock: 'varies' },
  sanitation: { agency: 'hpd', clock: 'varies' },
  noise: { agency: 'depends', clock: 'noise' },
  other: { agency: 'hpd', clock: 'varies' },
}

export function isEmergency(answers) {
  return (
    answers.safety === 'danger' ||
    (answers.problem === 'utility' && answers.detail === 'smellGas') ||
    (answers.problem === 'elevator' && answers.detail === 'trapped')
  )
}

// One question per screen. Emergency answers end the questionnaire at once:
// nobody trapped in an elevator or smelling gas should be asked how long it
// has been going on before seeing "call 911".
export function stepsFor(answers) {
  const steps = ['problem']
  if (!answers.problem) return steps
  if (DETAIL_CHOICES[answers.problem]) steps.push('detail')
  // Only a detail-level emergency (gas smell, trapped) truncates here; a
  // danger answer at the safety step truncates after that step, below.
  if (
    (answers.problem === 'utility' && answers.detail === 'smellGas') ||
    (answers.problem === 'elevator' && answers.detail === 'trapped')
  )
    return steps
  steps.push('housing', 'duration', 'told')
  if (answers.told && answers.told !== 'no') steps.push('toldWhen')
  steps.push('safety')
  if (answers.safety === 'danger') return steps
  steps.push('building')
  return steps
}

export function choicesFor(step, answers) {
  if (step === 'problem') return PROBLEMS
  if (step === 'detail') return DETAIL_CHOICES[answers.problem] || []
  if (step === 'housing') return HOUSING
  if (step === 'duration') return DURATIONS
  if (step === 'told') return TOLD
  if (step === 'toldWhen') return TOLD_WHEN
  if (step === 'safety') return SAFETY
  return []
}

// Heat season: Oct 1 to May 31 (local date parts, no timezone games).
export function inHeatSeason(today = new Date()) {
  const m = today.getMonth() + 1
  return m >= 10 || m <= 5
}

function categoryFor(answers) {
  const { problem, detail } = answers
  if (problem === 'utility' && detail === 'electricOut') return 'Electrical Complaint'
  if (problem === 'noise' && detail === 'construction') return 'Noise from Construction'
  if (problem === 'sanitation' && detail === 'outside')
    return 'Trash, Recycling, or Compost Storage Complaint'
  return CATEGORIES[problem] || CATEGORIES.other
}

// answers: { problem, detail, housing, duration, told, toldWhen, safety, address }
// today: injectable for tests (heat-season edge).
export function assessCoach(answers, today = new Date()) {
  const problem = PROBLEMS.includes(answers.problem) ? answers.problem : 'other'
  const emergency = isEmergency(answers)
  const heatSeason = inHeatSeason(today)
  const routing = ROUTING[problem]
  const category = categoryFor({ ...answers, problem })

  // Urgency pattern, not a verdict: red = act today, yellow = file soon,
  // green = landlord-first pattern (not told yet, contained, nothing urgent).
  const urgentCondition =
    emergency ||
    (problem === 'heat' && (answers.detail !== 'noHeat' || heatSeason)) ||
    problem === 'utility' ||
    (problem === 'lead' && answers.detail === 'childYes') ||
    (problem === 'locks' && answers.safety !== 'contained') ||
    answers.safety === 'vulnerable' ||
    answers.safety === 'wholeBuilding'
  const longIgnored =
    (answers.told && answers.told !== 'no' && answers.toldWhen === 'monthsAgo') ||
    answers.duration === 'months'
  let level
  if (emergency || urgentCondition) level = 'red'
  else if (answers.told === 'no' && answers.safety === 'contained' && !longIgnored) level = 'green'
  else level = 'yellow'

  // Sequencing pattern: HPD asks renters to contact the owner first, but
  // emergencies and essential-service losses do not wait for a letter.
  const landlordFirst = !emergency && !urgentCondition && answers.told === 'no'

  const housing = HOUSING.includes(answers.housing) ? answers.housing : 'rental'
  return {
    problem,
    housing,
    // First route pattern: NYCHA work order, co-op board/agent, or the usual
    // landlord then 311 path. Emergency always wins over housing type.
    routeKind: emergency ? 'emergency' : housing === 'nycha' ? 'nycha' : housing === 'coopCondo' ? 'coop' : housing === 'unsure' ? 'unsure' : 'rental',
    detail: answers.detail || null,
    emergency,
    heatSeason,
    level,
    mood: { red: 'worried', yellow: 'mixed', green: 'happy' }[level],
    category,
    agency: routing.agency,
    clock: routing.clock,
    landlordFirst,
    told: answers.told || null,
    duration: answers.duration || null,
  }
}
