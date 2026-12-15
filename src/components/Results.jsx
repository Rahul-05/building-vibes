import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import Mascot from './Mascot.jsx'
import Confetti from './Confetti.jsx'
import Disclaimer from './Disclaimer.jsx'
import FlagSummary, { FlagDot, FlagTiles } from './FlagSummary.jsx'
import Questions from './Questions.jsx'
import VibeCard from './VibeCard.jsx'
import BuildingStory from './BuildingStory.jsx'
import AskBuilding from './AskBuilding.jsx'
import ListingCheck from './ListingCheck.jsx'
import DeeperRecord from './DeeperRecord.jsx'
import { jumpToSection } from './Accordion.jsx'
import ShareLink from './ShareLink.jsx'
import { TrendAndFixes } from './Context.jsx'
import { ComplaintsSection, DobSection, EvictionsSection, HealthHeatSection, ViolationsSection } from './RecordSections.jsx'
import {
  AlertTriangle, ArrowRight, CalendarClock, Check, ClipboardList, GitCompareArrows,
  Info, MessagesSquare, PiggyBank, ReceiptText, Snowflake,
} from 'lucide-react'
import { moodBlurb, moodLabel, scoreRecord, scoringBasis } from '../lib/scoring.js'
import { computeInsights } from '../lib/insights.js'
import { questionsFor } from '../lib/questions.js'
import { buildSummary, templateStory } from '../lib/summary.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'

// Hero tint by mood, ink text throughout. Severity colors stay on the flag
// tiles/dots; the hero itself never paints a verdict.
const HERO_BG = { happy: 'bg-mint/50', mixed: 'bg-sunny/40', worried: 'bg-tangerine/30' }
// Sources whose failure we call out (source.<key> in the dictionary).
const SOURCES = ['violations', 'complaints311', 'dob', 'evictions', 'aep', 'vacateOrders', 'litigations', 'bedbugs', 'building', 'violationHistory', 'complaintHistory', 'healthHeat']

// Jump to a section and focus its input (inside a tap, so phones open the keyboard).
function openSectionInput(sectionId, inputId) {
  jumpToSection(sectionId)
  document.getElementById(inputId)?.focus({ preventScroll: true })
}
const openListingCheck = () => openSectionInput('check-listing', 'check-input')
const openAsk = () => openSectionInput('ask', 'ask-input')

// compare: { pinned, full, onToggle } from App's compare tray (optional).
// startWith: 'check' | 'ask' | 'questions' when chosen from the landing atlas.
// onFeeCheck/onFreeze/onRenewal/onDeposit: open the checkers (App).
export default function Results({ record, compare, startWith, onFeeCheck, onFreeze, onRenewal, onDeposit, onSectionJump, initialSection }) {
  const t = useT()
  // The AI summary is always built in English; what the page shows is in the visitor's language.
  const summary = useMemo(() => buildSummary(record, scoreRecord(record), computeInsights(record)), [record])
  const scored = useMemo(() => scoreRecord(record, t), [record, t])
  const { flags, counts, mood } = scored
  const insights = useMemo(() => computeInsights(record, t), [record, t])
  const questions = useMemo(() => questionsFor(flags, record, undefined, insights, t), [flags, record, insights, t])
  const fallbackStory = useMemo(() => templateStory(summary, t, insights, record), [summary, t, insights, record])
  const root = useRef(null)
  const heroRef = useRef(null)
  // Mascot arrives "searching", then settles into its computed mood.
  const [shownMood, setShownMood] = useState('searching')
  const celebrate = mood === 'happy' && counts.red === 0 && counts.yellow === 0 && shownMood === 'happy'

  const failed = SOURCES.filter((k) => record[k]?.error)
  const { place } = record
  const topFlag = flags.find((f) => f.level === 'red') || flags.find((f) => f.level === 'yellow') || flags[0]

  useLayoutEffect(() => {
    const reduce = prefersReducedMotion()
    const timer = setTimeout(() => setShownMood(mood), reduce ? 0 : 650)
    if (reduce) return () => clearTimeout(timer)
    const ctx = gsap.context(() => {
      gsap.from('.hero', { y: 24, opacity: 0, duration: 0.5, ease: 'power3.out', clearProps: 'transform' })
    }, root)
    return () => {
      clearTimeout(timer)
      ctx.revert()
    }
  }, [mood])

  // Arriving from the landing atlas or a deep link: open on the chosen
  // section once settled.
  useEffect(() => {
    if (!startWith && !initialSection) return
    const timer = setTimeout(() => {
      if (startWith === 'check') openListingCheck()
      else if (startWith === 'ask') openAsk()
      else if (startWith === 'questions') jumpToSection('questions')
      else if (initialSection) jumpToSection(initialSection)
    }, prefersReducedMotion() ? 0 : 700)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Contents index: every section, name + count + severity dot. This is the
  // completeness index — nothing on the page is hidden from it.
  const sev = (cond) => (cond ? 'yellow' : 'green')
  const contents = [
    { id: 'story', label: t('story.heading') },
    { id: 'flags', label: t('flags.heading'), count: flags.length, severity: counts.red ? 'red' : counts.yellow ? 'yellow' : 'green' },
    { id: 'questions', label: t('q.heading'), count: questions.length },
    { id: 'check-listing', label: t('check.heading') },
    { id: 'ask', label: t('ask.heading') },
    ...(record.violations && !record.violations.error
      ? [{ id: 'violations', label: t('viol.title'), count: record.violations.openTotal, severity: record.violations.openByClass.C > 0 ? 'red' : sev(record.violations.openTotal > 0) }]
      : [{ id: 'violations', label: t('viol.title') }]),
    ...(record.complaints311 && !record.complaints311.error
      ? [{ id: 'complaints', label: t('complaints.title'), count: record.complaints311.total, severity: sev(record.complaints311.total > 0) }]
      : [{ id: 'complaints', label: t('complaints.title') }]),
    { id: 'health', label: t('health.title') },
    ...(record.dob && !record.dob.error
      ? [{ id: 'dob', label: t('dob.title'), count: record.dob.total, severity: sev(record.dob.active > 0) }]
      : [{ id: 'dob', label: t('dob.title') }]),
    ...(record.evictions && !record.evictions.error
      ? [{ id: 'evictions', label: t('evictions.title'), count: record.evictions.total, severity: sev(record.evictions.total > 0) }]
      : [{ id: 'evictions', label: t('evictions.title') }]),
    { id: 'deeper', label: t('deeper.heading') },
    { id: 'trend', label: t('trend.heading') },
    { id: 'vibecard', label: t('vibecard.heading') },
  ]

  // Cross-sell by journey: broker fee always, plus one rotating relevant tool.
  const rotating = [
    onFreeze && { id: 'freeze', icon: Snowflake, bg: 'bg-mint/50', title: t('freeze.entry.title'), body: t('freeze.entry.body'), onClick: onFreeze },
    onRenewal && { id: 'renewal', icon: CalendarClock, bg: 'bg-lilac', title: t('renewal.entry.title'), body: t('renewal.entry.body'), onClick: onRenewal },
    onDeposit && { id: 'deposit', icon: PiggyBank, bg: 'bg-tangerine/30', title: t('deposit.entry.title'), body: t('deposit.entry.body'), onClick: onDeposit },
  ].filter(Boolean)
  const rotatingTool = rotating.length ? rotating[new Date().getDate() % rotating.length] : null

  return (
    <div ref={root} className="mx-auto w-full max-w-3xl space-y-6 px-4 pb-16 sm:px-6">
      {celebrate && <Confetti />}

      {/* Answer-first hero: address, mood, flag counts, top flag, actions. */}
      <section ref={heroRef} className={`hero surface-hero relative p-5 sm:p-6 ${HERO_BG[mood]}`}>
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
          <div className="absolute -end-16 -top-16 h-48 w-48 rounded-full border-[3px] border-ink bg-paper/30" />
        </div>
        <div className="relative flex items-start gap-4">
          <div className="shrink-0 overflow-visible py-1">
            <Mascot mood={shownMood} className="h-28 w-28 sm:h-44 sm:w-44" title={t('mascot.mood', { label: moodLabel(mood, t) })} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-micro font-bold uppercase tracking-widest text-ink/70">{place.borough}</p>
            <h1 className="mt-1 break-words text-h1 font-extrabold sm:text-display">{place.name}</h1>
            {insights.factsLine && <p className="mt-1 font-bold text-ink/80">{insights.factsLine}</p>}
            <p className="mt-2 font-display text-h2 font-bold">{moodLabel(mood, t)}</p>
            <p className="mt-1 text-body-sm text-ink/80">{moodBlurb(mood, t)}</p>
          </div>
        </div>
        <div className="relative mt-4">
          <FlagTiles counts={counts} compact />
          {topFlag && (
            <p className="mt-3 flex items-start gap-2 font-medium">
              <FlagDot level={topFlag.level} size="mt-1 h-4 w-4" />
              <span className="min-w-0">{topFlag.title}</span>
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Disclaimer />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {compare && (
              <button
                type="button"
                onClick={() => compare.onToggle(record)}
                disabled={!compare.pinned && compare.full}
                aria-pressed={compare.pinned}
                className={`btn-secondary press ${compare.pinned ? 'bg-sunny' : ''} disabled:cursor-not-allowed disabled:opacity-60`}
              >
                {compare.pinned ? <Check aria-hidden size={18} strokeWidth={3} className="shrink-0" /> : <GitCompareArrows aria-hidden size={18} strokeWidth={2.5} className="shrink-0" />}
                {compare.pinned ? t('results.pinned') : compare.full ? t('results.trayFull', { max: 3 }) : t('results.compareThis')}
              </button>
            )}
            <button type="button" onClick={openListingCheck} className="btn-secondary press">
              <ClipboardList aria-hidden size={18} strokeWidth={2.5} className="shrink-0" /> {t('results.checkListing')}
            </button>
            <ShareLink place={place} />
          </div>
          <p className="mt-2 text-meta text-ink/70">{t('share.note')}</p>
          <p className="mt-4 flex flex-wrap gap-x-2 text-meta text-ink/70">
            <span className="whitespace-nowrap">BBL {place.bbl}</span>
            {place.bin && <span className="whitespace-nowrap">· BIN {place.bin}</span>}
            <span className="whitespace-nowrap">· {t('results.checked', { date: t.date(record.fetchedAt) })}</span>
          </p>
        </div>
      </section>

      {failed.length > 0 && (
        <p className="surface-card flex items-start gap-3 border-tangerine bg-paper p-4 font-medium" role="alert">
          <AlertTriangle aria-hidden size={22} strokeWidth={2.5} className="mt-0.5 shrink-0" />
          <span className="min-w-0">{t('results.failedSources', { sources: failed.map((k) => t(`source.${k}`)).join(', ') })}</span>
        </p>
      )}

      <nav aria-label={t('results.contents')} className="no-print">
        <h2 className="text-micro font-bold uppercase tracking-widest text-ink/70">{t('results.contents')}</h2>
        <ul className="mt-2 flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
          {contents.map((item) => (
            <li key={item.id} className="shrink-0">
              <button type="button" onClick={() => { jumpToSection(item.id); onSectionJump?.(item.id) }} className="chip press whitespace-nowrap">
                {item.severity && <FlagDot level={item.severity} size="h-2.5 w-2.5" />}
                {item.label}
                {item.count != null && <span className="text-ink/70">{t.num(item.count)}</span>}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <BuildingStory summary={summary} fallback={fallbackStory} />
      <FlagSummary flags={flags} counts={counts} benchmark={insights.benchmark} basis={scoringBasis(record, t)} />
      <Questions questions={questions} />
      <ListingCheck summary={summary} mood={mood} onFeeCheck={onFeeCheck} />
      <AskBuilding summary={summary} mood={mood} />
      <ViolationsSection data={record.violations} />
      <ComplaintsSection data={record.complaints311} />
      <HealthHeatSection violations={record.violations} complaints={record.complaints311} healthHeat={record.healthHeat} />
      <DobSection data={record.dob} />
      <EvictionsSection data={record.evictions} />
      <DeeperRecord record={record} />
      <TrendAndFixes trend={insights.trend} fixRate={insights.fixRate} />
      <VibeCard place={place} mood={mood} counts={counts} />

      {onFeeCheck && (
        <button type="button" onClick={onFeeCheck} className="surface-card press flex w-full items-center gap-3 bg-sunny/40 p-4 text-start sm:p-5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] border-2 border-ink bg-sunny">
            <ReceiptText aria-hidden size={22} strokeWidth={2.5} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-h3 font-extrabold leading-tight">{t('fare.results.title')}</span>
            <span className="mt-0.5 block text-body-sm text-ink/80">{t('fare.results.body')}</span>
          </span>
          <ArrowRight aria-hidden size={22} strokeWidth={2.75} className="shrink-0 rtl:-scale-x-100" />
        </button>
      )}
      {rotatingTool && (
        <button type="button" onClick={rotatingTool.onClick} className={`surface-card press flex w-full items-center gap-3 p-4 text-start sm:p-5 ${rotatingTool.bg}`}>
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] border-2 border-ink bg-paper">
            <rotatingTool.icon aria-hidden size={22} strokeWidth={2.5} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-h3 font-extrabold leading-tight">{rotatingTool.title}</span>
            <span className="mt-0.5 block text-body-sm text-ink/80">{rotatingTool.body}</span>
          </span>
          <ArrowRight aria-hidden size={22} strokeWidth={2.75} className="shrink-0 rtl:-scale-x-100" />
        </button>
      )}

      <div className="text-center">
        <Disclaimer />
        <p className="mt-3 text-body-sm text-ink/70">{t('results.sources')}</p>
      </div>

      <StickyBar heroRef={heroRef} place={place} counts={counts} compare={compare} record={record} />
    </div>
  )
}

// Slim sticky bar once the hero scrolls off: address, severity counts, Compare
// and Ask, and a disclaimer affordance (the verdict is never shown without
// one). Replaces the floating Ask button. Tray z-60 sits above this z-50.
function StickyBar({ heroRef, place, counts, compare, record }) {
  const t = useT()
  const [visible, setVisible] = useState(false)
  const [showDisclaimer, setShowDisclaimer] = useState(false)

  useEffect(() => {
    const hero = heroRef.current
    if (!hero || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      ([entry]) => setVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      { threshold: 0 },
    )
    io.observe(hero)
    return () => io.disconnect()
  }, [heroRef])

  return (
    <div
      inert={!visible}
      style={{ bottom: 'calc(var(--tray-space, 0px) + env(safe-area-inset-bottom, 0px))' }}
      className={`no-print fixed inset-x-0 z-50 transition-[opacity,translate] duration-200 ${visible ? '' : 'pointer-events-none translate-y-4 opacity-0'}`}
    >
      <div className="mx-auto w-full max-w-3xl px-3 pb-3 sm:px-6">
        {showDisclaimer && (
          <p className="surface-card mb-2 bg-paper p-3 text-body-sm font-bold" role="note">
            {t('disclaimer')} {t('results.sources')}
          </p>
        )}
        <div className="surface-card flex items-center gap-2 bg-paper p-2 ps-4">
          <span className="min-w-0 flex-1 truncate font-display font-extrabold">{place.name}</span>
          <span className="flex shrink-0 items-center gap-2 text-meta font-bold" aria-label={`${t('flags.red')} ${counts.red}, ${t('flags.yellow')} ${counts.yellow}, ${t('flags.green')} ${counts.green}`}>
            {['red', 'yellow', 'green'].map((level) => (
              <span key={level} className="flex items-center gap-1">
                <FlagDot level={level} size="h-2.5 w-2.5" />
                <span aria-hidden>{t.num(counts[level])}</span>
              </span>
            ))}
          </span>
          <button
            type="button"
            onClick={() => setShowDisclaimer((v) => !v)}
            aria-expanded={showDisclaimer}
            aria-label={t('disclaimer')}
            className="grid min-h-11 min-w-11 shrink-0 place-items-center rounded-full hover:bg-ink/5"
          >
            <Info aria-hidden size={20} strokeWidth={2.5} />
          </button>
          {compare && (
            <button
              type="button"
              onClick={() => compare.onToggle(record)}
              disabled={!compare.pinned && compare.full}
              aria-pressed={compare.pinned}
              aria-label={compare.pinned ? t('results.pinned') : t('results.compareThis')}
              className={`grid min-h-11 min-w-11 shrink-0 place-items-center rounded-full border-2 border-ink disabled:opacity-60 ${compare.pinned ? 'bg-sunny' : 'bg-paper'}`}
            >
              {compare.pinned ? <Check aria-hidden size={18} strokeWidth={3} /> : <GitCompareArrows aria-hidden size={18} strokeWidth={2.5} />}
            </button>
          )}
          <button
            type="button"
            onClick={openAsk}
            className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border-2 border-ink bg-bubblegum px-3 font-display text-body-sm font-bold"
          >
            <MessagesSquare aria-hidden size={16} strokeWidth={2.5} />
            {t('ask.submit')}
          </button>
        </div>
      </div>
    </div>
  )
}
