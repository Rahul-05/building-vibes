import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { MessageCircle, Send } from 'lucide-react'
import Mascot from './Mascot.jsx'
import AiFooter, { AiDisclosure, CitationChips } from './AiFooter.jsx'
import { ListenButton, MicButton, VoiceNote } from './VoiceButtons.jsx'
import { askBuilding } from '../data/index.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { LANGUAGE_BY_CODE, useT } from '../i18n/index.jsx'

const SUGGESTIONS = ['ask.suggest1', 'ask.suggest2', 'ask.suggest3']
const MAX_CHARS = 300

// "Ask about this building": one question at a time, answered in the mascot's speech bubble.
// Guardrails from src/data/ai.js surface here as honest states: a short cooldown
// between questions, a resting message when the AI helper is down or out of quota,
// and the deterministic record below stays complete either way.
export default function AskBuilding({ summary, mood }) {
  const t = useT()
  const [question, setQuestion] = useState('')
  const [exchange, setExchange] = useState(null) // { q, a, simplerA, showingSimpler, asking, failed, resting }
  const [cooldownUntil, setCooldownUntil] = useState(0)
  const [now, setNow] = useState(Date.now())
  const asking = Boolean(exchange?.asking)
  const coolingDown = now < cooldownUntil
  const root = useRef(null)
  const requestRef = useRef(null)

  useEffect(() => () => requestRef.current?.abort(), [])

  useEffect(() => {
    if (!coolingDown) return
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [coolingDown])

  async function ask(text, { simpler = false } = {}) {
    const q = text.trim().slice(0, MAX_CHARS)
    if (!q || asking || coolingDown) return
    const controller = new AbortController()
    requestRef.current = controller
    setExchange((prev) =>
      simpler && prev?.q === q ? { ...prev, asking: true } : { q, asking: true },
    )
    if (!simpler) setQuestion('')
    const { name, code } = LANGUAGE_BY_CODE[t.code] || LANGUAGE_BY_CODE.en
    try {
      const a = await askBuilding(summary, q, { signal: controller.signal, language: { name, code }, simpler })
      setExchange((prev) =>
        simpler && prev?.q === q
          ? { ...prev, asking: false, simplerA: a, showingSimpler: true, failed: false, resting: false }
          : { q, a, ai: true },
      )
    } catch (err) {
      if (controller.signal.aborted) return
      if (err?.kind === 'cooldown') {
        setCooldownUntil(Date.now() + (err.retryAfterMs || 3000))
        setNow(Date.now())
        setExchange((prev) => (prev?.a ? { ...prev, asking: false } : { q, cooldown: true }))
      } else if (simpler) {
        setExchange((prev) => ({ ...prev, asking: false, simplerFailed: err?.kind === 'resting' ? 'resting' : 'failed' }))
      } else {
        setExchange({ q, failed: true, resting: err?.kind === 'resting' })
      }
    } finally {
      // Mirror the client cooldown so the button state is honest, not a surprise.
      if (!controller.signal.aborted) {
        setCooldownUntil(Date.now() + 3000)
        setNow(Date.now())
      }
    }
  }

  const answer = exchange?.showingSimpler ? exchange.simplerA : exchange?.a

  // Pop the bubble in whenever the mascot starts or finishes "talking".
  useLayoutEffect(() => {
    if (prefersReducedMotion() || !exchange) return
    const ctx = gsap.context(() => {
      gsap.fromTo('.answer-bubble', { scale: 0.85, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: 'back.out(2)', transformOrigin: t.dir === 'rtl' ? '100% 50%' : '0% 50%' })
      if (asking) {
        gsap.fromTo('.asked-bubble', { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'power3.out' })
        gsap.to('.typing-dot', { y: -6, duration: 0.35, yoyo: true, repeat: -1, ease: 'power2.out', stagger: 0.12 })
      }
    }, root)
    return () => ctx.revert()
  }, [exchange, asking, t.dir])

  return (
    <section ref={root} id="ask" aria-labelledby="ask-heading" className="surface-flat p-4 sm:p-5">
      <h2 id="ask-heading" className="flex items-center gap-2 text-h2 font-extrabold">
        <MessageCircle aria-hidden strokeWidth={2.75} /> {t('ask.heading')}
      </h2>

      <div className="mt-3 flex items-end gap-3 sm:gap-4">
        <div className="shrink-0 overflow-visible pt-2">
          <Mascot mood={asking ? 'searching' : mood} className="h-16 w-16 sm:h-20 sm:w-20" title={t('mascot.vibe')} />
        </div>
        <div className="min-w-0 flex-1 space-y-3 pb-2" aria-live="polite">
          {exchange && (
            <p dir="auto" className="asked-bubble ms-auto w-fit max-w-[90%] rounded-2xl rounded-ee-md border-2 border-ink/15 bg-sunny px-4 py-2 font-semibold wrap-anywhere">
              {exchange.q}
            </p>
          )}
          <div className="answer-bubble surface-flat relative p-4">
            {/* Speech bubble tail, pointing at the mascot (mirrored for right to left). */}
            <span aria-hidden className="absolute -start-[9px] bottom-5 h-4 w-4 rotate-45 border-b-[2.5px] border-l-[2.5px] border-ink bg-paper rtl:-rotate-45 rtl:border-l-0 rtl:border-r-[2.5px]" />
            {asking && !answer ? (
              <span className="flex items-center gap-1.5 py-1" aria-label={t('ask.thinking')}>
                {['bg-bubblegum', 'bg-sunny', 'bg-sky'].map((c) => (
                  <span key={c} aria-hidden className={`typing-dot h-3 w-3 rounded-full border-2 border-ink ${c}`} />
                ))}
              </span>
            ) : (
              <>
                <p className="relative whitespace-pre-line font-semibold">
                  {exchange?.resting
                    ? t('ai.resting')
                    : exchange?.cooldown
                      ? t('ask.cooldown')
                      : exchange?.failed
                        ? t('ask.failed')
                        : answer || t('ask.intro')}
                </p>
                {exchange?.simplerFailed && (
                  <p role="status" className="relative mt-2 font-semibold">
                    {exchange.simplerFailed === 'resting' ? t('ai.resting') : t('ask.failed')}
                  </p>
                )}
                {answer && <AiFooter className="relative mt-3" />}
              </>
            )}
          </div>
          {answer && (
            <>
              <div className="no-print flex flex-wrap items-center gap-2">
                <ListenButton text={answer} />
                {exchange.simplerA ? (
                  <button
                    type="button"
                    onClick={() => setExchange((prev) => ({ ...prev, showingSimpler: !prev.showingSimpler }))}
                    aria-pressed={Boolean(exchange.showingSimpler)}
                    className="chip press"
                  >
                    {exchange.showingSimpler ? t('ai.usualWords') : t('ai.explainSimpler')}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={asking || coolingDown}
                    onClick={() => ask(exchange.q, { simpler: true })}
                    className="chip press disabled:opacity-50"
                  >
                    {t('ai.explainSimpler')}
                  </button>
                )}
              </div>
              <CitationChips text={answer} />
            </>
          )}
        </div>
      </div>

      <form
        className="focus-shell mt-4 flex items-center gap-2 rounded-2xl"
        onSubmit={(e) => {
          e.preventDefault()
          ask(question)
        }}
      >
        <label htmlFor="ask-input" className="sr-only">{t('ask.label')}</label>
        <input
          id="ask-input"
          type="text"
          dir="auto"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={MAX_CHARS}
          disabled={asking}
          placeholder={t('ask.placeholder')}
          autoComplete="off"
          className="min-w-0 flex-1 rounded-2xl border-[1.5px] border-ink/40 bg-paper px-4 py-3 font-semibold placeholder:text-ink/70 focus:outline-none disabled:opacity-60"
        />
        <MicButton
          disabled={asking}
          onTranscript={(transcript) => setQuestion((prev) => `${prev} ${transcript}`.trim().slice(0, MAX_CHARS))}
        />
        <button
          type="submit"
          disabled={asking || coolingDown || !question.trim()}
          className="btn-secondary press shrink-0 disabled:opacity-50 disabled:active:translate-x-0 disabled:active:translate-y-0"
        >
          <Send aria-hidden size={18} strokeWidth={2.5} className="rtl:-scale-x-100" /> {t('ask.submit')}
        </button>
      </form>
      <VoiceNote className="mt-2" />
      {coolingDown && !asking && (
        <p role="status" className="mt-2 text-body-sm font-bold text-ink/70">
          {t('ask.cooldown')}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {SUGGESTIONS.map((key) => (
          <button
            key={key}
            type="button"
            disabled={asking || coolingDown}
            onClick={() => ask(t(key))}
            className="min-h-11 rounded-full border-2 border-ink bg-paper px-3 py-1 text-sm font-semibold hover:bg-sunny disabled:opacity-50 disabled:hover:bg-paper"
          >
            {t(key)}
          </button>
        ))}
      </div>

      <p className="mt-3 text-body-sm text-ink/70">
        {t('ask.note')}
      </p>
      <AiDisclosure className="mt-2" />
    </section>
  )
}
