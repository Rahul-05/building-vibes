import { useState } from 'react'
import { Check, Link2 } from 'lucide-react'
import { shareUrlFor } from './urlState.js'
import { useT } from '../i18n/index.jsx'

// Copy-link for a building record. The link contains the building (and the
// explicit language, if any) — never checker answers, listing text, Ask
// questions, or floor/unit. The note beside it says so.
export default function ShareLink({ place, withNote = false, className = '', variant = 'secondary' }) {
  const t = useT()
  const [copied, setCopied] = useState(false)

  async function copy() {
    const url = shareUrlFor(place)
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = url
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand?.('copy')
      ta.remove()
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  return (
    <span className={`inline-flex flex-wrap items-center gap-x-3 gap-y-1 ${className}`}>
      <button type="button" onClick={copy} className={variant === 'ghost' ? 'press no-print inline-flex min-h-12 items-center gap-2 px-2 font-display font-extrabold underline decoration-2 underline-offset-4' : 'btn-secondary press no-print'}>
        {copied ? <Check aria-hidden size={18} strokeWidth={3} className="shrink-0" /> : <Link2 aria-hidden size={18} strokeWidth={2.5} className="shrink-0" />}
        {copied ? t('share.copied') : t('share.copy')}
      </button>
      {withNote && <span className="text-meta text-ink/70">{t('share.note')}</span>}
    </span>
  )
}
