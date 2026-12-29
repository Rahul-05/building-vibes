import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import Disclaimer from './Disclaimer.jsx'
import FlagSummary, { FlagDot, MOOD_BG, SeverityStack } from './FlagSummary.jsx'
import BuildingScene from './BuildingScene.jsx'
import { GlanceStat } from './VisualKit.jsx'
import { ToolScene } from './SceneTile.jsx'
import Questions from './Questions.jsx'
import VibeCard from './VibeCard.jsx'
import BuildingStory from './BuildingStory.jsx'
import AskBuilding from './AskBuilding.jsx'
import ListingCheck from './ListingCheck.jsx'
import DeeperRecord from './DeeperRecord.jsx'
import Accordion, { jumpToSection, setAllSections } from './Accordion.jsx'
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
  KeyRound, ReceiptText, ShieldCheck, TrendingUp, Wrench,
} from 'lucide-react'
import { moodLabel, scoreRecord, scoringBasis } from '../lib/scoring.js'
import { computeInsights } from '../lib/insights.js'
import { questionsFor } from '../lib/questions.js'
import { buildSummary, templateStory } from '../lib/summary.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'

// Hero tint by mood, ink text throughout. Severity colors stay on the flag
// tiles/dots; the hero itself never paints a verdict.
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
  const [mapOpen, setMapOpen] = useState(startWith === 'map')
  useEffect(() => {
    const onExpand = (e) => { if (e.detail === 'map') setMapOpen(true) }
    window.addEventListener('hub:expand-section', onExpand)
    return () => window.removeEventListener('hub:expand-section', onExpand)
  }, [])

  const failed = SOURCES.filter((k) => record[k]?.error)
  const { place } = record
  const topFlag = flags.find((f) => f.level === 'red') || flags.find((f) => f.level === 'yellow') || flags[0]
  // This building, drawn from its PLUTO facts (variant/floors/units/class);
  // unknown facts still render the generic brownstone, never a broken box.
  const building = record.building && !record.building.error ? record.building : null
  // Glanceable budget: the severity stack is one number cluster, so at
  // most two fact stats beside it (≤3 above the fold). Floors are carried
  // by the scene + its label, so units/built win; floors fill a gap.
  const factStats = [
    building?.unitsRes && { value: t.num(building.unitsRes), label: t('facts.units') },
    building?.yearBuilt && { value: String(building.yearBuilt), label: t('facts.builtYear') },
    building?.numFloors && { value: t.num(building.numFloors), label: t('facts.floors') },
  ].filter(Boolean).slice(0, 2)

  useLayoutEffect(() => {
    const reduce = prefersReducedMotion()
    if (reduce) return undefined
    const ctx = gsap.context(() => {
      gsap.from('.hero', { y: 6, opacity: 0, duration: 0.4, ease: 'power3.out', clearProps: 'transform' })
    }, root)
    return () => ctx.revert()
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
  const secondTool = onCoach && { id: 'coach', icon: Wrench, variant: 'walkup', title: t('coach.entry.title'), body: t('coach.entry.body'), onClick: onCoach }
  const thirdTool = onProtected && { id: 'protected', icon: ShieldCheck, variant: 'brownstone', title: t('protected.entry.title'), body: t('protected.entry.body'), onClick: onProtected }

  return (
    <div ref={root} className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-16 sm:px-6">

      {/* Answer-first hero (visual chunk 4): this building drawn from its
          data, the mood said once, one severity stack, the top flag, at
          most two fact stats, one primary next tap. The old hero said the
          mood four ways (label + blurb + tiles + top flag) over a facts
          sentence and four actions; blurb/tiles/share-note are cut —
          Share lives in the Share group with its note. */}
      <section ref={heroRef} className={`hero surface-hero relative p-5 sm:p-6 ${MOOD_BG[mood]}`}>
        <div className="relative flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-micro font-bold uppercase tracking-widestst text-ink/70">{place.borough}</p>
            <h1 className="mt-1 break-words text-h1 font-extrabold sm:text-display">{place.name}</h1>
          </div>
          <BuildingScene
            variant="auto"
            floors={building?.numFloors}
            units={building?.unitsRes}
            buildingClass={building?.buildingClass}
            tone="paper"
            seed={place.bin || place.bbl}
            lit={1}
            label={building?.numFloors ? t('results.sceneLabelFloors', { floors: t.num(building.numFloors) }) : t('results.sceneLabel')}
            className="w-24 sm:w-32"
          />
        </div>
        <div className="relative mt-3">
          <p className="font-display text-h2 font-extrabold">{moodLabel(mood, t)}</p>
          <SeverityStack counts={counts} className="mt-2" />
          {topFlag && (
            <p className="mt-3 flex items-start gap-2 font-semibold">
              <FlagDot level={topFlag.level} size="mt-1 h-4 w-4" />
              <span className="min-w-0"><span className="font-bold">{t(`level.${topFlag.level}`)} · </span>{topFlag.title}</span>
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Disclaimer />
          </div>
          {factStats.length > 0 && (
            <div className="mt-4 grid grid-cols-2 gap-3">
              {factStats.map((s) => (
                <GlanceStat key={s.label} value={s.value} label={s.label} />
              ))}
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {compare && (
              <button
                type="button"
                onClick={() => compare.onToggle(record)}
                disabled={!compare.pinned && compare.full}
                aria-pressed={compare.pinned}
                className={`${compare.pinned ? 'btn-secondary selected-choice' : 'btn-primary'} press min-w-0 flex-1 disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none`}
              >
                {compare.pinned ? <Check aria-hidden size={18} strokeWidth={3} className="shrink-0" /> : <GitCompareArrows aria-hidden size={18} strokeWidth={2.5} className="shrink-0" />}
                <span className="min-w-0 leading-tight wrap-anywhere">{compare.pinned ? t('results.pinned') : compare.full ? t('results.trayFull', { max: 3 }) : t('results.compareThis')}</span>
              </button>
            )}
            <button type="button" onClick={openListingCheck} className="btn-secondary press min-w-0">
              <ClipboardList aria-hidden size={18} strokeWidth={2.5} className="shrink-0" />
              <span className="min-w-0 leading-tight wrap-anywhere">{t('results.checkListing')}</span>
            </button>
            <button
              type="button"
              onClick={() => { setMapOpen(true); jumpToSection('map'); onSectionJump?.('map') }}
              className="btn-secondary press min-w-0"
            >
              <Box aria-hidden size={18} strokeWidth={2.5} className="shrink-0" />
              <span className="min-w-0 leading-tight wrap-anywhere">{t('results.mapButton')}</span>
            </button>
          </div>
          <p className="mt-4 flex flex-wrap gap-x-2 text-meta text-ink/70">
            <span>{t('results.cityIds')}: BBL {place.bbl}</span>
            {place.bin && <span>· BIN {place.bin}</span>}
            <span>· {t('results.checked', { date: t.date(record.fetchedAt) })}</span>
          </p>
        </div>
      </section>

      {failed.length > 0 && (
        <p className="surface-flat flex items-start gap-3 border-sev-amber p-4 font-semibold" role="alert">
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
            <button type="button" onClick={() => setAllSections(true)} className="min-h-11 rounded-full px-2 text-body-sm font-bold text-link">{t('results.showAll')}</button>
            <button type="button" onClick={() => setAllSections(false)} className="min-h-11 rounded-full px-2 text-body-sm font-bold text-link">{t('results.hideAll')}</button>
          </span>
        </div>
      </nav>

      <Group id="group-answer" title={t('results.group.answer')} severity={counts.red ? 'red' : counts.yellow ? 'yellow' : 'green'}>
        <Accordion id="story" icon={BookOpenText} title={t('story.heading')} caveat={t('story.caveat')}>
          <BuildingStory summary={summary} fallback={fallbackStory} />
        </Accordion>
        <Accordion id="flags" icon={Flag} title={t('flags.heading')} caveat={t('flags.caveat')} count={flags.length} severity={counts.red ? 'red' : counts.yellow ? 'yellow' : 'green'}>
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
        <Accordion id="trend" icon={TrendingUp} title={t('trend.heading')} caveat={t('trend.caveat')}>
          <TrendAndFixes trend={insights.trend} fixRate={insights.fixRate} />
        </Accordion>
        <WhatChangedSection record={record} since={since} onSinceChange={onSinceChange} />
        <FutureSection record={record} />
      </Group>

      <Group id="group-living" title={t('results.group.living')}>
        <Accordion id="map" icon={Box} title={t('map.heading')} caveat={t('map.caveat')} defaultOpen={startWith === 'map'}>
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
        <Accordion id="questions" icon={ClipboardList} title={t('q.heading')} caveat={t('q.caveat')} count={questions.length}>
          <Questions questions={questions} placeName={place.name} />
        </Accordion>
        <Accordion id="check-listing" icon={ReceiptText} title={t('check.heading')} caveat={t('check.caveat')}>
          <ListingCheck summary={summary} mood={mood} onFeeCheck={onFeeCheck} />
        </Accordion>
        <Accordion id="ask" icon={MessagesSquare} title={t('ask.heading')} caveat={t('ask.caveat')}>
          <AskBuilding summary={summary} mood={mood} />
        </Accordion>
        <NegotiateSection record={record} />
      </Group>

      <Group id="group-share" title={t('results.group.share')}>
        <Accordion id="vibecard" icon={Heart} title={t('vibecard.heading')} caveat={t('vibecard.caveat')}>
          <VibeCard place={place} mood={mood} counts={counts} />
        </Accordion>
        <Accordion id="next-tools" icon={ArrowRight} title={t('results.group.share')} caveat={t('next.caveat')}>
          <div className="divide-y divide-ink/10">
            {[
              onFeeCheck && { id: 'fare', icon: ReceiptText, variant: 'walkup', title: t('fare.results.title'), body: t('fare.results.body'), onClick: onFeeCheck },
              onTrueCost && { id: 'truecost', icon: Calculator, variant: 'tower', title: t('cost.results.title'), body: t('cost.results.body'), onClick: onTrueCost },
              onScam && { id: 'scam', icon: KeyRound, variant: 'brownstone', title: t('scam.results.title'), body: t('scam.results.body'), onClick: onScam },
              secondTool, thirdTool,
            ].filter(Boolean).map((tool) => (
              <button key={tool.title} type="button" onClick={tool.onClick} className="flex min-h-[72px] w-full items-center gap-3 py-3 text-start">
                <span aria-hidden className="flex w-14 shrink-0 justify-center">
                  <ToolScene icon={tool.icon} variant={tool.variant || 'brownstone'} tone="canvas" seed={tool.id} className="w-12" badgeClassName="h-6 w-6" iconSize={13} />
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

// One named group of collapsed rows: eyebrow heading + row count +
// grouped card. Worst severity word only where it helps scanning (the
// Answer group); Living/Act/Share stay calm with no severity.
function Group({ id, title, severity, children }) {
  const t = useT()
  const rows = Array.isArray(children) ? children.filter(Boolean).length : 1
  return (
    <section id={id} aria-label={title}>
      <h2 className="mb-2 flex flex-wrap items-baseline gap-x-2 ps-1 text-meta font-extrabold uppercase tracking-widestst text-ink/70">
        {title}
        <span className="num font-display text-h3 normal-case tracking-normal text-ink">{t.num(rows)}</span>
        {severity && (
          <span className="flex items-center gap-1 normal-case tracking-normal">
            <FlagDot level={severity} size="h-2.5 w-2.5" />
            {t(`level.${severity}`)}
          </span>
        )}
      </h2>
      <div className="group-card">{children}</div>
    </section>
  )
}

// Slim sticky bar once the hero scrolls off. Phone budget (visual audit §2,
// DESIGN.md overwhelm budget): counts cluster + Compare + Ask, nothing else —
// the old non-wrapping shrink-0 row (Groups + counts + ⓘ + Compare + Ask)
// measured ~490px and pushed Ask off every phone. Groups/address return at
// sm+ where they fit. The counts cluster IS the disclaimer toggle (the flags
// are never shown without one), so no separate ⓘ button spends width.
// Wrap safety, zero truncation: the row wraps, Compare/Ask are min-w-0 flex-1
// with wrapping labels, so long translations grow the bar taller instead of
// spilling sideways. Tray z-60 sits above this z-50. Safe area is counted
// once: when the tray is present its published height already includes it,
// so the bar adds env() only when there is no tray. The bar publishes
// --sticky-space (ResizeObserver, so wrapped labels and the open disclaimer
// popover are included) so page bottom padding and scroll-padding clear the
// whole stack.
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
  // screen (popover scrolls internally past 30dvh). ResizeObserver keeps the
  // published height honest when labels wrap (long translations), the
  // disclaimer opens, or fonts load late.
  useEffect(() => {
    const root = document.documentElement
    const el = barRef.current
    if (!visible || !el) {
      root.style.removeProperty('--sticky-space')
      return undefined
    }
    const publish = () => root.style.setProperty('--sticky-space', `${(el.offsetHeight || 80) + 8}px`)
    publish()
    if (typeof ResizeObserver === 'undefined') return () => root.style.removeProperty('--sticky-space')
    const ro = new ResizeObserver(publish)
    ro.observe(el)
    return () => {
      ro.disconnect()
      root.style.removeProperty('--sticky-space')
    }
  }, [visible])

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
      {/* Physical safe-area padding (notch side is physical, also in RTL);
          logical layout inside follows dir. */}
      <div
        className="mx-auto w-full max-w-3xl pb-2"
        style={{
          paddingLeft: 'max(0.5rem, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(0.5rem, env(safe-area-inset-right, 0px))',
        }}
      >
        {showDisclaimer && (
          <p id="sticky-disclaimer" style={{ maxHeight: hasTray ? '18dvh' : '30dvh' }} className="surface-flat mb-2 overflow-y-auto p-3 text-body-sm font-bold" role="note">
            {t('disclaimer')} {t('results.sources')}
          </p>
        )}
        <div className="surface-card flex flex-wrap items-center gap-1 bg-paper p-1">
          <button type="button" onClick={() => document.getElementById('groups')?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })} className="hidden min-h-11 min-w-0 items-center gap-1.5 rounded-full px-2 font-display text-body-sm font-extrabold sm:flex">
            <ListTree aria-hidden size={18} strokeWidth={2.5} className="shrink-0" />
            <span className="min-w-0 leading-tight wrap-anywhere">{t('results.groups')}</span>
          </button>
          <span className="hidden min-w-0 flex-1 font-display text-body-sm font-extrabold leading-tight wrap-anywhere sm:block">{place.name}</span>
          {/* Counts cluster = disclaimer toggle: one ≥44px target, counts and
              the ⓘ affordance together, aria carries words + counts. */}
          <button
            type="button"
            onClick={() => setShowDisclaimer((v) => !v)}
            aria-expanded={showDisclaimer}
            aria-controls="sticky-disclaimer"
            aria-label={`${t('flags.red')} ${t.num(counts.red)}, ${t('flags.yellow')} ${t.num(counts.yellow)}, ${t('flags.green')} ${t.num(counts.green)}. ${t('results.disclaimerLabel')}`}
            className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-1.5 text-meta font-bold hover:bg-ink/5"
          >
            {['red', 'yellow', 'green'].map((level) => (
              <span key={level} aria-hidden className="flex items-center gap-1">
                <FlagDot level={level} size="h-2.5 w-2.5" />
                <span className="num">{t.num(counts[level])}</span>
              </span>
            ))}
            <Info aria-hidden size={16} strokeWidth={2.5} className="shrink-0" />
          </button>
          {compare && (
            <button
              type="button"
              onClick={() => compare.onToggle(record)}
              disabled={!compare.pinned && compare.full}
              aria-pressed={compare.pinned}
              aria-label={compare.pinned ? t('results.pinned') : compare.full ? t('results.trayFull', { max: 3 }) : t('results.compareThis')}
              className={`flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full border-2 border-ink px-2 py-1.5 font-display text-body-sm font-extrabold disabled:opacity-60 sm:flex-none sm:px-3 ${compare.pinned ? 'bg-canvas' : 'bg-paper'}`}
            >
              {compare.pinned ? <Check aria-hidden size={16} strokeWidth={3} className="shrink-0" /> : <GitCompareArrows aria-hidden size={16} strokeWidth={2.5} className="shrink-0" />}
              <span className="min-w-0 leading-tight wrap-anywhere">{t('results.compareShort')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={openAsk}
            className="flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-paper px-2 py-1.5 font-display text-body-sm font-extrabold sm:flex-none sm:px-3"
          >
            <MessagesSquare aria-hidden size={16} strokeWidth={2.5} className="shrink-0" />
            <span className="min-w-0 leading-tight wrap-anywhere">{t('ask.submit')}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
