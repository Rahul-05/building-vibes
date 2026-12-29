// Honest counts for the capability atlas. Update in the same commit as any
// feature ship; roadmap rows are never counted here.
export const PUBLIC_SOURCES = 39 // 35 NYC Open Data + 2 NYS Open Data datasets (src/data/config.js) + GeoSearch + OpenFreeMap/OpenStreetMap basemap
export const TOOLS = 31 // record, listing, compare, ask, questions, broker fee, freeze, renewal, deposit, 3D story map, 311 coach, protected screener, lease + invoice check, eviction paper decoder, rent-history reader, benefits check, buyout evaluator, roommate share, sublet/assignment timeline, tour checklist, move-in condition record, harassment diary, HP packet builder, succession screener, source of income kit, affordable lottery pre-check, sunlight at breakfast, true monthly cost, 15-minute essentials, scam + broker truth check, negotiation leverage card
export const LANGUAGE_COUNT = 41 // dictionaries in src/i18n/
export const MAX_PINNED = 3 // compare tray cap; lives here so App stays out of the lazy Compare chunk

// One real building with a rich record, for the demo deep link. Never a fake
// address or sample verdict. BBL/BIN verified against GeoSearch Dec 15, 2026.
export const DEMO_BUILDING = {
  label: '1520 SEDGWICK AVENUE, Bronx, NY',
  name: '1520 SEDGWICK AVENUE',
  borough: 'Bronx',
  bbl: '2028800017',
  boroId: '2',
  block: '2880',
  lot: '17',
  bin: '2009171',
}
