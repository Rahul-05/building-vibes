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
    <section id={id} aria-labelledby={headingId} className="surface-card bg-paper">
      <h2 id={headingId} className="text-h2 font-extrabold">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-12 w-full items-center gap-3 p-4 text-start sm:p-5"
        >
          <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-[14px] border-2 border-ink ${accent}`}>
            <Icon aria-hidden size={22} strokeWidth={2.5} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block leading-tight">{title}</span>
            {caveat && <span className="mt-0.5 block font-sans text-meta font-medium text-ink/70">{caveat}</span>}
          </span>
          {severity && (
            <span className="flex shrink-0 items-center gap-1.5 text-meta font-bold">
              <FlagDot level={severity} />
              <span className="sr-only">{t(`flags.${severity}`)}</span>
              {count != null && <span aria-hidden>{typeof count === 'number' ? t.num(count) : count}</span>}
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
      <div id={bodyId} hidden={!open} className="accordion-body px-4 pb-5 sm:px-5">
        {children}
      </div>
    </section>
  )
}
