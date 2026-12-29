import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { CalendarClock, FileText, Footprints, History, Landmark, Phone, Scale, ShieldCheck } from 'lucide-react'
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
  StepNav,
} from './CheckerKit.jsx'
import { TwoPath } from './VisualKit.jsx'
import { assessProtected, stepsFor } from '../lib/protected.js'
import { parseAmount } from '../lib/renewal.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'

const CHOICES = {
  lease: ['stabilized', 'market', 'unsure'],
  built: ['before1974', 'mid', 'after2009', 'unsure'],
  units: ['sixPlus', 'underSix', 'unsure'],
  kind: ['rental', 'condoCoop', 'regulated', 'unsure'],
  owner: ['ownerSmall', 'smallLandlord', 'bigger', 'unsure'],
  notice: ['covered', 'exempt', 'none', 'unsure'],
}
const BEDROOMS = ['studio', 'br1', 'br2', 'br3', 'br4']
const EXEMPTIONS = ['small', 'ownerSmall', 'newBuild', 'condo', 'regulated', 'highRent', 'other']
const EMPTY = {
  lease: null, built: null, units: null, kind: null,
  owner: null, notice: null, rent: '', bedrooms: 'br1',
}

// Official pages only (verified Dec 15, 2026; see src/lib/protected.js).
// Labels and notes are protected.route.<id>.*.
export const PROTECTED_ROUTES = [
  { id: 'history', href: 'https://hcr.ny.gov/most-common-rent-regulation-issues-tenants', icon: Landmark },
  { id: 'goodCause', href: 'https://www.nyc.gov/site/hpd/services-and-information/good-cause-eviction.page', icon: Landmark },
  { id: 'guide', href: 'https://www.nyc.gov/main/services/rent-increase-guide', icon: Landmark },
  { id: 'helpline', href: 'tel:311', icon: Phone, external: false },
]

const money = (t, n) => `$${t.num(Math.round(n * 100) / 100)}`

// "Am I protected?": one question per screen, then two pattern cards —
// rent-stabilized likelihood and Good Cause coverage — with what each
// protection means and the official way to confirm. Deterministic
// (src/lib/protected.js); answers stay in state, never stored or in a URL.
// onRenewal/onHistory: open those checks (App). initial: SSR check.
export default function ProtectedCheck({ onClose, onRenewal, onHistory, initial }) {
  const t = useT()
  const [answers, setAnswers] = useState(initial?.answers || EMPTY)
  const steps = stepsFor(answers)
  const [step, setStep] = useState(initial?.answers ? stepsFor(initial.answers).length : 0)
  const done = step >= steps.length
  const result = useMemo(() => (done ? assessProtected(answers) : null), [done, answers])
  const root = useRef(null)

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.from('.protected-in', { y: 6, opacity: 0, duration: 0.35, ease: 'power3.out', clearProps: 'transform' })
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
      <CheckerTopBar title={t('protected.heading')} onClose={onClose} />
      {done ? (
        <Outcome result={result} answers={answers} onRenewal={onRenewal} onHistory={onHistory} onRestart={restart} onEdit={() => go(0)} />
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
    if (id === 'rent') {
      // Rent is optional (it only feeds the high-rent threshold), but a
      // typed rent that is not a number is answered, not silently dropped.
      if (answers.rent.trim() && parseAmount(answers.rent) == null) return fail('checker.error.rentOptional')
      return go(step + 1)
    }
    if (value == null) return fail('checker.error.choose')
    go(step + 1)
  }
  const skipRent = () => {
    set('rent', '')
    go(step + 1)
  }

  return (
    <>
      {step === 0 && (
        <div className="protected-in">
          <IntroHero
            icon={ShieldCheck}
            title={t('protected.heading')}
            intro={t('protected.intro')}
            privacy={t('protected.privacy')}
            visual={
              <TwoPath
                paths={[
                  { icon: ShieldCheck, title: t('protected.stab.heading'), pattern: t('protected.stab.pattern.strong') },
                  { icon: Scale, title: t('protected.gc.heading'), pattern: t('protected.gc.pattern.covered') },
                ]}
              />
            }
          />
        </div>
      )}
      <div className="protected-in">
        <QuestionShell
          step={step}
          total={steps.length}
          title={t(`protected.q.${id}`)}
          help={t(`protected.q.${id}.help`)}
          error={error}
          errorNonce={errorNonce}
          onSubmit={submit}
          nav={
            <StepNav
              onBack={step > 0 ? () => go(step - 1) : null}
              onSkip={id === 'rent' ? skipRent : null}
              skipLabel={t('protected.rent.skip')}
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
                  labelFor={(c) => t(`protected.a.${id}.${c}`)}
                  errorId={errorId}
                  error={error}
                />
              )}
              {id === 'rent' && (
                <div className="grid gap-4">
                  <MoneyField
                    label={t('protected.rent.label')}
                    value={answers.rent}
                    onChange={(v) => pick('rent', v)}
                    errorId={errorId}
                    error={error}
                  />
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

function ReasonList({ reasons, vars }) {
  const t = useT()
  return (
    <ul className="mt-4 grid gap-3">
      {reasons.map((r) => (
        <li key={r.id} className={`surface-flat flex items-start gap-3 p-3 ${FLAG_STYLES[r.level].soft}`}>
          <FlagDot level={r.level} size="mt-1 h-4 w-4" />
          <p className="min-w-0 flex-1">
            <span className="sr-only">{t(`level.${r.level}`)}: </span>
            {t(`protected.reason.${r.id}`, vars)}
          </p>
        </li>
      ))}
    </ul>
  )
}

function Outcome({ result, answers, onRenewal, onHistory, onRestart, onEdit }) {
  const t = useT()
  const { level, mood, outcome, stabilized, goodCause, threshold, standard } = result
  const vars = {
    standard: `${t.num(standard)}%`,
    threshold: threshold != null ? money(t, threshold) : '',
  }


  return (
    <>
      <div className="protected-in">
        <OutcomeHero
          bg={SEVERITY_BG[level]}
          level={level}
          eyebrow={t('protected.heading')}
          title={t(`protected.outcome.${outcome}`)}
          blurb={t(`protected.blurb.${outcome}`)}
          disclaimer={t('protected.disclaimer')}
          visual={
            <TwoPath
              paths={[
                {
                  icon: ShieldCheck,
                  title: t('protected.stab.heading'),
                  pattern: t(`protected.stab.pattern.${stabilized.pattern}`),
                  active: stabilized.pattern === 'strong' || stabilized.pattern === 'possible',
                  statusLabel: t(
                    stabilized.pattern === 'strong'
                      ? 'protected.path.matches'
                      : stabilized.pattern === 'weak'
                        ? 'protected.path.away'
                        : 'protected.path.unclear',
                  ),
                },
                {
                  icon: Scale,
                  title: t('protected.gc.heading'),
                  pattern: t(`protected.gc.pattern.${goodCause.pattern}`),
                  active: goodCause.pattern === 'covered',
                  statusLabel: t(
                    goodCause.pattern === 'covered'
                      ? 'protected.path.matches'
                      : goodCause.pattern === 'exempt'
                        ? 'protected.path.away'
                        : 'protected.path.unclear',
                  ),
                },
              ]}
            />
          }
        />
      </div>

      <div className="protected-in">
        <OfficialRoutes
          heading={t('checker.official')}
          routes={PROTECTED_ROUTES.map((r) => ({
            ...r,
            label: t(`protected.route.${r.id}`),
            note: t(`protected.route.${r.id}.note`),
          }))}
        />
      </div>

      <div className="protected-in">
        <ReceiptCard
          tool={t('protected.heading')}
          filename="protected-result.txt"
          lines={[
            { label: t('protected.receipt.stab'), value: t(`protected.stab.pattern.${stabilized.pattern}`) },
            { label: t('protected.receipt.gc'), value: t(`protected.gc.pattern.${goodCause.pattern}`) },
            { label: t('checker.receipt.nextRoute'), value: t('protected.route.history') },
            t('protected.disclaimer'),
          ]}
        />
      </div>

      <section aria-labelledby="protected-stab" className="protected-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="protected-stab" className="flex items-center gap-2 text-h2 font-extrabold">
          <ShieldCheck aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('protected.stab.heading')}
        </h2>
        <p className="mt-2 font-display text-h3 font-extrabold">{t(`protected.stab.pattern.${stabilized.pattern}`)}</p>
        <ReasonList reasons={stabilized.reasons} vars={vars} />
        <p className="mt-4 text-ink/80">{t('protected.stab.confirm')}</p>
      </section>

      <section aria-labelledby="protected-gc" className="protected-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="protected-gc" className="flex items-center gap-2 text-h2 font-extrabold">
          <Scale aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('protected.gc.heading')}
        </h2>
        <p className="mt-2 font-display text-h3 font-extrabold">{t(`protected.gc.pattern.${goodCause.pattern}`)}</p>
        <ReasonList reasons={goodCause.reasons} vars={vars} />
        <h3 className="mt-5 text-h3 font-extrabold">{t('protected.exempt.heading')}</h3>
        <ul className="mt-3 grid gap-2">
          {EXEMPTIONS.map((id) => {
            const matched = goodCause.exemptions.includes(id)
            return (
              <li
                key={id}
                className={`surface-flat flex items-start gap-3 p-3 ${matched ? 'border-2 border-ink/15 bg-sev-amber-tint' : 'bg-canvas'}`}
              >
                <span aria-hidden className={`mt-1 h-4 w-4 shrink-0 rounded-md border-2 border-ink ${matched ? 'bg-ink' : 'bg-paper'}`} />
                <p className="min-w-0 flex-1">
                  {t(`protected.exempt.${id}`, vars)}
                  {matched && <span className="block text-body-sm font-bold">{t('protected.exempt.yourAnswer')}</span>}
                </p>
              </li>
            )
          })}
        </ul>
      </section>

      <section aria-labelledby="protected-mean" className="protected-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="protected-mean" className="flex items-center gap-2 text-h2 font-extrabold">
          <CalendarClock aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('protected.mean.heading')}
        </h2>
        <h3 className="mt-4 text-h3 font-extrabold">{t('protected.mean.stabTitle')}</h3>
        <p className="mt-1 text-ink/80">{t('protected.mean.stab')}</p>
        <h3 className="mt-4 text-h3 font-extrabold">{t('protected.mean.gcTitle')}</h3>
        <p className="mt-1 text-ink/80">{t('protected.mean.gc', vars)}</p>
        <p className="mt-4 font-semibold">{t('protected.mean.renewalBody')}</p>
        {onRenewal ? (
          <button type="button" onClick={onRenewal} className="btn-primary press mt-3">
            <CalendarClock aria-hidden size={18} strokeWidth={2.5} className="shrink-0" />
            {t('protected.mean.renewalLink')}
          </button>
        ) : (
          <a href="?tool=renewal" className="btn-primary press mt-3 inline-flex">
            <CalendarClock aria-hidden size={18} strokeWidth={2.5} className="shrink-0" />
            {t('protected.mean.renewalLink')}
          </a>
        )}
        {onHistory ? (
          <button type="button" onClick={onHistory} className="btn-secondary press ms-2 mt-3">
            <History aria-hidden size={18} strokeWidth={2.5} className="shrink-0" />
            {t('history.entry.title')}
          </button>
        ) : (
          <a href="?tool=history" className="btn-secondary press ms-2 mt-3 inline-flex">
            <History aria-hidden size={18} strokeWidth={2.5} className="shrink-0" />
            {t('history.entry.title')}
          </a>
        )}
      </section>

      <NextSteps answers={answers} />

      <div className="protected-in flex flex-wrap items-center gap-2">
        <button type="button" onClick={onEdit} className="btn-secondary press">
          {t('protected.edit')}
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="flex min-h-12 items-center px-2 font-bold underline decoration-2 underline-offset-4"
        >
          {t('protected.restart')}
        </button>
      </div>
      <p className="protected-in text-center text-body-sm text-ink/70">{t('protected.sources')}</p>
    </>
  )
}

// The written ask: which protections apply, on what basis, in writing.
export function protectedScriptFor(t) {
  return [
    t('protected.letter.hello'),
    '',
    t('protected.letter.line1'),
    t('protected.letter.line2'),
    t('protected.letter.ask'),
    '',
    t('protected.letter.signoff'),
  ].join('\n')
}

function NextSteps({ answers }) {
  const t = useT()
  const evidence = ['lease', 'notice', 'history', 'messages', 'notes']
  return (
    <section aria-labelledby="protected-next" className="protected-in surface-card bg-paper p-5 sm:p-6">
      <h2 id="protected-next" className="flex items-center gap-2 text-h2 font-extrabold">
        <Footprints aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('protected.next.heading')}
      </h2>
      <p className="mt-1 text-ink/80">{t('protected.next.intro')}</p>

      <ol className="mt-5 grid gap-4">
        <NextStep n={1} icon={FileText} title={t('protected.next.letter')}>
          <LetterCard
            title={t('protected.next.letter')}
            note={t('protected.next.letterNote')}
            text={protectedScriptFor(t)}
            filename="protected-letter.txt"
            testId="protected-script"
            fields={['recipient', 'name', 'address', 'date']}
            copyLabel={t('protected.next.copy')}
          />
        </NextStep>

        <NextStep n={2} icon={Landmark} title={t('protected.next.history')}>
          <EvidenceList items={[1, 2, 3, 4].map((n) => t(`protected.next.history${n}`))} />
          <p className="mt-3 text-ink/80">{t('protected.next.registration')}</p>
        </NextStep>

        <NextStep n={3} icon={FileText} title={t('protected.next.evidence')}>
          <EvidenceList items={evidence.map((e) => t(`renewal.evidence.${e}`))} />
        </NextStep>
      </ol>
    </section>
  )
}
