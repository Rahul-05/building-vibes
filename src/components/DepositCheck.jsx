import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { FileText, Footprints, Landmark, PiggyBank, Scale } from 'lucide-react'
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
import { StackBar, Timeline } from './VisualKit.jsx'
import { assessDeposit, parseAmount, parseDate } from '../lib/deposit.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'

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

// A returned amount may be zero, which parseAmount rejects as "no amount".
const isZeroAmount = (raw) => /^\$?0+(\.0+)?$/.test(String(raw || '').trim().replace(/,/g, ''))

// "Where is my deposit?": one question per screen, the 14-day rule lined up
// against the renter's dates and amounts, dollars first, plus a demand letter.
// Rule based (src/lib/deposit.js); answers stay in state, never stored or in a URL.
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
      gsap.from('.deposit-in', { y: 6, opacity: 0, duration: 0.35, ease: 'power3.out', clearProps: 'transform' })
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
      <CheckerTopBar title={t('deposit.heading')} onClose={onClose} />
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
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

  const submit = () => {
    if (id === 'amounts') {
      const returnedOk =
        answers.stage === 'still' || parseAmount(answers.returned) != null || isZeroAmount(answers.returned)
      const rentOk = !answers.rent.trim() || parseAmount(answers.rent) != null
      if (parseAmount(answers.deposit) == null || !returnedOk || !rentOk)
        return fail('checker.error.depositAmounts')
      return go(step + 1)
    }
    if (id === 'vacated') {
      if (!parseDate(answers.vacated)) return fail('checker.error.date')
      if (answers.vacated > today) return fail('checker.error.dateFuture')
      return go(step + 1)
    }
    if (value == null) return fail('checker.error.choose')
    go(step + 1)
  }

  return (
    <>
      {step === 0 && (
        <div className="deposit-in">
          <IntroHero
            title={t('deposit.heading')}
            intro={t('deposit.intro')}
            privacy={t('deposit.privacy')}
            visual={
              <Timeline
                events={[
                  { date: `${t('deposit.timeline.movedOut')}`, label: t('deposit.timeline.movedOut') },
                  { date: t.num(14), label: t('deposit.timeline.deadline'), tone: 'sevAmber' },
                ]}
              />
            }
          />
        </div>
      )}
      <div className="deposit-in">
        <QuestionShell
          step={step}
          total={steps.length}
          title={t(`deposit.q.${id}`)}
          help={t(`deposit.q.${id}.help`)}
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
                  labelFor={(c) => t(`deposit.a.${id}.${c}`)}
                  errorId={errorId}
                  error={error}
                />
              )}

              {id === 'amounts' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <MoneyField
                    label={t('deposit.amounts.deposit')}
                    value={answers.deposit}
                    onChange={(v) => pick('deposit', v)}
                    errorId={errorId}
                    error={error}
                  />
                  <MoneyField
                    label={t('deposit.amounts.rent')}
                    value={answers.rent}
                    onChange={(v) => pick('rent', v)}
                    errorId={errorId}
                    error={error}
                  />
                  {answers.stage !== 'still' && (
                    <MoneyField
                      label={t('deposit.amounts.returned')}
                      value={answers.returned}
                      onChange={(v) => pick('returned', v)}
                      errorId={errorId}
                      error={error}
                    />
                  )}
                </div>
              )}

              {id === 'vacated' && (
                <label className="block max-w-xs">
                  <span className="text-meta font-bold uppercase tracking-widest text-ink/70">
                    {t('deposit.q.vacated')}
                  </span>
                  <input
                    type="date"
                    value={answers.vacated}
                    max={today}
                    onChange={(e) => pick('vacated', e.target.value)}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? errorId : undefined}
                    className="surface-flat focus-shell mt-1 block min-h-12 w-full bg-canvas px-4 text-body font-semibold"
                  />
                </label>
              )}
            </>
          )}
        </QuestionShell>
      </div>
    </>
  )
}

function Outcome({ result, answers, onRestart, onEdit }) {
  const t = useT()
  const { level, mood, deposit, returned, shortfall, deadline, daysLeft, reasons } = result


  const bigValue =
    shortfall != null && shortfall > 0 && answers.stage !== 'still'
      ? money(t, shortfall)
      : deposit != null
        ? money(t, deposit)
        : null
  const bigLabel =
    shortfall != null && shortfall > 0 && answers.stage !== 'still'
      ? t('deposit.numbers.shortfall', { amount: money(t, shortfall) }).replace(money(t, shortfall), '').trim() ||
        t('deposit.numbers.deposit')
      : t('deposit.numbers.deposit')

  return (
    <>
      <div className="deposit-in">
        <OutcomeHero
          bg={SEVERITY_BG[level]}
          level={level}
          eyebrow={t('deposit.heading')}
          title={t(`deposit.level.${level}`)}
          blurb={t(`deposit.blurb.${level}`)}
          bigValue={bigValue}
          bigLabel={bigLabel}
          disclaimer={t('deposit.disclaimer')}
          visual={
            answers.stage === 'still' ? (
              <p className="font-semibold">{t('deposit.timeline.still')}</p>
            ) : deadline ? (
              <>
                <Timeline
                  events={[
                    ...(result.vacated ? [{ iso: result.vacated, date: t.date(result.vacated), label: t('deposit.timeline.movedOut') }] : []),
                    {
                      iso: deadline,
                      date: t.date(deadline),
                      label: t('deposit.timeline.deadline'),
                      detail:
                        daysLeft != null
                          ? daysLeft >= 0
                            ? t('deposit.numbers.daysLeft', { n: daysLeft })
                            : t('deposit.numbers.daysOver', { n: Math.abs(daysLeft) })
                          : undefined,
                      tone: daysLeft != null && daysLeft < 0 ? 'sevRed' : 'ink',
                    },
                    { iso: new Date().toISOString().slice(0, 10), date: t.date(new Date().toISOString().slice(0, 10)), label: t('deposit.timeline.today'), today: true },
                  ].sort((a, b) => a.iso.localeCompare(b.iso))}
                />
                {deposit != null && deposit > 0 && (
                  <StackBar
                    className="mt-4"
                    segments={[
                      { value: Math.min(returned ?? 0, deposit), label: t('deposit.amounts.returnedLabel'), display: money(t, returned ?? 0), tone: 'ink', pattern: 'solid' },
                      { value: Math.max(0, shortfall ?? 0), label: t('deposit.amounts.keptLabel'), display: money(t, Math.max(0, shortfall ?? 0)), tone: 'sevAmber', pattern: 'hatch' },
                    ]}
                  />
                )}
              </>
            ) : null
          }
        />
      </div>

      <div className="deposit-in">
        <OfficialRoutes
          heading={t('checker.official')}
          routes={DEPOSIT_ROUTES.map((r) => ({
            ...r,
            icon: Landmark,
            label: t(`deposit.route.${r.id}`),
            note: t(`deposit.route.${r.id}.note`),
          }))}
        />
      </div>

      <div className="deposit-in">
        <ReceiptCard
          tool={t('deposit.heading')}
          filename="deposit-result.txt"
          lines={[
            { label: t('checker.receipt.result'), value: t(`deposit.level.${level}`) },
            ...(deposit != null ? [{ label: t('deposit.numbers.deposit'), value: money(t, deposit) }] : []),
            ...(shortfall != null && answers.stage !== 'still'
              ? [{ label: t('deposit.numbers.returned'), value: money(t, returned ?? 0) }]
              : []),
            ...(deadline && answers.stage !== 'still'
              ? [{ label: t('deposit.numbers.deadline'), value: t.date(deadline) }]
              : []),
            { label: t('checker.receipt.nextRoute'), value: t('deposit.route.ag') },
            t('deposit.disclaimer'),
          ]}
        />
      </div>

      <section aria-labelledby="deposit-numbers" className="deposit-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="deposit-numbers" className="flex items-center gap-2 text-h2 font-extrabold">
          <PiggyBank aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('deposit.numbers.heading')}
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <StatTile value={deposit != null ? money(t, deposit) : '—'} label={t('deposit.numbers.deposit')} />
          <StatTile
            value={answers.stage === 'still' ? '—' : returned != null ? money(t, returned) : money(t, 0)}
            label={`${t('deposit.numbers.returned')}${
              shortfall != null && shortfall > 0 && answers.stage !== 'still'
                ? ` · ${t('deposit.numbers.shortfall', { amount: money(t, shortfall) })}`
                : ''
            }`}
          />
          {deadline && answers.stage !== 'still' && (
            <StatTile
              wide
              value={t.date(deadline)}
              label={`${t('deposit.numbers.deadline')}${
                daysLeft != null
                  ? daysLeft >= 0
                    ? ` · ${t('deposit.numbers.daysLeft', { n: daysLeft })}`
                    : ` · ${t('deposit.numbers.daysOver', { n: Math.abs(daysLeft) })}`
                  : ''
              }`}
            />
          )}
        </div>
      </section>

      <section aria-labelledby="deposit-rule" className="deposit-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="deposit-rule" className="flex items-center gap-2 text-h2 font-extrabold">
          <Scale aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('deposit.rule.heading')}
        </h2>
        <p className="mt-3 font-semibold">{t('deposit.rule.main')}</p>
        <p className="mt-2 text-ink/80">{t('deposit.rule.deductions')}</p>
        <ul className="mt-5 grid gap-3">
          {reasons.map((r) => (
            <li key={r.key} className={`surface-flat flex items-start gap-3 p-3 ${FLAG_STYLES[r.level].soft}`}>
              <FlagDot level={r.level} size="mt-1 h-4 w-4" />
              <p className="min-w-0 flex-1">
                <span className="sr-only">{t(`level.${r.level}`)}: </span>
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
        <button type="button" onClick={onEdit} className="btn-secondary press">
          {t('deposit.edit')}
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="flex min-h-12 items-center px-2 font-bold underline decoration-2 underline-offset-4"
        >
          {t('deposit.restart')}
        </button>
      </div>
      <p className="deposit-in text-center text-body-sm text-ink/70">{t('deposit.sources')}</p>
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
  const evidence = ['lease', 'receipt', 'photos', 'statement', 'messages', 'forwarding']

  return (
    <section aria-labelledby="deposit-next" className="deposit-in surface-card bg-paper p-5 sm:p-6">
      <h2 id="deposit-next" className="flex items-center gap-2 text-h2 font-extrabold">
        <Footprints aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('deposit.next.heading')}
      </h2>
      <p className="mt-1 text-ink/80">{t('deposit.next.intro')}</p>

      <ol className="mt-5 grid gap-4">
        <NextStep n={1} icon={FileText} title={t('deposit.next.script')}>
          <LetterCard
            title={t('deposit.next.script')}
            note={t('deposit.next.scriptNote')}
            text={depositScriptFor(result, answers, t)}
            filename="deposit-letter.txt"
            testId="deposit-script"
            fields={['recipient', 'name', 'address', 'date']}
            copyLabel={t('deposit.next.copy')}
          />
        </NextStep>

        <NextStep n={2} icon={FileText} title={t('deposit.next.evidence')}>
          <EvidenceList items={evidence.map((e) => t(`deposit.evidence.${e}`))} />
        </NextStep>
      </ol>
    </section>
  )
}
