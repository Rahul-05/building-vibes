import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Mascot from './Mascot.jsx'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'

const MESSAGES = ['loading.1', 'loading.2', 'loading.3', 'loading.4', 'loading.5', 'loading.6']

export default function LoadingView({ query }) {
  const t = useT()
  const [i, setI] = useState(0)
  const dots = useRef(null)

  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % MESSAGES.length), 1400)
    return () => clearInterval(t)
  }, [])

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    let ctx
    let cancelled = false
    // gsap is a lazy chunk: the landing bundle does not carry it.
    import('gsap').then(({ default: gsap }) => {
      if (cancelled) return
      ctx = gsap.context(() => {
        gsap.to('.dot', { y: -18, duration: 0.4, yoyo: true, repeat: -1, ease: 'power2.out', stagger: { each: 0.12 } })
      }, dots)
    }).catch(() => {})
    return () => { cancelled = true; ctx?.revert() }
  }, [])

  return (
    <section className="flex flex-col items-center px-6 py-10 text-center" aria-live="polite" aria-busy="true">
      <Mascot mood="searching" className="h-40 w-40 sm:h-48 sm:w-48" title={t('mascot.searching')} />
      <div ref={dots} className="mt-4 flex gap-3" aria-hidden>
        {['bg-bubblegum', 'bg-sunny', 'bg-sky', 'bg-mint'].map((c) => (
          <span key={c} className={`dot h-4 w-4 rounded-full border-2 border-ink ${c}`} />
        ))}
      </div>
      <p className="mt-6 font-display text-2xl font-bold sm:text-3xl">{t(MESSAGES[i])}</p>
      {typeof query === 'string' && query && <p className="mt-2 max-w-full text-ink/70 wrap-anywhere">“{query}”</p>}
      {/* Skeleton preview of the record page: hero, count tiles, evidence rows. */}
      <div aria-hidden className="mt-8 w-full max-w-3xl animate-pulse space-y-4 text-start">
        <div className="surface-card bg-paper p-5">
          <div className="h-5 w-1/3 rounded-full bg-ink/10" />
          <div className="mt-3 h-8 w-2/3 rounded-full bg-ink/10" />
          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="h-16 rounded-[14px] bg-tomato/15" />
            <div className="h-16 rounded-[14px] bg-sunny/40" />
            <div className="h-16 rounded-[14px] bg-mint/50" />
          </div>
        </div>
        {[0, 1, 2].map((i) => (
          <div key={i} className="surface-flat flex items-center gap-3 p-4">
            <div className="h-11 w-11 shrink-0 rounded-[14px] bg-ink/10" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-4 w-1/2 rounded-full bg-ink/10" />
              <div className="h-3 w-3/4 rounded-full bg-ink/10" />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
