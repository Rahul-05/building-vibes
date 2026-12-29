import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { CalendarClock, FileText, Footprints, History, Landmark, Scale } from 'lucide-react'
import { FLAG_STYLES, FlagDot, SEVERITY_BG } from './FlagSummary.jsx'
import {
  CheckerTopBar,
  ChoiceList,
  EvidenceList,
  IntroHero,
  LetterCard,
  MoneyField,
  NextStep,
  OfficialRoutes,
  OutcomeHero,
  QuestionShell,
  ReceiptCard,
  StatTile,
  StepNav,
} from './CheckerKit.jsx'
import { ScaleMarker } from './VisualKit.jsx'
import { assessRenewal, parseAmount } from '../lib/renewal.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'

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

// "Is this renewal increase allowed?": one question per screen, then the increase
// lined up against RGB Order #58 (0% stabilized) or the Good Cause local rent
// standard (8.38%), dollars first. Rule based (src/lib/renewal.js); answers stay
// in state, never stored or in a URL.
// initial: { answers } opens straight on the result (used by the SSR check).
export default function RenewalCheck({ onClose, onHistory, initial }) {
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
      gsap.from('.renewal-in', { y: 6, opacity: 0, duration: 0.35, ease: 'power3.out', clearProps: 'transform' })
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
      <CheckerTopBar title={t('renewal.heading')} onClose={onClose} />
      {done ? (
        <Outcome result={result} answers={answers} onRestart={restart} onEdit={() => go(0)} onHistory={onHistory} />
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
  const [error, setError] = useState(null)
  const [errorNonce, setErrorNonce] = useState(0)
  useEffect(() => setError(null), [step])
  const fail = (key) => {
    setError(t(key))
    setErrorNonce((n) => n + 1)
  }
  const pick = (key, v) => {
    setError(null)
    set(key, v)
  }

  const submit = () => {
    if (id === 'amounts') {
      if (parseAmount(answers.current) == null || parseAmount(answers.next) == null)
        return fail('checker.error.amounts')
      return go(step + 1)
    }
    if (value == null) return fail('checker.error.choose')
    go(step + 1)
  }

  return (
    <>
      {step === 0 && (
        <div className="renewal-in">
          <IntroHero
            title={t('renewal.heading')}
            intro={t('renewal.intro')}
            privacy={t('renewal.privacy')}
            visual={
              <ScaleMarker
                value={0}
                min={0}
                max={10}
                ticks={[
                  { value: 0, label: t('renewal.gauge.stabilized') },
                  { value: 8.38, label: t('renewal.gauge.market') },
                ]}
              />
            }
          />
        </div>
      )}
      <div className="renewal-in">
        <QuestionShell
          step={step}
          total={steps.length}
          title={t(`renewal.q.${id}`)}
          help={t(`renewal.q.${id}.help`)}
          error={error}
          errorNonce={errorNonce}
          onSubmit={submit}
          nav={
            <StepNav
              onBack={step > 0 ? () => go(step - 1) : null}
              nextLabel={step === steps.length - 1 ? t('checker.seeResult') : t('checker.next')}
            />
          }
        >
          {(errorId) => (
            <>
              {CHOICES[id] && (
                <ChoiceList
                  name={id}
                  choices={CHOICES[id]}
                  value={value}
                  onChange={(c) => pick(id, c)}
                  labelFor={(c) => t(`renewal.a.${id}.${c}`)}
                  errorId={errorId}
                  error={error}
                />
              )}

              {id === 'amounts' && (
                <div className="grid gap-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    {['current', 'next'].map((key) => (
                      <MoneyField
                        key={key}
                        label={t(`renewal.amounts.${key}`)}
                        value={answers[key]}
                        onChange={(v) => pick(key, v)}
                        errorId={errorId}
                        error={error}
                      />
                    ))}
                  </div>
                  <fieldset>
                    <legend className="text-meta font-bold uppercase tracking-widest text-ink/70">
                      {t('renewal.amounts.bedrooms')}
                    </legend>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {BEDROOMS.map((b) => (
                        <label
                          key={b}
                          className={`surface-flat focus-shell press flex min-h-12 cursor-pointer items-center gap-2 px-3 py-2 font-bold ${
                            answers.bedrooms === b ? 'selected-choice' : 'bg-paper'
                          }`}
                        >
                          <input
                            type="radio"
                            name="bedrooms"
                            value={b}
                            checked={answers.bedrooms === b}
                            onChange={() => pick('bedrooms', b)}
                            className="h-5 w-5 shrink-0 accent-ink"
                          />
                          {t(`renewal.a.bedrooms.${b}`)}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </div>
              )}
            </>
          )}
        </QuestionShell>
      </div>
    </>
  )
}

function Outcome({ result, answers, onRestart, onEdit, onHistory }) {
  const t = useT()
  const { level, mood, current, next, diff, pct, capRent, excess, reasons } = result


  const bigValue =
    excess != null && excess > 0
      ? money(t, excess)
      : diff != null
        ? `${diff > 0 ? '+' : ''}${money(t, diff)}`
        : null
  const bigLabel =
    excess != null && excess > 0
      ? t('renewal.numbers.excess', { amount: money(t, excess) }).replace(money(t, excess), '').trim() ||
        t('renewal.numbers.increase')
      : `${t('renewal.numbers.increase')}${pct != null ? ` · ${pctText(t, pct)}` : ''}`

  return (
    <>
      <div className="renewal-in">
        <OutcomeHero
          bg={SEVERITY_BG[level]}
          level={level}
          eyebrow={t('renewal.heading')}
          title={t(`renewal.level.${level}`)}
          blurb={t(`renewal.blurb.${level}`)}
          bigValue={bigValue}
          bigLabel={bigLabel}
          disclaimer={t('renewal.disclaimer')}
          visual={
            pct != null ? (
              <>
                <p className="text-meta font-bold uppercase tracking-widest text-ink/70">{t('renewal.gauge.yours')}</p>
                <ScaleMarker
                  value={pct}
                  min={0}
                  max={10}
                  valueLabel={pctText(t, pct)}
                  tone={pct > 8.38 ? 'sevAmber' : 'ink'}
                  ticks={[
                    { value: 0, label: t('renewal.gauge.stabilized') },
                    { value: 8.38, label: t('renewal.gauge.market') },
                  ]}
                />
              </>
            ) : null
          }
        />
      </div>

      <div className="renewal-in">
        <OfficialRoutes
          heading={t('checker.official')}
          routes={RENEWAL_ROUTES.map((r) => ({
            ...r,
            icon: Landmark,
            label: t(`renewal.route.${r.id}`),
            note: t(`renewal.route.${r.id}.note`),
          }))}
        />
      </div>

      <div className="renewal-in">
        <ReceiptCard
          tool={t('renewal.heading')}
          filename="renewal-result.txt"
          lines={[
            { label: t('checker.receipt.result'), value: t(`renewal.level.${level}`) },
            ...(diff != null
              ? [{ label: t('renewal.numbers.increase'), value: `${diff > 0 ? '+' : ''}${money(t, diff)}${pct != null ? ` (${pctText(t, pct)})` : ''}` }]
              : []),
            ...(capRent != null
              ? [{ label: answers.status === 'stabilized' ? t('renewal.numbers.capStabilized') : t('renewal.numbers.capMarket'), value: money(t, capRent) }]
              : []),
            { label: t('checker.receipt.nextRoute'), value: t('renewal.route.rgb') },
            t('renewal.disclaimer'),
          ]}
        />
      </div>

      <section aria-labelledby="renewal-numbers" className="renewal-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="renewal-numbers" className="flex items-center gap-2 text-h2 font-extrabold">
          <CalendarClock aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('renewal.numbers.heading')}
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <StatTile
            value={`${current != null ? money(t, current) : '—'} → ${next != null ? money(t, next) : '—'}`}
            label={t('renewal.numbers.rents')}
          />
          <StatTile
            value={diff != null ? `${diff > 0 ? '+' : ''}${money(t, diff)}${pct != null ? ` (${pctText(t, pct)})` : ''}` : '—'}
            label={`${t('renewal.numbers.increase')}${diff != null && diff > 0 ? ` · ${t('renewal.numbers.yearly', { amount: money(t, diff * 12) })}` : ''}`}
          />
          {capRent != null && (
            <StatTile
              wide
              value={money(t, capRent)}
              label={`${
                answers.status === 'stabilized' ? t('renewal.numbers.capStabilized') : t('renewal.numbers.capMarket')
              }${excess != null && excess > 0 ? ` · ${t('renewal.numbers.excess', { amount: money(t, excess) })}` : ''}`}
            />
          )}
        </div>
      </section>

      <section aria-labelledby="renewal-rule" className="renewal-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="renewal-rule" className="flex items-center gap-2 text-h2 font-extrabold">
          <Scale aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('renewal.rule.heading')}
        </h2>
        <p className="mt-3 font-semibold">{t('renewal.rule.stabilized')}</p>
        <p className="mt-2 text-ink/80">{t('renewal.rule.market')}</p>
        <ul className="mt-5 grid gap-3">
          {reasons.map((r) => (
            <li key={r.key} className={`surface-flat flex items-start gap-3 p-3 ${FLAG_STYLES[r.level].soft}`}>
              <FlagDot level={r.level} size="mt-1 h-4 w-4" />
              <p className="min-w-0 flex-1">
                <span className="sr-only">{t(`level.${r.level}`)}: </span>
                {t(`renewal.reason.${r.key}`, { threshold: result.threshold != null ? money(t, result.threshold) : '' })}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <NextSteps result={result} answers={answers} />

      <div className="renewal-in flex flex-wrap items-center gap-2">
        {onHistory ? (
          <button type="button" onClick={onHistory} className="btn-primary press">
            <History aria-hidden size={18} strokeWidth={2.5} className="shrink-0" />
            {t('history.entry.title')}
          </button>
        ) : (
          <a href="?tool=history" className="btn-primary press inline-flex">
            <History aria-hidden size={18} strokeWidth={2.5} className="shrink-0" />
            {t('history.entry.title')}
          </a>
        )}
        <button type="button" onClick={onEdit} className="btn-secondary press">
          {t('renewal.edit')}
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="flex min-h-12 items-center px-2 font-bold underline decoration-2 underline-offset-4"
        >
          {t('renewal.restart')}
        </button>
      </div>
      <p className="renewal-in text-center text-body-sm text-ink/70">{t('renewal.sources')}</p>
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
  const evidence = ['lease', 'offer', 'notice', 'history', 'messages', 'notes']

  return (
    <section aria-labelledby="renewal-next" className="renewal-in surface-card bg-paper p-5 sm:p-6">
      <h2 id="renewal-next" className="flex items-center gap-2 text-h2 font-extrabold">
        <Footprints aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('renewal.next.heading')}
      </h2>
      <p className="mt-1 text-ink/80">{t('renewal.next.intro')}</p>

      <ol className="mt-5 grid gap-4">
        <NextStep n={1} icon={FileText} title={t('renewal.next.script')}>
          <LetterCard
            title={t('renewal.next.script')}
            note={t('renewal.next.scriptNote')}
            text={renewalScriptFor(result, answers, t)}
            filename="renewal-letter.txt"
            testId="renewal-script"
            fields={['recipient', 'name', 'address', 'date']}
            copyLabel={t('renewal.next.copy')}
          />
        </NextStep>

        <NextStep n={2} icon={FileText} title={t('renewal.next.evidence')}>
          <EvidenceList items={evidence.map((e) => t(`renewal.evidence.${e}`))} />
        </NextStep>
      </ol>
    </section>
  )
}
