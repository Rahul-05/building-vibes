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
import StoryMap from './StoryMap.jsx'
import { TrendAndFixes } from './Context.jsx'
import { ComplaintsSection, DobSection, EvictionsSection, HealthHeatSection, ViolationsSection } from './RecordSections.jsx'
import { ConstructionSection, DistressSection, WhatChangedSection } from './NextTierSections.jsx'
import { ClimateSection, SleepSection, SunlightSection } from './LifeSections.jsx'
import { EssentialsSection, LanguageSection } from './EssentialsSections.jsx'
import { FutureSection, NegotiateSection } from './FutureSections.jsx'
import {
  AlertTriangle, ArrowRight, Box, Check, ClipboardList, GitCompareArrows,
  Calculator, Info, MessagesSquare, ReceiptText, ShieldAlert, ShieldCheck, Wrench,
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
const SOURCES = ['violations', 'complaints311', 'dob', 'evictions', 'aep', 'vacateOrders', 'litigations', 'bedbugs', 'building', 'violationHistory', 'complaintHistory', 'healthHeat', 'construction', 'distress', 'life', 'essentials', 'future']

// Jump to a section and focus its input (inside a tap, so phones open the keyboard).
function openSectionInput(sectionId, inputId) {
  jumpToSection(sectionId)
  document.getElementById(inputId)?.focus({ preventScroll: true })
}
const openListingCheck = () => openSectionInput('check-listing', 'check-input')
const openAsk = () => openSectionInput('ask', 'ask-input')

// compare: { pinned, full, onToggle } from App's compare tray (optional).
// startWith: 'check' | 'ask' | 'questions' when chosen from the landing atlas.
// onFeeCheck/onCoach: open the checkers (App).
export default function Results({ record, compare, startWith, onFeeCheck, onCoach, onProtected, onTrueCost, onScam, onOpenBuilding, onSectionJump, initialSection, hasTray = false, since, onSinceChange }) {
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
  const [mapOpen, setMapOpen] = useState(startWith === 'map')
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

  // Arriving from the landing atlas or a deep link: scroll to the chosen
  // section once settled. Scroll only — focusing an input here would raise
  // the phone keyboard with no gesture (deep-link focus hijack).
  useEffect(() => {
    if (!startWith && !initialSection) return
    const timer = setTimeout(() => {
      if (startWith === 'check') jumpToSection('check-listing')
      else if (startWith === 'ask') jumpToSection('ask')
      else if (startWith === 'questions') jumpToSection('questions')
      else if (startWith === 'map') jumpToSection('map')
      else if (startWith === 'sunlight') jumpToSection('sunlight')
      else if (startWith === 'essentials') jumpToSection('essentials')
      else if (startWith === 'negotiate') jumpToSection('negotiate')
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
    { id: 'map', label: t('map.heading') },
    { id: 'sunlight', label: t('sun.title') },
    { id: 'questions', label: t('q.heading'), count: questions.length },
    { id: 'check-listing', label: t('check.heading') },
    { id: 'ask', label: t('ask.heading') },
    ...(record.violations && !record.violations.error
      ? [{ id: 'violations', label: t('viol.title'), count: record.violations.openTotal, severity: record.violations.openByClass.C > 0 ? 'red' : sev(record.violations.openTotal > 0) }]
      : [{ id: 'violations', label: t('viol.title') }]),
    ...(record.complaints311 && !record.complaints311.error
      ? [{ id: 'complaints', label: t('complaints.title'), count: record.complaints311.total, severity: sev(record.complaints311.total > 0) }]
      : [{ id: 'complaints', label: t('complaints.title') }]),
    (() => {
      const lead = record.violations && !record.violations.error ? record.violations.lead : null
      const heat = record.complaints311 && !record.complaints311.error ? record.complaints311.heat : null
      const esc = record.healthHeat && !record.healthHeat.error ? record.healthHeat : null
      if (!lead && !heat && !esc) return { id: 'health', label: t('health.title') }
      const severity = (lead && (lead.open['617'] > 0 || lead.open['616'] > 0)) || esc?.heatSensor?.active || esc?.underlying?.active
        ? 'red'
        : (lead && lead.openTotal > 0) || (heat && heat.total > 0) || esc?.heatSensor || esc?.underlying ? 'yellow' : 'green'
      return { id: 'health', label: t('health.title'), count: (lead?.openTotal || 0) + (heat?.total || 0), severity }
    })(),
    ...(record.life && !record.life.error && record.life.noise
      ? [{ id: 'sleep', label: t('sleep.title'), count: record.life.noise.total }]
      : [{ id: 'sleep', label: t('sleep.title') }]),
    { id: 'climate', label: t('climate.title') },
    { id: 'essentials', label: t('ess.title') },
    { id: 'language', label: t('lang.title') },
    ...(record.dob && !record.dob.error
      ? [{ id: 'dob', label: t('dob.title'), count: record.dob.total, severity: sev(record.dob.active > 0) }]
      : [{ id: 'dob', label: t('dob.title') }]),
    ...(record.construction && !record.construction.error
      ? [{ id: 'construction', label: t('construction.title'), count: record.construction.total, severity: sev(record.construction.active > 0) }]
      : [{ id: 'construction', label: t('construction.title') }]),
    ...(record.evictions && !record.evictions.error
      ? [{ id: 'evictions', label: t('evictions.title'), count: record.evictions.total, severity: sev(record.evictions.total > 0) }]
      : [{ id: 'evictions', label: t('evictions.title') }]),
    (() => {
      const danger = record.aep?.listings?.some((l) => l.active) || record.vacateOrders?.orders?.some((o) => !o.lifted) || record.litigations?.recentHarassmentFindings > 0
      const notable = (record.aep?.listings?.length || 0) + (record.vacateOrders?.orders?.length || 0) + (record.litigations?.recentTotal || 0) + (record.bedbugs?.latest?.infested > 0 ? 1 : 0)
      return { id: 'deeper', label: t('deeper.heading'), count: notable, severity: danger ? 'red' : notable > 0 ? 'yellow' : 'green' }
    })(),
    ...(record.distress && !record.distress.error
      ? [{ id: 'distress', label: t('distress.title'), count: record.distress.present, severity: sev(record.distress.present > 0) }]
      : [{ id: 'distress', label: t('distress.title') }]),
    { id: 'future', label: t('future.title') },
    { id: 'negotiate', label: t('negotiate.title') },
    { id: 'changed', label: t('changed.title') },
    insights.trend.unavailable
      ? { id: 'trend', label: t('trend.heading') }
      : { id: 'trend', label: t('trend.heading'), count: insights.trend.lastTotal, severity: insights.trend.direction === 'up' ? 'yellow' : 'green' },
    { id: 'vibecard', label: t('vibecard.heading') },
  ]

  // Cross-sell by journey: broker fee (before signing), plus the 311 coach
  // (living there — the record above is exactly what it acts on). Fixed, not
  // rotating — the same building must not offer a different tool tomorrow.
  // Freeze/renewal/deposit live in the capsule and atlas.
  const secondTool = onCoach && { id: 'coach', icon: Wrench, tile: 'bg-bubblegum', title: t('coach.entry.title'), body: t('coach.entry.body'), onClick: onCoach }
  const thirdTool = onProtected && { id: 'protected', icon: ShieldCheck, tile: 'bg-sky/30', title: t('protected.entry.title'), body: t('protected.entry.body'), onClick: onProtected }

  return (
    <div ref={root} className="mx-auto w-full max-w-3xl space-y-6 px-4 pb-16 sm:px-6">
      {celebrate && <Confetti />}

      {/* Answer-first hero: address, mood, flag counts, top flag, actions. */}
      <section ref={heroRef} className={`hero surface-hero relative p-5 sm:p-6 ${HERO_BG[mood]}`}>
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
          <div className="absolute -end-16 -top-16 h-48 w-48 rounded-full border-[3px] border-ink bg-paper/30" />
        </div>
        <div className="relative flex items-start gap-3">
          <div className="shrink-0 overflow-visible py-1">
            <Mascot mood={shownMood} className="h-20 w-20 sm:h-36 sm:w-36" title={t('mascot.mood', { label: moodLabel(mood, t) })} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-micro font-bold uppercase tracking-widest text-ink/70">{place.borough}</p>
            <h1 className="mt-1 break-words text-h1 font-extrabold sm:text-display">{place.name}</h1>
            {insights.factsLine && <p className="mt-1 font-bold text-ink/80">{insights.factsLine}</p>}
          </div>
        </div>
        <div className="relative mt-2">
          <p className="font-display text-h2 font-bold">{moodLabel(mood, t)}</p>
          <p className="mt-1 text-body-sm text-ink/80">{moodBlurb(mood, t)}</p>
        </div>
        <div className="relative mt-4">
          <FlagTiles counts={counts} compact />
          {topFlag && (
            <p className="mt-3 flex items-start gap-2 font-medium">
              <FlagDot level={topFlag.level} size="mt-1 h-4 w-4" />
              <span className="min-w-0"><span className="font-bold">{t(`level.${topFlag.level}`)} · </span>{topFlag.title}</span>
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
                className={`${compare.pinned ? 'btn-secondary bg-sunny' : 'btn-primary'} press disabled:cursor-not-allowed disabled:opacity-60`}
              >
                {compare.pinned ? <Check aria-hidden size={18} strokeWidth={3} className="shrink-0" /> : <GitCompareArrows aria-hidden size={18} strokeWidth={2.5} className="shrink-0" />}
                {compare.pinned ? t('results.pinned') : compare.full ? t('results.trayFull', { max: 3 }) : t('results.compareThis')}
              </button>
            )}
            <button type="button" onClick={openListingCheck} className="btn-secondary press">
              <ClipboardList aria-hidden size={18} strokeWidth={2.5} className="shrink-0" /> {t('results.checkListing')}
            </button>
            <button
              type="button"
              onClick={() => { setMapOpen(true); jumpToSection('map'); onSectionJump?.('map') }}
              className="btn-secondary press"
            >
              <Box aria-hidden size={18} strokeWidth={2.5} className="shrink-0" /> {t('results.mapButton')}
            </button>
            <ShareLink place={place} variant="ghost" />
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
        <p className="surface-flat flex items-start gap-3 border-tangerine p-4 font-medium" role="alert">
          <AlertTriangle aria-hidden size={22} strokeWidth={2.5} className="mt-0.5 shrink-0" />
          <span className="min-w-0">{t('results.failedSources', { sources: failed.map((k) => t(`source.${k}`)).join(', ') })}</span>
        </p>
      )}

      <nav aria-label={t('results.contents')} className="no-print">
        <h2 className="text-micro font-bold uppercase tracking-widest text-ink/70">{t('results.contents')}</h2>
        <div className="relative">
          <ul
            className="mt-2 flex gap-2 overflow-x-auto pb-1 pe-8 sm:flex-wrap sm:overflow-visible sm:pe-0"
            style={{ maskImage: `linear-gradient(to ${t.dir === 'rtl' ? 'left' : 'right'}, black calc(100% - 2rem), transparent)`, WebkitMaskImage: `linear-gradient(to ${t.dir === 'rtl' ? 'left' : 'right'}, black calc(100% - 2rem), transparent)` }}
          >
            {contents.map((item) => (
              <li key={item.id} className="shrink-0">
                <button type="button" onClick={() => { jumpToSection(item.id); onSectionJump?.(item.id) }} className="chip press whitespace-nowrap">
                  {item.label}
                  {item.count != null && <span className="text-ink/70">{t.num(item.count)}</span>}
                  {item.severity && (
                    <span className="flex items-center gap-1 text-meta font-bold">
                      <FlagDot level={item.severity} size="h-2.5 w-2.5" /> {t(`level.${item.severity}`)}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <div className="space-y-3">
        <BuildingStory summary={summary} fallback={fallbackStory} />
        <FlagSummary flags={flags} counts={counts} benchmark={insights.benchmark} basis={scoringBasis(record, t)} />
      </div>
      <StoryMap
        place={place}
        building={record.building && !record.building.error ? record.building : null}
        open={mapOpen}
        onOpenChange={setMapOpen}
        onOpenBuilding={onOpenBuilding}
      />
      <div className="space-y-2">
        <SunlightSection
          place={place}
          building={record.building && !record.building.error ? record.building : null}
        />
      </div>
      <div className="space-y-3">
        <Questions questions={questions} placeName={place.name} />
        <ListingCheck summary={summary} mood={mood} onFeeCheck={onFeeCheck} />
        <AskBuilding summary={summary} mood={mood} />
      </div>
      <div className="space-y-2">
        <ViolationsSection data={record.violations} />
        <ComplaintsSection data={record.complaints311} />
        <HealthHeatSection violations={record.violations} complaints={record.complaints311} healthHeat={record.healthHeat} />
        <SleepSection life={record.life} />
        <ClimateSection life={record.life} />
        <EssentialsSection essentials={record.essentials} />
        <LanguageSection essentials={record.essentials} />
        <DobSection data={record.dob} />
        <ConstructionSection data={record.construction} onCoach={onCoach} />
        <EvictionsSection data={record.evictions} />
        <DeeperRecord record={record} />
        <DistressSection data={record.distress} />
        <FutureSection record={record} />
        <NegotiateSection record={record} />
        <WhatChangedSection record={record} since={since} onSinceChange={onSinceChange} />
        <TrendAndFixes trend={insights.trend} fixRate={insights.fixRate} />
      </div>
      <VibeCard place={place} mood={mood} counts={counts} />

      {onFeeCheck && (
        <button type="button" onClick={onFeeCheck} className="surface-flat press flex w-full items-center gap-3 p-4 text-start hover:border-ink/50">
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
      {onTrueCost && (
        <button type="button" onClick={onTrueCost} className="surface-flat press flex w-full items-center gap-3 p-4 text-start hover:border-ink/50">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] border-2 border-ink bg-grape/10">
            <Calculator aria-hidden size={22} strokeWidth={2.5} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-h3 font-extrabold leading-tight">{t('cost.results.title')}</span>
            <span className="mt-0.5 block text-body-sm text-ink/80">{t('cost.results.body')}</span>
          </span>
          <ArrowRight aria-hidden size={22} strokeWidth={2.75} className="shrink-0 rtl:-scale-x-100" />
        </button>
      )}
      {onScam && (
        <button type="button" onClick={onScam} className="surface-flat press flex w-full items-center gap-3 p-4 text-start hover:border-ink/50">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] border-2 border-ink bg-sky/10">
            <ShieldAlert aria-hidden size={22} strokeWidth={2.5} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-h3 font-extrabold leading-tight">{t('scam.results.title')}</span>
            <span className="mt-0.5 block text-body-sm text-ink/80">{t('scam.results.body')}</span>
          </span>
          <ArrowRight aria-hidden size={22} strokeWidth={2.75} className="shrink-0 rtl:-scale-x-100" />
        </button>
      )}
      {secondTool && (
        <button type="button" onClick={secondTool.onClick} className="surface-flat press flex w-full items-center gap-3 p-4 text-start hover:border-ink/50">
          <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-[14px] border-2 border-ink ${secondTool.tile}`}>
            <secondTool.icon aria-hidden size={22} strokeWidth={2.5} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-h3 font-extrabold leading-tight">{secondTool.title}</span>
            <span className="mt-0.5 block text-body-sm text-ink/80">{secondTool.body}</span>
          </span>
          <ArrowRight aria-hidden size={22} strokeWidth={2.75} className="shrink-0 rtl:-scale-x-100" />
        </button>
      )}
      {thirdTool && (
        <button type="button" onClick={thirdTool.onClick} className="surface-flat press flex w-full items-center gap-3 p-4 text-start hover:border-ink/50">
          <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-[14px] border-2 border-ink ${thirdTool.tile}`}>
            <thirdTool.icon aria-hidden size={22} strokeWidth={2.5} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-h3 font-extrabold leading-tight">{thirdTool.title}</span>
            <span className="mt-0.5 block text-body-sm text-ink/80">{thirdTool.body}</span>
          </span>
          <ArrowRight aria-hidden size={22} strokeWidth={2.75} className="shrink-0 rtl:-scale-x-100" />
        </button>
      )}

      <div className="text-center">
        <Disclaimer />
        <p className="mt-3 text-body-sm text-ink/70">{t('results.sources')}</p>
      </div>

      <StickyBar heroRef={heroRef} place={place} counts={counts} compare={compare} record={record} hasTray={hasTray} />
    </div>
  )
}

// Slim sticky bar once the hero scrolls off: address, severity counts, labeled
// Compare and Ask, and a disclaimer affordance (the flags are never shown
// without one). Tray z-60 sits above this z-50. Safe area is counted once:
// when the tray is present its published height already includes it, so the
// bar adds env() only when there is no tray. The bar publishes --sticky-space
// (including the open disclaimer popover) so page bottom padding and
// scroll-padding clear the whole stack.
function StickyBar({ heroRef, place, counts, compare, record, hasTray }) {
  const t = useT()
  const [visible, setVisible] = useState(false)
  const [showDisclaimer, setShowDisclaimer] = useState(false)
  const barRef = useRef(null)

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

  // Publish occupied height; cap the popover so bar + tray cannot cover the
  // screen (popover scrolls internally past 30dvh).
  useEffect(() => {
    const root = document.documentElement
    if (!visible) {
      root.style.removeProperty('--sticky-space')
      return
    }
    root.style.setProperty('--sticky-space', showDisclaimer ? 'min(24rem, 42dvh)' : '5rem')
    return () => root.style.removeProperty('--sticky-space')
  }, [visible, showDisclaimer])

  // inert toggling must not strand focus inside a hidden bar.
  useEffect(() => {
    if (!visible && barRef.current?.contains(document.activeElement)) {
      document.activeElement.blur()
    }
    if (!visible) setShowDisclaimer(false)
  }, [visible])

  return (
    <div
      ref={barRef}
      inert={!visible}
      style={{ bottom: hasTray ? 'var(--tray-space, 0px)' : 'env(safe-area-inset-bottom, 0px)' }}
      className={`no-print fixed inset-x-0 z-50 transition-[opacity,translate] duration-200 ${visible ? '' : 'pointer-events-none translate-y-4 opacity-0'}`}
    >
      <div className="mx-auto w-full max-w-3xl px-3 pb-2 sm:px-6">
        {showDisclaimer && (
          <p id="sticky-disclaimer" style={{ maxHeight: hasTray ? '18dvh' : '30dvh' }} className="surface-flat mb-2 overflow-y-auto p-3 text-body-sm font-bold" role="note">
            {t('disclaimer')} {t('results.sources')}
          </p>
        )}
        <div className="surface-card flex items-center gap-1.5 bg-paper p-1.5 ps-3">
          <span className="min-w-0 flex-1 truncate font-display text-body-sm font-extrabold">{place.name}</span>
          <span className="flex shrink-0 items-center gap-1.5 text-meta font-bold" role="img" aria-label={`${t('flags.red')} ${counts.red}, ${t('flags.yellow')} ${counts.yellow}, ${t('flags.green')} ${counts.green}`}>
            {['red', 'yellow', 'green'].map((level) => (
              <span key={level} aria-hidden className="flex items-center gap-1">
                <FlagDot level={level} size="h-2.5 w-2.5" />
                {t.num(counts[level])}
              </span>
            ))}
          </span>
          <button
            type="button"
            onClick={() => setShowDisclaimer((v) => !v)}
            aria-expanded={showDisclaimer}
            aria-controls="sticky-disclaimer"
            aria-label={t('results.disclaimerLabel')}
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
              aria-label={compare.pinned ? t('results.pinned') : compare.full ? t('results.trayFull', { max: 3 }) : t('results.compareThis')}
              className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border-2 border-ink px-3 font-display text-body-sm font-bold disabled:opacity-60 ${compare.pinned ? 'bg-sunny' : 'bg-paper'}`}
            >
              {compare.pinned ? <Check aria-hidden size={16} strokeWidth={3} /> : <GitCompareArrows aria-hidden size={16} strokeWidth={2.5} />}
              {t('results.compareShort')}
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
