import { useEffect, useState } from 'react'
import Mascot from './Mascot.jsx'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'

const MESSAGES = ['loading.1', 'loading.2', 'loading.3', 'loading.4', 'loading.5', 'loading.6']

// One motion at a time: labelled thinking dots + a plain-words step that
// crossfades, over a static shape-matched skeleton. The rotating words
// are visual only — screen readers hear the first step once, not a new
// announcement every 1.4s. No fake checkmarks: we don't know which city
// system answered yet, so the steps never claim to be done.
export default function LoadingView({ query }) {
  const t = useT()
  const [i, setI] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => {
      // Checked at tick time, so toggling the OS setting mid-load stops it.
      if (!prefersReducedMotion()) setI((n) => (n + 1) % MESSAGES.length)
    }, 1400)
    return () => clearInterval(timer)
  }, [])

  return (
    <section className="flex flex-col items-center px-6 py-10 text-center" role="status" aria-busy="true">
      <span className="sr-only">{t(MESSAGES[0])}</span>
      <Mascot mood="searching" className="h-40 w-40 sm:h-48 sm:w-48" title={t('mascot.searching')} />
      <div aria-hidden className="thinking-dots mt-4">
        <span className="h-4 w-4 rounded-full bg-ink ring-1 ring-ink/25" />
        <span className="h-4 w-4 rounded-full bg-canvas-deep ring-1 ring-ink/25" />
        <span className="h-4 w-4 rounded-full bg-ink/40 ring-1 ring-ink/25" />
      </div>
      <p key={i} aria-hidden className="fade-in mt-6 font-display text-h2 font-extrabold sm:text-h1">{t(MESSAGES[i])}</p>
      {typeof query === 'string' && query && <p className="mt-2 max-w-full text-ink/70 wrap-anywhere">“{query}”</p>}
      {/* Skeleton preview of the record page: hero, count tiles, evidence
          rows. Static (the dots are the motion), anti-flash delayed. */}
      <div aria-hidden className="skeleton-delayed mt-8 w-full max-w-3xl space-y-4 text-start">
        <div className="surface-card bg-paper p-5">
          <div className="h-5 w-1/3 rounded-full bg-ink/10" />
          <div className="mt-3 h-8 w-2/3 rounded-full bg-ink/10" />
          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="h-16 rounded-[20px] bg-ink/10" />
            <div className="h-16 rounded-[20px] bg-ink/10" />
            <div className="h-16 rounded-[20px] bg-ink/10" />
          </div>
        </div>
        {[0, 1, 2].map((n) => (
          <div key={n} className="surface-flat flex items-center gap-3 p-4">
            <div className="h-11 w-11 shrink-0 rounded-[20px] bg-ink/10" />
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
