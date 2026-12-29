import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ClipboardList, Footprints, Landmark, Ticket, TicketCheck } from 'lucide-react'
import {
  CheckerDetail, CheckerTopBar, ChoiceList, EvidenceList, IntroHero, MoneyField, NextStep,
  OfficialRoutes, OutcomeHero, QuestionShell, ReceiptCard, StepNav,
} from './CheckerKit.jsx'
import { SEVERITY_BG } from './FlagSummary.jsx'
import { AMI_YEAR, HOUSEHOLD_SIZES, assessLottery } from '../lib/lottery.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'
import { LotteryIntroPicture, LotteryResultPicture } from './CheckerPictures.jsx'

const EMPTY = { household: null, income: '' }
const STEPS = ['household', 'income']

// Official routes only (verified Dec 15, 2026; see src/lib/lottery.js).
// Housing Connect is where profiles and applications live; this tool never
// applies for anyone and never sees a Housing Connect account.
export const LOTTERY_ROUTES = [
  { id: 'connect', href: 'https://housingconnect.nyc.gov/PublicWeb/', icon: TicketCheck },
  { id: 'hpd', href: 'https://www.nyc.gov/assets/hpd/downloads/pdfs/services/affordable-housing-income-eligibility.pdf', icon: Landmark },
]

// "Affordable lottery pre-check": two questions, band pattern, document
// checklist. Deterministic (src/lib/lottery.js); answers stay in state, never
// stored or in a URL. initial opens straight on the result (SSR check).
export default function LotteryCheck({ onClose, initial }) {
  const t = useT()
  const [answers, setAnswers] = useState(initial?.answers || EMPTY)
  const [step, setStep] = useState(initial?.answers ? STEPS.length : 0)
  const done = step >= STEPS.length
  const result = useMemo(
    () => (done ? assessLottery({ household: answers.household, income: parseIncome(answers.income) }) : null),
    [done, answers],
  )
  const root = useRef(null)

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.from('.lottery-in', { y: 6, opacity: 0, duration: 0.35, ease: 'power3.out', clearProps: 'transform' })
    }, root)
    return () => ctx.revert()
  }, [step])

  const go = (to) => {
    setStep(to)
    root.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
  }

  return (
    <div ref={root} className="mx-auto w-full max-w-3xl scroll-mt-4 space-y-6 px-4 pb-16 sm:px-6">
      <CheckerTopBar title={t('lottery.heading')} onClose={onClose} />
      {done ? (
        <Outcome result={result} onRestart={() => { setAnswers(EMPTY); go(0) }} onEdit={() => go(0)} />
      ) : (
        <Question step={step} answers={answers} setAnswers={setAnswers} go={go} />
      )}
    </div>
  )
}

function parseIncome(raw) {
  const n = Number(String(raw ?? '').replace(/[^0-9.]/g, ''))
  return Number.isFinite(n) ? n : NaN
}

function Question({ step, answers, setAnswers, go }) {
  const t = useT()
  const id = STEPS[step]
  const [error, setError] = useState(null)
  const [errorNonce, setErrorNonce] = useState(0)
  const submit = () => {
    if (id === 'household' && answers.household == null) {
      setError(t('checker.error.choose'))
      setErrorNonce((n) => n + 1)
      return
    }
    if (id === 'income' && (answers.income === '' || Number.isNaN(parseIncome(answers.income)))) {
      setError(t('lottery.error.income'))
      setErrorNonce((n) => n + 1)
      return
    }
    setError(null)
    go(step + 1)
  }
  return (
    <>
      {step === 0 && (
        <div className="lottery-in">
          <IntroHero
            icon={Ticket}
            title={t('lottery.heading')}
            intro={t('lottery.intro', { year: String(AMI_YEAR) })}
            privacy={t('lottery.privacy')}
            visual={<LotteryIntroPicture />}
          />
        </div>
      )}
      <div className="lottery-in">
        <QuestionShell
          step={step}
          total={STEPS.length}
          title={t(`lottery.q.${id}`)}
          help={t(`lottery.q.${id}.help`)}
          error={error}
          errorNonce={errorNonce}
          onSubmit={submit}
          nav={
            <StepNav
              onBack={step > 0 ? () => go(step - 1) : null}
              nextLabel={step === STEPS.length - 1 ? t('checker.seeResult') : t('checker.next')}
            />
          }
        >
          {(errorId) =>
            id === 'household' ? (
              <ChoiceList
                name="household"
                choices={HOUSEHOLD_SIZES}
                value={answers.household}
                onChange={(v) => { setError(null); setAnswers((a) => ({ ...a, household: v })) }}
                labelFor={(v) => (v === 8 ? t('lottery.household.8') : t.num(v))}
                errorId={errorId}
                error={error}
              />
            ) : (
              <MoneyField
                label={t('lottery.income.label')}
                value={answers.income}
                onChange={(v) => { setError(null); setAnswers((a) => ({ ...a, income: v })) }}
                errorId={errorId}
                error={error}
                placeholder="45000"
              />
            )
          }
        </QuestionShell>
      </div>
    </>
  )
}

function Outcome({ result, onRestart, onEdit }) {
  const t = useT()
  const money = (n) => `$${t.num(Math.round(n))}`
  return (
    <>
      <div className="lottery-in">
        <OutcomeHero
          bg={SEVERITY_BG[result.level]}
          level={result.level}
          eyebrow={t('lottery.heading')}
          title={t(`lottery.level.${result.level}`)}
          blurb={t(`lottery.blurb.${result.level}`)}
          bigValue={`${t.num(result.pctAmi)}%`}
          bigLabel={t('lottery.hero.band', { n: result.household })}
          disclaimer={t('lottery.disclaimer', { year: String(AMI_YEAR) })}
          mood={result.mood}
          visual={<LotteryResultPicture result={result} />}
        />
      </div>
      <div className="lottery-in">
        <OfficialRoutes
          heading={t('checker.official')}
          routes={LOTTERY_ROUTES.map((r) => ({
            ...r,
            label: t(`lottery.route.${r.id}`),
            note: t(`lottery.route.${r.id}.note`),
          }))}
        />
      </div>
      <section aria-labelledby="lottery-ceilings" className="lottery-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="lottery-ceilings" className="flex items-center gap-2 text-h2 font-bold">
          <TicketCheck aria-hidden strokeWidth={2} className="shrink-0" />
          {t('lottery.ceilings.heading', { n: result.household })}
        </h2>
        <CheckerDetail>
        <p className="mt-2 font-bold">{t(`lottery.bandName.${result.bandName}`)}</p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {result.ceilings.map((c) => (
            <li
              key={c.band}
              className={`surface-flat px-3 py-2 font-semibold ${c.under ? 'bg-canvas' : 'bg-paper text-ink/70'}`}
            >
              {t(c.under ? 'lottery.ceiling.under' : 'lottery.ceiling.over', {
                band: c.band,
                ceiling: money(c.ceiling),
              })}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-body-sm text-ink/80">{t('lottery.ceilings.note', { year: String(AMI_YEAR) })}</p>
        <h3 className="mt-5 text-h3 font-bold">{t('lottery.units.heading', { n: result.household })}</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          {result.unitSizes.map((u) => (
            <span key={u} className="chip bg-canvas">{t(`lottery.unit.${u}`)}</span>
          ))}
        </div>
        <p className="mt-2 text-body-sm text-ink/80">{t('lottery.units.note')}</p>
        </CheckerDetail>
      </section>
      <section aria-labelledby="lottery-docs" className="lottery-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="lottery-docs" className="flex items-center gap-2 text-h2 font-bold">
          <ClipboardList aria-hidden strokeWidth={2} className="shrink-0" /> {t('lottery.docs.heading')}
        </h2>
        <CheckerDetail>
        <p className="mt-1 text-ink/80">{t('lottery.docs.intro')}</p>
        <div className="mt-4">
          <EvidenceList items={['id', 'income', 'tax', 'bank', 'household', 'voucher'].map((k) => t(`lottery.doc.${k}`))} />
        </div>
        </CheckerDetail>
      </section>
      <section aria-labelledby="lottery-next" className="lottery-in surface-card bg-paper p-5 sm:p-6">
        <h2 id="lottery-next" className="flex items-center gap-2 text-h2 font-bold">
          <Footprints aria-hidden strokeWidth={2} className="shrink-0" /> {t('lottery.next.heading')}
        </h2>
        <CheckerDetail>
        <ol className="mt-5 grid gap-4">
          {[1, 2, 3].map((n) => (
            <NextStep key={n} n={n} title={t(`lottery.next.${n}.title`)}>
              <p className="font-semibold">{t(`lottery.next.${n}.body`)}</p>
            </NextStep>
          ))}
        </ol>
        </CheckerDetail>
      </section>
      <div className="lottery-in">
        <ReceiptCard
          tool={t('lottery.heading')}
          filename="lottery-precheck.txt"
          lines={[
            { label: t('checker.receipt.result'), value: t(`lottery.level.${result.level}`) },
            { label: t('lottery.receipt.result'), value: `${result.pctAmi}% AMI · ${t(`lottery.bandName.${result.bandName}`)}` },
            { label: t('checker.receipt.nextRoute'), value: t('lottery.route.connect') },
            t('lottery.disclaimer', { year: String(AMI_YEAR) }),
          ]}
        />
      </div>
      <div className="lottery-in flex flex-wrap items-center gap-2">
        <button type="button" onClick={onEdit} className="btn-secondary press">{t('lottery.edit')}</button>
        <button
          type="button"
          onClick={onRestart}
          className="flex min-h-12 items-center px-2 font-bold underline decoration-1 underline-offset-4"
        >
          {t('lottery.restart')}
        </button>
      </div>
      <p className="lottery-in text-center text-body-sm text-ink/70">{t('lottery.sources')}</p>
    </>
  )
}
