// Public surface of the data layer. UI code should only import from here.
import { geocodeAddress, suggestAddresses } from './geosearch.js'
import { fetchHpdViolations } from './hpd.js'
import { fetch311Complaints } from './complaints311.js'
import { fetchDobComplaints } from './dob.js'
import { fetchEvictions } from './evictions.js'
import { fetchAep } from './aep.js'
import { fetchBedbugs } from './bedbugs.js'
import { fetchLitigations } from './litigations.js'
import { fetchVacateOrders } from './vacateOrders.js'
import { fetchOwnership } from './ownership.js'
import { fetchLastSale } from './sales.js'
import { fetchBuildingFacts, fetchPlaceByBbl } from './pluto.js'
import { fetch311History, fetchViolationHistory } from './history.js'
import { fetchHealthHeat } from './healthHeat.js'
import { fetchConstruction, fetchDistress } from './nextTier.js'
import { fetchLife } from './life.js'
import { fetchEssentials } from './essentials.js'
import { fetchFuture } from './future.js'

export { suggestAddresses, geocodeAddress, fetchPlaceByBbl }
export { fetchStory, askBuilding, checkListing } from './ai.js'
export { DATASETS, LOOKBACK_YEARS } from './config.js'
export { BENCHMARKS, benchmarksMeta } from './benchmarks.js'

export class AddressNotFoundError extends Error {
  constructor(query) {
    super(`No NYC building found for "${query}"`)
    this.name = 'AddressNotFoundError'
  }
}

/**
 * Address text (or an already-resolved place from suggestions) → full building record.
 * Each source is fetched independently; a failed source comes back as { error } instead
 * of sinking the whole lookup.
 */
export async function getBuildingRecord(input, opts = {}) {
  const place = typeof input === 'string' ? await geocodeAddress(input, opts) : input
  if (!place) throw new AddressNotFoundError(input)

  const sources = {
    violations: fetchHpdViolations,
    complaints311: fetch311Complaints,
    dob: fetchDobComplaints,
    evictions: fetchEvictions,
    // Phase 3 "Deeper record"
    aep: fetchAep,
    bedbugs: fetchBedbugs,
    litigations: fetchLitigations,
    vacateOrders: fetchVacateOrders,
    ownership: fetchOwnership,
    lastSale: fetchLastSale,
    // Phase 4 "Smarts"
    building: fetchBuildingFacts,
    violationHistory: fetchViolationHistory,
    complaintHistory: fetch311History,
    // Lead + heat layer
    healthHeat: fetchHealthHeat,
    // Chunk 8b next tier
    construction: fetchConstruction,
    distress: fetchDistress,
    // Chunk D1 life layer: sunlight inputs, sleep/climate cards, LL84 energy
    life: fetchLife,
    // Chunk D2 essentials + language/community + block record
    essentials: fetchEssentials,
    // Chunk D3 building future: ACRIS sale/mortgage, tax benefit windows, LL84 GHG
    future: fetchFuture,
  }

  const keys = Object.keys(sources)
  const settled = await Promise.allSettled(keys.map((k) => sources[k](place, opts)))

  const record = { place, fetchedAt: new Date().toISOString() }
  keys.forEach((key, i) => {
    const s = settled[i]
    record[key] = s.status === 'fulfilled' ? s.value : { error: s.reason?.message || 'Unavailable' }
  })

  // If literally every source failed, surface it as a real error.
  if (keys.every((k) => record[k]?.error)) throw new Error('NYC Open Data is not responding right now.')
  return record
}
