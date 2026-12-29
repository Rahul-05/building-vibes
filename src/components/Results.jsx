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
import Accordion, { jumpToSection, setAllSections } from './Accordion.jsx'
import ShareLink from './ShareLink.jsx'
import StoryMap from './StoryMap.jsx'
import { TrendAndFixes } from './Context.jsx'
import { ComplaintsSection, DobSection, EvictionsSection, HealthHeatSection, ViolationsSection } from './RecordSections.jsx'
import { ConstructionSection, DistressSection, WhatChangedSection } from './NextTierSections.jsx'
import { ClimateSection, SleepSection, SunlightSection } from './LifeSections.jsx'
import { EssentialsSection, LanguageSection } from './EssentialsSections.jsx'
import { FutureSection, NegotiateSection } from './FutureSections.jsx'
import {
  AlertTriangle, ArrowRight, BookOpenText, Box, Check, ClipboardList, Flag,
  GitCompareArrows, Calculator, Heart, Info, ListTree, MessagesSquare,
  ReceiptText, ShieldAlert, ShieldCheck, TrendingUp, Wrench,
} from 'lucide-react'
import { moodBlurb, moodLabel, scoreRecord, scoringBasis } from '../lib/scoring.js'
import { computeInsights } from '../lib/insights.js'
import { questionsFor } from '../lib/questions.js'
import { buildSummary, templateStory } from '../lib/summary.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'

// Hero tint by mood, ink text throughout. Severity colors stay on the flag
// tiles/dots; the hero itself never paints a verdict.
const HERO_BG = { green: 'bg-mint/45', yellow: 'bg-tangerine/15', red: 'bg-tomato/12' }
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
  useEffect(() => {
    const onExpand = (e) => { if (e.detail === 'map') setMapOpen(true) }
    window.addEventListener('hub:expand-section', onExpand)
    return () => window.removeEventListener('hub:expand-section', onExpand)
  }, [])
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

  // Cross-sell by journey: broker fee (before signing), plus the 311 coach
  // (living there — the record above is exactly what it acts on). Fixed, not
  // rotating — the same building must not offer a different tool tomorrow.
  // Freeze/renewal/deposit live in the capsule and atlas.
  const secondTool = onCoach && { id: 'coach', icon: Wrench, tile: 'bg-bubblegum', title: t('coach.entry.title'), body: t('coach.entry.body'), onClick: onCoach }
  const thirdTool = onProtected && { id: 'protected', icon: ShieldCheck, tile: 'bg-sky/30', title: t('protected.entry.title'), body: t('protected.entry.body'), onClick: onProtected }

  return (
    <div ref={root} className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-16 sm:px-6">
      {celebrate && <Confetti />}

      {/* Answer-first hero: address, mood, flag counts, top flag, actions. */}
      <section ref={heroRef} className={`hero surface-hero relative p-5 sm:p-6 ${HERO_BG[mood]}`}>
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
          <div className="absolute -end-16 -top-16 h-48 w-48 rounded-full border-2 border-ink/15 bg-paper/30" />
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
            <p className="mt-3 flex items-start gap-2 font-semibold">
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
        <p className="surface-flat flex items-start gap-3 border-tangerine p-4 font-semibold" role="alert">
          <AlertTriangle aria-hidden size={22} strokeWidth={2.5} className="mt-0.5 shrink-0" />
          <span className="min-w-0">{t('results.failedSources', { sources: failed.map((k) => t(`source.${k}`)).join(', ') })}</span>
        </p>
      )}

      {/* Group chips: the group list IS the contents (Stoop Sheet). Five
          wrap chips jump to groups; rows carry per-section counts. */}
      <nav id="groups" aria-label={t('results.contents')} className="no-print">
        <div className="flex flex-wrap items-center gap-2">
          {[
            ['group-answer', t('results.group.answer'), counts.red ? 'red' : counts.yellow ? 'yellow' : 'green'],
            ['group-record', t('results.group.record'), null],
            ['group-living', t('results.group.living'), null],
            ['group-act', t('results.group.act'), null],
            ['group-share', t('results.group.share'), null],
          ].map(([gid, label, severity]) => (
            <button key={gid} type="button" onClick={() => document.getElementById(gid)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })} className="chip press">
              {label}
              {severity && <FlagDot level={severity} size="h-2.5 w-2.5" />}
            </button>
          ))}
          <span className="ms-auto flex gap-1">
            <button type="button" onClick={() => setAllSections(true)} className="min-h-11 rounded-full px-2 text-body-sm font-bold text-sky-deep">{t('results.showAll')}</button>
            <button type="button" onClick={() => setAllSections(false)} className="min-h-11 rounded-full px-2 text-body-sm font-bold text-sky-deep">{t('results.hideAll')}</button>
          </span>
        </div>
      </nav>

      <Group id="group-answer" title={t('results.group.answer')}>
        <Accordion id="story" icon={BookOpenText} title={t('story.heading')} caveat={t('story.caveat')} accent="bg-bubblegum/25">
          <BuildingStory summary={summary} fallback={fallbackStory} />
        </Accordion>
        <Accordion id="flags" icon={Flag} title={t('flags.heading')} caveat={t('flags.caveat')} count={flags.length} severity={counts.red ? 'red' : counts.yellow ? 'yellow' : 'green'} accent="bg-sunny/30">
          <FlagSummary flags={flags} counts={counts} benchmark={insights.benchmark} basis={scoringBasis(record, t)} />
        </Accordion>
      </Group>

      <Group id="group-record" title={t('results.group.record')}>
        <ViolationsSection data={record.violations} />
        <ComplaintsSection data={record.complaints311} />
        <HealthHeatSection violations={record.violations} complaints={record.complaints311} healthHeat={record.healthHeat} />
        <DobSection data={record.dob} />
        <ConstructionSection data={record.construction} onCoach={onCoach} />
        <EvictionsSection data={record.evictions} />
        <DeeperRecord record={record} />
        <DistressSection data={record.distress} />
        <Accordion id="trend" icon={TrendingUp} title={t('trend.heading')} caveat={t('trend.caveat')} accent="bg-sky/15">
          <TrendAndFixes trend={insights.trend} fixRate={insights.fixRate} />
        </Accordion>
        <WhatChangedSection record={record} since={since} onSinceChange={onSinceChange} />
        <FutureSection record={record} />
      </Group>

      <Group id="group-living" title={t('results.group.living')}>
        <Accordion id="map" icon={Box} title={t('map.heading')} caveat={t('map.caveat')} accent="bg-bubblegum/25" defaultOpen={startWith === 'map'}>
          <StoryMap
            place={place}
            building={record.building && !record.building.error ? record.building : null}
            open={mapOpen}
            onOpenChange={setMapOpen}
            onOpenBuilding={onOpenBuilding}
          />
        </Accordion>
        <SunlightSection place={place} building={record.building && !record.building.error ? record.building : null} />
        <SleepSection life={record.life} />
        <ClimateSection life={record.life} />
        <EssentialsSection essentials={record.essentials} />
        <LanguageSection essentials={record.essentials} />
      </Group>

      <Group id="group-act" title={t('results.group.act')}>
        <Accordion id="questions" icon={ClipboardList} title={t('q.heading')} caveat={t('q.caveat')} count={questions.length} accent="bg-mint/40">
          <Questions questions={questions} placeName={place.name} />
        </Accordion>
        <Accordion id="check-listing" icon={ReceiptText} title={t('check.heading')} caveat={t('check.caveat')} accent="bg-sunny/30">
          <ListingCheck summary={summary} mood={mood} onFeeCheck={onFeeCheck} />
        </Accordion>
        <Accordion id="ask" icon={MessagesSquare} title={t('ask.heading')} caveat={t('ask.caveat')} accent="bg-bubblegum/25">
          <AskBuilding summary={summary} mood={mood} />
        </Accordion>
        <NegotiateSection record={record} />
      </Group>

      <Group id="group-share" title={t('results.group.share')}>
        <Accordion id="vibecard" icon={Heart} title={t('vibecard.heading')} caveat={t('vibecard.caveat')} accent="bg-bubblegum/25">
          <VibeCard place={place} mood={mood} counts={counts} />
        </Accordion>
        <Accordion id="next-tools" icon={ArrowRight} title={t('results.group.share')} caveat={t('next.caveat')} accent="bg-sky/15">
          <div className="divide-y divide-ink/10">
            {[
              onFeeCheck && { icon: ReceiptText, tile: 'bg-sunny', title: t('fare.results.title'), body: t('fare.results.body'), onClick: onFeeCheck },
              onTrueCost && { icon: Calculator, tile: 'bg-grape/15', title: t('cost.results.title'), body: t('cost.results.body'), onClick: onTrueCost },
              onScam && { icon: ShieldAlert, tile: 'bg-sky/15', title: t('scam.results.title'), body: t('scam.results.body'), onClick: onScam },
              secondTool, thirdTool,
            ].filter(Boolean).map((tool) => (
              <button key={tool.title} type="button" onClick={tool.onClick} className="flex min-h-16 w-full items-center gap-3 py-3 text-start">
                <span aria-hidden className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-ink/12 ${tool.tile}`}>
                  <tool.icon size={22} strokeWidth={2.5} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-h3 font-extrabold leading-tight">{tool.title}</span>
                  <span className="mt-0.5 block text-body-sm text-ink/80">{tool.body}</span>
                </span>
                <ArrowRight aria-hidden size={22} strokeWidth={2.75} className="shrink-0 rtl:-scale-x-100" />
              </button>
            ))}
          </div>
        </Accordion>
      </Group>

      <div className="text-center">
        <Disclaimer />
        <p className="mt-3 text-body-sm text-ink/70">{t('results.sources')}</p>
      </div>

      <StickyBar heroRef={heroRef} place={place} counts={counts} compare={compare} record={record} hasTray={hasTray} />
    </div>
  )
}

// One named group of collapsed rows: eyebrow heading + grouped card.
function Group({ id, title, children }) {
  return (
    <section id={id} aria-label={title}>
      <h2 className="mb-2 ps-1 text-meta font-extrabold uppercase tracking-widest text-ink/70">{title}</h2>
      <div className="group-card">{children}</div>
    </section>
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
    const h = barRef.current?.offsetHeight || 80
    root.style.setProperty('--sticky-space', `${h + 8}px`)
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
          <button type="button" onClick={() => document.getElementById('groups')?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })} className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-2 font-display text-body-sm font-bold">
            <ListTree aria-hidden size={18} strokeWidth={2.5} /> {t('results.groups')}
          </button>
          <span className="hidden min-w-0 flex-1 truncate font-display text-body-sm font-extrabold sm:block">{place.name}</span>
          <span className="flex-1 sm:hidden" />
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
