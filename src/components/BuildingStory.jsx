import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { BookOpen, ChevronDown } from 'lucide-react'
import AiFooter, { AiDisclosure, CitationChips } from './AiFooter.jsx'
import { ListenButton } from './VoiceButtons.jsx'
import { fetchStory } from '../data/index.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { LANGUAGE_BY_CODE, useT } from '../i18n/index.jsx'

// "This building's story": AI-written from the compact summary in the visitor's language, with a
// quiet template paragraph (`fallback`, already in that language) if the AI helper is slow, down,
// or not configured. Switching language asks for the story again.
export default function BuildingStory({ summary, fallback }) {
  const t = useT()
  const [story, setStory] = useState({ status: 'loading' })
  const [simpler, setSimpler] = useState(false)
  const root = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    setStory({ status: 'loading' })
    const { name, code } = LANGUAGE_BY_CODE[t.code] || LANGUAGE_BY_CODE.en
    fetchStory(summary, { signal: controller.signal, language: { name, code }, simpler })
      .then((text) => setStory({ status: 'ai', text }))
      .catch((err) => {
        if (!controller.signal.aborted) setStory({ status: 'fallback', resting: err?.kind === 'resting' })
      })
    return () => controller.abort()
  }, [summary, t.code, simpler])

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      if (story.status === 'loading') {
        gsap.to('.story-dot', { y: -12, duration: 0.4, yoyo: true, repeat: -1, ease: 'power2.out', stagger: 0.12 })
        gsap.to('.story-line', { opacity: 0.35, duration: 0.8, yoyo: true, repeat: -1, ease: 'sine.inOut', stagger: 0.15 })
      } else {
        gsap.from('.story-p', { y: 18, opacity: 0, duration: 0.55, stagger: 0.12, ease: 'back.out(1.6)' })
      }
    }, root)
    return () => ctx.revert()
  }, [story.status])

  const text = story.status === 'fallback' ? fallback : story.text

  return (
    <section ref={root} id="story" aria-labelledby="story-heading" aria-busy={story.status === 'loading'} className="surface-flat relative p-4 sm:p-5">

      <header className="relative flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] border-[1.5px] border-ink/40 bg-bubblegum">
          <BookOpen aria-hidden size={22} strokeWidth={2.5} />
        </span>
        <div className="min-w-0">
          <h2 id="story-heading" className="text-h2 font-extrabold">{t('story.heading')}</h2>
          <p className="text-meta text-ink/70">{story.status === 'fallback' ? t('story.subFallback') : t('story.subAi')}</p>
        </div>
      </header>

      <div className="relative mt-3" aria-live="polite">
        {story.status === 'loading' ? (
          <div>
            <div className="flex items-center gap-2">
              {['bg-bubblegum', 'bg-sunny', 'bg-sky'].map((c) => (
                <span key={c} aria-hidden className={`story-dot h-3.5 w-3.5 rounded-full border-2 border-ink ${c}`} />
              ))}
              <span className="ms-2 font-display font-bold">{t('story.loading')}</span>
            </div>
            <div aria-hidden className="mt-4 space-y-2.5">
              {['w-full', 'w-11/12', 'w-3/4'].map((w) => (
                <div key={w} className={`story-line h-3.5 rounded-full bg-ink/10 ${w}`} />
              ))}
            </div>
          </div>
        ) : (
          <>
            {story.status === 'fallback' && story.resting && (
              <p role="status" className="mb-3 font-medium">{t('ai.resting')}</p>
            )}
            <StoryBody text={text} />
            <div className="no-print mt-3 flex flex-wrap items-center gap-2">
              <ListenButton text={text} />
              {(story.status === 'ai' || simpler) && (
                <button
                  type="button"
                  onClick={() => setSimpler((v) => !v)}
                  aria-pressed={simpler}
                  className="chip press"
                >
                  {simpler ? t('ai.usualWords') : t('ai.explainSimpler')}
                </button>
              )}
            </div>
            {story.status === 'ai' && <CitationChips text={text} className="mt-3" />}
            <AiDisclosure className="mt-3" />
          </>
        )}
      </div>
    </section>
  )
}

// The story's paragraphs with the translated "not advice" line under them.
// Display-capped: first paragraph visible, the rest expands in place (kept in
// the DOM, so print and find-in-page still see the whole story).
export function StoryBody({ text }) {
  const t = useT()
  const [expanded, setExpanded] = useState(false)
  const paragraphs = text ? text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean) : []
  const [first, ...rest] = paragraphs
  return (
    <div className="space-y-3 text-body leading-relaxed">
      {first && <p className="story-p">{first}</p>}
      {rest.length > 0 && (
        <>
          <div hidden={!expanded} className="accordion-body space-y-3">
            {rest.map((p, i) => (
              <p key={i} className="story-p">{p}</p>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="no-print inline-flex min-h-11 items-center gap-1 text-body-sm font-bold underline decoration-2 underline-offset-4"
          >
            {expanded ? t('story.readLess') : t('story.readMore')}
            <ChevronDown aria-hidden size={16} className={`transition-transform ${expanded ? 'rotate-180' : ''}`} />
          </button>
        </>
      )}
      <AiFooter className="story-p" />
    </div>
  )
}
