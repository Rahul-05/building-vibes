import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import {
  Check,
  ChevronDown,
  ClipboardList,
  ExternalLink,
  FileText,
  Phone,
  RefreshCw,
  Snowflake,
} from 'lucide-react'
import { FlagDot } from './FlagSummary.jsx'
import {
  CheckerTopBar,
  ChoiceList,
  IntroHero,
  MoneyField,
  OfficialRoutes,
  OutcomeHero,
  QuestionShell,
  ReceiptCard,
  StatTile,
  StepNav,
} from './CheckerKit.jsx'
import { GlanceStat, Pictogram, RentLines } from './VisualKit.jsx'
import { assessFreeze, parseAmount } from '../lib/freeze.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'

// Official pages only (checked Nov 25, 2026).
export const FREEZE_ROUTES = [
  { id: 'official', href: 'https://www.nyc.gov/site/rentfreeze/index.page' },
  {
    id: 'report',
    href: 'https://www.nyc.gov/assets/rentfreeze/downloads/pdf/2025-scrie_drie_report.pdf',
  },
]

const STEPS = ['who', 'home', 'income', 'burden']
const CHOICES = {
  who: ['senior', 'disability', 'neither', 'unsure'],
  home: ['stabilized', 'controlled', 'mitchell', 'unsure', 'none'],
  income: ['under', 'over', 'unsure'],
  burden: ['over', 'under', 'unsure'],
}
const EMPTY = { who: null, home: null, income: null, burden: null }

// Figures verified Nov 25, 2026 against the NYC Dept. of Finance 2025 Report on the
// New York City Rent Freeze Program (published June 2025): 2023 is the most recent
// year with complete data. Missing out is the arithmetic gap, 158214 minus 67132.
const STATS = [
  { value: 158214, label: 'freeze.stats.eligible', kind: 'num' },
  { value: 67132, label: 'freeze.stats.receiving', kind: 'num' },
  { value: '42.4%', label: 'freeze.stats.rate', kind: 'text' },
  { value: 91082, label: 'freeze.stats.missing', kind: 'num' },
]

const money = (t, n) => `$${t.num(Math.round(n * 100) / 100)}`

// "Freeze My Rent": the NYC Rent Freeze Program (SCRIE/DRIE) in plain language.
// One question per screen, then a pattern match (never a verdict), the official
// application route, and a receipt. The calculator/checklist/facts live in a
// disclosure below; the skip link opens it without answering anything.
// Rule based (src/lib/freeze.js); answers stay in state, never stored or in a URL.
// initial: { answers } opens straight on the result (used by the SSR check).
export default function FreezeCheck({ onClose, initial }) {
  const t = useT()
  const [answers, setAnswers] = useState(initial?.answers || EMPTY)
  const [step, setStep] = useState(initial?.answers ? STEPS.length : 0)
  const [skipped, setSkipped] = useState(false)
  const [referenceOpen, setReferenceOpen] = useState(false)
  const [calc, setCalc] = useState({ now: '', frozen: '' })
  const done = step >= STEPS.length && !skipped
  const result = useMemo(() => (done ? assessFreeze(answers) : null), [done, answers])
  const root = useRef(null)
  const referenceRef = useRef(null)

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.from('.freeze-in', { y: 6, opacity: 0, duration: 0.35, ease: 'power3.out', clearProps: 'transform' })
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
    setSkipped(false)
    go(0)
  }
  const openReference = () => {
    setReferenceOpen(true)
    requestAnimationFrame(() =>
      referenceRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' }),
    )
  }
  const skipQuiz = () => {
    setSkipped(true)
    setStep(STEPS.length)
    openReference()
  }
  const answerQuestions = () => {
    setSkipped(false)
    go(0)
  }

  const nowN = parseAmount(calc.now)
  const frozenN = parseAmount(calc.frozen)
  const gap = nowN != null && frozenN != null ? nowN - frozenN : null

  return (
    <div ref={root} className="mx-auto w-full max-w-3xl scroll-mt-4 space-y-6 px-4 pb-16 sm:px-6">
      <CheckerTopBar title={t('freeze.heading')} onClose={onClose} />

      {step === 0 && !skipped && (
        <div className="freeze-in">
          <IntroHero
            icon={Snowflake}
            title={t('freeze.heading')}
            intro={t('freeze.intro')}
            privacy={t('freeze.privacy')}
            visual={
              <RentLines
                flatLabel={t('freeze.lines.flat')}
                risingLabel={t('freeze.lines.rising')}
                gapLabel={t('freeze.lines.gap')}
              />
            }
          />
        </div>
      )}

      {done ? (
        <Outcome result={result} gap={gap} onRestart={restart} onEdit={() => go(0)} onCalculator={openReference} />
      ) : skipped ? (
        <section className="freeze-in surface-card bg-paper p-5 sm:p-6">
          <h1 className="text-h1 font-extrabold">{t('freeze.heading')}</h1>
          <p className="mt-2 text-ink/80">{t('freeze.calc.intro')}</p>
          <button type="button" onClick={answerQuestions} className="btn-primary press mt-4">
            {t('checker.answerQuestions')}
          </button>
        </section>
      ) : (
        <Question step={step} answers={answers} set={set} go={go} onSkip={skipQuiz} />
      )}

      {/* Reference material stands on its own behind an honest header; the skip
          link opens it. Content stays in the DOM for find-in-page and print. */}
      <div ref={referenceRef} className="freeze-in scroll-mt-4">
        <button
          type="button"
          aria-expanded={referenceOpen}
          aria-controls="freeze-reference"
          onClick={() => setReferenceOpen((o) => !o)}
          className="surface-card press flex min-h-12 w-full items-center gap-3 bg-paper p-4 text-start sm:p-5"
        >
          <ClipboardList aria-hidden size={22} strokeWidth={2.5} className="shrink-0" />
          <span className="min-w-0 flex-1 font-display text-h3 font-extrabold">
            {referenceOpen ? t('checker.reference.hide') : t('checker.reference.show')}
          </span>
          <ChevronDown
            aria-hidden
            size={22}
            strokeWidth={2.75}
            className={`shrink-0 transition-transform ${referenceOpen ? 'rotate-180' : ''}`}
          />
        </button>
        <div id="freeze-reference" hidden={!referenceOpen} className="mt-6 space-y-6">
          <StatsStrip />
          <Calculator calc={calc} setCalc={setCalc} gap={gap} />
          <Checklist />
          <Renewal />
        </div>
      </div>

      <p className="freeze-in text-center text-body-sm text-ink/70">{t('freeze.sources')}</p>
      <p className="freeze-in text-center text-body-sm font-bold">{t('freeze.disclaimer')}</p>
    </div>
  )
}

function Question({ step, answers, set, go, onSkip }) {
  const t = useT()
  const id = STEPS[step]
  const value = answers[id]
  const [error, setError] = useState(null)
  const [errorNonce, setErrorNonce] = useState(0)
  useEffect(() => setError(null), [step])

  const submit = () => {
    if (value == null) {
      setError(t('checker.error.choose'))
      setErrorNonce((n) => n + 1)
      return
    }
    go(step + 1)
  }

  return (
    <div className="freeze-in">
      <QuestionShell
        step={step}
        total={STEPS.length}
        title={t(`freeze.q.${id}`)}
        help={t(`freeze.q.${id}.help`)}
        error={error}
        errorNonce={errorNonce}
        onSubmit={submit}
        nav={
          <StepNav
            onBack={step > 0 ? () => go(step - 1) : null}
            onSkip={step === 0 ? onSkip : null}
            skipLabel={t('freeze.skip')}
            nextLabel={id === 'burden' ? t('checker.seeResult') : t('checker.next')}
          />
        }
      >
        {(errorId) => (
          <ChoiceList
            name={id}
            choices={CHOICES[id]}
            value={value}
            onChange={(c) => {
              setError(null)
              set(id, c)
            }}
            labelFor={(c) => t(`freeze.a.${id}.${c}`)}
            errorId={errorId}
            error={error}
          />
        )}
      </QuestionShell>
    </div>
  )
}

function Outcome({ result, gap, onRestart, onEdit, onCalculator }) {
  const t = useT()
  const level = result.level
  const heroBg = level === 'green' ? 'bg-sev-green-tint' : level === 'yellow' ? 'bg-sev-amber-tint' : 'bg-sev-red-tint'
  return (
    <div className="space-y-6">
      <div className="freeze-in">
        <OutcomeHero
          bg={heroBg}
          level={level}
          eyebrow={t('freeze.heading')}
          title={t(`freeze.level.${level}`)}
          blurb={t(`freeze.blurb.${level}`)}
          bigValue={gap != null && gap > 0 ? money(t, gap) : null}
          bigLabel={gap != null && gap > 0 ? `${t('freeze.calc.monthly')} · ${t('freeze.calc.estimate')}` : null}
          disclaimer={t('freeze.disclaimer')}
          visual={
            <RentLines
              flatLabel={t('freeze.lines.flat')}
              risingLabel={t('freeze.lines.rising')}
              gapLabel={t('freeze.lines.gap')}
            />
          }
        />
      </div>

      <div className="freeze-in">
        <OfficialRoutes
          heading={t('checker.official')}
          routes={[
            {
              id: 'apply',
              href: FREEZE_ROUTES[0].href,
              icon: FileText,
              label: t('freeze.next.apply'),
              note: t('freeze.next.applyBody'),
            },
            {
              id: 'hotline',
              href: 'tel:311',
              external: false,
              icon: Phone,
              label: t('freeze.next.hotline'),
              note: t('freeze.next.hotlineBody'),
            },
          ]}
        />
      </div>

      <div className="freeze-in">
        <ReceiptCard
          tool={t('freeze.heading')}
          filename="rent-freeze-result.txt"
          lines={[
            { label: t('checker.receipt.result'), value: t(`freeze.level.${level}`) },
            ...(gap != null && gap > 0
              ? [{ label: t('freeze.calc.monthly'), value: `${money(t, gap)} (${t('freeze.calc.estimate')})` }]
              : []),
            { label: t('checker.receipt.nextRoute'), value: t('freeze.next.apply') },
            t('freeze.disclaimer'),
          ]}
        />
      </div>

      <section className="freeze-in surface-card bg-paper p-5 sm:p-6">
        <h2 className="text-h2 font-extrabold">{t('freeze.decides.heading')}</h2>
        <ul className="mt-4 grid gap-3">
          {result.reasons.map((r) => (
            <li key={r} className="flex items-start gap-3">
              <Check aria-hidden size={20} strokeWidth={3} className="mt-0.5 shrink-0 text-sev-green-ink" />
              <span>{t(`freeze.reason.${r}`)}</span>
            </li>
          ))}
          {result.pointsAway.map((r) => (
            <li key={`away-${r}`} className="flex items-start gap-3">
              <FlagDot level="red" size="mt-1 h-4 w-4" />
              <span>
                <span className="sr-only">{t('level.red')}: </span>
                {t(`freeze.away.${r}`)}
              </span>
            </li>
          ))}
          {result.unsure && (
            <li className="flex items-start gap-3">
              <FlagDot level="yellow" size="mt-1 h-4 w-4" />
              <span>
                <span className="sr-only">{t('level.yellow')}: </span>
                {t('freeze.unsure.note')}
              </span>
            </li>
          )}
          {result.reasons.length === 0 && result.pointsAway.length === 0 && !result.unsure && (
            <li className="text-ink/80">{t('freeze.blurb.yellow')}</li>
          )}
        </ul>
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={onCalculator} className="btn-secondary press">
            {t('freeze.calc.heading')}
          </button>
          <button type="button" onClick={onEdit} className="btn-secondary press">
            {t('freeze.edit')}
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="flex min-h-12 items-center px-2 font-bold underline decoration-2 underline-offset-4"
          >
            {t('freeze.restart')}
          </button>
        </div>
      </section>
    </div>
  )
}

function StatsStrip() {
  const t = useT()
  return (
    <section className="surface-card bg-paper p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-h2 font-extrabold">
        <Snowflake aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('freeze.stats.heading')}
      </h2>
      {/* Denominator-10 pictogram: 67,132 / 158,214 = 42.4% ≈ 4 of 10.
          Exact numbers stay as text right beside it. */}
      <div className="mt-5">
        <GlanceStat
          value="42.4%"
          label={t('freeze.pictogram.label')}
          caveat={t('freeze.pictogram.exact', { receiving: t.num(67132), eligible: t.num(158214) })}
          pictogram={{ filled: 4, total: 10 }}
        />
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3">
        {STATS.map((s) => (
          <StatTile key={s.label} value={s.kind === 'text' ? s.value : t.num(s.value)} label={t(s.label)} />
        ))}
      </div>
      <p className="mt-4 text-body-sm text-ink/70">{t('freeze.stats.source')}</p>
      <a
        href={FREEZE_ROUTES[1].href}
        target="_blank"
        rel="noreferrer"
        className="mt-1 inline-flex min-h-11 items-center gap-1 text-body-sm font-bold underline decoration-2 underline-offset-4"
      >
        {t('freeze.official')} <ExternalLink aria-hidden size={15} strokeWidth={2.5} />
      </a>
    </section>
  )
}

function Calculator({ calc, setCalc, gap }) {
  const t = useT()
  return (
    <section className="surface-card bg-paper p-5 sm:p-6">
      <h2 className="text-h2 font-extrabold">{t('freeze.calc.heading')}</h2>
      <p className="mt-2 text-ink/80">{t('freeze.calc.intro')}</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <MoneyField
          label={t('freeze.calc.now')}
          value={calc.now}
          onChange={(v) => setCalc((c) => ({ ...c, now: v }))}
        />
        <MoneyField
          label={t('freeze.calc.frozen')}
          value={calc.frozen}
          onChange={(v) => setCalc((c) => ({ ...c, frozen: v }))}
        />
      </div>
      {gap != null && gap > 0 && (
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="surface-flat bg-canvas px-3 py-4 text-center">
            <span className="block font-display text-h1 font-extrabold" dir="ltr">{money(t, gap)}</span>
            <span className="mt-1 block text-meta font-bold leading-tight text-ink/70">{t('freeze.calc.monthly')}</span>
          </div>
          <div className="surface-flat bg-canvas px-3 py-4 text-center">
            <span className="block font-display text-h1 font-extrabold" dir="ltr">{money(t, gap * 12)}</span>
            <span className="mt-1 block text-meta font-bold leading-tight text-ink/70">{t('freeze.calc.yearly')}</span>
          </div>
        </div>
      )}
      {gap != null && gap <= 0 && <p className="mt-5 font-bold">{t('freeze.calc.noGap')}</p>}
      <p className="mt-4 text-body-sm text-ink/70">
        <span className="pill bg-canvas px-2 py-0.5 text-meta font-bold text-ink">{t('freeze.calc.estimate')}</span>{' '}
        {t('freeze.calc.context')}
      </p>
    </section>
  )
}

function Checklist() {
  const t = useT()
  return (
    <section className="surface-card bg-paper p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-h2 font-extrabold">
        <ClipboardList aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('freeze.check.heading')}
      </h2>
      <p className="mt-2 text-ink/80">{t('freeze.check.intro')}</p>
      <ul className="mt-4 grid gap-3">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <li key={n} className="flex items-start gap-3">
            <span
              aria-hidden
              className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-ink bg-canvas text-meta font-extrabold text-ink"
            >
              {t.num(n)}
            </span>
            <span>{t(`freeze.check.${n}`)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Renewal() {
  const t = useT()
  return (
    <section className="surface-card bg-paper p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-h2 font-extrabold">
        <RefreshCw aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('freeze.renew.heading')}
      </h2>
      <ul className="mt-4 grid gap-3 text-ink/80">
        <li>{t('freeze.renew.1')}</li>
        <li>{t('freeze.renew.2')}</li>
        <li>{t('freeze.renew.3')}</li>
      </ul>
    </section>
  )
}
