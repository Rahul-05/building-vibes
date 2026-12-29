import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { AlertTriangle, ClipboardList, FileText, Footprints, Landmark, Phone, PhoneCall, Wrench } from 'lucide-react'
import {
  CheckerDetail, CheckerTopBar, ChoiceList, EvidenceList, IntroHero, LetterCard, NextStep,
  OfficialRoutes, OutcomeHero, QuestionShell, ReceiptCard, StepNav,
} from './CheckerKit.jsx'
import { SEVERITY_BG } from './FlagSummary.jsx'
import { CoachIntroPicture, CoachResultPicture } from './CheckerPictures.jsx'
import { assessCoach, choicesFor, stepsFor } from '../lib/coach311.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'

const EMPTY = {
  problem: null, detail: null, housing: null, duration: null, told: null, toldWhen: null,
  safety: null, address: '',
}

// Official routes only (verified Dec 15, 2026; see src/lib/coach311.js).
// Labels and notes are coach.route.<id>.*. The 311 category names stay in
// English in every language: they are what the portal lists.
export const COACH_ROUTES = {
  online: { id: 'online', href: 'https://portal.311.nyc.gov/report-problems/', icon: ClipboardList },
  call: { id: 'call', href: 'tel:+12126399675', icon: PhoneCall, external: false },
  emergency: { id: 'emergency', href: 'tel:911', icon: Phone, external: false },
  hpd: { id: 'hpd', href: 'https://www.nyc.gov/site/hpd/services-and-information/report-a-maintenance-issue.page', icon: Landmark },
  hpdOnline: { id: 'hpdOnline', href: 'https://hpdonline.nyc.gov/', icon: Landmark },
  tenant: { id: 'tenant', href: 'https://www.nyc.gov/site/hpd/services-and-information/tenants-rights-and-responsibilities.page', icon: Landmark },
  elevator: { id: 'elevator', href: 'https://www.nyc.gov/site/buildings/tenant/elevator-issues.page', icon: Landmark },
  heat: { id: 'heat', href: 'https://www.nyc.gov/site/hpd/services-and-information/heat-and-hot-water-information.page', icon: Landmark },
  lead: { id: 'lead', href: 'https://www.nyc.gov/site/hpd/services-and-information/lead-based-paint.page', icon: Landmark },
  mynycha: { id: 'mynycha', href: 'https://www.nyc.gov/site/nycha/residents/customer-contact-center.page', icon: ClipboardList },
  nychaCall: { id: 'nychaCall', href: 'tel:+17187077771', icon: PhoneCall, external: false },
}

function routesFor(result) {
  const ids = []
  if (result.emergency) ids.push('emergency')
  // NYCHA repairs start as work orders; 311 stays listed after, for the record.
  if (result.routeKind === 'nycha') ids.push('mynycha', 'nychaCall')
  ids.push('online', 'call')
  if (result.problem === 'heat') ids.push('heat')
  else if (result.problem === 'lead') ids.push('lead')
  else if (result.problem === 'elevator') ids.push('elevator')
  else if (result.agency === 'hpd') ids.push('hpd')
  if (result.agency === 'hpd') ids.push('hpdOnline')
  ids.push('tenant')
  return ids.map((id) => COACH_ROUTES[id])
}

// "311 coach": one question per screen, exact category + script + repair
// letter. Deterministic (src/lib/coach311.js); answers stay in state, never
// stored or in a URL, and nothing is filed for the visitor.
// building: optional context from the results page being viewed
// ({ name, heat, heatSensor }) — prefills the address and, for heat, shows
// the building's own complaint pattern without overclaiming it.
// initial: { answers } opens straight on the result (used by the SSR check).
export default function CoachCheck({ onClose, building, initial }) {
  const t = useT()
  const [answers, setAnswers] = useState(initial?.answers || EMPTY)
  const steps = stepsFor(answers)
  const [step, setStep] = useState(initial?.answers ? stepsFor(initial.answers).length : 0)
  const done = step >= steps.length
  const result = useMemo(() => (done ? assessCoach(answers) : null), [done, answers])
  const root = useRef(null)

  // Prefill the address from the building being viewed, but never overwrite
  // what the visitor typed: only an empty field or our own previous prefill
  // is replaced when the building underneath changes.
  const prefillRef = useRef('')
  useEffect(() => {
    const name = building?.name || ''
    if (!name || name === prefillRef.current) return
    setAnswers((a) => {
      if (a.address && a.address !== prefillRef.current) return a
      prefillRef.current = name
      return { ...a, address: name }
    })
  }, [building?.name])

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.from('.coach-in', { y: 6, opacity: 0, duration: 0.35, ease: 'power3.out', clearProps: 'transform' })
    }, root)
    return () => ctx.revert()
  }, [step])

  const set = (key, value) =>
    setAnswers((a) => {
      const next = { ...a, [key]: value }
      // Changing the problem invalidates its detail; clearing "told" drops when.
      if (key === 'problem' && value !== a.problem) next.detail = null
      if (key === 'told' && value === 'no') next.toldWhen = null
      return next
    })
  const go = (to) => {
    setStep(to)
    root.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
  }
  const restart = () => {
    setAnswers({ ...EMPTY, address: prefillRef.current })
    go(0)
  }

  return (
    <div ref={root} className="mx-auto w-full max-w-3xl scroll-mt-4 space-y-6 px-4 pb-16 sm:px-6">
      <CheckerTopBar title={t('coach.heading')} onClose={onClose} />
      {done ? (
        <Outcome result={result} answers={answers} building={building} onRestart={restart} onEdit={() => go(0)} />
      ) : (
        <Question step={step} steps={steps} answers={answers} set={set} go={go} building={building} />
      )}
    </div>
  )
}

function Question({ step, steps, answers, set, go, building }) {
  const t = useT()
  const id = steps[step]
  const [error, setError] = useState(null)
  const [errorNonce, setErrorNonce] = useState(0)
  useEffect(() => setError(null), [step])
  const pick = (key, v) => {
    setError(null)
    set(key, v)
  }
  const submit = () => {
    if (id !== 'building' && answers[id] == null) {
      setError(t('checker.error.choose'))
      setErrorNonce((n) => n + 1)
      return
    }
    go(step + 1)
  }
  const title =
    id === 'detail' ? t(`coach.q.detail.${answers.problem}`) : t(`coach.q.${id}`)
  const help = id === 'detail' ? t('coach.q.detail.help') : t(`coach.q.${id}.help`)
  const labelFor = (c) => {
    if (id === 'problem') return t(`coach.problem.${c}`)
    if (id === 'detail') return t(`coach.detail.${c}`)
    return t(`coach.${id}.${c}`) // housing, duration, told, toldWhen, safety
  }

  return (
    <>
      {step === 0 && (
        <div className="coach-in">
          <IntroHero
            icon={Wrench}
            title={t('coach.heading')}
            intro={t('coach.intro')}
            privacy={t('coach.privacy')}
            visual={<CoachIntroPicture />}
          />
          <p className="surface-flat mt-3 flex items-start gap-3 border-sev-amber p-4 font-bold" role="alert">
            <AlertTriangle aria-hidden size={22} strokeWidth={2} className="mt-0.5 shrink-0" />
            <span className="min-w-0">{t('coach.emergencyFirst')}</span>
          </p>
        </div>
      )}
      <div className="coach-in">
        <QuestionShell
          step={step}
          total={steps.length}
          title={title}
          help={help}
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
          {(errorId) =>
            id === 'building' ? (
              <div>
                {building?.name && answers.address === building.name && (
                  <p className="mb-3 text-body-sm font-bold text-ink/80">
                    {t('coach.building.prefilled', { name: building.name })}
                  </p>
                )}
                <label className="block">
                  <span className="label-soft">
                    {t('coach.building.label')} <span className="font-semibold normal-case">({t('checker.fill.optional')})</span>
                  </span>
                  <input
                    type="text"
                    dir="auto"
                    autoComplete="street-address"
                    value={answers.address}
                    onChange={(e) => pick('address', e.target.value)}
                    placeholder={t('coach.building.placeholder')}
                    maxLength={160}
                    className="surface-flat focus-shell mt-1 block min-h-12 w-full bg-canvas px-3 text-body font-semibold placeholder:text-ink/70"
                  />
                </label>
              </div>
            ) : (
              <ChoiceList
                name={id}
                choices={choicesFor(id, answers)}
                value={answers[id]}
                onChange={(c) => pick(id, c)}
                labelFor={labelFor}
                errorId={errorId}
                error={error}
              />
            )
          }
        </QuestionShell>
      </div>
    </>
  )
}

// The words for the call or the form, assembled only from the answers given.
export function coachScriptFor(result, answers, t) {
  const lines = [
    result.emergency ? t('coach.script.emergency') : t('coach.script.intro'),
    t('coach.script.category', { category: result.category }),
    t('coach.script.problem', { problem: t(`coach.problem.${result.problem}`) }),
  ]
  if (result.detail) lines.push(t('coach.script.detail', { detail: t(`coach.detail.${result.detail}`) }))
  if (answers.duration) lines.push(t('coach.script.duration', { duration: t(`coach.duration.${answers.duration}`) }))
  if (answers.told) lines.push(t(`coach.script.told${answers.told[0].toUpperCase()}${answers.told.slice(1)}`))
  lines.push(
    answers.address?.trim()
      ? t('coach.script.address', { address: answers.address.trim() })
      : t('coach.script.addressBlank'),
  )
  if (result.housing === 'nycha') lines.push(t('coach.script.housingNycha'))
  if (result.housing === 'coopCondo') lines.push(t('coach.script.housingCoop'))
  if (answers.safety === 'vulnerable') lines.push(t('coach.script.vulnerable'))
  if (answers.safety === 'wholeBuilding') lines.push(t('coach.script.wholeBuilding'))
  if (!result.emergency) lines.push(t('coach.script.closing'))
  return lines.join('\n')
}

// The repair letter: blanks for recipient/name/date, address from the
// questionnaire when given. Always fully visible, never collapsed.
export function coachLetterFor(result, answers, t) {
  const toldKey = answers.told
    ? `coach.letter.told${answers.told[0].toUpperCase()}${answers.told.slice(1)}`
    : 'coach.letter.toldNo'
  const body = [t('coach.letter.line', { problem: t(`coach.problem.${result.problem}`) })]
  if (result.detail) body.push(t('coach.letter.detail', { detail: t(`coach.detail.${result.detail}`) }))
  if (answers.duration) body.push(t('coach.letter.since', { duration: t(`coach.duration.${answers.duration}`) }))
  body.push(t(toldKey), t('coach.letter.ask'), t('coach.letter.next'), t('coach.letter.records'))
  const hello =
    result.housing === 'nycha'
      ? t('coach.letter.helloNycha')
      : result.housing === 'coopCondo'
        ? t('coach.letter.helloCoop')
        : t('coach.letter.hello')
  return [
    hello,
    '',
    ...body,
    '',
    t('coach.letter.signoff'),
    '[your name]',
    answers.address?.trim() || '[apartment and address]',
  ].join('\n')
}

function Outcome({ result, answers, building, onRestart, onEdit }) {
  const t = useT()
  const { level, emergency, problem } = result
  const routes = routesFor(result)
  const heat = problem === 'heat' && building?.heat && building.heat.total > 0 ? building.heat : null

  return (
    <>
      <div className="coach-in">
        <OutcomeHero
          bg={SEVERITY_BG[level]}
          level={level}
          eyebrow={t('coach.heading')}
          title={t(`coach.level.${level}`)}
          blurb={emergency ? t('coach.blurb.emergency') : t(`coach.blurb.${level}`)}
          bigValue={emergency ? '911' : '311'}
          bigLabel={emergency ? t('coach.hero.emergency') : t('coach.hero.call')}
          disclaimer={t('coach.disclaimer')}
          mood={result.mood}
          visual={<CoachResultPicture result={result} heat={heat} />}
        />
      </div>

      <div className="coach-in">
        <OfficialRoutes
          heading={t('checker.official')}
          routes={routes.map((r) => ({
            ...r,
            label: t(`coach.route.${r.id}`),
            note: t(`coach.route.${r.id}.note`),
          }))}
        />
      </div>

      {!emergency && (
        <section aria-labelledby="coach-route-kind" className="coach-in surface-card bg-canvas p-5 sm:p-6">
          <h2 id="coach-route-kind" className="text-h2 font-bold">{t('coach.routeKind.heading')}</h2>
          <CheckerDetail>
          <p className="mt-2 font-semibold">{t(`coach.routeKind.${result.routeKind === 'emergency' ? 'rental' : result.routeKind}`)}</p>
          </CheckerDetail>
        </section>
      )}

      <section aria-labelledby="coach-pattern" className="coach-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="coach-pattern" className="flex items-center gap-2 text-h2 font-bold">
          <Wrench aria-hidden strokeWidth={2} className="shrink-0" /> {t('coach.pattern.heading')}
        </h2>
        <CheckerDetail>
        <p className="mt-3 font-semibold">{t(`coach.pattern.${problem}`)}</p>
        <dl className="mt-5 grid gap-3">
          <div className="surface-flat bg-canvas p-4">
            <dt className="label-soft">{t('coach.category.label')}</dt>
            <dd className="mt-1 text-h3 font-bold" dir="ltr" lang="en">{result.category}</dd>
            <dd className="mt-1 text-body-sm text-ink/80">{t('coach.category.note')}</dd>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="surface-flat bg-paper p-4">
              <dt className="label-soft">{t('coach.agency.label')}</dt>
              <dd className="mt-1 font-bold">{t(`coach.agency.${result.agency}`)}</dd>
            </div>
            <div className="surface-flat bg-paper p-4">
              <dt className="label-soft">{t('coach.clock.label')}</dt>
              <dd className="mt-1 font-bold">{t(`coach.clock.${result.clock}`)}</dd>
            </div>
          </div>
        </dl>
        {heat && (
          <div className="surface-flat mt-3 bg-paper p-4">
            <h3 className="text-h3 font-bold">{t('coach.heatContext.heading')}</h3>
            <p className="mt-2 font-semibold">
              {t('coach.heatContext.line', {
                total: heat.total,
                seasons: heat.seasons
                  .map((s) => t('coach.heatContext.season', { start: String(s.startYear), end: String(s.startYear + 1), n: s.count }))
                  .join(' · '),
                scope: t('coach.heatContext.scope', { entire: heat.entireBuilding, apartment: heat.apartmentOnly }),
              })}
            </p>
            {building.heatSensor?.active && <p className="mt-2 font-semibold">{t('coach.heatContext.sensor')}</p>}
            <p className="mt-2 text-body-sm text-ink/80">{t('coach.heatContext.caveat')}</p>
          </div>
        )}
        </CheckerDetail>
      </section>

      <section aria-labelledby="coach-script" className="coach-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="coach-script" className="flex items-center gap-2 text-h2 font-bold">
          <PhoneCall aria-hidden strokeWidth={2} className="shrink-0" /> {t('coach.script.heading')}
        </h2>
        <LetterCard
          title={t('coach.script.heading')}
          note={t('coach.script.note')}
          text={coachScriptFor(result, answers, t)}
          filename="311-script.txt"
          testId="coach-script"
          fields={[]}
        />
      </section>

      <section aria-labelledby="coach-letter" className="coach-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="coach-letter" className="flex items-center gap-2 text-h2 font-bold">
          <FileText aria-hidden strokeWidth={2} className="shrink-0" /> {t('coach.letter.heading')}
        </h2>
        <LetterCard
          title={t('coach.letter.heading')}
          note={emergency ? t('coach.letter.noteEmergency') : t('coach.letter.note')}
          text={coachLetterFor(result, answers, t)}
          filename="repair-letter.txt"
          testId="coach-letter"
          fields={answers.address?.trim() ? ['recipient', 'name', 'date'] : ['recipient', 'name', 'address', 'date']}
        />
      </section>

      <section aria-labelledby="coach-evidence" className="coach-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="coach-evidence" className="flex items-center gap-2 text-h2 font-bold">
          <ClipboardList aria-hidden strokeWidth={2} className="shrink-0" /> {t('coach.evidence.heading')}
        </h2>
        <CheckerDetail>
        <p className="mt-1 text-ink/80">{t('coach.evidence.intro')}</p>
        <div className="mt-4">
          <EvidenceList
            items={[
              t(`coach.evidence.${problem}`),
              t('coach.evidence.photos'),
              t('coach.evidence.dates'),
              t('coach.evidence.messages'),
              t('coach.evidence.sr'),
            ]}
          />
        </div>
        </CheckerDetail>
      </section>

      <section aria-labelledby="coach-follow" className="coach-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="coach-follow" className="flex items-center gap-2 text-h2 font-bold">
          <Footprints aria-hidden strokeWidth={2} className="shrink-0" /> {t('coach.follow.heading')}
        </h2>
        <CheckerDetail>
        <p className="mt-1 text-ink/80">{t('coach.follow.intro')}</p>
        <ol className="mt-5 grid gap-4">
          {[1, 2, 3, 4].map((n) => (
            <NextStep key={n} n={n} title={t(`coach.follow.${n}.title`)}>
              <p className="font-semibold">
                {t(`coach.follow.${n}.body`, { clock: t(`coach.clock.${result.clock}`) })}
              </p>
            </NextStep>
          ))}
        </ol>
        </CheckerDetail>
      </section>

      <div className="coach-in">
        <ReceiptCard
          tool={t('coach.heading')}
          filename="311-coach-result.txt"
          lines={[
            { label: t('checker.receipt.result'), value: t(`coach.level.${level}`) },
            { label: t('coach.receipt.problem'), value: t(`coach.problem.${problem}`) },
            { label: t('coach.receipt.housing'), value: t(`coach.housing.${result.housing}`) },
            { label: t('coach.receipt.category'), value: result.category },
            { label: t('checker.receipt.nextRoute'), value: t(`coach.route.${routes[0].id}`) },
            t('coach.disclaimer'),
          ]}
        />
      </div>

      <div className="coach-in flex flex-wrap items-center gap-2">
        <button type="button" onClick={onEdit} className="btn-secondary press">
          {t('coach.edit')}
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="flex min-h-12 items-center px-2 font-bold underline decoration-1 underline-offset-4"
        >
          {t('coach.restart')}
        </button>
      </div>
      <p className="coach-in text-center text-body-sm text-ink/70">{t('coach.sources')}</p>
    </>
  )
}
