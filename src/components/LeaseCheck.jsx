import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import {
  ClipboardList, FileSearch, FileText, Footprints, Landmark, Phone, ReceiptText,
} from 'lucide-react'
import { FLAG_STYLES, FlagDot, SEVERITY_BG } from './FlagSummary.jsx'
import {
  CheckerTopBar, ChoiceList, EvidenceList, IntroHero, LetterCard, MoneyField,
  NextStep, OfficialRoutes, OutcomeHero, QuestionShell, ReceiptCard, StepNav,
} from './CheckerKit.jsx'
import {
  INVOICE_FIELDS, MAX_PASTE_CHARS, auditInvoice, flagClauses, overallLevel, parseAmount,
} from '../lib/lease.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { GlanceStat, StackBar } from './VisualKit.jsx'
import { useT } from '../i18n/index.jsx'

const STEPS = ['invoice', 'broker', 'paste']
const HIRED = ['landlord', 'me', 'unsure', 'none']
const EMPTY = {
  amounts: Object.fromEntries([...INVOICE_FIELDS, 'quotedTotal'].map((f) => [f, ''])),
  hired: null,
  paste: '',
}

// Official pages only (verified Dec 15, 2026; see src/lib/lease.js).
// Labels and notes are lease.route.<id>.*.
export const LEASE_ROUTES = [
  { id: 'dcwp', href: 'https://www.nyc.gov/site/dca/consumers/file-complaint.page', icon: Landmark },
  { id: 'fare', href: 'https://www.nyc.gov/site/dca/about/FAQ-Broker-Fees.page', icon: Landmark },
  { id: 'ag', href: 'https://ag.ny.gov/resources/individuals/tenants-homeowners/tenants', icon: Landmark },
  { id: 'hcr', href: 'https://hcr.ny.gov/leases', icon: Landmark },
  { id: 'helpline', href: 'tel:311', icon: Phone, external: false },
]

const money = (t, n) => `$${t.num(Math.round(n * 100) / 100)}`
const flagVars = (t, vars) =>
  Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, money(t, v)]))

// "Lease + invoice check": guided invoice sections, who hired the broker,
// then an optional paste of the lease text. Everything is deterministic
// (src/lib/lease.js) and stays in component state on this device: amounts
// and pasted text are never stored, never in the URL, never sent anywhere.
// initial: SSR check.
export default function LeaseCheck({ onClose, initial }) {
  const t = useT()
  const [answers, setAnswers] = useState(initial?.answers || EMPTY)
  const [step, setStep] = useState(initial?.answers ? STEPS.length : 0)
  const done = step >= STEPS.length
  const root = useRef(null)

  const result = useMemo(() => {
    if (!done) return null
    const amounts = Object.fromEntries(
      Object.entries(answers.amounts).map(([f, v]) => [f, v.trim() ? parseAmount(v) : null]),
    )
    const invoice = auditInvoice(amounts, answers.hired)
    const clauses = flagClauses(answers.paste.slice(0, MAX_PASTE_CHARS))
    return { amounts, invoice, clauses, level: overallLevel(invoice, clauses) }
  }, [done, answers])

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.from('.lease-in', { y: 6, opacity: 0, duration: 0.35, ease: 'power3.out', clearProps: 'transform' })
    }, root)
    return () => ctx.revert()
  }, [step])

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
      <CheckerTopBar title={t('lease.heading')} onClose={onClose} />
      {done ? (
        <Outcome result={result} onRestart={restart} onEdit={() => go(0)} />
      ) : (
        <Question step={step} answers={answers} setAnswers={setAnswers} go={go} />
      )}
    </div>
  )
}

function Question({ step, answers, setAnswers, go }) {
  const t = useT()
  const id = STEPS[step]
  const [error, setError] = useState(null)
  const [errorNonce, setErrorNonce] = useState(0)
  useEffect(() => setError(null), [step])
  const fail = (key) => {
    setError(t(key))
    setErrorNonce((n) => n + 1)
  }
  const setAmount = (field, value) =>
    setAnswers((a) => ({ ...a, amounts: { ...a.amounts, [field]: value } }))

  const submit = () => {
    if (id === 'invoice') {
      if (!answers.amounts.rent.trim() || parseAmount(answers.amounts.rent) == null) {
        return fail('lease.error.rent')
      }
      const bad = Object.entries(answers.amounts).some(
        ([, v]) => v.trim() && parseAmount(v) == null,
      )
      if (bad) return fail('lease.error.amounts')
    }
    if (id === 'broker' && answers.hired == null) return fail('checker.error.choose')
    go(step + 1)
  }
  const skipPaste = () => {
    setAnswers((a) => ({ ...a, paste: '' }))
    go(step + 1)
  }

  return (
    <>
      {step === 0 && (
        <div className="lease-in">
          <IntroHero
            icon={FileSearch}
            title={t('lease.heading')}
            intro={t('lease.intro')}
            privacy={t('lease.privacy')}
          />
        </div>
      )}
      <div className="lease-in">
        <QuestionShell
          step={step}
          total={STEPS.length}
          title={t(`lease.step.${id}.title`)}
          help={t(`lease.step.${id}.help`)}
          error={error}
          errorNonce={errorNonce}
          onSubmit={submit}
          nav={
            <StepNav
              onBack={step > 0 ? () => go(step - 1) : null}
              onSkip={id === 'paste' ? skipPaste : null}
              skipLabel={t('lease.paste.skip')}
              nextLabel={step === STEPS.length - 1 ? t('checker.seeResult') : t('checker.next')}
            />
          }
        >
          {(errorId) => (
            <>
              {id === 'invoice' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  {INVOICE_FIELDS.map((f) => (
                    <MoneyField
                      key={f}
                      label={`${t(`lease.field.${f}`)}${f === 'rent' ? '' : ` (${t('checker.fill.optional')})`}`}
                      value={answers.amounts[f]}
                      onChange={(v) => setAmount(f, v)}
                      errorId={errorId}
                      error={error}
                    />
                  ))}
                  <MoneyField
                    label={`${t('lease.field.quotedTotal')} (${t('checker.fill.optional')})`}
                    value={answers.amounts.quotedTotal}
                    onChange={(v) => setAmount('quotedTotal', v)}
                    errorId={errorId}
                    error={error}
                  />
                </div>
              )}
              {id === 'broker' && (
                <ChoiceList
                  name="hired"
                  choices={HIRED}
                  value={answers.hired}
                  onChange={(c) => {
                    setError(null)
                    setAnswers((a) => ({ ...a, hired: c }))
                  }}
                  labelFor={(c) => t(`lease.a.hired.${c}`)}
                  errorId={errorId}
                  error={error}
                />
              )}
              {id === 'paste' && (
                <div className="grid gap-3">
                  <p className="surface-flat flex items-start gap-3 border-sev-amber bg-sev-amber-tint p-3 font-bold">
                    {t('lease.paste.warn')}
                  </p>
                  <label className="block">
                    <span className="text-meta font-bold uppercase tracking-widest text-ink/70">
                      {t('lease.paste.label')}
                    </span>
                    <textarea
                      value={answers.paste}
                      onChange={(e) =>
                        setAnswers((a) => ({ ...a, paste: e.target.value.slice(0, MAX_PASTE_CHARS) }))
                      }
                      placeholder={t('lease.paste.placeholder')}
                      rows={10}
                      dir="auto"
                      className="surface-flat focus-shell mt-1 block min-h-12 w-full bg-canvas p-3 text-body-sm font-semibold placeholder:text-ink/70"
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-body-sm font-bold text-ink/70" aria-live="polite">
                      {t('lease.paste.count', { n: t.num(answers.paste.trim().length) })}
                    </p>
                    {answers.paste && (
                      <button
                        type="button"
                        onClick={() => setAnswers((a) => ({ ...a, paste: '' }))}
                        className="ms-auto flex min-h-12 items-center px-2 font-bold underline decoration-2 underline-offset-4"
                      >
                        {t('lease.paste.clear')}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </QuestionShell>
      </div>
    </>
  )
}

function FlagList({ flags, render }) {
  const t = useT()
  return (
    <ul className="mt-4 grid gap-3">
      {flags.map((f) => (
        <li key={f.id} className={`surface-flat flex items-start gap-3 p-3 ${FLAG_STYLES[f.level].soft}`}>
          <FlagDot level={f.level} size="mt-1 h-4 w-4" />
          <div className="min-w-0 flex-1">
            <span className="sr-only">{t(`level.${f.level}`)}: </span>
            {render(f)}
          </div>
        </li>
      ))}
    </ul>
  )
}

// Which letter question an invoice flag maps to (one question per theme,
// not one per flag, so the draft stays sendable).
const LETTER_GROUP = {
  depositOver: 'deposit', advanceOver: 'deposit', applicationOver: 'application',
  brokerLandlord: 'broker', brokerUnsure: 'broker',
  amenityAsk: 'fees', guarantorAsk: 'fees', otherAsk: 'fees', mathOff: 'math',
}

export function leaseLetterFor(t, invoice, clauses) {
  const groups = [...new Set(
    invoice.flags.filter((f) => LETTER_GROUP[f.id]).map((f) => LETTER_GROUP[f.id]),
  )]
  const questions = [
    ...groups.map((g) => t(`lease.letter.q.${g}`)),
    ...clauses.flags
      .filter((f) => f.level !== 'green')
      .map((f) => t(`lease.clause.${f.id}.ask`)),
    t('lease.letter.q.disclosure'),
    t('lease.letter.q.copy'),
    t('lease.letter.q.total'),
  ]
  return [
    t('lease.letter.hello'),
    '',
    t('lease.letter.intro'),
    '',
    ...questions.map((q, i) => `${t.num(i + 1)}. ${q}`),
    '',
    t('lease.letter.signoff'),
  ].join('\n')
}

function Outcome({ result, onRestart, onEdit }) {
  const t = useT()
  const { invoice, clauses, level } = result
  const mood = level === 'green' ? 'happy' : level === 'yellow' ? 'mixed' : 'worried'
  const reds = invoice.flags.filter((f) => f.level === 'red').length
    + clauses.flags.filter((f) => f.level === 'red').length
  const yellows = invoice.flags.filter((f) => f.level === 'yellow').length
    + clauses.flags.filter((f) => f.level === 'yellow').length


  const checklist = [
    ...invoice.flags
      .filter((f) => f.level !== 'green')
      .map((f) => t(`lease.flag.${f.id}`, flagVars(t, f.vars))),
    ...clauses.flags
      .filter((f) => f.level !== 'green')
      .map((f) => `${t(`lease.clause.${f.id}.title`)}: ${t(`lease.clause.${f.id}.ask`)}`),
    t('lease.check.disclosure'),
    t('lease.check.copy'),
    t('lease.check.receipts'),
  ]

  return (
    <>
      <div className="lease-in">
        <OutcomeHero
          bg={SEVERITY_BG[level]}
          level={level}
          eyebrow={t('lease.heading')}
          title={t(`lease.outcome.${level}`)}
          blurb={t(`lease.blurb.${level}`, {
            reds: t.num(reds),
            yellows: t.num(yellows),
            sum: money(t, invoice.sum),
          })}
          bigValue={money(t, invoice.sum)}
          bigLabel={t('lease.invoice.sum')}
          disclaimer={t('lease.disclaimer')}
          visual={
            <>
              <div className="flex flex-wrap gap-x-8 gap-y-3">
                <GlanceStat value={t.num(reds)} label={t('lease.summary.reds')} />
                <GlanceStat value={t.num(yellows)} label={t('lease.summary.yellows')} />
              </div>
              {(reds > 0 || yellows > 0) && (
                <StackBar
                  className="mt-3"
                  segments={[
                    { value: reds, label: t('lease.summary.reds'), display: t.num(reds), tone: 'sevRed', pattern: 'solid' },
                    { value: yellows, label: t('lease.summary.yellows'), display: t.num(yellows), tone: 'sevAmber', pattern: 'hatch' },
                  ]}
                />
              )}
            </>
          }
        />
      </div>

      <div className="lease-in">
        <OfficialRoutes
          heading={t('checker.official')}
          routes={LEASE_ROUTES.map((r) => ({
            ...r,
            label: t(`lease.route.${r.id}`),
            note: t(`lease.route.${r.id}.note`),
          }))}
        />
      </div>

      <div className="lease-in">
        <ReceiptCard
          tool={t('lease.heading')}
          filename="lease-invoice-result.txt"
          lines={[
            { label: t('lease.receipt.result'), value: t(`lease.outcome.${level}`) },
            { label: t('lease.invoice.sum'), value: money(t, invoice.sum) },
            { label: t('lease.receipt.flags'), value: t('lease.receipt.flagCount', { reds: t.num(reds), yellows: t.num(yellows) }) },
            { label: t('checker.receipt.nextRoute'), value: t('lease.route.dcwp') },
            t('lease.disclaimer'),
          ]}
        />
      </div>

      <section aria-labelledby="lease-invoice" className="lease-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="lease-invoice" className="flex items-center gap-2 text-h2 font-extrabold">
          <ReceiptText aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('lease.invoice.heading')}
        </h2>
        <p className="mt-2 text-ink/80">{t('lease.invoice.intro', { sum: money(t, invoice.sum) })}</p>
        {invoice.flags.length > 0 ? (
          <FlagList flags={invoice.flags} render={(f) => <p>{t(`lease.flag.${f.id}`, flagVars(t, f.vars))}</p>} />
        ) : (
          <p className="mt-4 font-semibold">{t('lease.invoice.none')}</p>
        )}
      </section>

      <section aria-labelledby="lease-clauses" className="lease-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="lease-clauses" className="flex items-center gap-2 text-h2 font-extrabold">
          <FileSearch aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('lease.clause.heading')}
        </h2>
        <p className="mt-2 text-ink/80">{t('lease.clause.intro')}</p>
        {clauses.chars === 0 ? (
          <p className="mt-4 font-semibold">{t('lease.clause.skipped')}</p>
        ) : clauses.flags.length === 0 ? (
          <p className="mt-4 font-semibold">
            {clauses.longEnough ? t('lease.clause.none') : t('lease.clause.tooShort')}
          </p>
        ) : (
          <>
            {!clauses.longEnough && <p className="mt-3 font-semibold">{t('lease.clause.tooShort')}</p>}
            <FlagList
              flags={clauses.flags}
              render={(f) => (
                <>
                  <p className="font-display font-extrabold">
                    {t(`lease.clause.${f.id}.title`)}
                    {!f.found && <span className="ms-2 text-body-sm font-bold">{t('lease.clause.notSpotted')}</span>}
                  </p>
                  <p className="mt-1">{t(`lease.clause.${f.id}.body`)}</p>
                  {f.snippet && (
                    <blockquote className="mt-2 rounded-2xl border-2 border-dashed border-ink/40 bg-paper p-3 text-body-sm wrap-anywhere">
                      <span className="mb-1 block text-meta font-bold uppercase tracking-widest text-ink/70">
                        {t('lease.clause.snippet')}
                      </span>
                      <span dir="auto">{f.snippet}</span>
                    </blockquote>
                  )}
                  <p className="mt-2 font-bold">
                    {t('lease.clause.ask')}: {t(`lease.clause.${f.id}.ask`)}
                  </p>
                </>
              )}
            />
          </>
        )}
      </section>

      <section aria-labelledby="lease-next" className="lease-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="lease-next" className="flex items-center gap-2 text-h2 font-extrabold">
          <Footprints aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('lease.next.heading')}
        </h2>
        <ol className="mt-5 grid gap-4">
          <NextStep n={1} icon={ClipboardList} title={t('lease.check.heading')}>
            <EvidenceList items={checklist} />
          </NextStep>
          <NextStep n={2} icon={FileText} title={t('lease.next.letter')}>
            <LetterCard
              title={t('lease.next.letter')}
              note={t('lease.next.letterNote')}
              text={leaseLetterFor(t, invoice, clauses)}
              filename="lease-questions.txt"
              testId="lease-script"
              fields={['recipient', 'name', 'address', 'date']}
              copyLabel={t('lease.next.copy')}
            />
          </NextStep>
        </ol>
      </section>

      <div className="lease-in flex flex-wrap items-center gap-2">
        <button type="button" onClick={onEdit} className="btn-secondary press">
          {t('lease.edit')}
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="flex min-h-12 items-center px-2 font-bold underline decoration-2 underline-offset-4"
        >
          {t('lease.restart')}
        </button>
      </div>
      <p className="lease-in text-center text-body-sm text-ink/70">{t('lease.sources')}</p>
    </>
  )
}
