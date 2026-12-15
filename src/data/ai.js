// Calls to the NYC Rent Hub AI Worker. It only ever receives the compact summary
// built in src/lib/summary.js, never raw records or anything about the user. The listing
// checker also sends the listing text the visitor pasted, which is never stored anywhere.
//
// Guardrails that live here (Chunk 3), so they hold even before a Worker redeploy:
// - Story cache: in memory plus sessionStorage, keyed by a hash of the public record
//   summary, language, and reading level. The story is public record narration only;
//   questions and listing text are never cached or stored anywhere.
// - In flight dedupe: identical concurrent requests share one network call.
// - Circuit breaker: after repeated failures (or one quota response) the AI helper
//   rests for a few minutes and the UI shows its deterministic fallback at once,
//   instead of every visitor waiting on a dead quota.
// - Cooldowns and per session caps on Ask and the listing checker.
// - Input caps, a summary size cap, request timeouts, and a number check: counts in
//   AI text must match the summary it was given, or the answer is dropped for the
//   fallback. Pattern language is enforced again in the Worker.
import { AI_ASK_TIMEOUT_MS, AI_CHECK_TIMEOUT_MS, AI_STORY_TIMEOUT_MS, WORKER_URL } from './config.js'

const configured = !WORKER_URL.includes('PLACEHOLDER')

export const MAX_QUESTION_CHARS = 300
export const MAX_LISTING_CHARS = 4000
const MAX_SUMMARY_CHARS = 14000
const ASK_COOLDOWN_MS = 3000
const CHECK_COOLDOWN_MS = 5000
const ASK_SESSION_CAP = 40
const CHECK_SESSION_CAP = 20
const BREAKER_FAILURES = 3
const BREAKER_REST_MS = 2 * 60 * 1000
const QUOTA_REST_MS = 5 * 60 * 1000
const STORY_CACHE_TTL_MS = 6 * 60 * 60 * 1000
const STORY_CACHE_MAX = 12
const STORY_CACHE_PREFIX = 'nyc-rent-hub:story:'

// kind: 'resting' (breaker open or session cap), 'cooldown', 'invalid' (answer
// failed the number check), 'failed' (anything else). retryAfterMs when known.
export class AiError extends Error {
  constructor(kind, message, { retryAfterMs = 0, status = 0 } = {}) {
    super(message)
    this.name = 'AiError'
    this.kind = kind
    this.retryAfterMs = retryAfterMs
    this.status = status
  }
}

const ENGLISH = { name: 'English', code: 'en' }

// Small stable hash for cache and dedupe keys. Not a security control.
function hash(text) {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36)
}

// Keep the request under the Worker's body cap by dropping context sections first.
// The core record (flags, violations, complaints, court, evictions) always stays.
function pruneSummary(summary) {
  if (JSON.stringify(summary).length <= MAX_SUMMARY_CHARS) return summary
  const pruned = { ...summary }
  for (const key of ['comparedWithBorough', 'trend', 'fixRate', 'openViolationsPerApartment', 'ownershipAndLastSale']) {
    delete pruned[key]
    if (JSON.stringify(pruned).length <= MAX_SUMMARY_CHARS) return pruned
  }
  if (Array.isArray(pruned.flags)) pruned.flags = pruned.flags.slice(0, 8)
  return pruned
}

// ---- number check -----------------------------------------------------------
// Every number over 12 in AI text must appear in the summary (or sit within a
// rounding distance of one that does). Small numbers are everyday phrasing
// ("2 or 3 questions", "last 5 years"); spelled out numbers are not checked.
const DIGIT_SCRIPTS = /[٠-٩۰-۹०-९০-৯൦-൯]/g
function asciiDigits(text) {
  return text.replace(DIGIT_SCRIPTS, (ch) => {
    const code = ch.codePointAt(0)
    for (const zero of [0x0660, 0x06f0, 0x0966, 0x09e6, 0x0d66]) {
      if (code >= zero && code <= zero + 9) return String(code - zero)
    }
    return ch
  })
}

function summaryNumbers(summary) {
  const found = new Set([311])
  const walk = (value) => {
    if (typeof value === 'number' && Number.isFinite(value)) found.add(value)
    else if (typeof value === 'string') {
      for (const m of asciiDigits(value).matchAll(/\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g)) {
        found.add(Number(m[0].replace(/,/g, '')))
      }
    } else if (Array.isArray(value)) value.forEach(walk)
    else if (value && typeof value === 'object') Object.values(value).forEach(walk)
  }
  walk(summary)
  return [...found]
}

function numbersGrounded(text, summary) {
  const known = summaryNumbers(summary)
  for (const m of asciiDigits(text).matchAll(/\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g)) {
    const n = Number(m[0].replace(/,/g, ''))
    if (!Number.isFinite(n) || n <= 12) continue
    const ok = known.some((k) => k === n || Math.abs(k - n) <= Math.max(1, Math.abs(k) * 0.1))
    if (!ok) return false
  }
  return true
}

function requireGrounded(text, summary) {
  if (!numbersGrounded(text, summary)) {
    throw new AiError('invalid', 'AI answer mentioned a number that is not in the record summary')
  }
  return text
}

// ---- circuit breaker, cooldowns, session caps -------------------------------
let consecutiveFailures = 0
let breakerOpenUntil = 0
const lastFinishedAt = { ask: 0, check: 0 }
const sessionCount = { ask: 0, check: 0 }

function guardRequest(route) {
  const now = Date.now()
  if (now < breakerOpenUntil) {
    throw new AiError('resting', 'AI helper is resting', { retryAfterMs: breakerOpenUntil - now })
  }
  if (route === 'ask' || route === 'check') {
    const cap = route === 'ask' ? ASK_SESSION_CAP : CHECK_SESSION_CAP
    if (sessionCount[route] >= cap) {
      throw new AiError('resting', 'AI helper session limit reached')
    }
    const cooldown = route === 'ask' ? ASK_COOLDOWN_MS : CHECK_COOLDOWN_MS
    const wait = lastFinishedAt[route] + cooldown - now
    if (wait > 0) throw new AiError('cooldown', 'Please wait a moment', { retryAfterMs: wait })
  }
}

function noteSuccess(route) {
  consecutiveFailures = 0
  if (route === 'ask' || route === 'check') {
    sessionCount[route] += 1
    lastFinishedAt[route] = Date.now()
  }
}

function noteFailure(route, err) {
  if (route === 'ask' || route === 'check') lastFinishedAt[route] = Date.now()
  if (err instanceof AiError && (err.kind === 'invalid' || err.kind === 'cooldown' || err.kind === 'resting')) return
  if (err?.status === 429) {
    breakerOpenUntil = Date.now() + Math.max(QUOTA_REST_MS, err.retryAfterMs || 0)
    consecutiveFailures = 0
    return
  }
  consecutiveFailures += 1
  if (consecutiveFailures >= BREAKER_FAILURES) {
    breakerOpenUntil = Date.now() + BREAKER_REST_MS
    consecutiveFailures = 0
  }
}

// ---- story cache (public record narration only) ------------------------------
const storyMemoryCache = new Map()

function storyCacheKey(summary, language, simpler) {
  return hash(`${language.code}|${simpler ? 'simple' : 'usual'}|${JSON.stringify(summary)}`)
}

function readStoryCache(key, summary) {
  if (storyMemoryCache.has(key)) return storyMemoryCache.get(key)
  try {
    const raw = sessionStorage.getItem(STORY_CACHE_PREFIX + key)
    if (!raw) return null
    const entry = JSON.parse(raw)
    const fresh = entry && Date.now() - entry.at < STORY_CACHE_TTL_MS
    // The hash key alone is never trusted: address and check date must match too.
    if (!fresh || entry.address !== summary.address || entry.checkedOn !== summary.checkedOn) {
      sessionStorage.removeItem(STORY_CACHE_PREFIX + key)
      return null
    }
    storyMemoryCache.set(key, entry.text)
    return entry.text
  } catch {
    return null
  }
}

function writeStoryCache(key, summary, text) {
  storyMemoryCache.set(key, text)
  if (storyMemoryCache.size > STORY_CACHE_MAX) {
    storyMemoryCache.delete(storyMemoryCache.keys().next().value)
  }
  try {
    const entries = []
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i)
      if (k?.startsWith(STORY_CACHE_PREFIX)) entries.push(k)
    }
    // Prune expired entries, then the oldest, so the cache stays small.
    const withAge = entries.map((k) => {
      try {
        return { k, at: JSON.parse(sessionStorage.getItem(k))?.at || 0 }
      } catch {
        return { k, at: 0 }
      }
    })
    withAge.sort((a, b) => a.at - b.at)
    for (const { k, at } of withAge) {
      if (Date.now() - at >= STORY_CACHE_TTL_MS || withAge.length >= STORY_CACHE_MAX) {
        sessionStorage.removeItem(k)
      }
    }
    sessionStorage.setItem(
      STORY_CACHE_PREFIX + key,
      JSON.stringify({ at: Date.now(), address: summary.address, checkedOn: summary.checkedOn, text }),
    )
  } catch {
    // Storage blocked or full: the in memory cache still applies.
  }
}

// ---- transport ---------------------------------------------------------------
// POST JSON with a timeout. Throws AiError on any non 200 so the UI can fall back.
// The caller's abort signal never cancels the shared request itself (dedupe means
// another caller may still need it); it only stops this caller waiting.
async function postWorker(path, body, timeoutMs) {
  if (!configured) throw new AiError('failed', 'AI helper is not configured yet')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(`${WORKER_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    })
    if (res.status !== 200) {
      const retryAfter = Number(res.headers.get('Retry-After') || 0) * 1000
      throw new AiError(res.status === 429 ? 'resting' : 'failed', `AI helper failed (${res.status})`, {
        status: res.status,
        retryAfterMs: retryAfter,
      })
    }
    return await res.json()
  } catch (err) {
    if (err instanceof AiError) throw err
    throw new AiError('failed', controller.signal.aborted ? 'AI helper timed out' : 'AI helper unreachable')
  } finally {
    clearTimeout(timer)
  }
}

const inFlight = new Map()

function dedupe(key, start) {
  if (!inFlight.has(key)) {
    const promise = start().finally(() => inFlight.delete(key))
    // Callers attach their own handlers; this keeps an abandoned shared
    // request from surfacing as an unhandled rejection.
    promise.catch(() => {})
    inFlight.set(key, promise)
  }
  return inFlight.get(key)
}

function withCallerAbort(promise, signal) {
  if (!signal) return promise
  if (signal.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'))
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true })
    }),
  ])
}

async function run(route, key, start, signal) {
  guardRequest(route)
  try {
    const result = await withCallerAbort(dedupe(key, start), signal)
    noteSuccess(route)
    return result
  } catch (err) {
    if (err?.name !== 'AbortError') noteFailure(route, err)
    throw err
  }
}

// `language` is { name, code }: the English name and code of the visitor's language, e.g.
// { name: 'Spanish', code: 'es' }. The AI helper writes its whole answer in it.
// `simpler` asks for a plainer reading level in the same language.
export async function fetchStory(summary, { language = ENGLISH, simpler = false, signal } = {}) {
  const pruned = pruneSummary(summary)
  const key = storyCacheKey(pruned, language, simpler)
  const cached = readStoryCache(key, pruned)
  if (cached) return cached
  return run(
    'story',
    `story:${key}`,
    async () => {
      const { story } = await postWorker(
        '/story',
        { address: pruned.address, summary: pruned, language, simpler },
        AI_STORY_TIMEOUT_MS,
      )
      if (!story) throw new AiError('failed', 'Empty story')
      requireGrounded(story, pruned)
      writeStoryCache(key, pruned, story)
      return story
    },
    signal,
  )
}

export async function askBuilding(summary, question, { language = ENGLISH, simpler = false, signal } = {}) {
  const pruned = pruneSummary(summary)
  const q = String(question || '').trim().slice(0, MAX_QUESTION_CHARS)
  if (!q) throw new AiError('failed', 'Empty question')
  const key = `ask:${hash(`${language.code}|${simpler ? 'simple' : 'usual'}|${q}|${JSON.stringify(pruned)}`)}`
  return run(
    'ask',
    key,
    async () => {
      const { answer } = await postWorker(
        '/ask',
        { address: pruned.address, summary: pruned, question: q, language, simpler },
        AI_ASK_TIMEOUT_MS,
      )
      if (!answer) throw new AiError('failed', 'Empty answer')
      return requireGrounded(answer, pruned)
    },
    signal,
  )
}

// → { pairs: [{ claim, record, noMention }], note } or, when the model wrote prose, { text }.
export async function checkListing(summary, listingText, { language = ENGLISH, signal } = {}) {
  const pruned = pruneSummary(summary)
  const listing = String(listingText || '').trim().slice(0, MAX_LISTING_CHARS)
  if (!listing) throw new AiError('failed', 'Empty listing')
  const key = `check:${hash(`${language.code}|${listing}|${JSON.stringify(pruned)}`)}`
  return run(
    'check',
    key,
    async () => {
      const result = await postWorker(
        '/check',
        { address: pruned.address, summary: pruned, listingText: listing, language },
        AI_CHECK_TIMEOUT_MS,
      )
      if (Array.isArray(result?.pairs)) {
        // Claims echo the visitor's listing, so only the record side is checked.
        for (const pair of result.pairs) if (!pair.noMention) requireGrounded(pair.record || '', pruned)
        if (result.note) requireGrounded(result.note, pruned)
        return { pairs: result.pairs, note: result.note || '' }
      }
      if (result?.text) return { text: requireGrounded(result.text, pruned) }
      throw new AiError('failed', 'Empty check')
    },
    signal,
  )
}
