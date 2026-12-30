import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowUp, Building2, CalendarClock, EyeOff, FileText, Languages, Lock, PiggyBank, ReceiptText, Snowflake } from 'lucide-react'
import BrandMark from './components/BrandMark.jsx'
import BuildingScene from './components/BuildingScene.jsx'
import AddressSearch from './components/AddressSearch.jsx'
import LoadingView from './components/LoadingView.jsx'
import StateMessage from './components/StateMessage.jsx'
import LanguagePicker from './components/LanguagePicker.jsx'
import Atlas from './components/Atlas.jsx'
import { DEMO_BUILDING, LANGUAGE_COUNT, MAX_PINNED } from './components/capabilities.js'
import { APP_NAME } from './lib/brand.js'
// Code-split (chunk 0): checkers, results, compare, and the data layer load
// on first use, not on the landing page. Each visited checker stays mounted
// (hidden) after its chunk arrives, so answers survive tab switches.
const FeeCheck = lazy(() => import('./components/FeeCheck.jsx'))
const FreezeCheck = lazy(() => import('./components/FreezeCheck.jsx'))
const RenewalCheck = lazy(() => import('./components/RenewalCheck.jsx'))
const DepositCheck = lazy(() => import('./components/DepositCheck.jsx'))
const CoachCheck = lazy(() => import('./components/CoachCheck.jsx'))
const ProtectedCheck = lazy(() => import('./components/ProtectedCheck.jsx'))
const LeaseCheck = lazy(() => import('./components/LeaseCheck.jsx'))
const EvictionCheck = lazy(() => import('./components/EvictionCheck.jsx'))
const HistoryCheck = lazy(() => import('./components/HistoryCheck.jsx'))
const BenefitsCheck = lazy(() => import('./components/BenefitsCheck.jsx'))
const BuyoutCheck = lazy(() => import('./components/BuyoutCheck.jsx'))
const TourCheck = lazy(() => import('./components/TourCheck.jsx'))
const DiaryCheck = lazy(() => import('./components/DiaryCheck.jsx'))
const RightsCheck = lazy(() => import('./components/RightsCheck.jsx'))
const LotteryCheck = lazy(() => import('./components/LotteryCheck.jsx'))
const TrueCostCheck = lazy(() => import('./components/TrueCostCheck.jsx'))
const ScamCheck = lazy(() => import('./components/ScamCheck.jsx'))
const Results = lazy(() => import('./components/Results.jsx'))
const CompareView = lazy(() => import('./components/Compare.jsx').then((m) => ({ default: m.CompareView })))
const CompareTray = lazy(() => import('./components/Compare.jsx').then((m) => ({ default: m.CompareTray })))
const loadData = () => import('./data/index.js')
const isNotFound = (err) => err?.name === 'AddressNotFoundError'

import { buildUrl, currentUrl, parseUrlState } from './components/urlState.js'
import { prefersReducedMotion } from './lib/motion.js'
import { AVAILABLE, LANGUAGE_BY_CODE, useI18n, useT } from './i18n/index.jsx'

// Shape-matched skeleton (mirrors IntroHero: icon tile + title lines +
// picture + step strip) so the checker chunk landing doesn't jump the
// page; anti-flash delay means a fast chunk never shows it. Static
// skeleton + labelled thinking dots: one motion at a time.
function ToolLoading() {
  const t = useT()
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-16 pt-2 sm:px-6" role="status" aria-busy="true">
      <p className="flex items-center gap-3 font-bold">
        <span aria-hidden className="thinking-dots">
          <span className="h-3 w-3 rounded-full bg-ink ring-1 ring-ink/25" />
          <span className="h-3 w-3 rounded-full bg-canvas-deep ring-1 ring-ink/25" />
          <span className="h-3 w-3 rounded-full bg-ink/40 ring-1 ring-ink/25" />
        </span>
        {t('app.loadingTool')}
      </p>
      <div aria-hidden className="skeleton-delayed surface-hero mt-4 bg-paper p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <span className="icon-tile h-12 w-12 shrink-0" />
          <div className="min-w-0 flex-1 space-y-3 pt-1">
            <div className="h-7 w-2/3 rounded-full bg-ink/10" />
            <div className="h-4 w-full rounded-full bg-ink/10" />
            <div className="h-4 w-5/6 rounded-full bg-ink/10" />
          </div>
        </div>
        <div className="mt-5 h-28 rounded-[20px] bg-canvas-deep/60" />
        <div className="mt-4 flex flex-wrap gap-2">
          <div className="h-6 w-24 rounded-full bg-ink/10" />
          <div className="h-6 w-28 rounded-full bg-ink/10" />
          <div className="h-6 w-24 rounded-full bg-ink/10" />
        </div>
      </div>
    </div>
  )
}

// Smooth scroll becomes auto under reduced motion, everywhere. Tab
// switches scroll instantly: the sliding pill is the motion that
// explains the change, not a page gliding under swapped content.
const scrollTop = () => window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
const scrollTopInstant = () => window.scrollTo({ top: 0, behavior: 'auto' })

// View state machine: idle → loading → results | notFound | error
// The compare tray and the comparison sit beside it: pinning survives new searches, and the
// comparison overlays whatever view is open (kept mounted, so the AI story isn't refetched).
export default function App() {
  const t = useT()
  const { setLanguage } = useI18n()
  const [view, setView] = useState({ name: 'idle' })
  const [tray, setTray] = useState([]) // [{ bbl, record }], in app state only, never stored
  const [comparing, setComparing] = useState(false)
  // Each checker overlays whatever view is open, like the comparison, so closing it
  // returns to the landing page or the building it was opened from.
  const [checkingFee, setCheckingFee] = useState(false)
  const [freezing, setFreezing] = useState(false)
  const [renewing, setRenewing] = useState(false)
  const [depositing, setDepositing] = useState(false)
  const [coaching, setCoaching] = useState(false)
  const [protecting, setProtecting] = useState(false)
  const [leasing, setLeasing] = useState(false)
  const [evicting, setEvicting] = useState(false)
  const [historying, setHistorying] = useState(false)
  const [benefiting, setBenefiting] = useState(false)
  const [buyouting, setBuyouting] = useState(false)
  const [touring, setTouring] = useState(false)
  // Two overlays, four tools: diary/hp share DiaryCheck, succession/soi share
  // RightsCheck. The mode state is what the URL writes (?tool=hp etc.).
  const [diarying, setDiarying] = useState(false)
  const [diaryMode, setDiaryMode] = useState('diary')
  const [rightsing, setRightsing] = useState(false)
  const [rightsMode, setRightsMode] = useState('succession')
  const [lotterying, setLotterying] = useState(false)
  const [costing, setCosting] = useState(false)
  const [scamming, setScamming] = useState(false)
  const [since, setSince] = useState(null) // what changed date, URL only, never stored
  // Checkers mount on first open and stay mounted (hidden) after that, so
  // switching tabs or pressing Back never loses answers mid-checker.
  const [visited, setVisited] = useState({})
  const [adding, setAdding] = useState(null) // compare search: { status: 'loading', label } | { status: 'error', message }
  const [langOpenRequest, setLangOpenRequest] = useState(0)
  // URL state (chunk 2): explicit language only, current section hash, a
  // one-time notice for a link whose building couldn't be reopened, and a
  // pending atlas arm from ?tool=listing with no building.
  const [explicitLang, setExplicitLang] = useState(null)
  const [section, setSection] = useState(null)
  const [restoreSection, setRestoreSection] = useState(null)
  const [notice, setNotice] = useState(null)
  const [pendingArm, setPendingArm] = useState(null)
  const requestRef = useRef(null)
  const addRef = useRef(null)
  const pendingPushRef = useRef(false)
  const restoringRef = useRef(false)
  const restoreTokenRef = useRef(0) // race guard: only the latest restore may write state
  const restoreAbortRef = useRef(null)
  const viewRef = useRef(view)
  viewRef.current = view
  const trayRef = useRef(tray)
  trayRef.current = tray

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
      const { getBuildingRecord } = await loadData()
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
        message: isNotFound(err) ? t('app.compareNotFound', { label }) : t('app.dataError'),
      })
    }
  }

  const closeOverlays = () => {
    setComparing(false)
    setCheckingFee(false)
    setFreezing(false)
    setRenewing(false)
    setDepositing(false)
    setCoaching(false)
    setProtecting(false)
    setLeasing(false)
    setEvicting(false)
    setHistorying(false)
    setBenefiting(false)
    setBuyouting(false)
    setTouring(false)
    setDiarying(false)
    setRightsing(false)
    setLotterying(false)
    setCosting(false)
    setScamming(false)
  }
  // History semantics: opening a tool from content pushes; switching tabs and
  // closing an overlay replace, so Back leaves instead of cycling tabs.
  const openOverlay = (id, set, { push = true, instant = false } = {}) => () => {
    pendingPushRef.current = push
    setSection(null)
    closeOverlays()
    if (id) setVisited((v) => (v[id] ? v : { ...v, [id]: true }))
    set(true)
    if (instant) scrollTopInstant()
    else scrollTop()
  }
  const openFeeCheck = openOverlay('fare', setCheckingFee)
  const openFreeze = openOverlay('freeze', setFreezing)
  const openRenewal = openOverlay('renewal', setRenewing)
  const openDeposit = openOverlay('deposit', setDepositing)
  // No capsule tab for the coach (six segments crush labels at 360px): it is
  // reached from the atlas, the results cross-link, and ?tool=311.
  const openCoach = openOverlay('311', setCoaching)
  // No capsule tab either (see coach): atlas, results cross-link, ?tool=protected.
  const openProtected = openOverlay('protected', setProtecting)
  // No capsule tab either (see coach): atlas and ?tool=lease.
  const openLease = openOverlay('lease', setLeasing)
  // No capsule tab either (see coach): atlas Crisis group and ?tool=eviction.
  const openEviction = openOverlay('eviction', setEvicting)
  // No capsule tab either (see coach): atlas Living group and ?tool=history.
  const openHistory = openOverlay('history', setHistorying)
  // No capsule tab either (see coach): atlas Crisis group and ?tool=benefits.
  const openBenefits = openOverlay('benefits', setBenefiting)
  // No capsule tab either (see coach): atlas Renewal and moving group and ?tool=buyout.
  const openBuyout = openOverlay('buyout', setBuyouting)
  // No capsule tab either (see coach): atlas Before signing group and ?tool=tour.
  const openTour = openOverlay('tour', setTouring)
  // No capsule tab either (see coach): atlas Crisis group and ?tool=diary / ?tool=hp.
  const openDiary = () => { setDiaryMode('diary'); openOverlay('diary', setDiarying)() }
  const openHp = () => { setDiaryMode('hp'); openOverlay('hp', setDiarying)() }
  // No capsule tab either (see coach): atlas and ?tool=succession / ?tool=soi.
  const openSuccession = () => { setRightsMode('succession'); openOverlay('succession', setRightsing)() }
  const openSoi = () => { setRightsMode('soi'); openOverlay('soi', setRightsing)() }
  // No capsule tab either (see coach): atlas Before signing group and ?tool=lottery.
  const openLottery = openOverlay('lottery', setLotterying)
  // No capsule tab either (see coach): atlas Before signing group, results cross-link, and ?tool=truecost.
  const openTrueCost = openOverlay('truecost', setCosting)
  // No capsule tab either (see coach): atlas Before signing group, results cross-link, and ?tool=scam.
  const openScam = openOverlay('scam', setScamming)
  const openCompare = openOverlay(null, setComparing)
  // Capsule tab switches replace the current history entry.
  const tabFeeCheck = openOverlay('fare', setCheckingFee, { push: false, instant: true })
  const tabFreeze = openOverlay('freeze', setFreezing, { push: false, instant: true })
  const tabRenewal = openOverlay('renewal', setRenewing, { push: false, instant: true })
  const tabDeposit = openOverlay('deposit', setDepositing, { push: false, instant: true })
  const closeOverlay = (set) => () => {
    pendingPushRef.current = false
    set(false)
    scrollTop()
  }

  // Story tab: return to whatever the story view holds (landing or the current
  // result). Never destructive — reset is only via the logo / New search.
  const openStory = () => {
    pendingPushRef.current = false
    closeOverlays()
    scrollTopInstant()
  }

  // opts.startWith: 'check' | 'ask' | 'questions' opens the results on that section
  // (chosen from the landing atlas).
  async function search(input, { startWith } = {}) {
    restoreTokenRef.current++
    restoreAbortRef.current?.abort()
    pendingPushRef.current = true
    setSection(null)
    setSince(null)
    setRestoreSection(null)
    setNotice(null)
    closeOverlays()
    requestRef.current?.abort()
    const controller = new AbortController()
    requestRef.current = controller
    setView({ name: 'loading', query: typeof input === 'string' ? input : input.label })
    scrollTop()

    try {
      const { getBuildingRecord } = await loadData()
      const record = await getBuildingRecord(input, { signal: controller.signal })
      if (!controller.signal.aborted) setView({ name: 'results', record, startWith })
    } catch (err) {
      if (controller.signal.aborted) return
      if (isNotFound(err)) setView({ name: 'notFound', query: input })
      else setView({ name: 'error', message: err.message, input })
    }
  }

  // Tapped neighbor on the story map → its record, normal search flow + URL.
  async function openBuildingFromMap(input) {
    if (input?.name && input?.bbl) return search(input)
    const { fetchPlaceByBbl } = await loadData()
    const place = await fetchPlaceByBbl(input?.bbl, input?.bin).catch(() => null)
    if (place) return search(place)
    setNotice(t('app.linkFailed'))
  }

  const reset = () => {
    restoreTokenRef.current++
    restoreAbortRef.current?.abort()
    pendingPushRef.current = true
    setSection(null)
    setRestoreSection(null)
    setNotice(null)
    closeOverlays()
    requestRef.current?.abort()
    setView({ name: 'idle' })
    scrollTop()
  }

  // ---- URL state -----------------------------------------------------------
  // Written: building, tool, compare tray, explicit language, section hash.
  // Never written: checker answers, listing text, Ask questions, floor/unit.
  const overlaySetters = { fare: setCheckingFee, freeze: setFreezing, renewal: setRenewing, deposit: setDepositing, 311: setCoaching, protected: setProtecting, lease: setLeasing, eviction: setEvicting, history: setHistorying, benefits: setBenefiting, buyout: setBuyouting, tour: setTouring, diary: setDiarying, hp: setDiarying, succession: setRightsing, soi: setRightsing, lottery: setLotterying, truecost: setCosting, scam: setScamming, compare: setComparing }

  async function restoreFromUrl(state) {
    const token = ++restoreTokenRef.current
    restoreAbortRef.current?.abort()
    const controller = new AbortController()
    restoreAbortRef.current = controller
    const stale = () => token !== restoreTokenRef.current || controller.signal.aborted
    restoringRef.current = true
    try {
      if (state.lang && AVAILABLE.has(state.lang)) {
        setExplicitLang(state.lang)
        setLanguage(state.lang)
      }
      if (state.compare.join(',') !== trayRef.current.map((x) => x.bbl).join(',')) {
        const kept = new Map(trayRef.current.map((x) => [x.bbl, x]))
        const needFetch = state.compare.some((bbl) => !kept.has(bbl))
        if (needFetch) setAdding({ status: 'loading', label: t('compare.restoring') })
        const { fetchPlaceByBbl, getBuildingRecord } = await loadData()
        const fetched = await Promise.all(state.compare.map(async (bbl) => {
          if (kept.has(bbl)) return kept.get(bbl)
          try {
            const place = await fetchPlaceByBbl(bbl, null, { signal: controller.signal })
            if (!place) return null
            const record = await getBuildingRecord(place, { signal: controller.signal })
            return { bbl, record }
          } catch {
            return null
          }
        }))
        if (stale()) return
        setTray(fetched.filter(Boolean))
        if (needFetch) setAdding(null)
      }
      const openTool = () => {
        closeOverlays()
        if (overlaySetters[state.tool]) {
          if (state.tool !== 'compare') setVisited((v) => (v[state.tool] ? v : { ...v, [state.tool]: true }))
          if (state.tool === 'diary' || state.tool === 'hp') setDiaryMode(state.tool)
          if (state.tool === 'succession' || state.tool === 'soi') setRightsMode(state.tool)
          overlaySetters[state.tool](true)
        }
      }
      if (state.b) {
        setSince(state.since)
        setSection(state.section)
        setRestoreSection(state.section)
        if (viewRef.current.name === 'results' && viewRef.current.record.place.bbl === state.b) {
          openTool()
          return
        }
        setView({ name: 'loading', query: '' })
        const { fetchPlaceByBbl, getBuildingRecord } = await loadData()
        const place = await fetchPlaceByBbl(state.b, state.bin, { signal: controller.signal }).catch(() => null)
        if (stale()) return
        const record = place ? await getBuildingRecord(place, { signal: controller.signal }).catch(() => null) : null
        if (stale()) return
        if (!record) {
          setNotice(t('app.linkFailed'))
          setView({ name: 'idle' })
          closeOverlays()
          window.history.replaceState(null, '', buildUrl({ compare: state.compare, lang: state.lang }))
          return
        }
        setView({ name: 'results', record, startWith: state.tool === 'listing' ? 'check' : state.tool === 'map' ? 'map' : undefined })
        openTool()
        return
      }
      setSection(null)
      setRestoreSection(null)
      if (overlaySetters[state.tool]) {
        openTool()
      } else if (state.tool === 'listing' || state.tool === 'map') {
        closeOverlays()
        setView({ name: 'idle' })
        setPendingArm(state.tool === 'map' ? 'map' : 'check')
      } else if (state.tool === 'atlas') {
        closeOverlays()
        setView({ name: 'idle' })
        setTimeout(() => document.getElementById('atlas')?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' }), 50)
      } else {
        closeOverlays()
        setView({ name: 'idle' })
      }
    } finally {
      if (token === restoreTokenRef.current) {
        restoringRef.current = false
        pendingPushRef.current = false
      }
    }
  }

  // Refresh / deep link on first load, then Back/Forward.
  useEffect(() => {
    const initial = parseUrlState(window.location.search, window.location.hash)
    if (initial.b || initial.tool || initial.compare.length || initial.lang || initial.section || initial.since) {
      restoreFromUrl(initial)
    }
    const onPop = () => restoreFromUrl(parseUrlState(window.location.search, window.location.hash))
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const overlayOpen = comparing || checkingFee || freezing || renewing || depositing || coaching || protecting || leasing || evicting || historying || benefiting || buyouting || touring || diarying || rightsing || lotterying || costing || scamming

  // Keep the URL in step with the view: push on search/tool open from
  // content, replace on tab switch, overlay close, section jump, language
  // pick, and tray change. tool=listing is a one-time deep-link instruction:
  // consumed by restore, never written back, so refresh does not re-hijack.
  useEffect(() => {
    if (restoringRef.current || view.name === 'loading') return
    const tool = checkingFee ? 'fare'
      : freezing ? 'freeze'
      : renewing ? 'renewal'
      : depositing ? 'deposit'
      : coaching ? '311'
      : protecting ? 'protected'
      : leasing ? 'lease'
      : evicting ? 'eviction'
      : historying ? 'history'
      : benefiting ? 'benefits'
      : buyouting ? 'buyout'
      : touring ? 'tour'
      : diarying ? diaryMode
      : rightsing ? rightsMode
      : lotterying ? 'lottery'
      : costing ? 'truecost'
      : scamming ? 'scam'
      : comparing ? 'compare'
      : null
    const place = view.name === 'results' ? view.record.place : null
    const url = buildUrl({
      b: place?.bbl,
      bin: place?.bin,
      tool,
      compare: tray.map((x) => x.bbl),
      lang: explicitLang,
      section: view.name === 'results' && !overlayOpen ? section : null,
      since: view.name === 'results' ? since : null,
    })
    if (url !== currentUrl()) {
      window.history[pendingPushRef.current ? 'pushState' : 'replaceState'](null, '', url)
    }
    pendingPushRef.current = false
  }, [view, comparing, checkingFee, freezing, renewing, depositing, coaching, protecting, leasing, evicting, historying, benefiting, buyouting, touring, diarying, diaryMode, rightsing, rightsMode, lotterying, costing, scamming, tray, explicitLang, section, since])

  const pickLanguage = (code) => {
    pendingPushRef.current = false
    setExplicitLang(code)
  }

  // Hub menu as one segmented control: five tabs in a single capsule, the active one a
  // windowlight pill inside it. Arrow keys move between tabs (and switch to them); Home/End jump.
  const tabs = [
    { id: 'story', label: t('menu.story'), icon: Building2, active: !overlayOpen, onSelect: openStory, panel: 'panel-story' },
    { id: 'fare', label: t('menu.fare'), icon: ReceiptText, active: checkingFee, onSelect: tabFeeCheck, panel: 'panel-fare' },
    { id: 'freeze', label: t('menu.freeze'), icon: Snowflake, active: freezing, onSelect: tabFreeze, panel: 'panel-freeze' },
    { id: 'renewal', label: t('menu.renewal'), icon: CalendarClock, active: renewing, onSelect: tabRenewal, panel: 'panel-renewal' },
    { id: 'deposit', label: t('menu.deposit'), icon: PiggyBank, active: depositing, onSelect: tabDeposit, panel: 'panel-deposit' },
  ]
  const tabRefs = useRef([])
  const activeTab = tabs.findIndex((tab) => tab.active)
  const lastSegRef = useRef(0)
  if (activeTab >= 0) lastSegRef.current = activeTab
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
    <div dir={t.dir} lang={t.code} className="relative min-h-dvh" style={{ paddingBottom: 'calc(var(--tray-space, 0px) + var(--sticky-space, 0px))' }}>
      <div className="print-masthead"><BrandMark className="h-8 w-8" /> {APP_NAME} · {new Date().toLocaleDateString()}</div>
      {/* Masthead: the lockup IS the brand — mark + wordmark at h2 weight,
          no bordered pill around it (box-in-box read crude and weak).
          Everything else in the header is secondary/tertiary. */}
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 px-5 py-3 sm:gap-3 sm:px-6 sm:py-4">
        <button type="button" onClick={reset} className="press flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-[20px] pe-2 font-display text-h2 font-extrabold leading-none tracking-[-0.01em] text-ink">
          <BrandMark className="h-9 w-9" />
          {APP_NAME}
        </button>
        <div className="flex min-w-0 items-center gap-1 sm:gap-3">
          {(view.name !== 'idle' || overlayOpen) && (
            <button type="button" onClick={reset} className="press flex min-h-11 items-center justify-center gap-1 whitespace-nowrap px-1 text-body-sm font-semibold underline decoration-1 underline-offset-4">
              <ArrowLeft aria-hidden size={16} className="shrink-0 rtl:-scale-x-100" /> {t('app.newSearch')}
            </button>
          )}
          <LanguagePicker openRequest={langOpenRequest} onPick={pickLanguage} />
        </div>
      </header>

      {/* Hub menu: the tools in one segmented capsule, active tool a windowlight pill.
          Icon above label on phones so labels wrap instead of truncating at 360px. */}
      <nav aria-label={t('menu.label')} className="no-print mx-auto w-full max-w-5xl px-2 pb-2 sm:px-6">
        <div role="tablist" aria-label={t('menu.label')} className="segmented">
          <span
            aria-hidden
            className="segment-indicator"
            style={{ '--seg-i': lastSegRef.current, opacity: activeTab >= 0 ? 1 : 0 }}
          />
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
                tabIndex={tab.active || ((coaching || protecting || leasing || evicting || historying || benefiting || buyouting || touring || diarying || rightsing || lotterying || costing || scamming) && tab.id === 'story') ? 0 : -1}
                title={tab.label}
                onClick={tab.onSelect}
                onKeyDown={(e) => onTabKeyDown(e, i)}
                className={`segment ${tab.active ? 'segment-active' : ''}`}
              >
                <Icon aria-hidden size={20} strokeWidth={2} className="shrink-0" />
                <span className="min-w-0">{tab.label}</span>
              </button>
            )
          })}
        </div>
      </nav>

      {comparing && (
        <main>
          <Suspense fallback={<ToolLoading />}>
          <CompareView tray={tray} adding={adding} onAdd={addToCompare} onRemove={unpin} onBack={closeOverlay(setComparing)} />
          </Suspense>
        </main>
      )}
      {visited.fare && (
        <main hidden={!checkingFee}>
          <div role="tabpanel" id="panel-fare" aria-labelledby="tab-fare" tabIndex={0}>
            <Suspense fallback={<ToolLoading />}><FeeCheck onClose={closeOverlay(setCheckingFee)} /></Suspense>
          </div>
        </main>
      )}
      {visited.freeze && (
        <main hidden={!freezing}>
          <div role="tabpanel" id="panel-freeze" aria-labelledby="tab-freeze" tabIndex={0}>
            <Suspense fallback={<ToolLoading />}><FreezeCheck onClose={closeOverlay(setFreezing)} /></Suspense>
          </div>
        </main>
      )}
      {visited.renewal && (
        <main hidden={!renewing}>
          <div role="tabpanel" id="panel-renewal" aria-labelledby="tab-renewal" tabIndex={0}>
            <Suspense fallback={<ToolLoading />}><RenewalCheck onClose={closeOverlay(setRenewing)} onHistory={openHistory} /></Suspense>
          </div>
        </main>
      )}
      {visited.deposit && (
        <main hidden={!depositing}>
          <div role="tabpanel" id="panel-deposit" aria-labelledby="tab-deposit" tabIndex={0}>
            <Suspense fallback={<ToolLoading />}><DepositCheck onClose={closeOverlay(setDepositing)} /></Suspense>
          </div>
        </main>
      )}
      {visited['311'] && (
        <main hidden={!coaching} aria-label={t('coach.heading')}>
          <Suspense fallback={<ToolLoading />}>
          <CoachCheck
            onClose={closeOverlay(setCoaching)}
            building={
              view.name === 'results'
                ? {
                    name: view.record.place.name,
                    heat: view.record.complaints311 && !view.record.complaints311.error ? view.record.complaints311.heat : null,
                    heatSensor: view.record.healthHeat && !view.record.healthHeat.error ? view.record.healthHeat.heatSensor : null,
                  }
                : null
            }
          />
          </Suspense>
        </main>
      )}
      {visited.protected && (
        <main hidden={!protecting} aria-label={t('protected.heading')}>
          <Suspense fallback={<ToolLoading />}>
            <ProtectedCheck onClose={closeOverlay(setProtecting)} onRenewal={openRenewal} onHistory={openHistory} />
          </Suspense>
        </main>
      )}
      {visited.lease && (
        <main hidden={!leasing} aria-label={t('lease.heading')}>
          <Suspense fallback={<ToolLoading />}>
            <LeaseCheck onClose={closeOverlay(setLeasing)} />
          </Suspense>
        </main>
      )}
      {visited.eviction && (
        <main hidden={!evicting} aria-label={t('eviction.heading')}>
          <Suspense fallback={<ToolLoading />}>
            <EvictionCheck onClose={closeOverlay(setEvicting)} />
          </Suspense>
        </main>
      )}
      {visited.history && (
        <main hidden={!historying} aria-label={t('history.heading')}>
          <Suspense fallback={<ToolLoading />}>
            <HistoryCheck onClose={closeOverlay(setHistorying)} onProtected={openProtected} onRenewal={openRenewal} />
          </Suspense>
        </main>
      )}
      {visited.benefits && (
        <main hidden={!benefiting} aria-label={t('benefits.heading')}>
          <Suspense fallback={<ToolLoading />}>
            <BenefitsCheck onClose={closeOverlay(setBenefiting)} onFreeze={openFreeze} />
          </Suspense>
        </main>
      )}
      {visited.buyout && (
        <main hidden={!buyouting} aria-label={t('buyout.heading')}>
          <Suspense fallback={<ToolLoading />}>
            <BuyoutCheck onClose={closeOverlay(setBuyouting)} />
          </Suspense>
        </main>
      )}
      {visited.tour && (
        <main hidden={!touring} aria-label={t('tour.heading')}>
          <Suspense fallback={<ToolLoading />}>
            <TourCheck onClose={closeOverlay(setTouring)} onDeposit={openDeposit} />
          </Suspense>
        </main>
      )}
      {(visited.diary || visited.hp) && (
        <main hidden={!diarying} aria-label={t(diaryMode === 'hp' ? 'hp.heading' : 'diary.heading')}>
          <Suspense fallback={<ToolLoading />}>
            <DiaryCheck onClose={closeOverlay(setDiarying)} mode={diaryMode} onModeChange={(m) => { setDiaryMode(m); setVisited((v) => (v[m] ? v : { ...v, [m]: true })) }} />
          </Suspense>
        </main>
      )}
      {(visited.succession || visited.soi) && (
        <main hidden={!rightsing} aria-label={t(rightsMode === 'soi' ? 'soi.heading' : 'succ.heading')}>
          <Suspense fallback={<ToolLoading />}>
            <RightsCheck onClose={closeOverlay(setRightsing)} mode={rightsMode} onModeChange={(m) => { setRightsMode(m); setVisited((v) => (v[m] ? v : { ...v, [m]: true })) }} />
          </Suspense>
        </main>
      )}
      {visited.lottery && (
        <main hidden={!lotterying} aria-label={t('lottery.heading')}>
          <Suspense fallback={<ToolLoading />}>
            <LotteryCheck onClose={closeOverlay(setLotterying)} />
          </Suspense>
        </main>
      )}
      {visited.truecost && (
        <main hidden={!costing} aria-label={t('cost.heading')}>
          <Suspense fallback={<ToolLoading />}>
            <TrueCostCheck
              onClose={closeOverlay(setCosting)}
              building={
                view.name === 'results'
                  ? {
                      name: view.record.place.name,
                      energy: view.record.life && !view.record.life.error ? view.record.life.energy : null,
                    }
                  : null
              }
            />
          </Suspense>
        </main>
      )}
      {visited.scam && (
        <main hidden={!scamming} aria-label={t('scam.heading')}>
          <Suspense fallback={<ToolLoading />}>
            <ScamCheck onClose={closeOverlay(setScamming)} onLease={openLease} />
          </Suspense>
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
            onCoach={openCoach}
            onProtected={openProtected}
            onLease={openLease}
            onEviction={openEviction}
            onHistory={openHistory}
            onBenefits={openBenefits}
            onBuyout={openBuyout}
            onTour={openTour}
            onDiary={openDiary}
            onHp={openHp}
            onSuccession={openSuccession}
            onSoi={openSoi}
            onLottery={openLottery}
            onTrueCost={openTrueCost}
            onScam={openScam}
            onCompare={openCompare}
            compareCount={tray.length}
            onMoreLanguages={() => { scrollTop(); setLangOpenRequest((n) => n + 1) }}
            onPickLanguage={pickLanguage}
            notice={notice}
            pendingArm={pendingArm}
            onConsumePendingArm={() => setPendingArm(null)}
          />
        )}
        {view.name === 'loading' && <LoadingView query={view.query} />}
        {view.name === 'results' && (
          <>
            {/* Positioned + z-50 so the suggestions list stacks over the results below. */}
            <div className="relative z-50 mx-auto mb-3 w-full max-w-3xl px-5 sm:px-6">
              <AddressSearch onSearch={search} compact />
            </div>
            <Suspense fallback={<ToolLoading />}>
            <Results
              key={view.record.place.bbl + view.record.fetchedAt}
              record={view.record}
              startWith={view.startWith}
              compare={{ pinned: tray.some((x) => x.bbl === view.record.place.bbl), full: tray.length >= MAX_PINNED, onToggle: togglePinned }}
              onFeeCheck={openFeeCheck}
              onCoach={openCoach}
              onProtected={openProtected}
              onTrueCost={openTrueCost}
              onScam={openScam}
              onOpenBuilding={openBuildingFromMap}
              onSectionJump={setSection}
              initialSection={restoreSection}
              hasTray={tray.length > 0}
              since={since}
              onSinceChange={(v) => { pendingPushRef.current = false; setSince(v) }}
            />
            </Suspense>
          </>
        )}
        {view.name === 'notFound' && (
          <StateMessage
            mood="mixed"
            title={t('app.notFoundTitle')}
            action={<div className="relative z-50 w-full max-w-xl"><AddressSearch onSearch={search} /></div>}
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

      <footer className="flex flex-col items-center gap-2 px-5 pb-8 pt-6 text-center text-meta text-ink/70">
        <BrandMark className="h-8 w-8" />
        <p className="font-display text-body-sm font-extrabold text-ink">{APP_NAME}</p>
        <p>{t('app.footer')}</p>
        <div aria-hidden className="mt-1 flex flex-col items-center gap-1">
          <div className="h-1 w-24 rounded-full bg-ink/8" />
          <div className="h-1 w-32 rounded-full bg-ink/8" />
        </div>
      </footer>
      {!overlayOpen && tray.length > 0 && (
        <Suspense fallback={null}>
          <CompareTray tray={tray} adding={adding} onAdd={addToCompare} onRemove={unpin} onClear={clearTray} onView={openCompare} />
        </Suspense>
      )}
    </div>
  )
}

// Headline brackets in the dictionary marked sticker highlights; Windowlight
// type does the shouting, so brackets are stripped and words set plain.
function headlineText(text) {
  return text.replace(/[\[\]]/g, '')
}

// Trust as one quiet tertiary line under the search: body size for
// second-language readers, but regular weight + canvas/85 + small icons
// so it never competes with headline/search. Units wrap whole, never
// mid-item. Full sentences live in the disclaimer.
function TrustStrip() {
  const t = useT()
  const items = [
    { icon: Lock, label: t('trust.noLogin') },
    { icon: EyeOff, label: t('trust.nothingStored') },
    { icon: FileText, label: t('trust.publicRecords') },
  ]
  return (
    <ul className="tier-tertiary mt-4 flex flex-wrap gap-x-4 gap-y-1">
      {items.map(({ icon: Icon, label }) => (
        <li key={label} className="flex items-center gap-1">
          <Icon aria-hidden size={16} strokeWidth={2} className="shrink-0 text-ink/60" /> {label}
        </li>
      ))}
    </ul>
  )
}

// Language proof as one quiet line: the current language by native name
// plus the way into the full picker (shared/library-device correction).
// The header picker does the choosing; five chips here were chip soup.
function LanguageStrip({ onMoreLanguages }) {
  const t = useT()
  const { language } = useI18n()
  const current = LANGUAGE_BY_CODE[language]
  // No chips: one tertiary line — current language named, picker linked.
  return (
    <div className="tier-tertiary mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
      <Languages aria-hidden size={16} strokeWidth={2} className="shrink-0" />
      {current && (
        <span lang={language} aria-current="true" className="font-semibold text-ink">
          {current.native}
        </span>
      )}
      <span aria-hidden>·</span>
      <button type="button" onClick={onMoreLanguages} className="min-h-11 font-semibold text-ink underline decoration-1 underline-offset-4">
        {t('lang.moreLanguages')} · <span className="num">{t.num(LANGUAGE_COUNT)}</span>
      </button>
    </div>
  )
}

// The hero street: ONE dominant building (the logo's brownstone, paper
// tone, the only lit windows) flanked by two quieter neighbours at
// reduced size/opacity — depth by hierarchy, not three equal buildings
// shouting. Visible on phones; visual-first means the picture is not a
// desktop-only extra.
function HeroScene() {
  return (
    <div aria-hidden className="order-first flex items-end justify-center gap-2 md:order-last md:gap-3">
      <div className="w-[21%] max-w-28 opacity-60">
        <BuildingScene variant="walkup" tone="paper" seed="hero-walkup" lit={0} className="w-full" />
      </div>
      <div className="w-[44%] max-w-56">
        <BuildingScene variant="brownstone" tone="ink" seed="hero-brownstone" lit={2} className="w-full" />
      </div>
      <div className="w-[17%] max-w-24 opacity-60">
        <BuildingScene variant="tower" tone="paper" seed="hero-tower" lit={0} className="w-full" />
      </div>
    </div>
  )
}

function Landing({ onSearch, onFeeCheck, onFreeze, onRenewal, onDeposit, onCoach, onProtected, onLease, onEviction, onHistory, onBenefits, onBuyout, onTour, onDiary, onHp, onSuccession, onSoi, onLottery, onTrueCost, onScam, onCompare, compareCount = 0, onMoreLanguages, notice, pendingArm, onConsumePendingArm }) {
  const t = useT()
  const root = useRef(null)
  const searchRef = useRef(null)
  // Building-dependent atlas rows arm the search: the next address picked opens
  // the record on that section. (Replaces the old listing switch.)
  const [pending, setPending] = useState(pendingArm)
  useEffect(() => { if (pendingArm) onConsumePendingArm?.() }, [pendingArm])
  const go = (input) => onSearch(input, ['check', 'questions', 'ask', 'map', 'sunlight', 'essentials', 'negotiate'].includes(pending) ? { startWith: pending } : undefined)
  const arm = (kind) => () => {
    setPending(kind)
    searchRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' })
    searchRef.current?.querySelector('input')?.focus({ preventScroll: true })
  }

  const headline = headlineText(t('landing.headline'))

  return (
    <section ref={root} className="mx-auto w-full max-w-5xl px-5 pb-12 pt-1 sm:px-6 md:pt-8">
      {notice && (
        <p className="surface-flat mb-4 flex items-start gap-3 border-sev-amber p-4 font-semibold" role="alert">
          {notice}
        </p>
      )}
      {/* Warm light hero (casual audit H1): canvas-deep field, ink only
          as type, zero ink bands. Headline loud on a quiet field, search
          the one windowlight action, trust/demo/language tertiary. */}
      <div className="hero-warm flex flex-col gap-6 p-6 sm:p-8 md:grid md:grid-cols-[1.35fr_1fr] md:items-center md:gap-8">
        <div className="min-w-0">
          <h1 className="text-display font-extrabold leading-[1.08] sm:text-[2.75rem]">{headline}</h1>
          <p className="mt-2 max-w-lg text-body font-normal text-ink/80">
            {t('landing.intro')}
          </p>
          <div ref={searchRef} className="relative z-50 mt-6">
            <AddressSearch onSearch={go} />
          </div>
          <TrustStrip />
          {pending && (
            <p className="mt-4 flex max-w-lg flex-wrap items-center gap-x-3 gap-y-1 text-body-sm font-bold text-ink" aria-live="polite">
              <span className="flex min-w-0 items-center gap-2">
                <ArrowUp aria-hidden size={16} strokeWidth={2} className="shrink-0" />
                {pending === 'check' ? t('landing.listingNote') : pending === 'compare' ? t('landing.compareNote') : t('landing.pickAddress')}
              </span>
              <button type="button" onClick={() => setPending(null)} className="min-h-11 underline decoration-1 underline-offset-4">
                {t('landing.cancelArm')}
              </button>
            </p>
          )}
          {/* Demo as quiet secondary links, not a chip row. */}
          <div className="tier-tertiary mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="flex items-center gap-1">
              <Building2 aria-hidden size={16} strokeWidth={2} className="shrink-0" /> {t('landing.tryBuilding')}
            </span>
            <a
              href={`?b=${DEMO_BUILDING.bbl}&bin=${DEMO_BUILDING.bin}`}
              onClick={(e) => { e.preventDefault(); onSearch(DEMO_BUILDING) }}
              className="inline-flex min-h-11 items-center font-semibold text-ink underline decoration-1 underline-offset-4"
            >
              {t('landing.demo')}
            </a>
            <a
              href={`?b=${DEMO_BUILDING.bbl}&bin=${DEMO_BUILDING.bin}&tool=map`}
              onClick={(e) => { e.preventDefault(); onSearch(DEMO_BUILDING, { startWith: 'map' }) }}
              className="inline-flex min-h-11 items-center font-semibold text-ink underline decoration-1 underline-offset-4"
            >
              {t('landing.demo3d')}
            </a>
          </div>
          <LanguageStrip onMoreLanguages={onMoreLanguages} />
        </div>
        <HeroScene />
      </div>

      <Atlas
        pending={pending}
        compareCount={compareCount}
        onRecord={arm('record')}
        onListing={arm('check')}
        onCompare={compareCount > 0 ? onCompare : arm('compare')}
        onQuestions={arm('questions')}
        onAsk={arm('ask')}
        onMap={arm('map')}
        onSunlight={arm('sunlight')}
        onEssentials={arm('essentials')}
        onFeeCheck={onFeeCheck}
        onFreeze={onFreeze}
        onRenewal={onRenewal}
        onDeposit={onDeposit}
        onCoach={onCoach}
        onProtected={onProtected}
        onLease={onLease}
        onEviction={onEviction}
        onHistory={onHistory}
        onBenefits={onBenefits}
        onBuyout={onBuyout}
        onTour={onTour}
        onDiary={onDiary}
        onHp={onHp}
        onSuccession={onSuccession}
        onSoi={onSoi}
        onLottery={onLottery}
        onTrueCost={onTrueCost}
        onScam={onScam}
        onNegotiate={arm('negotiate')}
      />
    </section>
  )
}
