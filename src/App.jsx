import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import {
  ArrowLeft, Building2, CalendarClock, EyeOff, FileText, Languages, Lock,
  PiggyBank, ReceiptText, Snowflake, Sparkles,
} from 'lucide-react'
import Backdrop from './components/Backdrop.jsx'
import BrandMark from './components/BrandMark.jsx'
import Mascot from './components/Mascot.jsx'
import AddressSearch from './components/AddressSearch.jsx'
import LoadingView from './components/LoadingView.jsx'
import Results from './components/Results.jsx'
import StateMessage from './components/StateMessage.jsx'
import LanguagePicker from './components/LanguagePicker.jsx'
import Atlas from './components/Atlas.jsx'
import { DEMO_BUILDING } from './components/capabilities.js'
import FeeCheck from './components/FeeCheck.jsx'
import FreezeCheck from './components/FreezeCheck.jsx'
import RenewalCheck from './components/RenewalCheck.jsx'
import DepositCheck from './components/DepositCheck.jsx'
import { APP_NAME } from './lib/brand.js'
import { CompareTray, CompareView, MAX_PINNED } from './components/Compare.jsx'
import { AddressNotFoundError, getBuildingRecord } from './data/index.js'
import { prefersReducedMotion } from './lib/motion.js'
import { LANGUAGE_BY_CODE, NYC_POPULAR, useI18n, useT } from './i18n/index.jsx'

const EXAMPLES = ['1520 Sedgwick Ave, Bronx', '1 Union Sq S, Manhattan', '2 Gold St, Manhattan']

// Smooth scroll becomes auto under reduced motion, everywhere.
const scrollTop = () => window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })

// View state machine: idle → loading → results | notFound | error
// The compare tray and the comparison sit beside it: pinning survives new searches, and the
// comparison overlays whatever view is open (kept mounted, so the AI story isn't refetched).
export default function App() {
  const t = useT()
  const [view, setView] = useState({ name: 'idle' })
  const [tray, setTray] = useState([]) // [{ bbl, record }], in app state only, never stored
  const [comparing, setComparing] = useState(false)
  // Each checker overlays whatever view is open, like the comparison, so closing it
  // returns to the landing page or the building it was opened from.
  const [checkingFee, setCheckingFee] = useState(false)
  const [freezing, setFreezing] = useState(false)
  const [renewing, setRenewing] = useState(false)
  const [depositing, setDepositing] = useState(false)
  const [adding, setAdding] = useState(null) // compare search: { status: 'loading', label } | { status: 'error', message }
  const [langOpenRequest, setLangOpenRequest] = useState(0)
  const requestRef = useRef(null)
  const addRef = useRef(null)

  const togglePinned = (record) =>
    setTray((t) => {
      const bbl = record.place.bbl
      if (t.some((x) => x.bbl === bbl)) return t.filter((x) => x.bbl !== bbl)
      return t.length >= MAX_PINNED ? t : [...t, { bbl, record }]
    })
  const unpin = (bbl) => {
    setTray((t) => t.filter((x) => x.bbl !== bbl))
    setAdding((a) => (a?.status === 'error' ? null : a))
  }
  const clearTray = () => {
    addRef.current?.abort()
    setAdding(null)
    setTray([])
  }

  // Search from inside the compare tray or comparison: fetch the record and pin it in place,
  // leaving whatever page is open untouched.
  async function addToCompare(input) {
    if (tray.length >= MAX_PINNED) return
    addRef.current?.abort()
    const controller = new AbortController()
    addRef.current = controller
    const label = typeof input === 'string' ? `“${input}”` : input.label
    setAdding({ status: 'loading', label })
    try {
      const record = await getBuildingRecord(input, { signal: controller.signal })
      if (controller.signal.aborted) return
      const bbl = record.place.bbl
      if (tray.some((x) => x.bbl === bbl)) return setAdding({ status: 'error', message: t('app.alreadyInTray', { name: record.place.name }) })
      setTray((t) => (t.length >= MAX_PINNED || t.some((x) => x.bbl === bbl) ? t : [...t, { bbl, record }]))
      setAdding(null)
    } catch (err) {
      if (controller.signal.aborted) return
      setAdding({
        status: 'error',
        message: err instanceof AddressNotFoundError ? t('app.compareNotFound', { label }) : t('app.dataError'),
      })
    }
  }

  const closeOverlays = () => {
    setComparing(false)
    setCheckingFee(false)
    setFreezing(false)
    setRenewing(false)
    setDepositing(false)
  }
  const openOverlay = (set) => () => {
    closeOverlays()
    set(true)
    scrollTop()
  }
  const openFeeCheck = openOverlay(setCheckingFee)
  const openFreeze = openOverlay(setFreezing)
  const openRenewal = openOverlay(setRenewing)
  const openDeposit = openOverlay(setDepositing)
  const openCompare = openOverlay(setComparing)
  const closeOverlay = (set) => () => {
    set(false)
    scrollTop()
  }

  // Story tab: return to whatever the story view holds (landing or the current
  // result). Never destructive — reset is only via the logo / New search.
  const openStory = () => {
    closeOverlays()
    scrollTop()
  }

  // opts.startWith: 'check' | 'ask' | 'questions' opens the results on that section
  // (chosen from the landing atlas).
  async function search(input, { startWith } = {}) {
    closeOverlays()
    requestRef.current?.abort()
    const controller = new AbortController()
    requestRef.current = controller
    setView({ name: 'loading', query: typeof input === 'string' ? input : input.label })
    scrollTop()

    try {
      const record = await getBuildingRecord(input, { signal: controller.signal })
      if (!controller.signal.aborted) setView({ name: 'results', record, startWith })
    } catch (err) {
      if (controller.signal.aborted) return
      if (err instanceof AddressNotFoundError) setView({ name: 'notFound', query: input })
      else setView({ name: 'error', message: err.message, input })
    }
  }

  const reset = () => {
    closeOverlays()
    requestRef.current?.abort()
    setView({ name: 'idle' })
    scrollTop()
  }

  const overlayOpen = comparing || checkingFee || freezing || renewing || depositing

  // Hub menu as one segmented control: five tabs in a single capsule, the active one a
  // sunny pill inside it. Arrow keys move between tabs (and switch to them); Home/End jump.
  const tabs = [
    { id: 'story', label: t('menu.story'), icon: Building2, active: !overlayOpen, onSelect: openStory, panel: 'panel-story' },
    { id: 'fare', label: t('menu.fare'), icon: ReceiptText, active: checkingFee, onSelect: openFeeCheck, panel: 'panel-fare' },
    { id: 'freeze', label: t('menu.freeze'), icon: Snowflake, active: freezing, onSelect: openFreeze, panel: 'panel-freeze' },
    { id: 'renewal', label: t('menu.renewal'), icon: CalendarClock, active: renewing, onSelect: openRenewal, panel: 'panel-renewal' },
    { id: 'deposit', label: t('menu.deposit'), icon: PiggyBank, active: depositing, onSelect: openDeposit, panel: 'panel-deposit' },
  ]
  const tabRefs = useRef([])
  const onTabKeyDown = (e, i) => {
    let next = null
    if (e.key === 'ArrowRight') next = t.dir === 'rtl' ? i - 1 : i + 1
    else if (e.key === 'ArrowLeft') next = t.dir === 'rtl' ? i + 1 : i - 1
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = tabs.length - 1
    else return
    e.preventDefault()
    const j = (next + tabs.length) % tabs.length
    tabRefs.current[j]?.focus()
    tabs[j].onSelect()
  }

  return (
    // Bottom padding clears the compare tray (it publishes its height) and the sticky results bar.
    // dir and lang follow the chosen language; RTL layouts lean on logical (start/end) classes.
    <div dir={t.dir} lang={t.code} className="relative min-h-dvh" style={{ paddingBottom: `calc(var(--tray-space, 0px) + ${view.name === 'results' && !overlayOpen ? '5rem' : '0px'})` }}>
      <Backdrop />
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 px-4 py-2 sm:gap-3 sm:px-6 sm:py-4">
        <button type="button" onClick={reset} className="pop-sm press flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap bg-paper px-3 py-1.5 font-display text-base font-extrabold sm:text-lg">
          <BrandMark className="h-7 w-7" />
          {APP_NAME}
        </button>
        <div className="flex min-w-0 items-center gap-1 sm:gap-3">
          {(view.name !== 'idle' || overlayOpen) && (
            <button type="button" onClick={reset} className="flex min-h-11 items-center justify-center gap-1 whitespace-nowrap px-1 text-body-sm font-bold underline decoration-2 underline-offset-4">
              <ArrowLeft aria-hidden size={16} className="shrink-0 rtl:-scale-x-100" /> {t('app.newSearch')}
            </button>
          )}
          <LanguagePicker openRequest={langOpenRequest} />
        </div>
      </header>

      {/* Hub menu: the tools in one segmented capsule, active tool a sunny pill.
          Icons always visible; labels short and single-line at 360px. */}
      <nav aria-label={t('menu.label')} className="no-print mx-auto w-full max-w-5xl px-2 pb-2 sm:px-6">
        <div role="tablist" aria-label={t('menu.label')} className="segmented">
          {tabs.map((tab, i) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                ref={(el) => { tabRefs.current[i] = el }}
                id={`tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={tab.active}
                aria-controls={tab.panel}
                tabIndex={tab.active ? 0 : -1}
                title={tab.label}
                onClick={tab.onSelect}
                onKeyDown={(e) => onTabKeyDown(e, i)}
                className={`segment ${tab.active ? 'segment-active' : ''}`}
              >
                <Icon aria-hidden size={15} strokeWidth={2.5} className="shrink-0" />
                <span className="min-w-0 truncate">{tab.label}</span>
              </button>
            )
          })}
        </div>
      </nav>

      {comparing && (
        <main>
          <CompareView tray={tray} adding={adding} onAdd={addToCompare} onRemove={unpin} onBack={() => setComparing(false)} />
        </main>
      )}
      {checkingFee && (
        <main>
          <div role="tabpanel" id="panel-fare" aria-labelledby="tab-fare" tabIndex={0}>
            <FeeCheck onClose={closeOverlay(setCheckingFee)} />
          </div>
        </main>
      )}
      {freezing && (
        <main>
          <div role="tabpanel" id="panel-freeze" aria-labelledby="tab-freeze" tabIndex={0}>
            <FreezeCheck onClose={closeOverlay(setFreezing)} />
          </div>
        </main>
      )}
      {renewing && (
        <main>
          <div role="tabpanel" id="panel-renewal" aria-labelledby="tab-renewal" tabIndex={0}>
            <RenewalCheck onClose={closeOverlay(setRenewing)} />
          </div>
        </main>
      )}
      {depositing && (
        <main>
          <div role="tabpanel" id="panel-deposit" aria-labelledby="tab-deposit" tabIndex={0}>
            <DepositCheck onClose={closeOverlay(setDepositing)} />
          </div>
        </main>
      )}
      <main hidden={overlayOpen}>
        <div role="tabpanel" id="panel-story" aria-labelledby="tab-story" tabIndex={0}>
        {view.name === 'idle' && (
          <Landing
            onSearch={search}
            onFeeCheck={openFeeCheck}
            onFreeze={openFreeze}
            onRenewal={openRenewal}
            onDeposit={openDeposit}
            onCompare={openCompare}
            onMoreLanguages={() => { scrollTop(); setLangOpenRequest((n) => n + 1) }}
          />
        )}
        {view.name === 'loading' && <LoadingView query={view.query} />}
        {view.name === 'results' && (
          <>
            {/* Positioned + z-50 so the suggestions list stacks over the results below. */}
            <div className="relative z-50 mx-auto mb-6 w-full max-w-3xl px-4 sm:px-6">
              <AddressSearch onSearch={search} compact />
            </div>
            <Results
              key={view.record.place.bbl + view.record.fetchedAt}
              record={view.record}
              startWith={view.startWith}
              compare={{ pinned: tray.some((x) => x.bbl === view.record.place.bbl), full: tray.length >= MAX_PINNED, onToggle: togglePinned }}
              onFeeCheck={openFeeCheck}
              onFreeze={openFreeze}
              onRenewal={openRenewal}
              onDeposit={openDeposit}
            />
          </>
        )}
        {view.name === 'notFound' && (
          <StateMessage
            mood="mixed"
            title={t('app.notFoundTitle')}
            action={<div className="relative z-50 w-full max-w-xl"><AddressSearch onSearch={search} autoFocus /></div>}
          >
            {t('app.notFoundBody', { query: typeof view.query === 'string' ? view.query : view.query?.label || '' })}
          </StateMessage>
        )}
        {view.name === 'error' && (
          <StateMessage
            mood="worried"
            title={t('app.errorTitle')}
            action={
              <button type="button" onClick={() => search(view.input)} className="btn-primary press px-6 py-3 text-h3">
                {t('app.tryAgain')}
              </button>
            }
          >
            {t('app.errorBody')}
          </StateMessage>
        )}
        </div>
      </main>

      <footer className="px-4 pb-8 text-center text-meta text-ink/70">
        {t('app.footer')}
      </footer>
      {!overlayOpen && <CompareTray tray={tray} adding={adding} onAdd={addToCompare} onRemove={unpin} onClear={clearTray} onView={openCompare} />}
    </div>
  )
}

// "[What’s] the vibe of your next [building?]": bracketed words get the sticker highlight,
// at most two. Languages written without spaces keep their pieces touching.
const HIGHLIGHTS = ['bg-sunny', 'bg-bubblegum']
function headlineWords(text) {
  const words = []
  let marked = 0
  for (const m of text.matchAll(/\[([^\]]+)\]|[^\s[]+/g)) {
    const spaced = /\s/.test(text[m.index + m[0].length] || ' ')
    const cls = m[1] && marked < HIGHLIGHTS.length ? HIGHLIGHTS[marked++] : null
    words.push({ text: m[1] ?? m[0], cls, spaced })
  }
  return words
}

function TrustStrip() {
  const t = useT()
  const items = [
    { icon: Lock, label: t('trust.noLogin') },
    { icon: EyeOff, label: t('trust.nothingStored') },
    { icon: FileText, label: t('trust.publicRecords') },
  ]
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-body-sm font-bold">
      {items.map(({ icon: Icon, label }) => (
        <li key={label} className="flex items-center gap-1.5">
          <Icon aria-hidden size={16} strokeWidth={2.5} className="shrink-0" /> {label}
        </li>
      ))}
    </ul>
  )
}

// Top languages by native name, plus a way into the full picker. A correction
// affordance for shared/library devices, and visible proof of the claim.
function LanguageStrip({ onMoreLanguages }) {
  const t = useT()
  const { language, setLanguage } = useI18n()
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <Languages aria-hidden size={18} strokeWidth={2.5} className="shrink-0" />
      {NYC_POPULAR.slice(0, 5).map((code) => {
        const lang = LANGUAGE_BY_CODE[code]
        const current = language === code
        return (
          <button
            key={code}
            type="button"
            lang={code}
            aria-current={current ? 'true' : undefined}
            onClick={() => setLanguage(code)}
            className={`chip press ${current ? 'bg-sunny' : ''}`}
          >
            {lang.native}
          </button>
        )
      })}
      <button type="button" onClick={onMoreLanguages} className="chip press underline decoration-2 underline-offset-4">
        {t('lang.moreLanguages')}
      </button>
    </div>
  )
}

function Landing({ onSearch, onFeeCheck, onFreeze, onRenewal, onDeposit, onCompare, onMoreLanguages }) {
  const t = useT()
  const root = useRef(null)
  const searchRef = useRef(null)
  // Building-dependent atlas rows arm the search: the next address picked opens
  // the record on that section. (Replaces the old listing switch.)
  const [pending, setPending] = useState(null)
  const go = (input) => onSearch(input, pending ? { startWith: pending } : undefined)
  const arm = (kind) => () => {
    setPending(kind)
    searchRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' })
    searchRef.current?.querySelector('input')?.focus({ preventScroll: true })
  }

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.from('.mascot-in', { scale: 0.98, opacity: 0, duration: 0.8, ease: 'power1.out' })
    }, root)
    return () => ctx.revert()
  }, [])

  const words = headlineWords(t('landing.headline'))

  return (
    <section ref={root} className="mx-auto w-full max-w-5xl px-4 pb-12 pt-2 sm:px-6 md:pt-8">
      <div className="grid items-center gap-6 md:grid-cols-[1.4fr_1fr]">
        <div>
          {/* Headline row: mascot small at the inline end on phones, never stacked
              above the search. Search stays above the fold at 360×640. */}
          <div className="flex items-start gap-3">
            <h1 className="min-w-0 flex-1 text-display font-extrabold tracking-tight sm:text-6xl">
              {words.map(({ text, cls, spaced }, i) => (
                <span key={i} className={`inline-block ${spaced ? 'me-[0.25em]' : cls ? 'mx-[0.08em]' : ''} ${cls ? `rounded-[0.4em] border-[3px] border-ink px-[0.2em] shadow-pop-sm ${cls} ${i % 2 ? 'rotate-2' : '-rotate-2'}` : ''}`}>
                  {text}
                </span>
              ))}
            </h1>
            <div className="mascot-in shrink-0 md:hidden">
              <Mascot mood="happy" className="h-24 w-24" title={t('mascot.happy')} />
            </div>
          </div>
          <p className="mt-3 max-w-lg text-body-sm text-ink/80 sm:text-body">
            {t('landing.intro')}
          </p>
          <div ref={searchRef} className="relative z-50 mt-4">
            <AddressSearch onSearch={go} autoFocus />
          </div>
          <TrustStrip />
          {pending && (
            <p className="mt-3 max-w-lg text-body-sm font-bold" aria-live="polite">
              {pending === 'check' ? t('landing.listingNote') : t('landing.pickAddress')}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1 text-body-sm font-bold"><Sparkles aria-hidden size={16} /> {t('landing.try')}</span>
            {EXAMPLES.map((ex) => (
              <button key={ex} type="button" dir="ltr" onClick={() => go(ex)} className="chip press whitespace-nowrap font-medium hover:bg-sunny">
                {ex}
              </button>
            ))}
            <a
              href={`?b=${DEMO_BUILDING.bbl}&bin=${DEMO_BUILDING.bin}`}
              onClick={(e) => { e.preventDefault(); onSearch(DEMO_BUILDING) }}
              className="chip press bg-sunny"
            >
              {t('landing.demo')}
            </a>
          </div>
          <LanguageStrip onMoreLanguages={onMoreLanguages} />
        </div>
        <div className="mascot-in hidden justify-center overflow-visible py-4 md:flex">
          <Mascot mood="happy" className="h-80 w-80" title={t('mascot.happy')} />
        </div>
      </div>

      <Atlas
        onRecord={arm(null)}
        onListing={arm('check')}
        onCompare={onCompare}
        onQuestions={arm('questions')}
        onAsk={arm('ask')}
        onFeeCheck={onFeeCheck}
        onFreeze={onFreeze}
        onRenewal={onRenewal}
        onDeposit={onDeposit}
      />
      <p className="mt-8 text-body-sm font-bold">{t('landing.disclaimer')}</p>
    </section>
  )
}
