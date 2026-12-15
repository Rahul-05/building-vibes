// Which record sections an AI answer mentions, detected on the device from the
// answer text itself. Agency names (HPD, 311, DOB, AEP, ACRIS) stay in English in
// every language, so they carry the detection; a few plain words help in English,
// Spanish, Arabic, and Malayalam. This is a finding aid, not proof: the counts in
// the answer are checked against the summary in src/data/ai.js, and the sections
// themselves are the source to read.

const SECTIONS = [
  { id: 'flags', labelKey: 'flags.heading', pattern: /\b(red|yellow|green) flags?\b|señales (rojas|amarillas|verdes)|علامات (حمراء|صفراء|خضراء)|പതാക/i },
  { id: 'violations', labelKey: 'viol.title', pattern: /\bHPD\b|violations?\b|violaciones|مخالفات|ലംഘന/i },
  { id: 'complaints', labelKey: 'complaints.title', pattern: /\b311\b|complaints?\b|quejas|شكاوى|പരാതി/i },
  { id: 'health', labelKey: 'health.title', pattern: /\blead\b|\bheat\b|hot water|plomo|calefacción|الرصاص|التدفئة|ലെഡ്|ചൂട്/i },
  { id: 'dob', labelKey: 'dob.title', pattern: /\bDOB\b|Department of Buildings/i },
  { id: 'evictions', labelKey: 'evictions.title', pattern: /evictions?\b|marshal|desalojos?|إخلاء|ഒഴിപ്പിക്കൽ/i },
  {
    id: 'deeper',
    labelKey: 'deeper.heading',
    pattern: /\bAEP\b|Alternative Enforcement|vacate|court cases?|litigation|harassment|bedbugs?|owner|deed|last sale|registration|\bACRIS\b|chinches|chinche|بق الفراش|മൂട്ട/i,
  },
]

export function citedSections(text) {
  if (!text) return []
  return SECTIONS.filter((section) => section.pattern.test(text)).map(({ id, labelKey }) => ({ id, labelKey }))
}
