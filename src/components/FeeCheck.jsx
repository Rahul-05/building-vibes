import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { Building2, FileText, Footprints, KeyRound, Landmark, Plus, ReceiptText, Scale, Trash2, User } from 'lucide-react'
import { FLAG_STYLES, FlagDot, SEVERITY_BG } from './FlagSummary.jsx'
import {
  CheckerDetail,
  CheckerTopBar,
  ChoiceList,
  DisclaimerChip,
  EvidenceList,
  IntroHero,
  LetterCard,
  MoneyField,
  NextStep,
  OfficialRoutes,
  OutcomeHero,
  QuestionShell,
  ReceiptCard,
  StepNav,
} from './CheckerKit.jsx'
import { FlowDiagram } from './VisualKit.jsx'
import { FeeChargesPicture } from './CheckerPictures.jsx'
import { assessFee, parseAmount } from '../lib/fare.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'

const STATUS_LEVEL = { banned: 'red', unclear: 'yellow', consistent: 'green' }
const STEPS = ['signed', 'hired', 'extra', 'paid', 'paper', 'rent']
const CHOICES = {
  signed: ['after', 'notYet', 'before', 'unsure'],
  hired: ['me', 'landlord', 'unsure'],
  extra: ['yes', 'no'],
  paid: ['paid', 'asked', 'unsure'],
  paper: ['yes', 'no', 'unsure'],
}
const EMPTY = { signed: null, hired: null, extra: null, charges: [{ label: '', amount: '' }], paid: null, paper: null, rent: '' }

// Official pages only (checked Oct 21, 2026; DCWP complaint route rechecked Dec 15, 2026:
// file online with evidence uploads, no account needed, or call 311 and say broker fees;
// DOS link rechecked Nov 25, 2026 after the
// old /file-complaint-against-licensee URL went 404: the live complaint form is the
// Preliminary Statement of Complaint, DOS-1507-f). The label and blurb for each are fare.route.<id>.*.
export const ROUTES = [
  { id: 'dcwp', href: 'https://www.nyc.gov/site/dca/consumers/file-complaint.page' },
  { id: 'dos', href: 'https://dos.ny.gov/preliminary-statement-complaint-1' },
  { id: 'court', href: 'https://www.nycourts.gov/courts/nyc/smallclaims/index.shtml' },
]

const money = (t, n) => `$${t.num(Math.round(n * 100) / 100)}`

// "Check a broker fee": one question per screen, then the pattern that applies,
// the dollars first, the official next route, and the letter. Rule based
// (src/lib/fare.js); answers stay in this component's state, never stored or in a URL.
// initial: { answers } opens straight on the result (used by the SSR check).
export default function FeeCheck({ onClose, initial }) {
  const t = useT()
  const [answers, setAnswers] = useState(initial?.answers || EMPTY)
  const [step, setStep] = useState(initial?.answers ? STEPS.length : 0)
  const done = step >= STEPS.length
  const result = useMemo(() => (done ? assessFee(answers) : null), [done, answers])
  const root = useRef(null)

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.from('.fee-in', { y: 6, opacity: 0, duration: 0.35, ease: 'power3.out', clearProps: 'transform' })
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
      <CheckerTopBar title={t('fare.heading')} onClose={onClose} />
      {done ? (
        <Outcome result={result} onRestart={restart} onEdit={() => go(0)} />
      ) : (
        <Question step={step} answers={answers} set={set} go={go} />
      )}
    </div>
  )
}

// Who hired the broker decides who pays — drawn, not just said.
function WhoPays({ hired }) {
  const t = useT()
  const payer = hired === 'me' ? 'you' : hired === 'landlord' ? 'landlord' : null
  return (
    <FlowDiagram
      nodes={[
        { icon: Building2, label: t('fare.flow.landlord'), active: payer === 'landlord', activeLabel: t('fare.flow.pays') },
        { icon: KeyRound, label: t('fare.flow.broker'), arrowLabel: t('fare.flow.hires') },
        { icon: User, label: t('fare.flow.you'), arrowLabel: t('fare.flow.shows'), active: payer === 'you', activeLabel: t('fare.flow.pays') },
      ]}
    />
  )
}

function Question({ step, answers, set, go }) {
  const t = useT()
  const id = STEPS[step]
  const value = answers[id]
  const charges = answers.charges
  const [error, setError] = useState(null)
  const [errorNonce, setErrorNonce] = useState(0)
  useEffect(() => setError(null), [step])
  const fail = (key) => {
    setError(t(key))
    setErrorNonce((n) => n + 1)
  }
  const clearError = () => setError(null)
  const pick = (key, v) => {
    clearError()
    set(key, v)
  }
  const setCharge = (i, key, v) => {
    clearError()
    set('charges', charges.map((c, j) => (j === i ? { ...c, [key]: v } : c)))
  }

  // Next is never silently disabled: an invalid tap gets a plain-language error.
  const submit = () => {
    if (id === 'rent') {
      if (answers.rent.trim() && parseAmount(answers.rent) == null) return fail('checker.error.rentOptional')
      return go(step + 1)
    }
    if (id === 'extra') {
      if (value == null) return fail('checker.error.choose')
      if (value === 'yes' && !charges.some((c) => c.label.trim() && parseAmount(c.amount)))
        return fail('checker.error.charge')
      return go(step + 1)
    }
    if (value == null) return fail('checker.error.choose')
    go(step + 1)
  }

  return (
    <>
      {step === 0 && (
        <div className="fee-in">
          <IntroHero icon={ReceiptText} title={t('fare.heading')} intro={t('fare.intro')} privacy={t('fare.privacy')} visual={<WhoPays />} />
        </div>
      )}
      <div className="fee-in">
        <QuestionShell
          step={step}
          total={STEPS.length}
          title={t(`fare.q.${id}`)}
          help={t(`fare.q.${id}.help`)}
          error={error}
          errorNonce={errorNonce}
          onSubmit={submit}
          nav={
            <StepNav
              onBack={step > 0 ? () => go(step - 1) : null}
              nextLabel={id === 'rent' ? t('checker.seeResult') : t('checker.next')}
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
                  labelFor={(c) => t(`fare.a.${id}.${c}`)}
                  errorId={errorId}
                  error={error}
                />
              )}

              {id === 'extra' && value === 'yes' && (
                <div className="mt-5 space-y-3">
                  <p className="font-bold">{t('fare.charges.intro')}</p>
                  {charges.map((c, i) => (
                    <div key={i} className="surface-flat grid grid-cols-[1fr_auto] gap-3 bg-canvas p-3 sm:grid-cols-[1fr_9rem_auto]">
                      <label className="col-span-2 block sm:col-span-1">
                        <span className="label-soft">{t('fare.charges.label')}</span>
                        <input
                          dir="auto"
                          value={c.label}
                          onChange={(e) => setCharge(i, 'label', e.target.value)}
                          placeholder={t('fare.charges.labelPlaceholder')}
                          maxLength={80}
                          aria-invalid={error ? true : undefined}
                          aria-describedby={error ? errorId : undefined}
                          className="surface-flat focus-shell mt-1 block min-h-12 w-full bg-paper px-3 font-semibold placeholder:text-ink/70"
                        />
                      </label>
                      <MoneyField
                        label={t('fare.charges.amount')}
                        value={c.amount}
                        onChange={(v) => setCharge(i, 'amount', v)}
                        errorId={errorId}
                        error={error}
                      />
                      <button
                        type="button"
                        onClick={() => set('charges', charges.length > 1 ? charges.filter((_, j) => j !== i) : [{ label: '', amount: '' }])}
                        aria-label={t('fare.charges.remove')}
                        className="mt-6 grid h-11 w-11 shrink-0 place-items-center self-start rounded-[20px] hover:bg-ink/10"
                      >
                        <Trash2 aria-hidden size={18} strokeWidth={2} />
                      </button>
                    </div>
                  ))}
                  {charges.length < 8 && (
                    <button
                      type="button"
                      onClick={() => set('charges', [...charges, { label: '', amount: '' }])}
                      className="flex min-h-12 items-center gap-1 font-bold underline decoration-1 underline-offset-4"
                    >
                      <Plus aria-hidden size={18} strokeWidth={2} /> {t('fare.charges.add')}
                    </button>
                  )}
                </div>
              )}

              {id === 'rent' && (
                <div className="max-w-xs">
                  <MoneyField
                    label={t('fare.q.rent')}
                    value={answers.rent}
                    onChange={(v) => pick('rent', v)}
                    placeholder={t('fare.rentPlaceholder')}
                    errorId={errorId}
                    error={error}
                  />
                </div>
              )}
            </>
          )}
        </QuestionShell>
      </div>
    </>
  )
}

function Outcome({ result, onRestart, onEdit }) {
  const t = useT()
  const { level, mood, charges, total, yearShare, reasons, applies, hired } = result


  return (
    <>
      <div className="fee-in">
        <OutcomeHero
          bg={SEVERITY_BG[level]}
          level={level}
          eyebrow={t('fare.heading')}
          title={t(`fare.level.${level}`)}
          blurb={t(`fare.blurb.${level}`)}
          bigValue={money(t, total)}
          bigLabel={`${t('fare.total')}${yearShare != null ? ` · ${t('fare.yearShare', { share: t.pct(yearShare) })}` : ''}`}
          disclaimer={t('fare.disclaimer')}
          visual={<><WhoPays hired={hired} /><FeeChargesPicture charges={charges} total={total} /></>}
        />
      </div>

      <div className="fee-in">
        <OfficialRoutes
          heading={t('checker.official')}
          routes={ROUTES.map((r) => ({
            ...r,
            icon: Landmark,
            label: t(`fare.route.${r.id}`),
            note: t(`fare.route.${r.id}.note`),
          }))}
        />
      </div>

      <div className="fee-in">
        <ReceiptCard
          tool={t('fare.heading')}
          filename="broker-fee-result.txt"
          lines={[
            { label: t('checker.receipt.result'), value: t(`fare.level.${level}`) },
            { label: t('fare.total'), value: money(t, total) },
            { label: t('checker.receipt.nextRoute'), value: t('fare.route.dcwp') },
            t('fare.disclaimer'),
          ]}
        />
      </div>

      <section aria-labelledby="fare-rule" className="fee-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="fare-rule" className="flex items-center gap-2 text-h2 font-bold">
          <Scale aria-hidden strokeWidth={2} className="shrink-0" /> {t('fare.rule.heading')}
        </h2>
        <CheckerDetail>
        <p className="mt-3 font-semibold">{t(`fare.rule.${applies}`)}</p>
        <p className="mt-2 text-ink/80">{t(`fare.rule.hired.${hired}`)}</p>
        <p className="mt-2 text-ink/80">{t('fare.rule.caps')}</p>
        <ul className="mt-5 grid gap-3">
          {reasons.map((r) => (
            <li key={r.key} className={`surface-flat flex items-start gap-3 p-3 ${FLAG_STYLES[r.level].soft}`}>
              <FlagDot level={r.level} size="mt-1 h-4 w-4" />
              <p className="min-w-0 flex-1">
                <span className="sr-only">{t(`level.${r.level}`)}: </span>
                {t(`fare.reason.${r.key}`)}
              </p>
            </li>
          ))}
        </ul>
        </CheckerDetail>
      </section>

      <section aria-labelledby="fare-charges" className="fee-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="fare-charges" className="flex items-center gap-2 text-h2 font-bold">
          <ReceiptText aria-hidden strokeWidth={2} className="shrink-0" /> {t('fare.charges.heading')}
        </h2>
        <CheckerDetail>
        {charges.length > 0 ? (
          <ul className="mt-4 grid gap-3">
            {charges.map((c, i) => (
              <li key={i} className="surface-flat grid overflow-hidden bg-paper sm:grid-cols-2">
                <div className="border-b border-dashed border-ink/25 p-4 sm:border-b-0 sm:border-e">
                  <p className="label-soft">{t('fare.charges.youTyped')}</p>
                  <p className="badge-row mt-1 text-h3 font-bold">
                    <span className="wrap-anywhere" dir="auto">{c.label || t('fare.charges.unnamed')}</span>
                    {c.amount != null && (
                      <span className="pill bg-ink/10 px-2 py-0.5 text-body-sm" dir="ltr">{money(t, c.amount)}</span>
                    )}
                  </p>
                  <p className="mt-1 text-body-sm text-ink/70">{t(`fare.kind.${c.kind}`)}</p>
                </div>
                <div className={`p-4 ${FLAG_STYLES[STATUS_LEVEL[c.status]].soft}`}>
                  <p className="flex items-center gap-2 label-soft">
                    <FlagDot level={STATUS_LEVEL[c.status]} /> {t(`fare.status.${c.status}`)}
                  </p>
                  <p className="mt-1 font-semibold">{t(`fare.charge.${c.note}`, { cap: 20 })}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-ink/80">{t('fare.charges.none')}</p>
        )}
        </CheckerDetail>
      </section>

      <NextSteps result={result} />

      <div className="fee-in flex flex-wrap items-center gap-2">
        <button type="button" onClick={onEdit} className="btn-secondary press">
          {t('fare.edit')}
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="flex min-h-12 items-center px-2 font-bold underline decoration-1 underline-offset-4"
        >
          {t('fare.restart')}
        </button>
      </div>
      <div className="text-center">
        <FareDisclaimer />
        <p className="mt-3 text-body-sm text-ink/70">{t('fare.sources')}</p>
      </div>
    </>
  )
}

export function FareDisclaimer({ className = '' }) {
  const t = useT()
  return (
    <span className={className}>
      <DisclaimerChip text={t('fare.disclaimer')} />
    </span>
  )
}

// The written ask, built from fill in the blank lines: one line per kind of charge that matches a
// banned pattern, or a plain request for the basis of the charge when it is unclear.
export function scriptFor(result, t) {
  const { asks, banned, charges, total } = result
  const named = (asks.length ? banned : charges).map((c) => `${c.label || t('fare.charges.unnamed')}${c.amount != null ? ` (${money(t, c.amount)})` : ''}`)
  const sum = money(t, (asks.length ? banned : charges).reduce((s, c) => s + (c.amount || 0), 0) || total)
  const asked = result.paid === 'asked'
  const body = asks.length
    ? [
        t(asked ? 'fare.script.askedLine' : 'fare.script.paidLine', { charges: named.join(', ') || t('fare.script.blank'), total: sum }),
        ...asks.map((k) => t(`fare.script.law.${k}`)),
        t(asked ? 'fare.script.askRemove' : 'fare.script.askBack', { total: sum }),
      ]
    : [t('fare.script.askBasis', { charges: named.join(', ') || t('fare.script.blank') })]
  return [t('fare.script.hello'), '', ...body, '', t('fare.script.records'), '', t('fare.script.signoff')].join('\n')
}

// A DCWP-ready complaint summary built from the answers: what was charged, when, who hired
// the broker, and the outcome asked for. Blanks stay for names, address, and dates.
export function complaintSummaryFor(result, t) {
  const { charges, total, applies, hired, paid } = result
  const lines = charges.length
    ? charges.map((c) => `- ${c.label || t('fare.charges.unnamed')}${c.amount != null ? ` (${money(t, c.amount)})` : ''}: ${t(`fare.status.${c.status}`)}`)
    : [`- ${t('fare.charges.none')}`]
  return [
    t('fare.complaint.title'),
    '',
    t('fare.complaint.apartment'),
    t('fare.complaint.broker'),
    t(`fare.complaint.timing.${applies}`),
    t(`fare.complaint.hired.${hired}`),
    t(`fare.complaint.paid.${paid}`),
    '',
    t('fare.complaint.charges'),
    ...lines,
    t('fare.complaint.total', { total: money(t, total) }),
    '',
    t(paid === 'asked' ? 'fare.complaint.outcomeRemove' : 'fare.complaint.outcomeRefund'),
    t('fare.complaint.evidence'),
  ].join('\n')
}

function NextSteps({ result }) {
  const t = useT()
  const evidence = ['lease', 'receipts', 'listing', 'messages', 'broker', 'paper', 'notes']

  return (
    <section aria-labelledby="fare-next" className="fee-in surface-card bg-paper p-5 sm:p-6">
      <h2 id="fare-next" className="flex items-center gap-2 text-h2 font-bold">
        <Footprints aria-hidden strokeWidth={2} className="shrink-0" /> {t('fare.next.heading')}
      </h2>
      <p className="mt-1 text-ink/80">{t('fare.next.intro')}</p>

      <ol className="mt-5 grid gap-4">
        <NextStep n={1} icon={FileText} title={t('fare.next.script')}>
          <LetterCard
            title={t('fare.next.script')}
            note={t('fare.next.scriptNote')}
            text={scriptFor(result, t)}
            filename="broker-fee-letter.txt"
            testId="fare-script"
            fields={['recipient', 'name', 'address', 'date']}
            copyLabel={t('fare.next.copy')}
          />
        </NextStep>

        <NextStep n={2} icon={ReceiptText} title={t('fare.next.evidence')}>
          <EvidenceList items={evidence.map((e) => t(`fare.evidence.${e}`))} />
        </NextStep>

        <NextStep n={3} icon={FileText} title={t('fare.next.complaint')}>
          <LetterCard
            title={t('fare.next.complaint')}
            note={t('fare.next.complaintNote')}
            text={complaintSummaryFor(result, t)}
            filename="broker-fee-complaint-summary.txt"
            testId="fare-complaint"
            fields={['address', 'recipient', 'date']}
            copyLabel={t('fare.next.copyComplaint')}
          />
        </NextStep>
      </ol>
    </section>
  )
}
