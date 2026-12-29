import { useEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { FlagDot } from './FlagSummary.jsx'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'

// Stoop Sheet evidence row (Dec 29, 2026). Collapse contract: hero answer is
// the only open block; every row starts collapsed unless explicit intent
// (deep link / hero button / ?since=) opens it. Header always carries title,
// one-line caveat, severity dot+word+count, and a Show/Hide word (GOV.UK
// contract) so a collapsed row still says what it holds. Body stays in the
// DOM (hidden) — find-in-page works, print expands everything.
// Motion: GSAP height tween (320 open / 240 close), loaded dynamically on
// first toggle so it never delays the answer; reduced-motion = instant.

const EXPAND_EVENT = 'hub:expand-section'
const ALL_EVENT = 'hub:expand-all'

// Contents chips / deep links: expand the row, then scroll to it.
export function jumpToSection(id) {
  window.dispatchEvent(new CustomEvent(EXPAND_EVENT, { detail: id }))
  requestAnimationFrame(() => {
    document.getElementById(id)?.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    })
  })
}

export function setAllSections(open) {
  window.dispatchEvent(new CustomEvent(ALL_EVENT, { detail: open }))
}

export default function Accordion({
  id, icon: Icon, title, caveat, count, severity, accent = 'bg-cream',
  defaultOpen = false, children,
}) {
  const t = useT()
  const [open, setOpen] = useState(defaultOpen)
  const bodyRef = useRef(null)
  const animating = useRef(false)
  const bodyId = `${id}-body`
  const headingId = `${id}-heading`

  useEffect(() => {
    const onExpand = (e) => { if (e.detail === id) setOpen(true) }
    const onAll = (e) => setOpen(!!e.detail)
    window.addEventListener(EXPAND_EVENT, onExpand)
    window.addEventListener(ALL_EVENT, onAll)
    return () => {
      window.removeEventListener(EXPAND_EVENT, onExpand)
      window.removeEventListener(ALL_EVENT, onAll)
    }
  }, [id])

  // GSAP height animation on user toggle / expand events. The body is
  // unhidden first, measured, then tweened; on close it hides at the end.
  const firstRender = useRef(true)
  useEffect(() => {
    const el = bodyRef.current
    if (!el) return
    if (firstRender.current) {
      firstRender.current = false
      el.hidden = !open
      return
    }
    if (prefersReducedMotion() || animating.current) {
      el.hidden = !open
      el.style.height = ''
      return
    }
    let cancelled = false
    animating.current = true
    import('gsap').then(({ default: gsap }) => {
      if (cancelled) return
      if (open) {
        el.hidden = false
        const target = el.scrollHeight
        gsap.fromTo(el, { height: 0, opacity: 0.4 }, {
          height: target, opacity: 1, duration: 0.32, ease: 'power3.out',
          onComplete: () => { el.style.height = ''; el.style.opacity = ''; animating.current = false },
        })
      } else {
        gsap.to(el, {
          height: 0, opacity: 0.4, duration: 0.24, ease: 'power2.inOut',
          onComplete: () => { el.hidden = true; el.style.height = ''; el.style.opacity = ''; animating.current = false },
        })
      }
    }).catch(() => { el.hidden = !open; animating.current = false })
    return () => { cancelled = true }
  }, [open])

  return (
    <section id={id} aria-labelledby={headingId} className="surface-flat">
      <h2 id={headingId} className="font-display">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-start"
        >
          <span aria-hidden className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-ink/12 ${accent}`}>
            <Icon size={20} strokeWidth={2.5} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-h3 font-extrabold leading-tight">{title}</span>
              {severity && (
                <span className="flex items-center gap-1 text-meta font-bold">
                  <FlagDot level={severity} size="h-2.5 w-2.5" />
                  {t(`level.${severity}`)}
                  {count != null && <span className="text-ink/70">· {typeof count === 'number' ? t.num(count) : count}</span>}
                </span>
              )}
              {!severity && count != null && (
                <span className="text-meta font-bold text-ink/70">{typeof count === 'number' ? t.num(count) : count}</span>
              )}
            </span>
            {caveat && <span className="mt-0.5 block font-sans text-meta font-semibold leading-snug text-ink/70">{caveat}</span>}
          </span>
          <span aria-hidden className="flex shrink-0 items-center gap-1 text-body-sm font-bold text-sky-deep">
            {open ? t('results.hide') : t('results.show')}
            <ChevronDown size={18} strokeWidth={2.75} className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
          </span>
        </button>
      </h2>
      <div id={bodyId} ref={bodyRef} hidden={!open} className="row-body overflow-hidden px-4 pb-4">
        {children}
      </div>
    </section>
  )
}
