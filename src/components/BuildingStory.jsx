import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ChevronDown, Gavel, Phone, Wrench } from 'lucide-react'
import AiFooter, { AiDisclosure, CitationChips } from './AiFooter.jsx'
import { ListenButton } from './VoiceButtons.jsx'
import { fetchStory } from '../data/index.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { IconRow, InfoHead } from './VisualKit.jsx'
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
        gsap.from('.story-p', { y: 6, opacity: 0, duration: 0.4, ease: 'power3.out' })
      }
    }, root)
    return () => ctx.revert()
  }, [story.status])

  const text = story.status === 'fallback' ? fallback : story.text
  const countOf = (value) => (typeof value === 'number' ? value : null)
  const chips = [
    { icon: Wrench, label: t('info.stillOpen'), value: countOf(summary.hpdViolations?.openTotal) },
    { icon: Phone, label: t('info.peopleComplained'), value: countOf(summary.complaints311?.buildingComplaintsLast2Years) },
    { icon: Gavel, label: t('info.courtCases'), value: countOf(summary.hpdHousingCourtCases?.openedLast5Years) },
  ].filter((chip) => chip.value != null)

  return (
    <section ref={root} aria-busy={story.status === 'loading'} className="relative">
      <InfoHead
        label={t('info.storyCounts')}
        caveat={story.status === 'fallback' ? t('info.simpleSummary') : t('story.subAi')}
      >
        {chips.length > 0 && (
          <IconRow
            items={chips.map((chip) => ({
              icon: chip.icon,
              label: chip.label,
              value: t.num(chip.value),
              state: chip.value > 0 ? 'on' : 'off',
              detail: chip.value === 0 ? t('info.noneFound') : undefined,
            }))}
          />
        )}
      </InfoHead>

      <div className="relative mt-3" aria-live="polite">
        {story.status === 'loading' ? (
          <div>
            <div className="flex items-center gap-2">
              {['bg-ink', 'bg-canvas-deep', 'bg-ink/40'].map((c) => (
                <span key={c} aria-hidden className={`story-dot h-3.5 w-3.5 rounded-full ring-1 ring-ink/25 ${c}`} />
              ))}
              <span className="ms-2 font-bold">{t('story.loading')}</span>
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
              <p role="status" className="mb-3 font-semibold">{t('ai.resting')}</p>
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
            className="no-print inline-flex min-h-11 items-center gap-1 text-body-sm font-bold underline decoration-1 underline-offset-4"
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
