import { Check, Link2, LoaderCircle } from 'lucide-react'
import { shareUrlFor } from './urlState.js'
import { useActionSwap } from '../lib/actionSwap.js'
import { useT } from '../i18n/index.jsx'

// Copy-link for a building record. The link contains the building (and the
// explicit language, if any) — never checker answers, listing text, Ask
// questions, or floor/unit. The note beside it says so. Action swap:
// idle -> working -> done in the same button, width reserved, announced;
// "Copied" only on actual success.
export default function ShareLink({ place, withNote = false, className = '', variant = 'secondary' }) {
  const t = useT()
  const [phase, run] = useActionSwap()

  const copy = () =>
    run(async () => {
      const url = shareUrlFor(place)
      try {
        await navigator.clipboard.writeText(url)
        return
      } catch {
        // Fall through to the textarea path.
      }
      const ta = document.createElement('textarea')
      ta.value = url
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand?.('copy')
      ta.remove()
      if (!ok) return false
    })

  return (
    <span className={`inline-flex flex-wrap items-center gap-x-3 gap-y-1 ${className}`}>
      <button
        type="button"
        onClick={copy}
        aria-busy={phase === 'working'}
        className={variant === 'ghost' ? 'press no-print inline-flex min-h-12 items-center gap-2 px-2 font-bold underline decoration-1 underline-offset-4' : 'btn-secondary no-print'}
      >
        {phase === 'working' ? (
          <LoaderCircle aria-hidden size={18} strokeWidth={2} className="shrink-0 animate-spin" />
        ) : phase === 'done' ? (
          <Check aria-hidden size={18} strokeWidth={2} className="check-pop shrink-0" />
        ) : (
          <Link2 aria-hidden size={18} strokeWidth={2} className="shrink-0" />
        )}
        <span className="grid text-start">
          <span aria-hidden={phase === 'done'} className={`col-start-1 row-start-1 ${phase === 'done' ? 'opacity-0' : ''}`}>{t('share.copy')}</span>
          <span aria-hidden={phase !== 'done'} className={`col-start-1 row-start-1 ${phase === 'done' ? '' : 'opacity-0'}`}>{t('share.copied')}</span>
        </span>
      </button>
      <span aria-live="polite" className="sr-only">
        {phase === 'done' ? t('share.copied') : phase === 'failed' ? t('checker.copyFailed') : ''}
      </span>
      {withNote && <span className="text-meta text-ink/70">{t('share.note')}</span>}
    </span>
  )
}
