import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ArrowRight, HandCoins, KeyRound, Landmark, Phone, Scale, ShieldAlert, Users } from 'lucide-react'
import {
  CheckerDetail, CheckerTopBar, ChoiceList, EvidenceList, IntroHero, LetterCard, MoneyField,
  OfficialRoutes, OutcomeHero, QuestionShell, ReceiptCard, StatTile, StepNav,
} from './CheckerKit.jsx'
import { BUYOUT_FLAGS, assessBuyout, assessRoommate, assessSublet, parseMoney } from '../lib/buyout.js'
import { BuyoutModeMini, BuyoutResultPicture, RoommateResultPicture, SubletResultPicture } from './CheckerPictures.jsx'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'

// Three sub-tools in one overlay: buyout evaluator, roommate share, and
// sublet/assignment timeline. Each is guided one question at a time, answer
// first on the result, letters never collapsed. Deterministic math in
// src/lib/buyout.js; answers stay in state, never stored or in a URL, and
// market rent is always the visitor's own estimate. initial: SSR check.
const MODES = [
  { id: 'buyout', icon: HandCoins },
  { id: 'roommate', icon: Users },
  { id: 'sublet', icon: KeyRound },
]
const STEPS = {
  buyout: ['numbers', 'stay', 'flags'],
  roommate: ['roomHome', 'roomMoney'],
  sublet: ['subDates', 'subRent'],
}
const EMPTY = {
  offer: '', current: '', market: '', moving: '', years: '', regulated: null, flags: [],
  named: '1', occupants: '1', rent: '', charged: '',
  mailDate: '', extraDate: '', startDate: '', months: '', priorMonths: '',
  subRent: '', subCharged: '', furnished: 'no',
}
const REGULATED = ['stabilized', 'controlled', 'market', 'unsure']
const money = (t, n) => `$${t.num(Math.round(n))}`

export const BUYOUT_ROUTES = {
  hpd: 'https://www.nyc.gov/site/hpd/services-and-information/tenant-harassment.page',
  ag: 'https://ag.ny.gov/publications/tenant-harassment-nyc',
  hcr: 'https://hcr.ny.gov/leases',
  legal: 'https://www.nyc.gov/site/hra/help/legal-services-for-tenants.page',
  law235: 'https://www.nysenate.gov/legislation/laws/RPP/235-F',
  law226: 'https://www.nysenate.gov/legislation/laws/RPP/226-B',
}

export default function BuyoutCheck({ onClose, initial }) {
  const t = useT()
  const [mode, setMode] = useState(initial?.mode || 'buyout')
  const [answers, setAnswers] = useState(initial?.answers || EMPTY)
  const [step, setStep] = useState(initial?.answers ? STEPS[initial.mode || 'buyout'].length : 0)
  const steps = STEPS[mode]
  const done = step >= steps.length
  const root = useRef(null)

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.from('.buyout-in', { y: 6, opacity: 0, duration: 0.35, ease: 'power3.out', clearProps: 'transform' })
    }, root)
    return () => ctx.revert()
  }, [step, mode])

  const set = (key, value) => setAnswers((a) => ({ ...a, [key]: value }))
  const go = (to) => {
    setStep(to)
    root.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
  }
  const pickMode = (id) => {
    setMode(id)
    setStep(0)
    root.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
  }
  const restart = () => {
    setAnswers(EMPTY)
    go(0)
  }

  return (
    <div ref={root} className="mx-auto w-full max-w-3xl scroll-mt-4 space-y-6 px-4 pb-16 sm:px-6">
      <CheckerTopBar title={t('buyout.heading')} onClose={onClose} />
      {done ? (
        <Outcome mode={mode} answers={answers} onRestart={restart} onEdit={() => go(0)} onMode={pickMode} />
      ) : (
        <Question mode={mode} step={step} answers={answers} set={set} go={go} onMode={pickMode} />
      )}
    </div>
  )
}

function ModePicker({ mode, onMode }) {
  const t = useT()
  return (
    <section aria-label={t('buyout.pickMode')} className="buyout-in surface-card bg-paper p-5 sm:p-6">
      <h2 className="text-h2 font-bold">{t('buyout.pickMode')}</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label={t('buyout.pickMode')}>
        {MODES.map(({ id, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={mode === id}
            onClick={() => onMode(id)}
            className={`surface-flat press min-h-12 p-4 text-start ${mode === id ? 'selected-choice' : 'bg-paper hover:border-ink/30'}`}
          >
            <span className="icon-tile"><Icon aria-hidden size={24} strokeWidth={2} /></span>
            <span className="mt-2 block text-h3 font-bold leading-tight">{t(`buyout.mode.${id}`)}</span>
            <span className="mt-1 block text-body-sm text-ink/80">{t(`buyout.mode.${id}.body`)}</span>
            <span className="mt-3 block"><BuyoutModeMini mode={id} /></span>
          </button>
        ))}
      </div>
    </section>
  )
}

function DateField({ label, value, onChange, errorId, error }) {
  return (
    <label className="block">
      <span className="label-soft">{label}</span>
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`surface-flat focus-shell mt-1 block min-h-12 w-full bg-canvas px-3 text-body font-semibold ${error ? 'border-sev-red' : ''}`}
      />
    </label>
  )
}

function CountField({ label, value, onChange }) {
  const t = useT()
  return (
    <fieldset>
      <legend className="label-soft">{label}</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {['1', '2', '3', '4'].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={value === n}
            onClick={() => onChange(n)}
            className={`chip press min-h-12 px-4 ${value === n ? 'selected-choice' : 'bg-paper'}`}
          >
            {t.num(Number(n))}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

function Question({ mode, step, answers, set, go, onMode }) {
  const t = useT()
  const id = STEPS[mode][step]
  const [error, setError] = useState(null)
  const [errorNonce, setErrorNonce] = useState(0)
  useEffect(() => setError(null), [step, mode])

  const fail = (msg) => {
    setError(msg)
    setErrorNonce((n) => n + 1)
  }
  const submit = () => {
    if (id === 'numbers' && !(parseMoney(answers.offer) > 0 && parseMoney(answers.current) > 0 && parseMoney(answers.market) > 0)) {
      return fail(t('buyout.error.numbers'))
    }
    if (id === 'stay' && (!answers.years || !answers.regulated)) return fail(t('checker.error.choose'))
    if (id === 'roomMoney' && !(parseMoney(answers.rent) > 0 && answers.regulated)) return fail(t('buyout.error.numbers'))
    if (id === 'subDates' && !(answers.mailDate && answers.startDate && parseMoney(answers.months) > 0)) {
      return fail(t('buyout.error.dates'))
    }
    if (id === 'subRent' && !answers.regulated) return fail(t('checker.error.choose'))
    go(step + 1)
  }
  const toggleFlag = (flag) => {
    setError(null)
    if (flag === 'none') return set('flags', [])
    const has = answers.flags.includes(flag)
    set('flags', has ? answers.flags.filter((f) => f !== flag) : [...answers.flags, flag])
  }

  return (
    <>
      {step === 0 && (
        <>
          <div className="buyout-in">
            <IntroHero icon={HandCoins} title={t('buyout.heading')} intro={t('buyout.intro')} privacy={t('buyout.privacy')} visual={<BuyoutModeMini mode={mode} />} />
          </div>
          <ModePicker mode={mode} onMode={onMode} />
        </>
      )}
      <div className="buyout-in">
        <QuestionShell
          step={step}
          total={STEPS[mode].length}
          title={t(`buyout.q.${id}`)}
          help={t(`buyout.q.${id}.help`)}
          error={error}
          errorNonce={errorNonce}
          onSubmit={submit}
          nav={
            <StepNav
              onBack={step > 0 ? () => go(step - 1) : null}
              nextLabel={step === STEPS[mode].length - 1 ? t('checker.seeResult') : t('checker.next')}
            />
          }
        >
          {(errorId) => (
            <div className="grid gap-4">
              {id === 'numbers' && (
                <>
                  <MoneyField label={t('buyout.field.offer')} value={answers.offer} onChange={(v) => set('offer', v)} errorId={errorId} error={error} />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <MoneyField label={t('buyout.field.current')} value={answers.current} onChange={(v) => set('current', v)} errorId={errorId} error={error} />
                    <MoneyField label={t('buyout.field.market')} value={answers.market} onChange={(v) => set('market', v)} errorId={errorId} error={error} />
                  </div>
                  <MoneyField label={t('buyout.field.moving')} value={answers.moving} onChange={(v) => set('moving', v)} />
                </>
              )}
              {id === 'stay' && (
                <>
                  <label className="block">
                    <span className="label-soft">{t('buyout.field.years')}</span>
                    <input
                      inputMode="decimal"
                      value={answers.years}
                      onChange={(e) => set('years', e.target.value)}
                      placeholder="5"
                      maxLength={4}
                      aria-invalid={error ? true : undefined}
                      aria-describedby={error ? errorId : undefined}
                      className="surface-flat focus-shell mt-1 block min-h-12 w-full bg-canvas px-3 text-body font-semibold placeholder:text-ink/70"
                    />
                  </label>
                  <p className="font-bold">{t('buyout.q.regulated')}</p>
                  <p className="-mt-2 text-body-sm text-ink/80">{t('buyout.q.regulated.help')}</p>
                  <ChoiceList name="regulated" choices={REGULATED} value={answers.regulated} onChange={(c) => { setError(null); set('regulated', c) }} labelFor={(c) => t(`buyout.a.regulated.${c}`)} errorId={errorId} error={error} />
                </>
              )}
              {id === 'flags' && (
                <div className="grid gap-3">
                  {[...BUYOUT_FLAGS, 'none'].map((flag) => {
                    const active = flag === 'none' ? answers.flags.length === 0 : answers.flags.includes(flag)
                    return (
                      <label
                        key={flag}
                        className={`surface-flat focus-shell press flex min-h-12 cursor-pointer items-center gap-3 px-4 py-3 font-bold ${active ? 'selected-choice' : 'bg-paper'}`}
                      >
                        <input type="checkbox" checked={active} onChange={() => toggleFlag(flag)} className="h-5 w-5 shrink-0 accent-ink" />
                        <span className="min-w-0">{t(`buyout.a.flags.${flag}`)}</span>
                      </label>
                    )
                  })}
                </div>
              )}
              {id === 'roomHome' && (
                <>
                  <CountField label={t('buyout.field.named')} value={answers.named} onChange={(v) => set('named', v)} />
                  <CountField label={t('buyout.field.occupants')} value={answers.occupants} onChange={(v) => set('occupants', v)} />
                </>
              )}
              {id === 'roomMoney' && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <MoneyField label={t('buyout.field.rent')} value={answers.rent} onChange={(v) => set('rent', v)} errorId={errorId} error={error} />
                    <MoneyField label={t('buyout.field.charged')} value={answers.charged} onChange={(v) => set('charged', v)} />
                  </div>
                  <p className="font-bold">{t('buyout.q.regulated')}</p>
                  <ChoiceList name="regulated" choices={REGULATED} value={answers.regulated} onChange={(c) => { setError(null); set('regulated', c) }} labelFor={(c) => t(`buyout.a.regulated.${c}`)} errorId={errorId} error={error} />
                </>
              )}
              {id === 'subDates' && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <DateField label={t('buyout.field.mailDate')} value={answers.mailDate} onChange={(v) => set('mailDate', v)} errorId={errorId} error={error} />
                    <DateField label={t('buyout.field.startDate')} value={answers.startDate} onChange={(v) => set('startDate', v)} errorId={errorId} error={error} />
                  </div>
                  <DateField label={t('buyout.field.extraDate')} value={answers.extraDate} onChange={(v) => set('extraDate', v)} />
                  <label className="block">
                    <span className="label-soft">{t('buyout.field.months')}</span>
                    <input
                      inputMode="numeric"
                      value={answers.months}
                      onChange={(e) => set('months', e.target.value)}
                      placeholder="12"
                      maxLength={3}
                      aria-invalid={error ? true : undefined}
                      aria-describedby={error ? errorId : undefined}
                      className="surface-flat focus-shell mt-1 block min-h-12 w-full bg-canvas px-3 text-body font-semibold placeholder:text-ink/70"
                    />
                  </label>
                </>
              )}
              {id === 'subRent' && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <MoneyField label={t('buyout.field.rent')} value={answers.subRent} onChange={(v) => set('subRent', v)} />
                    <MoneyField label={t('buyout.field.subCharged')} value={answers.subCharged} onChange={(v) => set('subCharged', v)} />
                  </div>
                  <label className="block">
                    <span className="label-soft">{t('buyout.field.priorMonths')}</span>
                    <input
                      inputMode="numeric"
                      value={answers.priorMonths}
                      onChange={(e) => set('priorMonths', e.target.value)}
                      placeholder="0"
                      maxLength={3}
                      className="surface-flat focus-shell mt-1 block min-h-12 w-full bg-canvas px-3 text-body font-semibold placeholder:text-ink/70"
                    />
                  </label>
                  <p className="font-bold">{t('buyout.q.furnished')}</p>
                  <ChoiceList name="furnished" choices={['yes', 'no']} value={answers.furnished} onChange={(c) => set('furnished', c)} labelFor={(c) => t(`buyout.a.furnished.${c}`)} />
                  <p className="font-bold">{t('buyout.q.regulated')}</p>
                  <ChoiceList name="regulated" choices={REGULATED} value={answers.regulated} onChange={(c) => { setError(null); set('regulated', c) }} labelFor={(c) => t(`buyout.a.regulated.${c}`)} errorId={errorId} error={error} />
                </>
              )}
            </div>
          )}
        </QuestionShell>
      </div>
    </>
  )
}

function Routes({ mode }) {
  const t = useT()
  const byMode = {
    buyout: [
      { id: 'legal', href: BUYOUT_ROUTES.legal, icon: Scale },
      { id: 'hpd', href: BUYOUT_ROUTES.hpd, icon: Landmark },
      { id: 'ag', href: BUYOUT_ROUTES.ag, icon: Landmark },
      { id: 'helpline', href: 'tel:311', icon: Phone, external: false },
    ],
    roommate: [
      { id: 'hcr', href: BUYOUT_ROUTES.hcr, icon: Landmark },
      { id: 'law235', href: BUYOUT_ROUTES.law235, icon: Scale },
      { id: 'legal', href: BUYOUT_ROUTES.legal, icon: Scale },
      { id: 'helpline', href: 'tel:311', icon: Phone, external: false },
    ],
    sublet: [
      { id: 'hcr', href: BUYOUT_ROUTES.hcr, icon: Landmark },
      { id: 'law226', href: BUYOUT_ROUTES.law226, icon: Scale },
      { id: 'legal', href: BUYOUT_ROUTES.legal, icon: Scale },
      { id: 'helpline', href: 'tel:311', icon: Phone, external: false },
    ],
  }
  return (
    <OfficialRoutes
      heading={t('checker.official')}
      routes={byMode[mode].map((r) => ({ ...r, label: t(`buyout.route.${r.id}`), note: t(`buyout.route.${r.id}.note`) }))}
    />
  )
}

function Card({ heading, children, icon: Icon, detail = false }) {
  return (
    <section className="buyout-in surface-card bg-paper p-5 sm:p-6" aria-label={heading}>
      <h2 className="flex items-center gap-2 text-h2 font-bold">
        {Icon && <Icon aria-hidden size={22} strokeWidth={2} className="shrink-0" />}
        <span className="min-w-0">{heading}</span>
      </h2>
      {detail ? <CheckerDetail className="mt-1">{children}</CheckerDetail> : <div className="mt-3">{children}</div>}
    </section>
  )
}

function Outcome({ mode, answers, onRestart, onEdit, onMode }) {
  const t = useT()
  const buyout = useMemo(() => assessBuyout(answers), [answers])
  const room = useMemo(() => assessRoommate(answers), [answers])
  const sub = useMemo(
    () => assessSublet({ ...answers, rent: answers.subRent, charged: answers.subCharged }),
    [answers],
  )
  const date = (iso) => (iso ? t.date(iso) : '—')

  let hero
  let receiptLines
  if (mode === 'buyout') {
    const level = buyout.pattern === 'pressure' || buyout.pattern === 'small' ? 'red' : buyout.pattern === 'covers' ? 'green' : 'yellow'
    hero = (
      <OutcomeHero
        bg={level === 'red' ? 'bg-sev-red-tint' : level === 'green' ? 'bg-sev-green-tint' : 'bg-sev-amber-tint'}
        level={level}
        eyebrow={t('buyout.mode.buyout')}
        title={t(`buyout.outcome.${buyout.pattern}`)}
        bigValue={money(t, buyout.offer)}
        bigLabel={t('buyout.stat.offer')}
        blurb={buyout.pattern === 'nodiff' ? t('buyout.blurb.nodiff') : t('buyout.blurb.buyout', {
          offer: money(t, buyout.offer), diff: money(t, Math.max(0, buyout.monthlyDiff)),
          years: t.num(buyout.years), surrendered: money(t, buyout.surrendered),
          moving: money(t, buyout.moving),
          months: buyout.monthsCovered == null ? '—' : t.num(Math.round(buyout.monthsCovered)),
        })}
        disclaimer={t('buyout.disclaimer')}
        mood={level === 'red' ? 'worried' : level === 'green' ? 'happy' : 'mixed'}
        visual={<BuyoutResultPicture buyout={buyout} />}
      />
    )
    receiptLines = [
      { label: t('buyout.stat.offer'), value: money(t, buyout.offer) },
      { label: t('buyout.stat.surrendered'), value: money(t, buyout.surrendered) },
      { label: t('buyout.stat.gap'), value: money(t, buyout.gap) },
      { label: t('checker.receipt.nextRoute'), value: t('buyout.route.legal') },
      t('buyout.disclaimer'),
    ]
  } else if (mode === 'roommate') {
    const level = room.pattern === 'overcrowd' || room.pattern === 'overCap' ? 'red' : room.pattern === 'withinCap' ? 'green' : 'yellow'
    hero = (
      <OutcomeHero
        bg={level === 'red' ? 'bg-sev-red-tint' : level === 'green' ? 'bg-sev-green-tint' : 'bg-sev-amber-tint'}
        level={level}
        eyebrow={t('buyout.mode.roommate')}
        title={t(`buyout.room.outcome.${room.pattern}`)}
        bigValue={money(t, room.cap)}
        bigLabel={t('buyout.stat.cap')}
        blurb={t('buyout.blurb.room', { rent: money(t, room.rent), people: t.num(room.people), cap: money(t, room.cap) })}
        disclaimer={t('buyout.disclaimer')}
        mood={level === 'red' ? 'worried' : level === 'green' ? 'happy' : 'mixed'}
        visual={<RoommateResultPicture room={room} />}
      />
    )
    receiptLines = [
      { label: t('buyout.stat.cap'), value: money(t, room.cap) },
      { label: t('buyout.stat.people'), value: t.num(room.people) },
      { label: t('checker.receipt.nextRoute'), value: t('buyout.route.hcr') },
      t('buyout.disclaimer'),
    ]
  } else {
    const level = sub.pattern === 'overTwo' || sub.pattern === 'overCap' ? 'red' : sub.pattern === 'tight' ? 'yellow' : 'green'
    hero = (
      <OutcomeHero
        bg={level === 'red' ? 'bg-sev-red-tint' : level === 'green' ? 'bg-sev-green-tint' : 'bg-sev-amber-tint'}
        level={level}
        eyebrow={t('buyout.mode.sublet')}
        title={t(`buyout.sub.outcome.${sub.pattern}`)}
        bigValue={date(sub.replyBy)}
        bigLabel={t('buyout.stat.replyBy')}
        blurb={t('buyout.blurb.sub', { mailBy: date(sub.mailBy), askBy: date(sub.askBy), replyBy: date(sub.replyBy) })}
        disclaimer={t('buyout.disclaimer')}
        mood={level === 'red' ? 'worried' : level === 'green' ? 'happy' : 'mixed'}
        visual={<SubletResultPicture sub={sub} />}
      />
    )
    receiptLines = [
      { label: t('buyout.stat.mailBy'), value: date(sub.mailBy) },
      { label: t('buyout.stat.replyBy'), value: date(sub.replyBy) },
      { label: t('checker.receipt.nextRoute'), value: t('buyout.route.hcr') },
      t('buyout.disclaimer'),
    ]
  }

  return (
    <>
      <div className="buyout-in">{hero}</div>
      <div className="buyout-in"><Routes mode={mode} /></div>
      <div className="buyout-in">
        <ReceiptCard tool={t('buyout.heading')} filename="buyout-roommate-sublet-result.txt" lines={receiptLines} />
      </div>

      {mode === 'buyout' && (
        <>
          <CheckerDetail>
          <section className="buyout-in grid grid-cols-2 gap-3" aria-label={t('buyout.mode.buyout')}>
            <StatTile value={money(t, Math.max(0, buyout.monthlyDiff))} label={t('buyout.stat.diff')} />
            <StatTile value={buyout.monthsCovered == null ? '—' : t.num(Math.round(buyout.monthsCovered))} label={t('buyout.stat.months')} />
            <StatTile value={money(t, buyout.surrendered)} label={t('buyout.stat.surrendered')} />
            <StatTile value={money(t, buyout.netOffer)} label={t('buyout.stat.net')} />
            <StatTile value={money(t, buyout.moving)} label={t('buyout.stat.moving')} />
            <StatTile value={money(t, buyout.gap)} label={t('buyout.stat.gap')} />
          </section>
          </CheckerDetail>
          <Card detail heading={t('buyout.neverSign.heading')} icon={ShieldAlert}>
            <p className="text-ink/80">{t('buyout.neverSign.body')}</p>
          </Card>
          {answers.flags.length > 0 && (
            <Card detail heading={t('buyout.flags.heading')} icon={ShieldAlert}>
              <EvidenceList items={answers.flags.map((f) => t(`buyout.a.flags.${f}`))} />
              <p className="mt-3 text-ink/80">{t('buyout.flags.note')}</p>
            </Card>
          )}
          <Card detail heading={t('buyout.rights.heading')}>
            <EvidenceList items={[1, 2, 3, 4, 5, 6].map((n) => t(`buyout.rights.r${n}`))} />
          </Card>
          <Card heading={t('buyout.letter.heading')}>
            <LetterCard
              title={t('buyout.letter.heading')}
              note={t('buyout.letter.note')}
              filename="buyout-get-it-in-writing.txt"
              testId="buyout-letter"
              text={[t('buyout.letter.hello'), '', t('buyout.letter.line1'), '', t('buyout.letter.line2'), '', t('buyout.letter.line3'), '', t('buyout.letter.signoff')].join('\n')}
            />
          </Card>
          <Card heading={t('buyout.noContact.heading')}>
            <LetterCard
              title={t('buyout.noContact.heading')}
              note={t('buyout.noContact.note')}
              filename="buyout-no-contact.txt"
              testId="buyout-nocontact"
              text={[t('buyout.letter.hello'), '', t('buyout.noContact.line1'), '', t('buyout.noContact.line2'), '', t('buyout.letter.signoff')].join('\n')}
            />
          </Card>
        </>
      )}

      {mode === 'roommate' && (
        <>
          <CheckerDetail>
          <section className="buyout-in grid grid-cols-2 gap-3" aria-label={t('buyout.mode.roommate')}>
            <StatTile value={money(t, room.cap)} label={t('buyout.stat.cap')} />
            <StatTile value={t.num(room.people)} label={t('buyout.stat.people')} />
            <StatTile value={room.charged > 0 ? money(t, room.charged) : '—'} label={t('buyout.stat.charged')} />
            <StatTile value={money(t, Math.max(0, room.over))} label={t('buyout.stat.over')} />
          </section>
          </CheckerDetail>
          <Card detail heading={t('buyout.room.rights.heading')}>
            <EvidenceList items={[1, 2, 3, 4, 5, 6].map((n) => t(`buyout.room.rights.r${n}`))} />
          </Card>
          <Card heading={t('buyout.agreement.heading')}>
            <LetterCard
              title={t('buyout.agreement.heading')}
              note={t('buyout.agreement.note')}
              filename="roommate-agreement.txt"
              testId="roommate-agreement"
              text={[
                t('buyout.agreement.title'), '',
                t('buyout.agreement.line1'), '',
                t('buyout.agreement.line2', { share: money(t, room.charged > 0 ? room.charged : room.cap) }), '',
                t('buyout.agreement.line3'), '',
                t('buyout.agreement.line4'), '',
                t('buyout.agreement.line5'), '',
                t('buyout.agreement.line6'), '',
                t('buyout.agreement.sign'),
              ].join('\n')}
            />
          </Card>
        </>
      )}

      {mode === 'sublet' && (
        <>
          <CheckerDetail>
          <section className="buyout-in grid grid-cols-2 gap-3" aria-label={t('buyout.mode.sublet')}>
            <StatTile value={date(sub.mailBy)} label={t('buyout.stat.mailBy')} />
            <StatTile value={date(sub.askBy)} label={t('buyout.stat.askBy')} />
            <StatTile value={date(sub.replyBy)} label={t('buyout.stat.replyBy')} />
            <StatTile value={t.num(sub.totalMonths)} label={t('buyout.stat.totalMonths')} />
            <StatTile value={sub.cap == null ? '—' : money(t, sub.cap)} label={t('buyout.stat.subCap')} />
            <StatTile value={money(t, sub.overCap)} label={t('buyout.stat.over')} />
          </section>
          </CheckerDetail>
          <Card detail heading={t('buyout.sub.rights.heading')}>
            <EvidenceList items={[1, 2, 3, 4, 5, 6].map((n) => t(`buyout.sub.rights.r${n}`))} />
          </Card>
          <Card detail heading={t('buyout.assign.heading')}>
            <p className="text-ink/80">{t('buyout.assign.body')}</p>
          </Card>
          <Card heading={t('buyout.sub.letter.heading')}>
            <LetterCard
              title={t('buyout.sub.letter.heading')}
              note={t('buyout.sub.letter.note')}
              filename="sublet-consent-request.txt"
              testId="sublet-letter"
              text={[t('buyout.letter.hello'), '', t('buyout.sub.letter.line1'), '', t('buyout.sub.letter.line2'), '', t('buyout.sub.letter.line3'), '', t('buyout.sub.letter.line4'), '', t('buyout.letter.signoff')].join('\n')}
            />
          </Card>
        </>
      )}

      <ModePicker mode={mode} onMode={onMode} />
      <div className="buyout-in flex flex-wrap items-center gap-2">
        <button type="button" onClick={onEdit} className="btn-secondary press">
          {t('buyout.edit')}
        </button>
        <button type="button" onClick={onRestart} className="flex min-h-12 items-center px-2 font-bold underline decoration-1 underline-offset-4">
          {t('buyout.restart')}
        </button>
        <span className="ms-auto hidden items-center gap-1 text-body-sm font-bold text-ink/70 sm:flex">
          {t('buyout.heading')} <ArrowRight aria-hidden size={16} className="rtl:-scale-x-100" />
        </span>
      </div>
      <p className="buyout-in text-center text-body-sm text-ink/70">{t('buyout.sources')}</p>
    </>
  )
}
