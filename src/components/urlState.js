// URL state: query + hash only (GitHub Pages, no path routes).
// Schema: ?b=<bbl10>&bin=<bin7>&tool=<id>&c=<bbl,bbl,bbl>&lang=<code>&since=<YYYY-MM-DD>#<section-id>
// since is the what changed date (chunk 8b): a bare date, non sensitive, and
// the one checker adjacent value allowed in a link because it is about the
// building record, not the visitor.
//
// Privacy rules (hard): checker answers (age/income/rent/dates), listing text,
// Ask questions, letter contents, uploads, and floor/unit NEVER go in the URL.
// Only the whitelisted params below are ever written; anything else in an
// incoming link is ignored, never an error page.

export const URL_TOOLS = new Set(['fare', 'freeze', 'renewal', 'deposit', '311', 'protected', 'lease', 'eviction', 'history', 'benefits', 'buyout', 'tour', 'diary', 'hp', 'succession', 'soi', 'lottery', 'truecost', 'scam', 'listing', 'compare', 'map', 'atlas'])
export const URL_SECTIONS = new Set([
  'story', 'flags', 'questions', 'check-listing', 'ask', 'violations',
  'complaints', 'health', 'dob', 'construction', 'evictions', 'deeper', 'distress', 'changed', 'trend', 'vibecard', 'atlas', 'map',
  'sunlight', 'sleep', 'climate', 'essentials', 'language', 'future', 'negotiate',
])

const isBbl = (v) => /^\d{10}$/.test(v || '')
const isBin = (v) => /^\d{7}$/.test(v || '') && !/^\d000000$/.test(v)
export const isSince = (v) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v || '') && v >= '2010-01-01' && v <= new Date().toISOString().slice(0, 10)

export function parseUrlState(search = '', hash = '') {
  const params = new URLSearchParams(search)
  const b = params.get('b')
  const bin = params.get('bin')
  const tool = params.get('tool')
  const lang = params.get('lang')
  const since = params.get('since')
  const compare = [...new Set((params.get('c') || '').split(',').filter(isBbl))].slice(0, 3)
  const section = hash.replace(/^#/, '')
  return {
    b: isBbl(b) ? b : null,
    bin: isBin(bin) ? bin : null,
    tool: URL_TOOLS.has(tool) ? tool : null,
    compare,
    lang: lang && /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(lang) ? lang : null,
    section: URL_SECTIONS.has(section) ? section : null,
    since: isSince(since) ? since : null,
  }
}

export function buildUrl({ b, bin, tool, compare = [], lang, section, since } = {}) {
  const params = new URLSearchParams()
  if (isBbl(b)) params.set('b', b)
  if (isBbl(b) && isBin(bin)) params.set('bin', bin)
  if (URL_TOOLS.has(tool)) params.set('tool', tool)
  const c = [...new Set(compare.filter(isBbl))].slice(0, 3)
  if (c.length) params.set('c', c.join(','))
  if (lang) params.set('lang', lang)
  if (isBbl(b) && isSince(since)) params.set('since', since)
  const query = params.toString()
  return `${window.location.pathname}${query ? `?${query}` : ''}${URL_SECTIONS.has(section) ? `#${section}` : ''}`
}

export const currentUrl = () => `${window.location.pathname}${window.location.search}${window.location.hash}`

// Absolute share link for a building, carrying the explicit language if the
// current URL has one. Contains the building only — nothing about the visitor.
export function shareUrlFor(place) {
  const { lang } = parseUrlState(window.location.search, '')
  const path = buildUrl({ b: place.bbl, bin: place.bin, lang })
  return `${window.location.origin}${path}`
}
