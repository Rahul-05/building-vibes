import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import {
  Bus, ClipboardList, Flame, HandHeart, HouseHeart, IdCard, KeyRound, Landmark, LifeBuoy, Phone, Snowflake,
} from 'lucide-react'
import {
  CheckerTopBar,
  ChoiceList,
  EvidenceList,
  IntroHero,
  OfficialRoutes,
  OutcomeHero,
  QuestionShell,
  ReceiptCard,
  StepNav,
} from './CheckerKit.jsx'
import { MoreDetail, StackBar } from './VisualKit.jsx'
import { BENEFIT_STEPS, assessBenefits } from '../lib/benefits.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'

// One question per screen over shared answers; results lead with the top
// program card open (the one yellow route), the rest collapsed rows.
// Each card has its pattern, what it pays, a document
// checklist, and the official route. Deterministic (src/lib/benefits.js);
// answers stay in state, never stored or in a URL, and immigration status is
// never asked. onFreeze: open the Freeze tool (App). initial: SSR check.
const CHOICES = {
  household: ['1', '2', '3', '4', '5', '6'],
  income: ['under20', 'to32', 'to50', 'to75', 'over75', 'unsure'],
  who: ['senior', 'disability', 'both', 'neither', 'under18', 'unsure'],
  burden: ['overHalf', 'thirdHalf', 'underThird', 'noHome', 'unsure'],
  arrears: ['none', 'behind', 'court', 'unsure'],
  utility: ['shutoff', 'behind', 'included', 'fine', 'unsure'],
  transit: ['daily', 'weekly', 'rarely', 'unsure'],
}
const EMPTY = {
  household: null, income: null, who: null, burden: null,
  arrears: null, utility: null, transit: null,
}

// Official pages only (verified Dec 15, 2026; see src/lib/benefits.js).
// Labels and notes are benefits.route.<id>.*. Freeze is an internal
// cross-link, rendered as a button instead of a route row.
export const BENEFIT_PROGRAMS = {
  heap: { icon: Flame, href: 'https://access.nyc.gov/programs/home-energy-assistance-program-heap/', docs: 4 },
  fairfares: { icon: Bus, href: 'https://access.nyc.gov/programs/fair-fares/', docs: 4, status: true },
  idnyc: { icon: IdCard, href: 'https://www.nyc.gov/site/idnyc/about/about.page', docs: 4, status: true },
  oneshot: { icon: LifeBuoy, href: 'https://access.nyc.gov/programs/one-shot-deal/', docs: 5, status: true },
  homebase: { icon: HouseHeart, href: 'https://access.nyc.gov/programs/homebase/', docs: 5 },
  cityfheps: { icon: KeyRound, href: 'https://access.nyc.gov/programs/homebase/', docs: 4 },
  freeze: { icon: Snowflake, docs: 4 },
  access: { icon: ClipboardList, href: 'https://access.nyc.gov/', docs: 3 },
}

const PATTERN_CHIP = {
  likely: 'bg-sev-green-tint',
  worth: 'bg-sev-amber-tint',
  unlikely: 'bg-paper',
}
const PATTERN_DOT = {
  likely: 'bg-sev-green',
  worth: 'bg-sev-amber',
  unlikely: 'bg-paper',
}

const money = (t, n) => `$${t.num(n)}`

export default function BenefitsCheck({ onClose, onFreeze, initial }) {
  const t = useT()
  const [answers, setAnswers] = useState(initial?.answers || EMPTY)
  const [step, setStep] = useState(initial?.answers ? BENEFIT_STEPS.length : 0)
  const done = step >= BENEFIT_STEPS.length
  const result = useMemo(
    () => (done ? assessBenefits({ ...answers, household: Number(answers.household) || 1 }) : null),
    [done, answers],
  )
  const root = useRef(null)

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.from('.benefits-in', { y: 6, opacity: 0, duration: 0.35, ease: 'power3.out', clearProps: 'transform' })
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
      <CheckerTopBar title={t('benefits.heading')} onClose={onClose} />
      {done ? (
        <Outcome result={result} onFreeze={onFreeze} onRestart={restart} onEdit={() => go(0)} />
      ) : (
        <Question step={step} answers={answers} set={set} go={go} />
      )}
    </div>
  )
}

function Question({ step, answers, set, go }) {
  const t = useT()
  const id = BENEFIT_STEPS[step]
  const [error, setError] = useState(null)
  const [errorNonce, setErrorNonce] = useState(0)
  useEffect(() => setError(null), [step])

  const submit = () => {
    if (answers[id] == null) {
      setError(t('checker.error.choose'))
      setErrorNonce((n) => n + 1)
      return
    }
    go(step + 1)
  }

  return (
    <>
      {step === 0 && (
        <div className="benefits-in">
          <IntroHero icon={HandHeart} title={t('benefits.heading')} intro={t('benefits.intro')} privacy={t('benefits.privacy')} />
        </div>
      )}
      <div className="benefits-in">
        <QuestionShell
          step={step}
          total={BENEFIT_STEPS.length}
          title={t(`benefits.q.${id}`)}
          help={t(`benefits.q.${id}.help`)}
          error={error}
          errorNonce={errorNonce}
          onSubmit={submit}
          nav={
            <StepNav
              onBack={step > 0 ? () => go(step - 1) : null}
              nextLabel={step === BENEFIT_STEPS.length - 1 ? t('checker.seeResult') : t('checker.next')}
            />
          }
        >
          {(errorId) => (
            <ChoiceList
              name={id}
              choices={CHOICES[id]}
              value={answers[id]}
              onChange={(c) => {
                setError(null)
                set(id, c)
              }}
              labelFor={(c) => t(`benefits.a.${id}.${c}`)}
              errorId={errorId}
              error={error}
            />
          )}
        </QuestionShell>
      </div>
    </>
  )
}

function PatternChip({ pattern }) {
  const t = useT()
  return (
    <span className={`inline-flex items-center gap-2 rounded-full border-2 border-ink px-3 py-1 text-body-sm font-extrabold ${PATTERN_CHIP[pattern]}`}>
      <span aria-hidden className={`h-3 w-3 shrink-0 rounded-full border-2 border-ink ${PATTERN_DOT[pattern]}`} />
      {t(`benefits.pattern.${pattern}`)}
    </span>
  )
}

function Outcome({ result, onFreeze, onRestart, onEdit }) {
  const t = useT()
  const [openId, setOpenId] = useState(null)
  const { crisis, counts, results, limits } = result
  const outcome = crisis ? 'crisis' : counts.likely > 0 ? 'likely' : 'worth'
  const vars = {
    fairFaresLimit: money(t, limits.fairFares),
    heapMonthly: money(t, limits.heapMonthly),
    freezeLimit: money(t, limits.freeze),
  }
  const top = results.find((r) => r.pattern !== 'unlikely') || results[0]

  return (
    <>
      <div className="benefits-in">
        <OutcomeHero
          bg={crisis ? 'bg-sev-red-tint' : counts.likely > 0 ? 'bg-sev-green-tint' : 'bg-sev-amber-tint'}
          level={crisis ? 'red' : counts.likely > 0 ? 'green' : 'yellow'}
          eyebrow={t('benefits.heading')}
          title={t(`benefits.outcome.${outcome}`)}
          blurb={t(`benefits.blurb.${outcome}`, {
            likely: counts.likely,
            worth: counts.worth,
            unlikely: counts.unlikely,
          })}
          disclaimer={t('benefits.disclaimer')}
          mood={crisis ? 'worried' : counts.likely > 0 ? 'happy' : 'mixed'}
          visual={
            <StackBar
              segments={[
                { value: counts.likely, label: t('benefits.summary.likely'), display: t.num(counts.likely), tone: 'sevGreen', pattern: 'solid' },
                { value: counts.worth, label: t('benefits.summary.worth'), display: t.num(counts.worth), tone: 'sevAmber', pattern: 'hatch' },
                { value: counts.unlikely, label: t('benefits.summary.unlikely'), display: t.num(counts.unlikely), tone: 'ink35', pattern: 'dots' },
              ]}
            />
          }
        />
      </div>

      {/* Top program first, open, with the one yellow route. */}
      <p className="benefits-in text-meta font-bold uppercase tracking-widest text-ink/70">{t('benefits.topFirst')}</p>
      <ProgramCard result={top} vars={vars} onFreeze={onFreeze} primary />

      <section aria-labelledby="benefits-ranked" className="benefits-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="benefits-ranked" className="text-h2 font-extrabold">{t('benefits.ranked.heading')}</h2>
        <p className="mt-1 text-ink/80">{t('benefits.ranked.note')}</p>
        <ol className="mt-4 grid gap-2">
          {results.map((r, i) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => {
                  setOpenId(r.id)
                  requestAnimationFrame(() =>
                    document
                      .getElementById(`benefits-${r.id}`)
                      ?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' }),
                  )
                }}
                className="surface-flat press flex min-h-12 w-full items-center gap-3 bg-canvas px-3 py-2 text-start"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-ink bg-canvas font-display text-body-sm font-extrabold">
                  {t.num(i + 1)}
                </span>
                <span className="min-w-0 flex-1 font-display font-extrabold">{t(`benefits.prog.${r.id}.name`)}</span>
                <PatternChip pattern={r.pattern} />
              </button>
            </li>
          ))}
        </ol>
      </section>

      <div className="benefits-in">
        <OfficialRoutes
          heading={t('checker.official')}
          primaryFirst={false}
          routes={[
            {
              id: 'access',
              href: BENEFIT_PROGRAMS.access.href,
              icon: Landmark,
              label: t('benefits.route.access'),
              note: t('benefits.route.access.note'),
            },
            {
              id: 'helpline',
              href: 'tel:311',
              icon: Phone,
              external: false,
              label: t('benefits.route.helpline'),
              note: t('benefits.route.helpline.note'),
            },
          ]}
        />
      </div>

      <div className="benefits-in">
        <ReceiptCard
          tool={t('benefits.heading')}
          filename="benefits-result.txt"
          lines={[
            ...results
              .filter((r) => r.pattern !== 'unlikely')
              .map((r) => ({ label: t(`benefits.prog.${r.id}.name`), value: t(`benefits.pattern.${r.pattern}`) })),
            { label: t('checker.receipt.nextRoute'), value: t(`benefits.route.${top.id}`) },
            t('benefits.disclaimer'),
          ]}
        />
      </div>

      {results
        .filter((r) => r.id !== top.id)
        .map((r) => (
          <ProgramCard
            key={r.id}
            result={r}
            vars={vars}
            onFreeze={onFreeze}
            open={openId === r.id}
            onToggle={() => setOpenId(openId === r.id ? null : r.id)}
          />
        ))}

      <div className="benefits-in flex flex-wrap items-center gap-2">
        <button type="button" onClick={onEdit} className="btn-secondary press">
          {t('benefits.edit')}
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="flex min-h-12 items-center px-2 font-bold underline decoration-2 underline-offset-4"
        >
          {t('benefits.restart')}
        </button>
      </div>
      <p className="benefits-in text-center text-body-sm text-ink/70">{t('benefits.sources')}</p>
    </>
  )
}

function ProgramCard({ result, vars, onFreeze, primary = false, open = false, onToggle }) {
  const t = useT()
  const { id, pattern, reasons } = result
  const program = BENEFIT_PROGRAMS[id]
  const Icon = program.icon
  const body = (
    <>

      <ul className="mt-4 grid gap-2">
        {reasons.map((reason) => (
          <li key={reason} className="surface-flat bg-canvas p-3 font-semibold">
            {t(`benefits.reason.${reason}`, vars)}
          </li>
        ))}
      </ul>

      <h3 className="mt-5 text-h3 font-extrabold">{t('benefits.pays.heading')}</h3>
      <p className="mt-1 text-ink/80">{t(`benefits.prog.${id}.pays`, vars)}</p>

      <h3 className="mt-5 text-h3 font-extrabold">{t('benefits.docs.heading')}</h3>
      <div className="mt-2">
        <EvidenceList
          items={Array.from({ length: program.docs }, (_, i) => t(`benefits.prog.${id}.doc${i + 1}`, vars))}
        />
      </div>

      {program.status && (
        <p className="surface-flat mt-4 bg-canvas p-3 font-semibold">{t(`benefits.status.${id}`)}</p>
      )}

      <div className="mt-5">
        {id === 'freeze' ? (
          onFreeze ? (
            <button type="button" onClick={onFreeze} className={`${primary ? 'btn-primary' : 'btn-secondary'} press`}>
              <Snowflake aria-hidden size={18} strokeWidth={2.5} className="shrink-0" />
              {t('benefits.route.freeze')}
            </button>
          ) : (
            <a href="?tool=freeze" className={`${primary ? 'btn-primary' : 'btn-secondary'} press inline-flex`}>
              <Snowflake aria-hidden size={18} strokeWidth={2.5} className="shrink-0" />
              {t('benefits.route.freeze')}
            </a>
          )
        ) : (
          <a
            href={program.href}
            target="_blank"
            rel="noopener noreferrer"
            className={`${primary ? 'btn-primary' : 'btn-secondary'} press w-full justify-start`}
          >
            <Landmark aria-hidden size={18} strokeWidth={2.5} className="shrink-0" />
            <span className="min-w-0 text-start">
              <span className="block font-display font-extrabold">{t(`benefits.route.${id}`)}</span>
              <span className="block text-body-sm font-semibold text-ink/80">{t(`benefits.route.${id}.note`)}</span>
            </span>
          </a>
        )}
      </div>
    </>
  )
  return (
    <section
      id={`benefits-${id}`}
      aria-labelledby={`benefits-${id}-heading`}
      className="benefits-in surface-card scroll-mt-4 bg-paper p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border-2 border-ink bg-canvas">
          <Icon aria-hidden size={22} strokeWidth={2.5} />
        </span>
        <h2 id={`benefits-${id}-heading`} className="min-w-0 flex-1 text-h2 font-extrabold">
          {t(`benefits.prog.${id}.name`)}
        </h2>
        <PatternChip pattern={pattern} />
      </div>
      {primary ? (
        body
      ) : (
        <MoreDetail
          className="mt-2"
          showLabel={t('visual.moreDetail')}
          hideLabel={t('visual.lessDetail')}
          defaultOpen={open}
          key={String(open)}
        >
          {body}
        </MoreDetail>
      )}
    </section>
  )
}
