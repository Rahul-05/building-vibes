import { useEffect, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { FlagDot } from './FlagSummary.jsx'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'

// Evidence accordion. Legal rules: the header always carries the count, the
// severity dot + label, and the section's one-line caveat, so a collapsed
// section still says what it holds and how to read it. Content stays in the
// DOM (hidden attribute) — find-in-page works and print expands everything.
// Defaults are severity-driven and identical on mobile and desktop; callers
// pass defaultOpen accordingly (red open, quiet collapsed).

const EXPAND_EVENT = 'hub:expand-section'

// Contents rail / deep links: expand the section, then scroll to it.
export function jumpToSection(id) {
  window.dispatchEvent(new CustomEvent(EXPAND_EVENT, { detail: id }))
  requestAnimationFrame(() => {
    document.getElementById(id)?.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    })
  })
}

export default function Accordion({
  id, icon: Icon, title, caveat, count, severity, accent = 'bg-paper',
  defaultOpen = false, children,
}) {
  const t = useT()
  const [open, setOpen] = useState(defaultOpen)
  const bodyId = `${id}-body`
  const headingId = `${id}-heading`

  useEffect(() => {
    const onExpand = (e) => {
      if (e.detail === id) setOpen(true)
    }
    window.addEventListener(EXPAND_EVENT, onExpand)
    return () => window.removeEventListener(EXPAND_EVENT, onExpand)
  }, [id])

  return (
    <section id={id} aria-labelledby={headingId} className="surface-flat">
      <h2 id={headingId} className="text-h2 font-extrabold">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-12 w-full items-center gap-3 p-3 text-start sm:p-4"
        >
          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-[14px] border-[1.5px] border-ink/40 ${accent}`}>
            <Icon aria-hidden size={20} strokeWidth={2.5} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block leading-tight">{title}</span>
            {caveat && <span className="mt-0.5 block font-sans text-meta font-medium text-ink/70">{caveat}</span>}
          </span>
          {severity && (
            <span className="flex shrink-0 flex-col items-end gap-0.5 text-meta font-bold leading-tight">
              <span className="flex items-center gap-1.5">
                <FlagDot level={severity} size="h-3 w-3" />
                {t(`level.${severity}`)}
                {count != null && <span>· {typeof count === 'number' ? t.num(count) : count}</span>}
              </span>
            </span>
          )}
          {!severity && count != null && (
            <span className="shrink-0 text-meta font-bold">{typeof count === 'number' ? t.num(count) : count}</span>
          )}
          <ChevronDown
            aria-hidden
            size={20}
            strokeWidth={2.75}
            className={`shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </h2>
      <div id={bodyId} hidden={!open} className="accordion-body px-3 pb-4 sm:px-4">
        {children}
      </div>
    </section>
  )
}
