import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { contextRulesFor, rulesFor } from '../lib/scoring.js'
import { HowItCompares } from './Context.jsx'
import { EmptyPicture, InfoHead, MoreDetail, StackBar } from './VisualKit.jsx'
import { useT } from '../i18n/index.jsx'

// Labels are flags.red / flags.yellow / flags.green in the dictionary.
// One severity dialect everywhere (Casual Windowlight): paper surface,
// tint only behind the stack/level pill, ringed dot + label-ink word +
// count, never color-only, never solid windowlight
// for a yellow flag. This module is the ONLY severity color map; results,
// checkers, and VibeCard import it (no copy-pasted HERO_BG maps).
export const FLAG_STYLES = {
  red: { bg: 'bg-sev-red-tint', dot: 'bg-sev-red', soft: 'bg-paper', text: 'text-sev-red-ink' },
  yellow: { bg: 'bg-sev-amber-tint', dot: 'bg-sev-amber', soft: 'bg-paper', text: 'text-sev-amber-ink' },
  green: { bg: 'bg-sev-green-tint', dot: 'bg-sev-green', soft: 'bg-paper', text: 'text-sev-green-ink' },
}
export const SEVERITY_BG = { red: FLAG_STYLES.red.bg, yellow: FLAG_STYLES.yellow.bg, green: FLAG_STYLES.green.bg }
// Mood (happy|mixed|worried) is not level (green|yellow|red) — keying a
// level map by mood was the bug that left the results hero untinted.
export const MOOD_BG = { happy: SEVERITY_BG.green, mixed: SEVERITY_BG.yellow, worried: SEVERITY_BG.red }

export function FlagDot({ level, size = 'h-3.5 w-3.5' }) {
  return <span aria-hidden className={`inline-block shrink-0 rounded-full ring-1 ring-ink/25 ${size} ${FLAG_STYLES[level].dot}`} />
}

// The three count tiles, in the results hero only (the flags section below
// lists the flags themselves; rendering tiles twice was duplicate noise).
// Severity is never color-only: dot + label + count.
export function FlagTiles({ counts, compact = false }) {
  const t = useT()
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      {['red', 'yellow', 'green'].map((level) => (
        <div key={level} className={`flex min-w-0 flex-col items-center rounded-[20px] bg-paper px-1 text-center ${compact ? 'py-2' : 'py-3'}`}>
          <span className={`num font-display font-extrabold leading-none ${compact ? 'text-h2' : 'text-display'}`}>{t.num(counts[level])}</span>
          <span className="mt-1 flex items-center gap-1 text-meta font-bold uppercase leading-tight tracking-wide">
            <FlagDot level={level} size="h-2.5 w-2.5" />
            {t(`info.sev.${level}`)}
          </span>
        </div>
      ))}
    </div>
  )
}

// SeverityStack: one proportional stack (red/yellow/green segments sized by
// flag counts) with the dialect legend — ringed dot + word + count, pattern
// fills so segments differ without color. Replaces repeated dot-count
// clusters (hero tiles + sticky bar + vibecard saying the same thing three
// ways) as surfaces adopt the visual kit. Building stays neutral beside it;
// severity never paints the building's posture.
export function SeverityStack({ counts, legend = true, className = '' }) {
  const t = useT()
  return (
    <StackBar
      className={className}
      legend={legend}
      segments={[
        { value: counts.red, label: t('info.sev.red'), display: t.num(counts.red), tone: 'sevRed', pattern: 'solid' },
        { value: counts.yellow, label: t('info.sev.yellow'), display: t.num(counts.yellow), tone: 'sevAmber', pattern: 'hatch' },
        { value: counts.green, label: t('info.sev.green'), display: t.num(counts.green), tone: 'sevGreen', pattern: 'dots' },
      ]}
    />
  )
}

export default function FlagSummary({ flags, counts, benchmark, basis }) {
  const t = useT()
  const [showAll, setShowAll] = useState(false)
  // Grouped red → yellow → green; picture first (severity stack), top 3
  // flag rows as evidence, the rest + reasons in collapsed detail.
  // Sliced rows stay in the DOM hidden, so print and find-in-page see all.
  const order = { red: 0, yellow: 1, green: 2 }
  const grouped = [...flags].sort((a, b) => order[a.level] - order[b.level])
  const worst = counts.red ? 'red' : counts.yellow ? 'yellow' : 'green'

  if (flags.length === 0) {
    return (
      <div>
        <EmptyPicture kind="none" value={t.num(0)} label={t('info.noFlags')} caveat={t('info.quietNotPromise')} />
        {benchmark && <HowItCompares benchmark={benchmark} />}
        <MoreDetail className="mt-3" showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
          <p className="text-ink/80">{t('flags.none')}</p>
          {basis && <p className="mt-2 font-bold text-ink">{basis}</p>}
        </MoreDetail>
      </div>
    )
  }

  return (
    <div>
      <InfoHead
        value={t.num(flags.length)}
        label={t('info.flagsFound')}
        caveat={t('flags.caveat')}
        severity={{ level: worst, word: t(`info.sev.${worst}`), count: t.num(counts[worst]) }}
      >
        <SeverityStack counts={counts} />
      </InfoHead>

      <ul className="mt-4 divide-y divide-ink/8">
        {grouped.slice(0, 3).map((f) => (
          <li key={f.id} className="flex items-start gap-3 py-3">
            <FlagDot level={f.level} size="mt-1 h-4 w-4" />
            <div className="min-w-0 flex-1">
              <p className="badge-row font-bold">
                <span>{f.title}</span>
                <span className={`pill px-2 py-0.5 text-meta font-bold ${FLAG_STYLES[f.level].bg} ${FLAG_STYLES[f.level].text}`}>
                  {t(`info.sev.${f.level}`)} · {t.num(counts[f.level])}
                </span>
                {f.level === 'red' && <span className="pill bg-canvas-deep px-2 py-0.5 text-meta font-bold">{t('info.askFirst')}</span>}
              </p>
            </div>
          </li>
        ))}
      </ul>

      {benchmark && <HowItCompares benchmark={benchmark} />}

      <MoreDetail className="mt-3" showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
        <ul className="divide-y divide-ink/8">
          {grouped.map((f, index) => (
            <li key={f.id} hidden={!showAll && index >= 6} className="sliced flex items-start gap-3 py-3">
              <FlagDot level={f.level} size="mt-1 h-4 w-4" />
              <div className="min-w-0 flex-1">
                <p className="badge-row font-bold">
                  <span>{f.title}</span>
                  <span className={`pill px-2 py-0.5 text-meta font-bold ${FLAG_STYLES[f.level].bg} ${FLAG_STYLES[f.level].text}`}>{t(`info.sev.${f.level}`)}</span>
                  <span className="pill bg-ink/10 px-2 py-0.5 text-meta font-bold">{f.source}</span>
                </p>
                <p className="text-ink/80">{f.reason}</p>
              </div>
            </li>
          ))}
        </ul>
        {grouped.length > 6 && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            aria-expanded={showAll}
            className="mt-2 inline-flex min-h-11 items-center gap-1 text-body-sm font-bold underline decoration-1 underline-offset-4"
          >
            {showAll ? t('flags.showFewer') : t('flags.showAll', { n: grouped.length })}
            <ChevronDown aria-hidden size={16} className={`transition-transform ${showAll ? 'rotate-180' : ''}`} />
          </button>
        )}
        <h3 className="mt-4 text-h3 font-bold">{t('flags.howWePick')}</h3>
        {basis && <p className="mt-1 font-bold text-ink">{basis}</p>}
        <ul className="mt-2 list-disc space-y-1 ps-5 text-body-sm text-ink/80">
          {rulesFor(t).map((r) => <li key={r}>{r}</li>)}
        </ul>
        <ul className="mt-2 list-disc space-y-1 ps-5 text-body-sm text-ink/80">
          {contextRulesFor(t).map((r) => <li key={r}>{r}</li>)}
        </ul>
      </MoreDetail>
    </div>
  )
}
