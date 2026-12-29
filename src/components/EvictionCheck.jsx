import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import {
  AlertTriangle, CalendarClock, ClipboardList, FileWarning, Footprints,
  Landmark, Phone, Scale,
} from 'lucide-react'
import {
  CheckerTopBar, ChoiceList, EvidenceList, IntroHero, LetterCard, NextStep,
  OfficialRoutes, OutcomeHero, QuestionShell, ReceiptCard, StepNav,
} from './CheckerKit.jsx'
import { SEVERITY_BG } from './FlagSummary.jsx'
import {
  MAX_PASTE_CHARS, PAPER_LEVEL, deadlinePattern, daysBetween, identifyPaper, validZip,
} from '../lib/eviction.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { GlanceStat } from './VisualKit.jsx'
import { useT } from '../i18n/index.jsx'

const STEPS = ['crisis', 'sender', 'ask', 'paste', 'dates', 'zip']
const CHOICES = {
  crisis: ['lockout', 'shutoff', 'marshalSoon', 'none'],
  sender: ['landlord', 'court', 'marshal', 'agency', 'unsure'],
  ask: ['pay', 'leave', 'court', 'agreement', 'repairs', 'rentAmount', 'unsure'],
  tenure: ['under1', 'oneTo2', 'over2', 'unsure'],
  household: ['one', 'two', 'three', 'four', 'fivePlus', 'unsure'],
}
const EMPTY = {
  crisis: null, sender: null, ask: null, paste: '',
  paperDate: '', courtDate: '', tenure: null, zip: '', household: null,
}

// Official pages only (verified Dec 15, 2026; see src/lib/eviction.js).
// Labels and notes are eviction.route.<id>.*.
export const EVICTION_ROUTES = [
  { id: 'helpline', href: 'tel:311', icon: Phone, external: false },
  { id: 'rtc', href: 'https://www.nyc.gov/site/hra/help/legal-services-for-tenants.page', icon: Scale },
  { id: 'courtsRtc', href: 'https://www.nycourts.gov/new-york-city-housing-court/universal-access-legal-services-law', icon: Landmark },
  { id: 'beingEvicted', href: 'https://www.nycourts.gov/help/homes-evictions/being-evicted', icon: Landmark },
  { id: 'answering', href: 'https://www.nycourts.gov/new-york-city-housing-court/answering-case-nyc-housing-court', icon: Landmark },
  { id: 'legalAid', href: 'https://www.nyc.gov/site/hpd/services-and-information/tenants-rights-legal-assistance.page', icon: Scale },
]
export const ARREARS_ROUTES = [
  { id: 'oneShot', href: 'https://access.nyc.gov/programs/one-shot-deal/', icon: Landmark },
  { id: 'homebase', href: 'https://www.nyc.gov/homebase', icon: Landmark },
]

// "Eviction paper decoder": guided questions, optional paste keyword scan,
// plain calendar date pattern, and the Right to Counsel card. Everything
// is deterministic (src/lib/eviction.js) and stays in component state on
// this device: answers, dates, ZIP code and pasted text are never stored,
// never in the URL, never sent anywhere. initial: SSR check.
export default function EvictionCheck({ onClose, initial }) {
  const t = useT()
  const [answers, setAnswers] = useState(initial?.answers || EMPTY)
  const [step, setStep] = useState(initial?.answers ? STEPS.length : 0)
  const done = step >= STEPS.length
  const root = useRef(null)

  const result = useMemo(() => {
    if (!done) return null
    const found = identifyPaper(answers)
    const type = found.clear ? found.top.id : 'unclear'
    const deadlines = deadlinePattern({
      type: found.top?.id || type,
      paperDate: answers.paperDate,
      courtDate: answers.courtDate,
      tenure: answers.tenure,
    })
    return { ...found, type, level: PAPER_LEVEL[type], deadlines }
  }, [done, answers])

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.from('.eviction-in', { y: 6, opacity: 0, duration: 0.35, ease: 'power3.out', clearProps: 'transform' })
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
      <CheckerTopBar title={t('eviction.heading')} onClose={onClose} />
      {done ? (
        <Outcome result={result} answers={answers} onRestart={restart} onEdit={() => go(0)} />
      ) : (
        <Question step={step} answers={answers} setAnswers={setAnswers} go={go} />
      )}
    </div>
  )
}

function DateField({ label, value, onChange }) {
  return (
    <label className="block">
      <span className="text-meta font-bold uppercase tracking-widest text-ink/70">{label}</span>
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="surface-flat focus-shell mt-1 block min-h-12 w-full bg-canvas px-3 text-body font-semibold"
      />
    </label>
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
  const set = (key, value) => {
    setError(null)
    setAnswers((a) => ({ ...a, [key]: value }))
  }
  const skip = (patch) => {
    setAnswers((a) => ({ ...a, ...patch }))
    go(step + 1)
  }

  const submit = () => {
    if (['crisis', 'sender', 'ask'].includes(id) && answers[id] == null) {
      return fail('checker.error.choose')
    }
    if (id === 'zip' && answers.zip.trim() && !validZip(answers.zip)) {
      return fail('eviction.error.zip')
    }
    go(step + 1)
  }

  const crisisNow = answers.crisis && answers.crisis !== 'none'

  return (
    <>
      {step === 0 && (
        <div className="eviction-in">
          <IntroHero
            icon={FileWarning}
            title={t('eviction.heading')}
            intro={t('eviction.intro')}
            privacy={t('eviction.privacy')}
          />
        </div>
      )}
      {crisisNow && step > 0 && (
        <div className="eviction-in">
          <CrisisCard crisis={answers.crisis} />
        </div>
      )}
      <div className="eviction-in">
        <QuestionShell
          step={step}
          total={STEPS.length}
          title={t(`eviction.step.${id}.title`)}
          help={t(`eviction.step.${id}.help`)}
          error={error}
          errorNonce={errorNonce}
          onSubmit={submit}
          nav={
            <StepNav
              onBack={step > 0 ? () => go(step - 1) : null}
              onSkip={
                id === 'paste' ? () => skip({ paste: '' })
                : id === 'dates' ? () => skip({ paperDate: '', courtDate: '', tenure: null })
                : id === 'zip' ? () => skip({ zip: '', household: null })
                : null
              }
              skipLabel={
                id === 'paste' ? t('eviction.paste.skip')
                : id === 'dates' ? t('eviction.dates.skip')
                : t('eviction.zip.skip')
              }
              nextLabel={step === STEPS.length - 1 ? t('checker.seeResult') : t('checker.next')}
            />
          }
        >
          {(errorId) => (
            <>
              {CHOICES[id] && (
                <ChoiceList
                  name={id}
                  choices={CHOICES[id]}
                  value={answers[id]}
                  onChange={(c) => set(id, c)}
                  labelFor={(c) => t(`eviction.a.${id}.${c}`)}
                  errorId={errorId}
                  error={error}
                />
              )}
              {id === 'paste' && (
                <div className="grid gap-3">
                  <p className="surface-flat flex items-start gap-3 border-sev-amber bg-sev-amber-tint p-3 font-bold">
                    {t('eviction.paste.warn')}
                  </p>
                  <label className="block">
                    <span className="text-meta font-bold uppercase tracking-widest text-ink/70">
                      {t('eviction.paste.label')}
                    </span>
                    <textarea
                      value={answers.paste}
                      onChange={(e) => set('paste', e.target.value.slice(0, MAX_PASTE_CHARS))}
                      placeholder={t('eviction.paste.placeholder')}
                      rows={8}
                      dir="auto"
                      className="surface-flat focus-shell mt-1 block min-h-12 w-full bg-canvas p-3 text-body-sm font-semibold placeholder:text-ink/70"
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-body-sm font-bold text-ink/70" aria-live="polite">
                      {t('eviction.paste.count', { n: t.num(answers.paste.trim().length) })}
                    </p>
                    {answers.paste && (
                      <button
                        type="button"
                        onClick={() => set('paste', '')}
                        className="ms-auto flex min-h-12 items-center px-2 font-bold underline decoration-2 underline-offset-4"
                      >
                        {t('eviction.paste.clear')}
                      </button>
                    )}
                  </div>
                </div>
              )}
              {id === 'dates' && (
                <div className="grid gap-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <DateField
                      label={`${t('eviction.dates.paper')} (${t('checker.fill.optional')})`}
                      value={answers.paperDate}
                      onChange={(v) => set('paperDate', v)}
                    />
                    <DateField
                      label={`${t('eviction.dates.court')} (${t('checker.fill.optional')})`}
                      value={answers.courtDate}
                      onChange={(v) => set('courtDate', v)}
                    />
                  </div>
                  <fieldset>
                    <legend className="text-meta font-bold uppercase tracking-widest text-ink/70">
                      {t('eviction.dates.tenure')}
                    </legend>
                    <div className="mt-2">
                      <ChoiceList
                        name="tenure"
                        choices={CHOICES.tenure}
                        value={answers.tenure}
                        onChange={(c) => set('tenure', c)}
                        labelFor={(c) => t(`eviction.a.tenure.${c}`)}
                      />
                    </div>
                  </fieldset>
                </div>
              )}
              {id === 'zip' && (
                <div className="grid gap-4">
                  <label className="block">
                    <span className="text-meta font-bold uppercase tracking-widest text-ink/70">
                      {t('eviction.zip.label')} ({t('checker.fill.optional')})
                    </span>
                    <input
                      inputMode="numeric"
                      autoComplete="postal-code"
                      value={answers.zip}
                      onChange={(e) => set('zip', e.target.value.replace(/[^\d]/g, '').slice(0, 5))}
                      placeholder="10001"
                      dir="ltr"
                      aria-invalid={error ? true : undefined}
                      aria-describedby={error ? errorId : undefined}
                      className="surface-flat focus-shell mt-1 block min-h-12 w-full bg-canvas px-3 text-body font-semibold placeholder:text-ink/70"
                    />
                  </label>
                  <fieldset>
                    <legend className="text-meta font-bold uppercase tracking-widest text-ink/70">
                      {t('eviction.zip.household')} ({t('checker.fill.optional')})
                    </legend>
                    <div className="mt-2">
                      <ChoiceList
                        name="household"
                        choices={CHOICES.household}
                        value={answers.household}
                        onChange={(c) => set('household', c)}
                        labelFor={(c) => t(`eviction.a.household.${c}`)}
                      />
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

// Crisis card: above the questions after the first answer and above every
// result. Tomato tint is severity here, not tool identity.
export function CrisisCard({ crisis }) {
  const t = useT()
  const key = crisis === 'marshalSoon' ? 'marshal' : crisis
  return (
    <section
      aria-labelledby="eviction-crisis"
      className="surface-card border-sev-red bg-sev-red-tint p-5 sm:p-6"
    >
      <h2 id="eviction-crisis" className="flex items-center gap-2 text-h2 font-extrabold">
        <AlertTriangle aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('eviction.crisis.heading')}
      </h2>
      <p className="mt-2 font-semibold">{t(`eviction.crisis.${key}`)}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <a href="tel:911" className="btn-primary press">
          <Phone aria-hidden size={18} strokeWidth={2.5} className="shrink-0" /> {t('eviction.crisis.call911')}
        </a>
        <a href="tel:311" className="btn-secondary press">
          <Phone aria-hidden size={18} strokeWidth={2.5} className="shrink-0" /> {t('eviction.crisis.call311')}
        </a>
      </div>
    </section>
  )
}

function PaperCard({ type }) {
  const t = useT()
  return (
    <section aria-labelledby="eviction-paper" className="surface-card bg-paper p-5 sm:p-6">
      <h2 id="eviction-paper" className="flex items-center gap-2 text-h2 font-extrabold">
        <FileWarning aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('eviction.pattern.heading')}
      </h2>
      <h3 className="mt-3 font-display text-h3 font-extrabold">{t(`eviction.paper.${type}.title`)}</h3>
      <p className="mt-2">{t(`eviction.paper.${type}.is`)}</p>
      <p className="mt-2">{t(`eviction.paper.${type}.not`)}</p>
      <p className="mt-2 font-bold">{t(`eviction.paper.${type}.next`)}</p>
      <p className="mt-3 text-body-sm font-bold text-ink/80">{t('eviction.verify')}</p>
    </section>
  )
}

function DeadlineCard({ deadlines }) {
  const t = useT()
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const fromToday = (date) => {
    const n = daysBetween(today, date)
    if (n === 0) return t('eviction.deadline.today')
    if (n > 0) return t('eviction.deadline.fromToday', { n })
    return t('eviction.deadline.past', { n: Math.abs(n) })
  }
  return (
    <section aria-labelledby="eviction-deadline" className="surface-card bg-paper p-5 sm:p-6">
      <h2 id="eviction-deadline" className="flex items-center gap-2 text-h2 font-extrabold">
        <CalendarClock aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('eviction.deadline.heading')}
      </h2>
      <p className="mt-2 text-ink/80">{t('eviction.deadline.intro')}</p>
      {deadlines.rows.length === 0 ? (
        <p className="mt-4 font-semibold">{t('eviction.deadline.none')}</p>
      ) : (
        <ul className="mt-4 grid gap-3">
          {deadlines.rows.map((row, i) => (
            <li key={`${row.id}-${i}`} className="surface-flat bg-canvas p-4">
              <p className="font-display text-h3 font-extrabold" dir="auto">
                {t.date(row.date)}
                <span className="ms-2 text-body-sm font-bold text-ink/70">{fromToday(row.date)}</span>
              </p>
              <p className="mt-1">{t(`eviction.row.${row.id}`, { days: row.days ? t.num(row.days) : '' })}</p>
              {row.weekend && <p className="mt-2 font-bold">{t('eviction.deadline.weekend')}</p>}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-body-sm font-bold text-ink/80">{t('eviction.deadline.verify')}</p>
    </section>
  )
}

function Outcome({ result, answers, onRestart, onEdit }) {
  const t = useT()
  const { type, level, clear, matches, deadlines } = result
  const crisis = answers.crisis && answers.crisis !== 'none'
    ? answers.crisis
    : ['lockout', 'marshal', 'warrant'].includes(type) ? (type === 'lockout' ? 'lockout' : 'marshalSoon') : null
  const also = matches.filter((m) => m.id !== type).slice(0, 3)
  const firstDate = deadlines.rows[0]?.date
  const bring = [1, 2, 3, 4, 5, 6].map((n) => t(`eviction.bring.${n}`))

  return (
    <>
      {crisis && (
        <div className="eviction-in">
          <CrisisCard crisis={crisis} />
        </div>
      )}
      <div className="eviction-in">
        <OutcomeHero
          bg={SEVERITY_BG[level]}
          level={level}
          eyebrow={t('eviction.heading')}
          title={clear
            ? t('eviction.outcome.clear', { paper: t(`eviction.paper.${type}.title`) })
            : t('eviction.outcome.unclear')}
          blurb={t(clear ? 'eviction.blurb.clear' : 'eviction.blurb.unclear')}
          disclaimer={t('eviction.disclaimer')}
          mood={level === 'red' ? 'worried' : 'mixed'}
          visual={
            <div className="flex flex-wrap gap-x-8 gap-y-3">
              <GlanceStat value={t(`eviction.paper.${type}.title`)} label={t('eviction.summary.paper')} size="card" />
              <GlanceStat
                value={firstDate ? t.date(firstDate) : '—'}
                label={firstDate ? t('eviction.summary.deadline') : t('eviction.summary.noDate')}
              />
            </div>
          }
        />
      </div>

      <div className="eviction-in">
        <OfficialRoutes
          heading={t('checker.official')}
          routes={EVICTION_ROUTES.map((r) => ({
            ...r,
            label: t(`eviction.route.${r.id}`),
            note: t(`eviction.route.${r.id}.note`),
          }))}
        />
      </div>

      <div className="eviction-in">
        <ReceiptCard
          tool={t('eviction.heading')}
          filename="eviction-paper-result.txt"
          lines={[
            { label: t('eviction.receipt.paper'), value: t(`eviction.paper.${type}.title`) },
            { label: t('eviction.receipt.deadline'), value: firstDate ? t.date(firstDate) : t('eviction.receipt.none') },
            { label: t('checker.receipt.nextRoute'), value: t('eviction.route.helpline') },
            t('eviction.disclaimer'),
          ]}
        />
      </div>

      <div className="eviction-in">
        <PaperCard type={type} />
      </div>

      {also.length > 0 && (
        <section aria-labelledby="eviction-also" className="eviction-in surface-card bg-paper p-5 sm:p-6">
          <h2 id="eviction-also" className="text-h2 font-extrabold">{t('eviction.also.heading')}</h2>
          <p className="mt-2 text-ink/80">{t('eviction.also.note')}</p>
          <ul className="mt-4 grid gap-3">
            {also.map((m) => (
              <li key={m.id} className="surface-flat bg-canvas p-4">
                <h3 className="font-display font-extrabold">{t(`eviction.paper.${m.id}.title`)}</h3>
                <p className="mt-1">{t(`eviction.paper.${m.id}.is`)}</p>
                <p className="mt-1 font-bold">{t(`eviction.paper.${m.id}.next`)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="eviction-in">
        <DeadlineCard deadlines={deadlines} />
      </div>

      <section aria-labelledby="eviction-rtc" className="eviction-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="eviction-rtc" className="flex items-center gap-2 text-h2 font-extrabold">
          <Scale aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('eviction.rtc.heading')}
        </h2>
        <p className="mt-2">{t('eviction.rtc.intro')}</p>
        <p className="mt-2 font-semibold">
          {answers.zip ? t('eviction.rtc.zipLine', { zip: answers.zip }) : t('eviction.rtc.noZip')}
        </p>
        <p className="mt-2">{t('eviction.rtc.eligibility')}</p>
        {answers.household && answers.household !== 'unsure' && (
          <p className="mt-2 font-semibold">
            {t('eviction.rtc.household', { size: t(`eviction.a.household.${answers.household}`) })}
          </p>
        )}
        <p className="mt-2">{t('eviction.rtc.advice')}</p>
        <ol className="mt-5 grid gap-4">
          <NextStep n={1} icon={Scale} title={t('eviction.rtc.sayHeading')}>
            <LetterCard
              title={t('eviction.rtc.sayHeading')}
              note={t('eviction.rtc.sayNote')}
              text={t('eviction.rtc.script')}
              filename="right-to-counsel-script.txt"
              testId="eviction-script"
              fields={[]}
            />
          </NextStep>
          <NextStep n={2} icon={ClipboardList} title={t('eviction.bring.heading')}>
            <EvidenceList items={bring} />
          </NextStep>
        </ol>
      </section>

      <section aria-labelledby="eviction-arrears" className="eviction-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="eviction-arrears" className="text-h2 font-extrabold">{t('eviction.arrears.heading')}</h2>
        <p className="mt-2 text-ink/80">{t('eviction.arrears.intro')}</p>
        <ul className="mt-4 grid gap-3">
          {['oneShot', 'homebase', 'cityfheps'].map((id) => (
            <li key={id} className="surface-flat bg-canvas p-4">
              <h3 className="font-display font-extrabold">{t(`eviction.door.${id}.title`)}</h3>
              <p className="mt-1">{t(`eviction.door.${id}.body`)}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="eviction-in">
        <OfficialRoutes
          heading={t('eviction.arrears.heading')}
          routes={ARREARS_ROUTES.map((r) => ({
            ...r,
            label: t(`eviction.route.${r.id}`),
            note: t(`eviction.route.${r.id}.note`),
          }))}
        />
      </div>

      <section aria-labelledby="eviction-next" className="eviction-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="eviction-next" className="flex items-center gap-2 text-h2 font-extrabold">
          <Footprints aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('eviction.next.heading')}
        </h2>
        <div className="mt-4">
          <EvidenceList items={[1, 2, 3, 4].map((n) => t(`eviction.next.${n}`))} />
        </div>
      </section>

      <div className="eviction-in flex flex-wrap items-center gap-2">
        <button type="button" onClick={onEdit} className="btn-secondary press">
          {t('eviction.edit')}
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="flex min-h-12 items-center px-2 font-bold underline decoration-2 underline-offset-4"
        >
          {t('eviction.restart')}
        </button>
      </div>
      <p className="eviction-in text-center text-body-sm text-ink/70">{t('eviction.sources')}</p>
    </>
  )
}
