import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ArrowLeft, ArrowRight, Check, Copy, ExternalLink, FileText, Footprints, Landmark, PiggyBank, Scale } from 'lucide-react'
import Mascot from './Mascot.jsx'
import Confetti from './Confetti.jsx'
import { FLAG_STYLES, FlagDot } from './FlagSummary.jsx'
import { assessDeposit, parseAmount, parseDate } from '../lib/deposit.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'

const HERO_BG = { green: 'bg-mint', yellow: 'bg-sunny', red: 'bg-tangerine' }
const CHOICES = {
  stage: ['out', 'still'],
  statement: ['yes', 'no', 'unsure'],
  deductions: ['wear', 'damage', 'rent', 'other', 'none', 'unsure'],
}
const EMPTY = { stage: null, deposit: '', rent: '', returned: '', vacated: '', statement: null, deductions: null }

// Official pages only (verified Dec 15, 2026). Labels and blurbs are deposit.route.<id>.*.
export const DEPOSIT_ROUTES = [
  { id: 'ag', href: 'https://ag.ny.gov/resources/individuals/tenants-homeowners/tenants' },
  { id: 'law', href: 'https://www.nysenate.gov/legislation/laws/GOB/7-108' },
  { id: 'court', href: 'https://www.nycourts.gov/courts/nyc/smallclaims/index.shtml' },
]

const money = (t, n) => `$${t.num(Math.round(n * 100) / 100)}`
const stepsFor = (stage) => (stage === 'still' ? ['stage', 'amounts'] : ['stage', 'amounts', 'vacated', 'statement', 'deductions'])

// "Where is my deposit?": the 14-day return rule lined up against the renter's dates and
// amounts, plus a demand letter. Rule based (src/lib/deposit.js); answers stay on device.
// initial: { answers } opens straight on the result (used by the SSR check).
export default function DepositCheck({ onClose, initial }) {
  const t = useT()
  const [answers, setAnswers] = useState(initial?.answers || EMPTY)
  const steps = stepsFor(answers.stage)
  const [step, setStep] = useState(initial?.answers ? stepsFor(initial.answers.stage).length : 0)
  const done = step >= steps.length
  const result = useMemo(() => (done ? assessDeposit(answers) : null), [done, answers])
  const root = useRef(null)

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.from('.deposit-in', { y: 24, opacity: 0, duration: 0.45, stagger: 0.07, ease: 'back.out(1.6)', clearProps: 'transform' })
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
        <ArrowLeft aria-hidden size={16} className="shrink-0 rtl:-scale-x-100" /> {t('deposit.back')}
      </button>
      {done ? (
        <Outcome result={result} answers={answers} onRestart={restart} onEdit={() => go(0)} />
      ) : (
        <Question step={step} steps={steps} answers={answers} set={set} go={go} />
      )}
    </div>
  )
}

function AmountField({ labelKey, value, onChange }) {
  const t = useT()
  return (
    <label>
      <span className="text-xs font-bold uppercase tracking-wide text-ink/70">{t(labelKey)}</span>
      <span className="mt-1 flex min-h-12 items-center rounded-xl border-2 border-ink bg-cream px-3" dir="ltr">
        <span aria-hidden className="font-bold text-ink/70">$</span>
        <input
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="0"
          maxLength={12}
          className="ms-1 min-h-12 w-full min-w-0 bg-transparent text-lg font-medium placeholder:text-ink/70 focus:outline-none"
        />
      </span>
    </label>
  )
}

function Question({ step, steps, answers, set, go }) {
  const t = useT()
  const id = steps[step]
  const value = answers[id]
  const amountsReady =
    parseAmount(answers.deposit) != null && (answers.stage === 'still' || answers.returned.trim() !== '')
  const ready = id === 'amounts' ? amountsReady : id === 'vacated' ? parseDate(answers.vacated) != null : value != null
  const next = () => ready && go(step + 1)
  const today = new Date().toISOString().slice(0, 10)

  return (
    <>
      {step === 0 && (
        <section className="deposit-in pop relative bg-tangerine/30 p-5 sm:p-7">
          <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-start">
            <Mascot mood="happy" className="h-28 w-28 sm:h-36 sm:w-36" title={t('mascot.vibe')} />
            <div className="min-w-0">
              <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">{t('deposit.heading')}</h1>
              <p className="mt-2 text-ink/80">{t('deposit.intro')}</p>
              <p className="mt-2 text-sm font-bold">{t('deposit.privacy')}</p>
            </div>
          </div>
        </section>
      )}

      <form
        className="deposit-in pop bg-paper p-5 sm:p-7"
        onSubmit={(e) => {
          e.preventDefault()
          next()
        }}
      >
        <p className="text-micro font-bold uppercase tracking-widest text-ink/70">{t('deposit.progress', { n: step + 1, total: steps.length })}</p>
        <div role="progressbar" aria-label={t('deposit.progress', { n: step + 1, total: steps.length })} aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1} className="mt-2 flex gap-1.5">
          {steps.map((s, i) => (
            <span key={s} className={`h-2.5 flex-1 rounded-full border-2 border-ink ${i <= step ? 'bg-leaf' : 'bg-paper'}`} />
          ))}
        </div>
        <fieldset className="mt-5">
          <legend className="font-display text-2xl font-extrabold leading-tight sm:text-3xl">{t(`deposit.q.${id}`)}</legend>
          <p className="mt-2 text-ink/75">{t(`deposit.q.${id}.help`)}</p>

          {CHOICES[id] && (
            <div className="mt-5 grid gap-3">
              {CHOICES[id].map((c) => (
                <label key={c} className={`pop-sm press flex min-h-12 cursor-pointer items-center gap-3 px-4 py-3 font-bold ${value === c ? 'bg-sunny' : 'bg-paper'}`}>
                  <input type="radio" name={id} value={c} checked={value === c} onChange={() => set(id, c)} className="h-5 w-5 shrink-0 accent-bubblegum" />
                  <span className="min-w-0">{t(`deposit.a.${id}.${c}`)}</span>
                </label>
              ))}
            </div>
          )}

          {id === 'amounts' && (
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <AmountField labelKey="deposit.amounts.deposit" value={answers.deposit} onChange={(v) => set('deposit', v)} />
              <AmountField labelKey="deposit.amounts.rent" value={answers.rent} onChange={(v) => set('rent', v)} />
              {answers.stage !== 'still' && (
                <AmountField labelKey="deposit.amounts.returned" value={answers.returned} onChange={(v) => set('returned', v)} />
              )}
            </div>
          )}

          {id === 'vacated' && (
            <label className="mt-5 block max-w-xs">
              <span className="sr-only">{t('deposit.q.vacated')}</span>
              <input
                type="date"
                value={answers.vacated}
                max={today}
                onChange={(e) => set('vacated', e.target.value)}
                className="pop-sm block min-h-12 w-full bg-cream px-4 text-lg font-medium focus:outline-none"
              />
            </label>
          )}
        </fieldset>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <button
            type="submit"
            disabled={!ready}
            className="pop-sm press flex min-h-12 items-center gap-2 bg-bubblegum px-5 py-3 font-display font-bold disabled:opacity-50 disabled:active:translate-x-0 disabled:active:translate-y-0"
          >
            {step === steps.length - 1 ? t('deposit.see') : t('deposit.next')} <ArrowRight aria-hidden size={18} strokeWidth={2.5} className="rtl:-scale-x-100" />
          </button>
          {step > 0 && (
            <button type="button" onClick={() => go(step - 1)} className="flex min-h-12 items-center gap-1 px-2 font-bold underline decoration-2 underline-offset-4">
              {t('deposit.prev')}
            </button>
          )}
        </div>
      </form>
    </>
  )
}

function Outcome({ result, answers, onRestart, onEdit }) {
  const t = useT()
  const { level, mood, deposit, returned, shortfall, deadline, daysLeft, reasons } = result
  const [shownMood, setShownMood] = useState('searching')

  useLayoutEffect(() => {
    const id = setTimeout(() => setShownMood(mood), prefersReducedMotion() ? 0 : 500)
    return () => clearTimeout(id)
  }, [mood])

  return (
    <>
      {level === 'green' && shownMood === 'happy' && <Confetti />}
      <section className={`deposit-in pop relative p-5 sm:p-8 ${HERO_BG[level]}`}>
        <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-start">
          <Mascot mood={shownMood} className="h-40 w-40 shrink-0 sm:h-48 sm:w-48" title={t('mascot.mood', { label: t(`deposit.level.${level}`) })} />
          <div className="min-w-0">
            <p className="text-sm font-bold uppercase tracking-widest opacity-70">{t('deposit.heading')}</p>
            <h1 className="mt-1 text-3xl font-extrabold leading-tight sm:text-4xl" data-level={level}>{t(`deposit.level.${level}`)}</h1>
            <p className="mt-2 text-ink/80">{t(`deposit.blurb.${level}`)}</p>
            <p className="mt-4 inline-flex max-w-full items-center gap-2 rounded-[1.1rem] border-2 border-ink bg-paper px-3 py-1.5 text-start text-xs font-bold sm:px-4 sm:text-sm">
              <Scale aria-hidden size={16} strokeWidth={2.5} className="shrink-0" />
              {t('deposit.disclaimer')}
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="deposit-numbers" className="deposit-in pop bg-mint/40 p-5 sm:p-7">
        <h2 id="deposit-numbers" className="flex items-center gap-2 text-2xl font-extrabold sm:text-3xl">
          <PiggyBank aria-hidden strokeWidth={2.75} /> {t('deposit.numbers.heading')}
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="pop-sm bg-paper px-3 py-4 text-center">
            <span className="block font-display text-2xl font-extrabold sm:text-3xl" dir="ltr">{deposit != null ? money(t, deposit) : '—'}</span>
            <span className="mt-1 block text-xs font-bold leading-tight text-ink/70 sm:text-sm">{t('deposit.numbers.deposit')}</span>
          </div>
          <div className="pop-sm bg-paper px-3 py-4 text-center">
            <span className="block font-display text-2xl font-extrabold sm:text-3xl" dir="ltr">
              {answers.stage === 'still' ? '—' : returned != null ? money(t, returned) : money(t, 0)}
            </span>
            <span className="mt-1 block text-xs font-bold leading-tight text-ink/70 sm:text-sm">
              {t('deposit.numbers.returned')}
              {shortfall != null && shortfall > 0 && answers.stage !== 'still' ? ` · ${t('deposit.numbers.shortfall', { amount: money(t, shortfall) })}` : ''}
            </span>
          </div>
          {deadline && answers.stage !== 'still' && (
            <div className="pop-sm col-span-2 bg-paper px-3 py-4 text-center">
              <span className="block font-display text-2xl font-extrabold sm:text-3xl">{t.date(deadline)}</span>
              <span className="mt-1 block text-xs font-bold leading-tight text-ink/70 sm:text-sm">
                {t('deposit.numbers.deadline')}
                {daysLeft != null
                  ? daysLeft >= 0
                    ? ` · ${t('deposit.numbers.daysLeft', { n: daysLeft })}`
                    : ` · ${t('deposit.numbers.daysOver', { n: Math.abs(daysLeft) })}`
                  : ''}
              </span>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="deposit-rule" className="deposit-in pop bg-paper p-5 sm:p-7">
        <h2 id="deposit-rule" className="flex items-center gap-2 text-2xl font-extrabold sm:text-3xl">
          <Scale aria-hidden strokeWidth={2.75} /> {t('deposit.rule.heading')}
        </h2>
        <p className="mt-3 font-medium">{t('deposit.rule.main')}</p>
        <p className="mt-2 text-ink/80">{t('deposit.rule.deductions')}</p>
        <ul className="mt-5 space-y-3">
          {reasons.map((r) => (
            <li key={r.key} className={`flex items-start gap-3 rounded-2xl p-3 ${FLAG_STYLES[r.level].soft}`}>
              <FlagDot level={r.level} size="mt-1 h-4 w-4" />
              <p className="min-w-0 flex-1">
                {t(`deposit.reason.${r.key}`, {
                  amount: result.overCap != null ? money(t, result.overCap) : shortfall != null ? money(t, shortfall) : '',
                  deadline: deadline ? t.date(deadline) : '',
                  n: daysLeft != null ? Math.abs(daysLeft) : 0,
                })}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <NextSteps result={result} answers={answers} />

      <div className="deposit-in flex flex-wrap items-center gap-2">
        <button type="button" onClick={onEdit} className="pop-sm press flex min-h-12 items-center gap-2 bg-paper px-4 py-3 font-display font-bold">
          {t('deposit.edit')}
        </button>
        <button type="button" onClick={onRestart} className="flex min-h-12 items-center gap-1 px-2 font-bold underline decoration-2 underline-offset-4">
          {t('deposit.restart')}
        </button>
      </div>
      <p className="deposit-in text-center text-sm text-ink/70">{t('deposit.sources')}</p>
    </>
  )
}

// The demand letter: dates and amounts filled in, blanks for names and address.
export function depositScriptFor(result, answers, t) {
  const vars = {
    deposit: result.deposit != null ? money(t, result.deposit) : t('deposit.script.blank'),
    returned: result.returned != null ? money(t, result.returned) : money(t, 0),
    shortfall: result.shortfall != null && result.shortfall > 0 ? money(t, result.shortfall) : t('deposit.script.blank'),
    vacated: result.vacated ? t.date(result.vacated) : t('deposit.script.blankDate'),
    deadline: result.deadline ? t.date(result.deadline) : t('deposit.script.blankDate'),
  }
  const body =
    answers.stage === 'still'
      ? [t('deposit.script.stillLine', vars), t('deposit.script.stillAsk')]
      : [t('deposit.script.line', vars), t('deposit.script.law'), t('deposit.script.ask', vars)]
  return [t('deposit.script.hello'), '', ...body, '', t('deposit.script.records'), '', t('deposit.script.signoff')].join('\n')
}

function NextSteps({ result, answers }) {
  const t = useT()
  const script = depositScriptFor(result, answers, t)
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
  const evidence = ['lease', 'receipt', 'photos', 'statement', 'messages', 'forwarding']

  return (
    <section aria-labelledby="deposit-next" className="deposit-in pop bg-paper p-5 sm:p-7">
      <h2 id="deposit-next" className="flex items-center gap-2 text-2xl font-extrabold sm:text-3xl">
        <Footprints aria-hidden strokeWidth={2.75} /> {t('deposit.next.heading')}
      </h2>
      <p className="mt-1 text-ink/70">{t('deposit.next.intro')}</p>

      <ol className="mt-5 space-y-5">
        <li className="pop-sm bg-cream p-4">
          <h3 className="flex items-center gap-2 text-xl font-extrabold">
            <span className="font-display text-bubblegum">{t.num(1)}</span> <FileText aria-hidden size={20} strokeWidth={2.5} /> {t('deposit.next.script')}
          </h3>
          <p className="mt-1 text-sm font-bold text-ink/70">{t('deposit.next.scriptNote')}</p>
          <pre className="mt-3 whitespace-pre-wrap rounded-xl border-2 border-dashed border-ink/40 bg-paper p-3 font-sans text-sm leading-relaxed wrap-anywhere" data-testid="deposit-script">{script}</pre>
          <button type="button" onClick={copy} className="pop-sm press mt-3 flex min-h-12 items-center gap-2 bg-sunny px-4 py-2 font-display font-bold">
            {copied ? <Check aria-hidden size={18} strokeWidth={3} /> : <Copy aria-hidden size={18} strokeWidth={2.5} />} {copied ? t('deposit.next.copied') : t('deposit.next.copy')}
          </button>
        </li>

        <li className="pop-sm bg-cream p-4">
          <h3 className="flex items-center gap-2 text-xl font-extrabold">
            <span className="font-display text-bubblegum">{t.num(2)}</span> <FileText aria-hidden size={20} strokeWidth={2.5} /> {t('deposit.next.evidence')}
          </h3>
          <ul className="mt-3 space-y-2">
            {evidence.map((e) => (
              <li key={e} className="flex items-start gap-2">
                <span aria-hidden className="mt-1 h-4 w-4 shrink-0 rounded-md border-2 border-ink bg-paper" />
                <span className="min-w-0">{t(`deposit.evidence.${e}`)}</span>
              </li>
            ))}
          </ul>
        </li>

        <li className="pop-sm bg-cream p-4">
          <h3 className="flex items-center gap-2 text-xl font-extrabold">
            <span className="font-display text-bubblegum">{t.num(3)}</span> <Landmark aria-hidden size={20} strokeWidth={2.5} /> {t('deposit.next.routes')}
          </h3>
          <ul className="mt-3 space-y-3">
            {DEPOSIT_ROUTES.map((r) => (
              <li key={r.id}>
                <a href={r.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 font-bold underline decoration-2 underline-offset-4">
                  {t(`deposit.route.${r.id}`)} <ExternalLink aria-hidden size={14} strokeWidth={2.5} className="shrink-0" />
                </a>
                <p className="text-sm text-ink/75">{t(`deposit.route.${r.id}.note`)}</p>
              </li>
            ))}
          </ul>
        </li>
      </ol>
    </section>
  )
}
