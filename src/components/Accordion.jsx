import { useEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { FlagDot } from './FlagSummary.jsx'
import { MoreDetail } from './VisualKit.jsx'
import IconTile from './IconTile.jsx'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'

// Stoop Sheet evidence row. Collapse contract: hero answer is
// the only open block; every row starts collapsed unless explicit intent
// (deep link / hero button / ?since=) opens it. Header always carries a
// 44px icon tile (22px registry icon, no building, no yellow), title, a ≤8-word caveat,
// severity dot+word, the count as a big number at the row end, and a
// Show/Hide word (GOV.UK contract) so a collapsed row still says what it
// holds. Opened, the infographic leads (casual chunk 2): the full honest
// caveat (`fullCaveat`) waits in collapsed detail at the end — shortened
// on the row, one short caveat line under the picture, never deleted.
// Body stays in
// the DOM (hidden) — find-in-page works, print expands everything.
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
  id, icon: Icon, title, caveat, fullCaveat, count, severity,
  defaultOpen = false, children,
}) {
  const t = useT()
  const [open, setOpen] = useState(defaultOpen)
  const bodyRef = useRef(null)
  const tweenRef = useRef(null)
  const gsapRef = useRef(null)
  const instantRef = useRef(false)
  const openRef = useRef(defaultOpen)
  openRef.current = open
  const bodyId = `${id}-body`
  const headingId = `${id}-heading`

  useEffect(() => {
    const onExpand = (e) => { if (e.detail === id) setOpen(true) }
    // Expand/collapse-all is instant: ~25 simultaneous height tweens is
    // the jank, not the feature.
    const onAll = (e) => {
      if (!!e.detail !== openRef.current) instantRef.current = true
      setOpen(!!e.detail)
    }
    window.addEventListener(EXPAND_EVENT, onExpand)
    window.addEventListener(ALL_EVENT, onAll)
    return () => {
      window.removeEventListener(EXPAND_EVENT, onExpand)
      window.removeEventListener(ALL_EVENT, onAll)
    }
  }, [id])

  // GSAP height animation on user toggle / expand events. A rapid second
  // tap kills the running tween and reverses from the current height —
  // no snapped state for a stale onComplete to undo. Expand-all and
  // reduced motion apply instantly.
  const firstRender = useRef(true)
  useEffect(() => () => tweenRef.current?.kill(), [])
  useEffect(() => {
    const el = bodyRef.current
    if (!el) return
    if (firstRender.current) {
      firstRender.current = false
      el.hidden = !open
      return
    }
    const settle = () => {
      tweenRef.current?.kill()
      tweenRef.current = null
      el.hidden = !open
      el.style.height = ''
      el.style.opacity = ''
    }
    if (instantRef.current) {
      instantRef.current = false
      settle()
      return
    }
    if (prefersReducedMotion()) {
      settle()
      return
    }
    let cancelled = false
    const run = (gsap) => {
      if (cancelled) return
      gsapRef.current = gsap
      tweenRef.current?.kill()
      const startH = el.hidden ? 0 : el.getBoundingClientRect().height
      const startO = el.hidden ? 0.4 : Number(getComputedStyle(el).opacity) || 1
      el.hidden = false
      const done = () => {
        tweenRef.current = null
        el.style.height = ''
        el.style.opacity = ''
        if (!open) el.hidden = true
      }
      tweenRef.current = gsap.fromTo(el, { height: startH, opacity: startO }, {
        height: open ? el.scrollHeight : 0,
        opacity: open ? 1 : 0.4,
        duration: open ? 0.32 : 0.24,
        ease: open ? 'power3.out' : 'power2.inOut',
        overwrite: true,
        onComplete: done,
      })
    }
    if (gsapRef.current) run(gsapRef.current)
    else import('gsap').then(({ default: gsap }) => run(gsap)).catch(settle)
    return () => { cancelled = true }
  }, [open])

  return (
    <section id={id} aria-labelledby={headingId} className="surface-flat">
      <h2 id={headingId}>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((o) => !o)}
          className="press-soft flex min-h-[76px] w-full items-center gap-3 px-4 py-4 text-start hover:bg-canvas/60 active:bg-canvas"
        >
          <IconTile icon={Icon} size="row" />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-body font-bold leading-snug">{title}</span>
              {severity && (
                <span className="flex items-center gap-1 text-meta font-bold">
                  <FlagDot level={severity} size="h-2.5 w-2.5" />
                  {t(`info.sev.${severity}`)}
                </span>
              )}
            </span>
            {caveat && <span className="mt-0.5 block font-sans text-meta font-normal leading-snug text-ink/70">{caveat}</span>}
          </span>
          {/* Count over Show/Hide at the row end: big number where the eye
              lands, and the title/caveat keep their width at 360px. */}
          <span className="flex shrink-0 flex-col items-end gap-1">
            {count != null && (
              <span className="num font-display text-h2 font-extrabold leading-none">
                {typeof count === 'number' ? t.num(count) : count}
              </span>
            )}
            <span aria-hidden className="flex items-center gap-1 text-body-sm font-semibold text-link">
              {open ? t('results.hide') : t('results.show')}
              <ChevronDown size={18} strokeWidth={2} className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
            </span>
          </span>
        </button>
      </h2>
      <div id={bodyId} ref={bodyRef} hidden={!open} className="row-body overflow-hidden px-4 pb-4">
        {children}
        {fullCaveat && fullCaveat !== caveat && (
          <MoreDetail className="mt-3" showLabel={t('info.caveatsSources')} hideLabel={t('visual.lessDetail')}>
            <p className="text-body-sm leading-snug text-ink/80">{fullCaveat}</p>
          </MoreDetail>
        )}
      </div>
    </section>
  )
}
