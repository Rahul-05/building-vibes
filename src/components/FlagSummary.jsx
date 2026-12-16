import { useState } from 'react'
import { ChevronDown, Flag } from 'lucide-react'
import { contextRulesFor, rulesFor } from '../lib/scoring.js'
import { HowItCompares } from './Context.jsx'
import { useT } from '../i18n/index.jsx'

// Labels are flags.red / flags.yellow / flags.green in the dictionary.
// One severity dialect everywhere (Skyline Civic): red tomato/12 + tomato dot
// + tomato-ink label; yellow tangerine/15 + tangerine dot + tangerine-ink
// (never solid sunny — sunny is the primary action); green mint/45 + leaf dot
// + leaf-ink. Ringed dot + word + count, never color-only.
export const FLAG_STYLES = {
  red: { bg: 'bg-tomato/12', dot: 'bg-tomato', soft: 'bg-tomato/12', text: 'text-tomato-ink' },
  yellow: { bg: 'bg-tangerine/15', dot: 'bg-tangerine', soft: 'bg-tangerine/15', text: 'text-tangerine-ink' },
  green: { bg: 'bg-mint/45', dot: 'bg-leaf', soft: 'bg-mint/35', text: 'text-leaf-ink' },
}
export const SEVERITY_BG = { red: 'bg-tomato/12', yellow: 'bg-tangerine/15', green: 'bg-mint/45' }

export function FlagDot({ level, size = 'h-3.5 w-3.5' }) {
  return <span aria-hidden className={`inline-block shrink-0 rounded-full border-2 border-ink/70 ${size} ${FLAG_STYLES[level].dot}`} />
}

// The three count tiles, in the results hero only (the flags section below
// lists the flags themselves; rendering tiles twice was duplicate noise).
// Severity is never color-only: dot + label + count.
export function FlagTiles({ counts, compact = false }) {
  const t = useT()
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      {['red', 'yellow', 'green'].map((level) => (
        <div key={level} className={`flex min-w-0 flex-col items-center rounded-2xl border-2 border-ink/10 px-1 text-center ${compact ? 'py-2' : 'py-3'} ${FLAG_STYLES[level].bg}`}>
          <span className={`font-display font-extrabold leading-none ${compact ? 'text-2xl' : 'text-4xl sm:text-5xl'}`}>{t.num(counts[level])}</span>
          <span className="mt-1 flex items-center gap-1 text-meta font-bold uppercase leading-tight tracking-wide">
            <FlagDot level={level} size="h-2.5 w-2.5" />
            {t(`flags.${level}`)}
          </span>
        </div>
      ))}
    </div>
  )
}

export default function FlagSummary({ flags, counts, benchmark, basis }) {
  const t = useT()
  const [showRules, setShowRules] = useState(false)
  const [showAll, setShowAll] = useState(false)
  // Grouped red → yellow → green; long lists collapse behind "Show all N".
  const order = { red: 0, yellow: 1, green: 2 }
  const grouped = [...flags].sort((a, b) => order[a.level] - order[b.level])
  // Sliced rows stay in the DOM hidden, so print (which expands them) and
  // find-in-page see every flag, not just the first six.

  return (
    <section id="flags" aria-labelledby="flags-heading" className="surface-flat p-4 sm:p-5">
      <h2 id="flags-heading" className="flex items-center gap-2 text-h2 font-extrabold">
        <Flag aria-hidden strokeWidth={2.75} /> {t('flags.heading')}
      </h2>

      {flags.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {grouped.map((f, i) => (
            <li key={f.id} hidden={!showAll && i >= 6} className={`sliced flex items-start gap-3 rounded-2xl p-3 ${FLAG_STYLES[f.level].soft}`}>
              <FlagDot level={f.level} size="mt-1 h-4 w-4" />
              <div className="min-w-0 flex-1">
                <p className="badge-row font-bold">
                  <span>{f.title}</span>
                  <span className="pill bg-ink/10 px-2 py-0.5 text-meta font-bold">{f.source}</span>
                </p>
                <p className="text-ink/80">{f.reason}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-ink/70">{t('flags.none')}</p>
      )}
      {grouped.length > 6 && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          aria-expanded={showAll}
          className="mt-2 inline-flex min-h-11 items-center gap-1 text-body-sm font-bold underline decoration-2 underline-offset-4"
        >
          {showAll ? t('flags.showFewer') : t('flags.showAll', { n: grouped.length })}
          <ChevronDown aria-hidden size={16} className={`transition-transform ${showAll ? 'rotate-180' : ''}`} />
        </button>
      )}

      {benchmark && <HowItCompares benchmark={benchmark} />}

      <button
        type="button"
        onClick={() => setShowRules((s) => !s)}
        aria-expanded={showRules}
        className="mt-3 inline-flex min-h-11 items-center gap-1 text-body-sm font-bold underline decoration-2 underline-offset-4"
      >
        {t('flags.howWePick')}
        <ChevronDown aria-hidden size={16} className={`transition-transform ${showRules ? 'rotate-180' : ''}`} />
      </button>
      <div hidden={!showRules} className="accordion-body mt-3 space-y-3 text-body-sm text-ink/80">
          {basis && <p className="font-bold text-ink">{basis}</p>}
          <ul className="list-disc space-y-1 ps-5">
            {rulesFor(t).map((r) => <li key={r}>{r}</li>)}
          </ul>
          <ul className="list-disc space-y-1 ps-5">
            {contextRulesFor(t).map((r) => <li key={r}>{r}</li>)}
          </ul>
        </div>
    </section>
  )
}
