import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { Building2, ClipboardList, ReceiptText, Search, X } from 'lucide-react'
import Disclaimer from './Disclaimer.jsx'
import AiFooter, { AiDisclosure } from './AiFooter.jsx'
import { checkListing } from '../data/index.js'
import { MAX_LISTING_CHARS, looksLikeListing, mentionsFee } from '../lib/listing.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { EmptyPicture, FlowDiagram, InfoHead, MoreDetail, StackBar } from './VisualKit.jsx'
import { LANGUAGE_BY_CODE, useT } from '../i18n/index.jsx'

// The Worker's canonical English "not in the record" line; it also flags those pairs with noMention.
const NO_MENTION = "The record doesn't mention this."

// "Check a listing": the visitor pastes listing text, the AI helper sets each claim beside what the
// record shows. The text lives only in this component's state and the one request; nothing is stored.
// onFeeCheck (optional): opens the broker fee checker when the pasted text mentions a fee.
export default function ListingCheck({ summary, mood, onFeeCheck }) {
  const t = useT()
  const [text, setText] = useState('')
  const [result, setResult] = useState({ status: 'idle' }) // idle | notListing | checking | done | text | failed
  const checking = result.status === 'checking'
  const root = useRef(null)
  const requestRef = useRef(null)

  useEffect(() => () => requestRef.current?.abort(), [])

  async function check() {
    if (checking) return
    const listing = text.trim().slice(0, MAX_LISTING_CHARS)
    if (!looksLikeListing(listing)) return setResult({ status: 'notListing' })
    const controller = new AbortController()
    requestRef.current = controller
    setResult({ status: 'checking' })
    try {
      const { name, code } = LANGUAGE_BY_CODE[t.code] || LANGUAGE_BY_CODE.en
      const r = await checkListing(summary, listing, { signal: controller.signal, language: { name, code } })
      setResult(r.pairs ? { status: 'done', pairs: r.pairs, note: r.note } : { status: 'text', text: r.text })
    } catch (err) {
      if (!controller.signal.aborted) {
        setResult({ status: 'failed', resting: err?.kind === 'resting', cooldown: err?.kind === 'cooldown' })
      }
    }
  }

  function clear() {
    requestRef.current?.abort()
    setText('')
    setResult({ status: 'idle' })
  }

  useLayoutEffect(() => {
    if (prefersReducedMotion() || result.status === 'idle') return
    const ctx = gsap.context(() => {
      if (!checking) gsap.from('.check-in', { y: 6, opacity: 0, duration: 0.35, ease: 'power3.out' })
    }, root)
    return () => ctx.revert()
  }, [result.status, checking])

  return (
    <section ref={root} aria-labelledby="check-heading">
      <h2 id="check-heading" className="sr-only">{t('check.heading')}</h2>
      <InfoHead label={t('check.intro')} caveat={t('info.silentNotLying')}>
        <FlowDiagram
          nodes={[
            { icon: ClipboardList, label: t('info.listingSays') },
            { icon: Building2, label: t('info.recordShows'), active: true, activeLabel: t('info.whoToContact') },
          ]}
        />
      </InfoHead>

      <form
        className="mt-3"
        onSubmit={(e) => {
          e.preventDefault()
          check()
        }}
      >
        <label htmlFor="check-input" className="sr-only">{t('check.label')}</label>
        <textarea
          id="check-input"
          dir="auto"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            if (result.status === 'notListing') setResult({ status: 'idle' })
          }}
          maxLength={MAX_LISTING_CHARS}
          disabled={checking}
          rows={6}
          placeholder={t('check.placeholder')}
          autoComplete="off"
          className="block min-h-36 w-full resize-y rounded-[20px] border border-ink/15 bg-paper px-4 py-3 font-semibold placeholder:text-ink/70 disabled:opacity-60"
        />
        <p className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-body-sm">
          <span className="font-semibold text-ink/80">{t('check.privacy')}</span>
          <span className="whitespace-nowrap text-meta text-ink/70">{t.num(text.length)} / {t.num(MAX_LISTING_CHARS)}</span>
        </p>
        <AiDisclosure className="mt-2" />
        {onFeeCheck && mentionsFee(text) && (
          <p className="surface-flat mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 bg-sev-amber-tint p-3 text-body-sm font-semibold">
            <ReceiptText aria-hidden size={18} strokeWidth={2} className="shrink-0" />
            <span className="min-w-0 flex-1">{t('fare.listingHint')}</span>
            <button type="button" onClick={onFeeCheck} className="min-h-11 font-bold underline decoration-1 underline-offset-4">
              {t('fare.listingHintButton')}
            </button>
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={checking || !text.trim()}
            className="btn-primary press disabled:opacity-50 disabled:active:translate-x-0 disabled:active:translate-y-0"
          >
            <Search aria-hidden size={18} strokeWidth={2} /> {t('check.submit')}
          </button>
          {(text || result.status !== 'idle') && (
            <button type="button" onClick={clear} className="flex min-h-12 items-center gap-1 px-2 font-bold underline decoration-1 underline-offset-4">
              <X aria-hidden size={16} strokeWidth={2} /> {t('check.clear')}
            </button>
          )}
        </div>
      </form>

      <div className="mt-4" aria-live="polite" aria-busy={checking}>
        {result.status === 'checking' && (
          <div className="flex items-center gap-3" role="status">
            <span aria-hidden className="thinking-dots">
              <span className="h-3.5 w-3.5 rounded-full bg-ink ring-1 ring-ink/25" />
              <span className="h-3.5 w-3.5 rounded-full bg-canvas-deep ring-1 ring-ink/25" />
              <span className="h-3.5 w-3.5 rounded-full bg-ink/40 ring-1 ring-ink/25" />
            </span>
            <span className="font-bold">{t('check.checking')}</span>
          </div>
        )}

        {result.status === 'notListing' && (
          <div className="check-in surface-flat flex items-center gap-3 p-4">
            <div className="min-w-0">
              <p className="text-h3 font-bold leading-tight">{t('check.notListingTitle')}</p>
              <p className="mt-1 text-body-sm text-ink/80">{t('check.notListingBody')}</p>
            </div>
          </div>
        )}

        {result.status === 'failed' && (
          <p role="status" className="check-in surface-flat p-4 font-semibold">
            {result.resting ? t('ai.resting') : result.cooldown ? t('ask.cooldown') : t('check.failed')}
          </p>
        )}

        {result.status === 'text' && (
          <div className="space-y-3">
            <p className="check-in surface-flat whitespace-pre-line p-4 font-semibold">{result.text}</p>
            <AiFooter className="check-in" />
          </div>
        )}

        {result.status === 'done' && (
          <div className="space-y-3">
            {result.pairs.length === 0 && (
              <EmptyPicture kind="none" value={t.num(0)} label={t('info.noCheckableClaims')} caveat={t('check.noClaims')} />
            )}
            {result.pairs.length > 0 && (
              <InfoHead
                value={t.num(result.pairs.length)}
                label={t('info.claimsChecked')}
                caveat={t('info.silentNotLying')}
              >
                <StackBar
                  segments={[
                    {
                      value: result.pairs.filter((pair) => !(pair.noMention || pair.record === NO_MENTION)).length,
                      label: t('info.recordMentions'),
                      display: t.num(result.pairs.filter((pair) => !(pair.noMention || pair.record === NO_MENTION)).length),
                      tone: 'ink',
                      pattern: 'solid',
                    },
                    {
                      value: result.pairs.filter((pair) => pair.noMention || pair.record === NO_MENTION).length,
                      label: t('info.recordSilent'),
                      display: t.num(result.pairs.filter((pair) => pair.noMention || pair.record === NO_MENTION).length),
                      tone: 'ink35',
                      pattern: 'dots',
                    },
                  ]}
                />
              </InfoHead>
            )}
            {result.pairs.length > 0 && (
              <ul className="space-y-3">
                {result.pairs.map((p, i) => {
                  const none = p.noMention || p.record === NO_MENTION
                  return (
                  <li key={i} className="check-in surface-flat grid overflow-hidden sm:grid-cols-2">
                    <div className="border-b-2 border-dashed border-ink/20 p-4 sm:border-b-0 sm:border-e-2">
                      <p className="label-soft">{t('check.listingSays')}</p>
                      <p className="mt-1 text-h3 font-bold leading-snug wrap-anywhere">{p.claim}</p>
                    </div>
                    <div className={`p-4 ${none ? 'bg-ink/5' : 'bg-canvas'}`}>
                      <p className="label-soft">{t('check.recordShows')}</p>
                      <p className={`mt-1 wrap-anywhere ${none ? 'text-ink/70' : 'font-semibold'}`}>{none ? t('check.noMention') : p.record}</p>
                    </div>
                  </li>
                  )
                })}
              </ul>
            )}
            {result.note && (
              <MoreDetail showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
                <p className="check-in text-body-sm text-ink/70">{result.note}</p>
              </MoreDetail>
            )}
            <AiFooter className="check-in" />
          </div>
        )}

      </div>
      <Disclaimer className="mt-5" />
    </section>
  )
}
