// Central list of every external endpoint the app touches.
// All are public, keyless, and CORS-enabled, so they're called straight from the browser.
// Schemas last verified: 2026-10-20 (see README).

export const GEOSEARCH_BASE = 'https://geosearch.planninglabs.nyc/v2'

export const SOCRATA_BASE = 'https://data.cityofnewyork.us/resource'

export const DATASETS = {
  hpdViolations: 'wvxf-dwi5', // HPD Housing Maintenance Code Violations
  serviceRequests311: 'erm2-nwe9', // 311 Service Requests from 2010 to Present
  dobComplaints: 'eabe-havv', // DOB Complaints Received
  evictions: '6z8x-wfk4', // Evictions (executed by NYC Marshals)
  // Phase 3 "Deeper record"
  aep: 'hcir-3275', // Buildings Selected for the Alternative Enforcement Program
  bedbugs: 'wz6d-d3jb', // Bedbug Reporting (landlord-filed annual reports)
  litigations: '59kj-x8nc', // HPD Housing Litigations
  vacateOrders: 'tb8q-a3ar', // HPD Order to Repair/Vacate Orders
  registrations: 'tesw-yqqr', // HPD Multiple Dwelling Registrations
  registrationContacts: 'feu5-w2e2', // HPD Registration Contacts
  acrisLegals: '8h5j-fqxa', // ACRIS Real Property Legals (document → borough/block/lot)
  acrisMaster: 'bnx9-e6tj', // ACRIS Real Property Master (document type, date, amount)
  // Phase 4 "Smarts"
  pluto: '64uk-42ks', // Primary Land Use Tax Lot Output (apartment count, year built, building class)
  // Lead + heat layer (schemas verified live Dec 15, 2026)
  heatSensors: 'h4mf-f24e', // HPD Heat Sensor Program buildings (bbl/bin, current_status)
  underlyingConditions: 'xpbf-ithr', // HPD Underlying Conditions orders (bbl/bin, current_status)
  // Chunk 4 story map (schemas verified live Dec 15, 2026)
  footprints: '5zhs-2jue', // Building Footprints (the_geom, bin, base_bbl, height_roof ft, construction_year, name)
  // Chunk 8b next tier (schemas verified live Dec 15, 2026; see src/data/nextTier.js)
  dobNowPermits: 'rbx6-tga4', // DOB NOW: Build Approved Permits (bin, bbl, work_type, issued/expired dates; no tenant protection plan field)
  dobBisPermits: 'ipu4-2q9a', // DOB Permit Issuance, BIS era (bin__, bbl, job_type/work_type codes, text dates; no TPP field either)
  taxLienSale: '9rz4-mjek', // Tax Lien Sale Lists (borough/block/lot, month, cycle; latest month Jun 2025 at verification, so stale by design)
  ecbViolations: '6bgk-3dad', // DOB ECB Violations (bin, boro/block/lot, status, balance_due, YYYYMMDD text dates)
  speculationWatch: 'adax-9mit', // Speculation Watch List (bbl, bin, deed_date, cap_rate vs borough_cap_rate; small selected list)
  // Chunk D1 life layer (schemas + joins verified live Dec 15, 2026; see src/data/life.js)
  ll84: '5zyy-y8am', // LL84 energy/water disclosure (nyc_borough_block_and_lot text, site EUI; >25k sq ft only)
  heatVulnerability: '4mhf-duep', // Heat Vulnerability Index by ZCTA (zcta20, hvi 1-5)
  floodVulnerability: 'mrjc-v9pm', // Flood Vulnerability Index tract polygons (geoid, fshri, surge/tidal bands)
  airQuality: 'c3uy-2p5r', // NYCCAS air quality (CD annual means, geo_join_id = PLUTO cd)
}

// How far back we look for "recent" activity, in years.
export const LOOKBACK_YEARS = {
  violations: 5,
  complaints311: 2,
  dob: 3,
  evictions: 5,
  litigations: 5,
  permits: 3,
  bedbugs: 2, // a filing whose period ended longer ago than this is shown but not scored
}

export const REQUEST_TIMEOUT_MS = 20000

// Phase 2 AI helper (Cloudflare Worker in worker/). It holds the Gemini key; the browser never sees it.
// The deploy step replaces PLACEHOLDER with the account's workers.dev subdomain.
export const WORKER_URL = 'https://building-vibes-ai.rao-gannamaneni123.workers.dev'
// Generous on purpose: the Worker races and falls back across overloaded Gemini models.
// The loading states cover the wait; the UI only falls back after this or a non-200.
export const AI_STORY_TIMEOUT_MS = 75000
export const AI_ASK_TIMEOUT_MS = 60000
export const AI_CHECK_TIMEOUT_MS = 75000
