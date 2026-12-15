import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ArrowLeft, ArrowRight, CalendarClock, Check, Copy, ExternalLink, FileText, Footprints, Landmark, Scale } from 'lucide-react'
import Mascot from './Mascot.jsx'
import Confetti from './Confetti.jsx'
import { FLAG_STYLES, FlagDot } from './FlagSummary.jsx'
import { assessRenewal, parseAmount } from '../lib/renewal.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'

const HERO_BG = { green: 'bg-mint', yellow: 'bg-sunny', red: 'bg-tangerine' }
const CHOICES = {
  status: ['stabilized', 'market', 'unsure'],
  start: ['window', 'before', 'after', 'unsure'],
  notice: ['covered', 'exempt', 'none', 'unsure'],
  signals: ['small', 'owner', 'new', 'none', 'unsure'],
}
const BEDROOMS = ['studio', 'br1', 'br2', 'br3', 'br4']
const EMPTY = { status: null, current: '', next: '', bedrooms: 'br1', start: null, notice: null, signals: null }

// Official pages only (verified Dec 15, 2026). Labels and blurbs are renewal.route.<id>.*.
export const RENEWAL_ROUTES = [
  { id: 'rgb', href: 'https://rentguidelinesboard.cityofnewyork.us/2026-27-apartment-loft-order-58/' },
  { id: 'dhcr', href: 'https://hcr.ny.gov/good-cause-eviction-law-notice-august-2026' },
  { id: 'court', href: 'https://www.nycourts.gov/courts/nyc/smallclaims/index.shtml' },
]

const money = (t, n) => `$${t.num(Math.round(n * 100) / 100)}`
const pctText = (t, pct) => `${t.num(Math.round(pct * 100) / 100)}%`

// Market-rate answers get the Good Cause questions; stabilized and unsure get the lease-date
// question that decides which Rent Guidelines Board order applies.
const stepsFor = (status) =>
  status === 'market' ? ['status', 'amounts', 'notice', 'signals'] : ['status', 'amounts', 'start']

// "Is this renewal increase allowed?": plain questions, then the increase lined up against
// RGB Order #58 (0% stabilized) or the Good Cause local rent standard (8.38%). Rule based
// (src/lib/renewal.js); answers stay in this component's state and never leave the device.
// initial: { answers } opens straight on the result (used by the SSR check).
export default function RenewalCheck({ onClose, initial }) {
  const t = useT()
  const [answers, setAnswers] = useState(initial?.answers || EMPTY)
  const steps = stepsFor(answers.status)
  const [step, setStep] = useState(initial?.answers ? stepsFor(initial.answers.status).length : 0)
  const done = step >= steps.length
  const result = useMemo(() => (done ? assessRenewal(answers) : null), [done, answers])
  const root = useRef(null)

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.from('.renewal-in', { y: 24, opacity: 0, duration: 0.45, stagger: 0.07, ease: 'back.out(1.6)', clearProps: 'transform' })
    }, root)
    return () => ctx.revert()
  }, [step])

  const set = (key, value) => setAnswers((a) => ({ ...a, [key]: value }))
  const go = (to) => {
    setStep(to)
    root.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
  }
  const restart = () => {
    setAnswers(EMPTY)
    go(0)
  }

  return (
    <div ref={root} className="mx-auto w-full max-w-3xl scroll-mt-4 space-y-6 px-4 pb-16 sm:px-6">
      <button type="button" onClick={onClose} className="flex min-h-11 items-center gap-1 px-1 text-sm font-bold underline decoration-2 underline-offset-4">
        <ArrowLeft aria-hidden size={16} className="shrink-0 rtl:-scale-x-100" /> {t('renewal.back')}
      </button>
      {done ? (
        <Outcome result={result} answers={answers} onRestart={restart} onEdit={() => go(0)} />
      ) : (
        <Question step={step} steps={steps} answers={answers} set={set} go={go} />
      )}
    </div>
  )
}

function Question({ step, steps, answers, set, go }) {
  const t = useT()
  const id = steps[step]
  const value = answers[id]
  const amountsReady = parseAmount(answers.current) != null && parseAmount(answers.next) != null
  const ready = id === 'amounts' ? amountsReady : value != null
  const next = () => ready && go(step + 1)

  return (
    <>
      {step === 0 && (
        <section className="renewal-in pop relative bg-lilac p-5 sm:p-7">
          <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-start">
            <Mascot mood="happy" className="h-28 w-28 sm:h-36 sm:w-36" title={t('mascot.vibe')} />
            <div className="min-w-0">
              <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">{t('renewal.heading')}</h1>
              <p className="mt-2 text-ink/80">{t('renewal.intro')}</p>
              <p className="mt-2 text-sm font-bold">{t('renewal.privacy')}</p>
            </div>
          </div>
        </section>
      )}

      <form
        className="renewal-in pop bg-paper p-5 sm:p-7"
        onSubmit={(e) => {
          e.preventDefault()
          next()
        }}
      >
        <p className="text-micro font-bold uppercase tracking-widest text-ink/70">{t('renewal.progress', { n: step + 1, total: steps.length })}</p>
        <div role="progressbar" aria-label={t('renewal.progress', { n: step + 1, total: steps.length })} aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1} className="mt-2 flex gap-1.5">
          {steps.map((s, i) => (
            <span key={s} className={`h-2.5 flex-1 rounded-full border-2 border-ink ${i <= step ? 'bg-grape' : 'bg-paper'}`} />
          ))}
        </div>
        <fieldset className="mt-5">
          <legend className="font-display text-2xl font-extrabold leading-tight sm:text-3xl">{t(`renewal.q.${id}`)}</legend>
          <p className="mt-2 text-ink/75">{t(`renewal.q.${id}.help`)}</p>

          {CHOICES[id] && (
            <div className="mt-5 grid gap-3">
              {CHOICES[id].map((c) => (
                <label key={c} className={`pop-sm press flex min-h-12 cursor-pointer items-center gap-3 px-4 py-3 font-bold ${value === c ? 'bg-sunny' : 'bg-paper'}`}>
                  <input type="radio" name={id} value={c} checked={value === c} onChange={() => set(id, c)} className="h-5 w-5 shrink-0 accent-bubblegum" />
                  <span className="min-w-0">{t(`renewal.a.${id}.${c}`)}</span>
                </label>
              ))}
            </div>
          )}

          {id === 'amounts' && (
            <div className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                {['current', 'next'].map((key) => (
                  <label key={key}>
                    <span className="text-xs font-bold uppercase tracking-wide text-ink/70">{t(`renewal.amounts.${key}`)}</span>
                    <span className="mt-1 flex min-h-12 items-center rounded-xl border-2 border-ink bg-cream px-3" dir="ltr">
                      <span aria-hidden className="font-bold text-ink/70">$</span>
                      <input
                        inputMode="decimal"
                        value={answers[key]}
                        onChange={(e) => set(key, e.target.value)}
                        placeholder="0"
                        maxLength={12}
                        className="ms-1 min-h-12 w-full min-w-0 bg-transparent text-lg font-medium placeholder:text-ink/70 focus:outline-none"
                      />
                    </span>
                  </label>
                ))}
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-ink/70">{t('renewal.amounts.bedrooms')}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {BEDROOMS.map((b) => (
                    <label key={b} className={`pop-sm press flex min-h-11 cursor-pointer items-center gap-2 px-3 py-2 font-bold ${answers.bedrooms === b ? 'bg-sunny' : 'bg-paper'}`}>
                      <input type="radio" name="bedrooms" value={b} checked={answers.bedrooms === b} onChange={() => set('bedrooms', b)} className="h-4 w-4 shrink-0 accent-bubblegum" />
                      {t(`renewal.a.bedrooms.${b}`)}
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}
        </fieldset>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <button
            type="submit"
            disabled={!ready}
            className="pop-sm press flex min-h-12 items-center gap-2 bg-bubblegum px-5 py-3 font-display font-bold disabled:opacity-50 disabled:active:translate-x-0 disabled:active:translate-y-0"
          >
            {step === steps.length - 1 ? t('renewal.see') : t('renewal.next')} <ArrowRight aria-hidden size={18} strokeWidth={2.5} className="rtl:-scale-x-100" />
          </button>
          {step > 0 && (
            <button type="button" onClick={() => go(step - 1)} className="flex min-h-12 items-center gap-1 px-2 font-bold underline decoration-2 underline-offset-4">
              {t('renewal.prev')}
            </button>
          )}
        </div>
      </form>
    </>
  )
}

function Outcome({ result, answers, onRestart, onEdit }) {
  const t = useT()
  const { level, mood, current, next, diff, pct, capRent, excess, reasons } = result
  const [shownMood, setShownMood] = useState('searching')

  useLayoutEffect(() => {
    const id = setTimeout(() => setShownMood(mood), prefersReducedMotion() ? 0 : 500)
    return () => clearTimeout(id)
  }, [mood])

  return (
    <>
      {level === 'green' && shownMood === 'happy' && <Confetti />}
      <section className={`renewal-in pop relative p-5 sm:p-8 ${HERO_BG[level]}`}>
        <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-start">
          <Mascot mood={shownMood} className="h-40 w-40 shrink-0 sm:h-48 sm:w-48" title={t('mascot.mood', { label: t(`renewal.level.${level}`) })} />
          <div className="min-w-0">
            <p className="text-sm font-bold uppercase tracking-widest opacity-70">{t('renewal.heading')}</p>
            <h1 className="mt-1 text-3xl font-extrabold leading-tight sm:text-4xl" data-level={level}>{t(`renewal.level.${level}`)}</h1>
            <p className="mt-2 text-ink/80">{t(`renewal.blurb.${level}`)}</p>
            <p className="mt-4 inline-flex max-w-full items-center gap-2 rounded-[1.1rem] border-2 border-ink bg-paper px-3 py-1.5 text-start text-xs font-bold sm:px-4 sm:text-sm">
              <Scale aria-hidden size={16} strokeWidth={2.5} className="shrink-0" />
              {t('renewal.disclaimer')}
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="renewal-numbers" className="renewal-in pop bg-lilac p-5 sm:p-7">
        <h2 id="renewal-numbers" className="flex items-center gap-2 text-2xl font-extrabold sm:text-3xl">
          <CalendarClock aria-hidden strokeWidth={2.75} /> {t('renewal.numbers.heading')}
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="pop-sm bg-paper px-3 py-4 text-center">
            <span className="block font-display text-2xl font-extrabold sm:text-3xl" dir="ltr">{current != null ? money(t, current) : '—'} → {next != null ? money(t, next) : '—'}</span>
            <span className="mt-1 block text-xs font-bold leading-tight text-ink/70 sm:text-sm">{t('renewal.numbers.rents')}</span>
          </div>
          <div className="pop-sm bg-paper px-3 py-4 text-center">
            <span className="block font-display text-2xl font-extrabold sm:text-3xl" dir="ltr">
              {diff != null ? `${diff > 0 ? '+' : ''}${money(t, diff)}` : '—'}{pct != null ? ` (${pctText(t, pct)})` : ''}
            </span>
            <span className="mt-1 block text-xs font-bold leading-tight text-ink/70 sm:text-sm">
              {t('renewal.numbers.increase')}{diff != null && diff > 0 ? ` · ${t('renewal.numbers.yearly', { amount: money(t, diff * 12) })}` : ''}
            </span>
          </div>
          {capRent != null && (
            <div className="pop-sm col-span-2 bg-paper px-3 py-4 text-center">
              <span className="block font-display text-2xl font-extrabold sm:text-3xl" dir="ltr">{money(t, capRent)}</span>
              <span className="mt-1 block text-xs font-bold leading-tight text-ink/70 sm:text-sm">
                {answers.status === 'stabilized' ? t('renewal.numbers.capStabilized') : t('renewal.numbers.capMarket')}
                {excess != null && excess > 0 ? ` · ${t('renewal.numbers.excess', { amount: money(t, excess) })}` : ''}
              </span>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="renewal-rule" className="renewal-in pop bg-paper p-5 sm:p-7">
        <h2 id="renewal-rule" className="flex items-center gap-2 text-2xl font-extrabold sm:text-3xl">
          <Scale aria-hidden strokeWidth={2.75} /> {t('renewal.rule.heading')}
        </h2>
        <p className="mt-3 font-medium">{t('renewal.rule.stabilized')}</p>
        <p className="mt-2 text-ink/80">{t('renewal.rule.market')}</p>
        <ul className="mt-5 space-y-3">
          {reasons.map((r) => (
            <li key={r.key} className={`flex items-start gap-3 rounded-2xl p-3 ${FLAG_STYLES[r.level].soft}`}>
              <FlagDot level={r.level} size="mt-1 h-4 w-4" />
              <p className="min-w-0 flex-1">{t(`renewal.reason.${r.key}`, { threshold: result.threshold != null ? money(t, result.threshold) : '' })}</p>
            </li>
          ))}
        </ul>
      </section>

      <NextSteps result={result} answers={answers} />

      <div className="renewal-in flex flex-wrap items-center gap-2">
        <button type="button" onClick={onEdit} className="pop-sm press flex min-h-12 items-center gap-2 bg-paper px-4 py-3 font-display font-bold">
          {t('renewal.edit')}
        </button>
        <button type="button" onClick={onRestart} className="flex min-h-12 items-center gap-1 px-2 font-bold underline decoration-2 underline-offset-4">
          {t('renewal.restart')}
        </button>
      </div>
      <p className="renewal-in text-center text-sm text-ink/70">{t('renewal.sources')}</p>
    </>
  )
}

// The written ask: name the numbers, name the yardstick, ask for the basis in writing.
export function renewalScriptFor(result, answers, t) {
  const vars = {
    current: result.current != null ? money(t, result.current) : t('renewal.script.blank'),
    next: result.next != null ? money(t, result.next) : t('renewal.script.blank'),
    pct: result.pct != null ? pctText(t, result.pct) : t('renewal.script.blank'),
  }
  const law =
    answers.status === 'stabilized'
      ? t('renewal.script.lawStabilized', vars)
      : answers.status === 'market'
        ? t('renewal.script.lawMarket', vars)
        : t('renewal.script.lawUnsure', vars)
  return [
    t('renewal.script.hello'),
    '',
    t('renewal.script.line', vars),
    law,
    t('renewal.script.ask'),
    '',
    t('renewal.script.records'),
    '',
    t('renewal.script.signoff'),
  ].join('\n')
}

function NextSteps({ result, answers }) {
  const t = useT()
  const script = renewalScriptFor(result, answers, t)
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(script)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard blocked: the text is on screen to select by hand.
    }
  }
  const evidence = ['lease', 'offer', 'notice', 'history', 'messages', 'notes']

  return (
    <section aria-labelledby="renewal-next" className="renewal-in pop bg-paper p-5 sm:p-7">
      <h2 id="renewal-next" className="flex items-center gap-2 text-2xl font-extrabold sm:text-3xl">
        <Footprints aria-hidden strokeWidth={2.75} /> {t('renewal.next.heading')}
      </h2>
      <p className="mt-1 text-ink/70">{t('renewal.next.intro')}</p>

      <ol className="mt-5 space-y-5">
        <li className="pop-sm bg-cream p-4">
          <h3 className="flex items-center gap-2 text-xl font-extrabold">
            <span className="font-display text-bubblegum">{t.num(1)}</span> <FileText aria-hidden size={20} strokeWidth={2.5} /> {t('renewal.next.script')}
          </h3>
          <p className="mt-1 text-sm font-bold text-ink/70">{t('renewal.next.scriptNote')}</p>
          <pre className="mt-3 whitespace-pre-wrap rounded-xl border-2 border-dashed border-ink/40 bg-paper p-3 font-sans text-sm leading-relaxed wrap-anywhere" data-testid="renewal-script">{script}</pre>
          <button type="button" onClick={copy} className="pop-sm press mt-3 flex min-h-12 items-center gap-2 bg-sunny px-4 py-2 font-display font-bold">
            {copied ? <Check aria-hidden size={18} strokeWidth={3} /> : <Copy aria-hidden size={18} strokeWidth={2.5} />} {copied ? t('renewal.next.copied') : t('renewal.next.copy')}
          </button>
        </li>

        <li className="pop-sm bg-cream p-4">
          <h3 className="flex items-center gap-2 text-xl font-extrabold">
            <span className="font-display text-bubblegum">{t.num(2)}</span> <FileText aria-hidden size={20} strokeWidth={2.5} /> {t('renewal.next.evidence')}
          </h3>
          <ul className="mt-3 space-y-2">
            {evidence.map((e) => (
              <li key={e} className="flex items-start gap-2">
                <span aria-hidden className="mt-1 h-4 w-4 shrink-0 rounded-md border-2 border-ink bg-paper" />
                <span className="min-w-0">{t(`renewal.evidence.${e}`)}</span>
              </li>
            ))}
          </ul>
        </li>

        <li className="pop-sm bg-cream p-4">
          <h3 className="flex items-center gap-2 text-xl font-extrabold">
            <span className="font-display text-bubblegum">{t.num(3)}</span> <Landmark aria-hidden size={20} strokeWidth={2.5} /> {t('renewal.next.routes')}
          </h3>
          <ul className="mt-3 space-y-3">
            {RENEWAL_ROUTES.map((r) => (
              <li key={r.id}>
                <a href={r.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 font-bold underline decoration-2 underline-offset-4">
                  {t(`renewal.route.${r.id}`)} <ExternalLink aria-hidden size={14} strokeWidth={2.5} className="shrink-0" />
                </a>
                <p className="text-sm text-ink/75">{t(`renewal.route.${r.id}.note`)}</p>
              </li>
            ))}
          </ul>
        </li>
      </ol>
    </section>
  )
}
