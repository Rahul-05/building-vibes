import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { Camera, ClipboardCheck, FileText, KeyRound, Landmark, LogOut, Phone, PiggyBank, Scale } from 'lucide-react'
import {
  CheckerDetail, CheckerTopBar, EvidenceList, IntroHero, OfficialRoutes, OutcomeHero,
  QuestionShell, StatTile, StepNav, TextActions,
} from './CheckerKit.jsx'
import { FlagDot } from './FlagSummary.jsx'
import {
  ASK_ITEMS, CONDITIONS, MOVE_ROOMS, TOUR_ROOMS, assessMove, tallyAsk, tallyTour,
} from '../lib/tour.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { MoveInResultPicture, MoveOutPicture, TourIntroPicture, TourResultPicture } from './CheckerPictures.jsx'
import { useT } from '../i18n/index.jsx'

// Three modes in one overlay: the room-by-room tour checklist with disclosure
// questions, the dated move-in condition record, and the move-out pairing
// plan that hands off to the deposit check. Guided one room at a time, answer
// first on each result, sheets and records never collapsed. Deterministic
// tallies in src/lib/tour.js; marks, notes, and addresses stay in state only —
// never stored, never in a URL, and photos never leave the visitor's phone.
// initial: SSR check.
const MODES = [
  { id: 'tour', icon: ClipboardCheck },
  { id: 'movein', icon: KeyRound },
  { id: 'moveout', icon: LogOut },
]
const STEPS = {
  tour: ['setup', ...TOUR_ROOMS.map((r) => r.id), 'ask'],
  movein: ['msetup', 'mrooms', 'mmeters', 'mphotos'],
  moveout: ['pair'],
}
const PHOTOS = ['wide', 'close', 'meters', 'appliances', 'windows', 'video', 'backup']
const EMPTY = {
  address: '', unit: '', date: '', broker: '', rent: '',
  marks: {}, askMarks: {},
  mdate: '', leaseStart: '', landlord: '', tenant: '',
  rooms: Object.fromEntries(
    MOVE_ROOMS.map((id) => [id, { present: ['entry', 'living', 'kitchen', 'bath', 'bed1'].includes(id), condition: 'fine', note: '' }]),
  ),
  electric: '', gas: '', water: '', keys: '', buildingKeys: '', mailboxKeys: '', otherKeys: '',
  photos: [],
}

export const TOUR_ROUTES = {
  hpdOnline: 'https://hpdonline.nyc.gov/',
  heat: 'https://www.nyc.gov/site/hpd/services-and-information/heat-and-hot-water-information.page',
  lead: 'https://www.nyc.gov/site/hpd/services-and-information/lead-based-paint.page',
  hcr: 'https://hcr.ny.gov/fact-sheet-5',
  rights: 'https://www.nyc.gov/site/hpd/services-and-information/tenants-rights-and-responsibilities.page',
  law: 'https://www.nysenate.gov/legislation/laws/GOB/7-108',
  ag: 'https://ag.ny.gov/resources/individuals/tenants-homeowners/tenants',
}

export default function TourCheck({ onClose, onDeposit, initial }) {
  const t = useT()
  const [mode, setMode] = useState(initial?.mode || 'tour')
  const [answers, setAnswers] = useState(initial?.answers || EMPTY)
  const [step, setStep] = useState(initial?.answers ? STEPS[initial.mode || 'tour'].length : 0)
  const steps = STEPS[mode]
  const done = step >= steps.length
  const root = useRef(null)

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.from('.tour-in', { y: 6, opacity: 0, duration: 0.35, ease: 'power3.out', clearProps: 'transform' })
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
      <CheckerTopBar title={t('tour.heading')} onClose={onClose} />
      {done ? (
        <Outcome mode={mode} answers={answers} onRestart={restart} onEdit={() => go(0)} onMode={pickMode} onDeposit={onDeposit} />
      ) : (
        <Question mode={mode} step={step} answers={answers} set={set} go={go} onMode={pickMode} />
      )}
    </div>
  )
}

function ModePicker({ mode, onMode }) {
  const t = useT()
  return (
    <section aria-label={t('tour.pickMode')} className="tour-in surface-card bg-paper p-5 sm:p-6">
      <h2 className="text-h2 font-bold">{t('tour.pickMode')}</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label={t('tour.pickMode')}>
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
            <span className="mt-2 block text-h3 font-bold leading-tight">{t(`tour.mode.${id}`)}</span>
            <span className="mt-1 block text-body-sm text-ink/80">{t(`tour.mode.${id}.body`)}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

function TextField({ label, value, onChange, type = 'text', placeholder, inputMode }) {
  return (
    <label className="block">
      <span className="label-soft">{label}</span>
      <input
        type={type}
        dir="auto"
        inputMode={inputMode}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={140}
        className="surface-flat focus-shell mt-1 block min-h-12 w-full bg-canvas px-3 text-body font-semibold placeholder:text-ink/70"
      />
    </label>
  )
}

// One tour check: the observation, then Looks fine / Flag it. Tapping the
// active mark clears it back to not checked. A serious-class item carries its
// severity dot + label only once flagged, so the list never pre-judges a home.
function CheckRow({ roomId, item, mark, onMark }) {
  const t = useT()
  const flagged = mark === 'flag'
  return (
    <div className={`surface-flat p-3 ${flagged ? (item.level === 'red' ? 'border-sev-red bg-sev-red-tint' : 'border-sev-amber bg-sev-amber-tint') : 'bg-paper'}`}>
      <p className="font-semibold">
        {t(`tour.item.${item.id}`)}
        {flagged && (
          <span className="ms-2 inline-flex items-center gap-1 align-middle label-soft">
            <FlagDot level={item.level} /> {t(`level.${item.level}`)}
          </span>
        )}
      </p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={t(`tour.item.${item.id}`)}>
        {['fine', 'flag'].map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mark === m}
            onClick={() => onMark(roomId, item.id, mark === m ? null : m)}
            className={`chip press min-h-11 ${mark === m ? 'selected-choice' : 'bg-paper'}`}
          >
            {t(`tour.mark.${m}`)}
          </button>
        ))}
      </div>
    </div>
  )
}

function Question({ mode, step, answers, set, go, onMode }) {
  const t = useT()
  const id = STEPS[mode][step]
  const room = TOUR_ROOMS.find((r) => r.id === id)
  const tally = useMemo(() => tallyTour(answers.marks), [answers.marks])
  const [error, setError] = useState(null)
  const [errorNonce, setErrorNonce] = useState(0)
  useEffect(() => setError(null), [step, mode])

  const mark = (roomId, itemId, value) => {
    const marks = { ...answers.marks }
    if (value) marks[itemId] = value
    else delete marks[itemId]
    set('marks', marks)
  }
  const askMark = (itemId, value) => {
    const askMarks = { ...answers.askMarks }
    if (value) askMarks[itemId] = value
    else delete askMarks[itemId]
    set('askMarks', askMarks)
  }
  const setRoom = (roomId, patch) =>
    set('rooms', { ...answers.rooms, [roomId]: { ...answers.rooms[roomId], ...patch } })
  const togglePhoto = (p) =>
    set('photos', answers.photos.includes(p) ? answers.photos.filter((x) => x !== p) : [...answers.photos, p])

  return (
    <>
      {step === 0 && (
        <>
          <div className="tour-in">
            <IntroHero icon={ClipboardCheck} title={t('tour.heading')} intro={t('tour.intro')} privacy={t('tour.privacy')} visual={<TourIntroPicture />} />
          </div>
          <ModePicker mode={mode} onMode={onMode} />
        </>
      )}
      <div className="tour-in">
        <QuestionShell
          step={step}
          total={STEPS[mode].length}
          title={t(`tour.q.${id}`)}
          help={t(`tour.q.${id}.help`)}
          error={error}
          errorNonce={errorNonce}
          onSubmit={() => go(step + 1)}
          nav={
            <StepNav
              onBack={step > 0 ? () => go(step - 1) : null}
              nextLabel={step === STEPS[mode].length - 1 ? t('checker.seeResult') : t('checker.next')}
            />
          }
        >
          <div className="grid gap-4">
            {id === 'setup' && (
              <>
                <TextField label={t('tour.field.address')} value={answers.address} onChange={(v) => set('address', v)} placeholder="1520 Sedgwick Ave, Bronx" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField label={t('tour.field.unit')} value={answers.unit} onChange={(v) => set('unit', v)} />
                  <TextField label={t('tour.field.date')} type="date" value={answers.date} onChange={(v) => set('date', v)} />
                  <TextField label={t('tour.field.broker')} value={answers.broker} onChange={(v) => set('broker', v)} />
                  <TextField label={t('tour.field.rent')} value={answers.rent} onChange={(v) => set('rent', v)} inputMode="decimal" placeholder="2400" />
                </div>
              </>
            )}
            {room && (
              <>
                <p aria-live="polite" className="text-body-sm font-bold text-ink/80">
                  {t('tour.tally', { checked: tally.checked, total: tally.total, flagged: tally.flagged, red: tally.red })}
                </p>
                {room.items.map((item) => (
                  <CheckRow key={item.id} roomId={room.id} item={item} mark={answers.marks[item.id]} onMark={mark} />
                ))}
              </>
            )}
            {id === 'ask' && ASK_ITEMS.map((itemId) => (
              <div key={itemId} className="surface-flat bg-paper p-3">
                <p className="font-bold">{t(`tour.ask.${itemId}.q`)}</p>
                <p className="mt-1 text-body-sm text-ink/80">{t(`tour.ask.${itemId}.note`)}</p>
                <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={t(`tour.ask.${itemId}.q`)}>
                  {['paper', 'asked'].map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={answers.askMarks[itemId] === m}
                      onClick={() => askMark(itemId, answers.askMarks[itemId] === m ? null : m)}
                      className={`chip press min-h-11 ${answers.askMarks[itemId] === m ? 'selected-choice' : 'bg-paper'}`}
                    >
                      {t(`tour.mark.${m}`)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {id === 'msetup' && (
              <>
                <TextField label={t('tour.field.address')} value={answers.address} onChange={(v) => set('address', v)} placeholder="1520 Sedgwick Ave, Bronx" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField label={t('tour.field.unit')} value={answers.unit} onChange={(v) => set('unit', v)} />
                  <TextField label={t('tour.field.mdate')} type="date" value={answers.mdate} onChange={(v) => set('mdate', v)} />
                  <TextField label={t('tour.field.leaseStart')} type="date" value={answers.leaseStart} onChange={(v) => set('leaseStart', v)} />
                  <TextField label={t('tour.field.tenant')} value={answers.tenant} onChange={(v) => set('tenant', v)} />
                  <TextField label={t('tour.field.landlord')} value={answers.landlord} onChange={(v) => set('landlord', v)} />
                </div>
              </>
            )}
            {id === 'mrooms' && MOVE_ROOMS.map((roomId) => {
              const r = answers.rooms[roomId]
              return (
                <div key={roomId} className={`surface-flat p-3 ${r.present ? 'bg-paper' : 'bg-canvas'}`}>
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 text-h3 font-bold">
                    <input
                      type="checkbox"
                      checked={r.present}
                      onChange={(e) => setRoom(roomId, { present: e.target.checked })}
                      className="h-5 w-5 shrink-0 accent-ink"
                    />
                    <span className="min-w-0">{t(`tour.room.${roomId}`)}</span>
                  </label>
                  {r.present && (
                    <>
                      <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={t(`tour.room.${roomId}`)}>
                        {CONDITIONS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            role="radio"
                            aria-checked={r.condition === c}
                            onClick={() => setRoom(roomId, { condition: c })}
                            className={`chip press min-h-11 ${r.condition === c ? 'selected-choice' : 'bg-paper'}`}
                          >
                            {t(`tour.cond.${c}`)}
                          </button>
                        ))}
                      </div>
                      <label className="mt-3 block">
                        <span className="label-soft">{t('tour.field.note')}</span>
                        <input
                          dir="auto"
                          value={r.note}
                          onChange={(e) => setRoom(roomId, { note: e.target.value })}
                          placeholder={t('tour.field.notePlaceholder')}
                          maxLength={240}
                          className="surface-flat focus-shell mt-1 block min-h-12 w-full bg-canvas px-3 text-body font-semibold placeholder:text-ink/70"
                        />
                      </label>
                    </>
                  )}
                </div>
              )
            })}
            {id === 'mmeters' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label={t('tour.field.electric')} value={answers.electric} onChange={(v) => set('electric', v)} inputMode="decimal" />
                <TextField label={t('tour.field.gas')} value={answers.gas} onChange={(v) => set('gas', v)} inputMode="decimal" />
                <TextField label={t('tour.field.water')} value={answers.water} onChange={(v) => set('water', v)} inputMode="decimal" />
                <TextField label={t('tour.field.keys')} value={answers.keys} onChange={(v) => set('keys', v)} inputMode="numeric" placeholder="2" />
                <TextField label={t('tour.field.buildingKeys')} value={answers.buildingKeys} onChange={(v) => set('buildingKeys', v)} inputMode="numeric" />
                <TextField label={t('tour.field.mailboxKeys')} value={answers.mailboxKeys} onChange={(v) => set('mailboxKeys', v)} inputMode="numeric" />
                <TextField label={t('tour.field.otherKeys')} value={answers.otherKeys} onChange={(v) => set('otherKeys', v)} />
              </div>
            )}
            {id === 'mphotos' && PHOTOS.map((p) => {
              const active = answers.photos.includes(p)
              return (
                <label
                  key={p}
                  className={`surface-flat focus-shell press flex min-h-12 cursor-pointer items-center gap-3 px-4 py-3 font-bold ${active ? 'selected-choice' : 'bg-paper'}`}
                >
                  <input type="checkbox" checked={active} onChange={() => togglePhoto(p)} className="h-5 w-5 shrink-0 accent-ink" />
                  <Camera aria-hidden size={20} strokeWidth={2} className="shrink-0" />
                  <span className="min-w-0">{t(`tour.photo.${p}`)}</span>
                </label>
              )
            })}
            {id === 'pair' && (
              <ol className="grid gap-3">
                {[1, 2, 3, 4, 5].map((n) => (
                  <li key={n} className="surface-flat flex items-start gap-3 bg-canvas p-4">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-canvas-deep text-body-sm font-bold">
                      {t.num(n)}
                    </span>
                    <span className="min-w-0">{t(`tour.pair.r${n}`)}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </QuestionShell>
      </div>
    </>
  )
}

function Routes({ mode }) {
  const t = useT()
  const byMode = {
    tour: [
      { id: 'hpdOnline', href: TOUR_ROUTES.hpdOnline, icon: Landmark },
      { id: 'heat', href: TOUR_ROUTES.heat, icon: Landmark },
      { id: 'lead', href: TOUR_ROUTES.lead, icon: Landmark },
      { id: 'hcr', href: TOUR_ROUTES.hcr, icon: Scale },
      { id: 'helpline', href: 'tel:311', icon: Phone, external: false },
    ],
    movein: [
      { id: 'law', href: TOUR_ROUTES.law, icon: Scale },
      { id: 'rights', href: TOUR_ROUTES.rights, icon: Landmark },
      { id: 'ag', href: TOUR_ROUTES.ag, icon: Scale },
      { id: 'helpline', href: 'tel:311', icon: Phone, external: false },
    ],
    moveout: [
      { id: 'law', href: TOUR_ROUTES.law, icon: Scale },
      { id: 'ag', href: TOUR_ROUTES.ag, icon: Scale },
      { id: 'rights', href: TOUR_ROUTES.rights, icon: Landmark },
      { id: 'helpline', href: 'tel:311', icon: Phone, external: false },
    ],
  }
  return (
    <OfficialRoutes
      heading={t('checker.official')}
      routes={byMode[mode].map((r) => ({ ...r, label: t(`tour.route.${r.id}`), note: t(`tour.route.${r.id}.note`) }))}
    />
  )
}

function Card({ heading, children, icon: Icon, detail = false }) {
  return (
    <section className="tour-in surface-card bg-paper p-5 sm:p-6" aria-label={heading}>
      <h2 className="flex items-center gap-2 text-h2 font-bold">
        {Icon && <Icon aria-hidden size={22} strokeWidth={2} className="shrink-0" />}
        <span className="min-w-0">{heading}</span>
      </h2>
      {detail ? <CheckerDetail className="mt-1">{children}</CheckerDetail> : <div className="mt-3">{children}</div>}
    </section>
  )
}

const todayIso = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}
const nowTime = () => {
  const now = new Date()
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

function tourSheetText(t, answers, tally) {
  const blank = t('tour.sheet.blank')
  const lines = [
    t('tour.sheet.title'),
    `${t('tour.sheet.address')}: ${answers.address || blank}${answers.unit ? `, ${t('tour.sheet.unit')} ${answers.unit}` : ''}`,
    `${t('tour.sheet.date')}: ${answers.date ? t.date(answers.date) : blank}`,
    `${t('tour.sheet.broker')}: ${answers.broker || blank}`,
    `${t('tour.sheet.rent')}: ${answers.rent ? `$${answers.rent}` : blank}`,
    '',
    `${t('tour.sheet.flags')} (${t.num(tally.flagged)})`,
  ]
  if (!tally.flaggedItems.length) lines.push(`- ${t('tour.sheet.noFlags')}`)
  for (const f of tally.flaggedItems) {
    lines.push(`- [${t(`level.${f.level}`)}] ${t(`tour.q.${f.room}`)}: ${t(`tour.item.${f.item}`)}`)
  }
  lines.push(t('tour.sheet.fine', { n: tally.fine }), t('tour.sheet.skipped', { n: tally.skipped }), '', t('tour.sheet.ask'))
  for (const id of ASK_ITEMS) {
    const status = answers.askMarks[id] === 'paper' ? 'paper' : answers.askMarks[id] === 'asked' ? 'asked' : 'open'
    lines.push(`- (${t(`tour.sheet.askStatus.${status}`)}) ${t(`tour.ask.${id}.q`)}`)
  }
  lines.push('', `${t('tour.sheet.notes')}:`, '______________________________', '______________________________', '', t('tour.disclaimer'))
  return lines.join('\n')
}

function moveRecordText(t, answers, move, recorded) {
  const blank = t('tour.sheet.blank')
  const lines = [
    t('tour.record.title'),
    `${t('tour.record.recorded')}: ${recorded}`,
    `${t('tour.sheet.address')}: ${answers.address || blank}${answers.unit ? `, ${t('tour.sheet.unit')} ${answers.unit}` : ''}`,
    `${t('tour.record.tenant')}: ${answers.tenant || blank}`,
    `${t('tour.record.landlord')}: ${answers.landlord || blank}`,
    `${t('tour.record.leaseStart')}: ${answers.leaseStart ? t.date(answers.leaseStart) : blank}`,
    '',
    t('tour.record.rooms'),
  ]
  if (!move.present.length) lines.push(`- ${t('tour.record.noRooms')}`)
  for (const id of move.present) {
    const r = answers.rooms[id]
    lines.push(`- ${t(`tour.room.${id}`)}: ${t(`tour.cond.${r.condition || 'fine'}`)}${r.note.trim() ? ` — ${r.note.trim()}` : ''}`)
  }
  lines.push('', t('tour.record.meters'))
  for (const [key, field] of [['electric', 'electric'], ['gas', 'gas'], ['water', 'water']]) {
    lines.push(`- ${t(`tour.field.${field}`)}: ${answers[key] || blank}`)
  }
  lines.push('', t('tour.record.keys'))
  for (const field of ['keys', 'buildingKeys', 'mailboxKeys', 'otherKeys']) {
    lines.push(`- ${t(`tour.field.${field}`)}: ${answers[field] || blank}`)
  }
  lines.push('', `${t('tour.record.photos')}: ${answers.photos.length ? answers.photos.map((p) => t(`tour.photo.${p}`)).join('; ') : blank}`)
  lines.push('', `${t('tour.record.signTenant')}: ______________________________`, `${t('tour.record.signLandlord')}: ______________________________`, '', t('tour.disclaimer'))
  return lines.join('\n')
}

function Outcome({ mode, answers, onRestart, onEdit, onMode, onDeposit }) {
  const t = useT()
  const tally = useMemo(() => tallyTour(answers.marks), [answers.marks])
  const ask = useMemo(() => tallyAsk(answers.askMarks), [answers.askMarks])
  const move = useMemo(() => assessMove(answers.rooms), [answers.rooms])
  const sheetRef = useRef(null)
  const recordRef = useRef(null)
  const emailRef = useRef(null)
  const pairRef = useRef(null)
  const recorded = `${t.date(answers.mdate || todayIso())} ${nowTime()}`
  const addressLine = [answers.address, answers.unit && `${t('tour.sheet.unit')} ${answers.unit}`].filter(Boolean).join(', ') || t('tour.sheet.blank')

  let hero
  if (mode === 'tour') {
    const level = tally.pattern === 'serious' ? 'red' : tally.pattern === 'clear' ? 'green' : 'yellow'
    hero = (
      <OutcomeHero
        bg={level === 'red' ? 'bg-sev-red-tint' : level === 'green' ? 'bg-sev-green-tint' : 'bg-sev-amber-tint'}
        level={level}
        eyebrow={t('tour.mode.tour')}
        title={t(`tour.outcome.${tally.pattern}`)}
        bigValue={t.num(tally.flagged)}
        bigLabel={t('tour.outcome.bigLabel')}
        blurb={t(`tour.blurb.${tally.pattern}`, { flagged: tally.flagged, checked: tally.checked, red: tally.red })}
        disclaimer={t('tour.disclaimer')}
        mood={level === 'red' ? 'worried' : level === 'green' ? 'happy' : 'mixed'}
        visual={<TourResultPicture tally={tally} ask={ask} marks={answers.marks} rooms={TOUR_ROOMS} />}
      />
    )
  } else if (mode === 'movein') {
    const level = move.pattern === 'noted' ? 'yellow' : 'green'
    hero = (
      <OutcomeHero
        bg={level === 'green' ? 'bg-sev-green-tint' : 'bg-sev-amber-tint'}
        level={level}
        eyebrow={t('tour.mode.movein')}
        title={t(`tour.moutcome.${move.pattern}`)}
        bigValue={t.num(move.noted.length)}
        bigLabel={t('tour.moutcome.bigLabel')}
        blurb={t('tour.mblurb', { rooms: move.present.length, noted: move.noted.length })}
        disclaimer={t('tour.disclaimer')}
        mood={level === 'green' ? 'happy' : 'mixed'}
        visual={<MoveInResultPicture move={move} rooms={answers.rooms} roomIds={MOVE_ROOMS} />}
      />
    )
  } else {
    hero = (
      <OutcomeHero
        bg="bg-canvas"
        level="yellow"
        eyebrow={t('tour.mode.moveout')}
        title={t('tour.poutcome.title')}
        bigValue={t.num(14)}
        bigLabel={t('tour.poutcome.bigLabel')}
        blurb={t('tour.pblurb')}
        disclaimer={t('tour.disclaimer')}
        mood="mixed"
        visual={<MoveOutPicture />}
      />
    )
  }

  const sheetText = tourSheetText(t, answers, tally)
  const recordText = moveRecordText(t, answers, move, recorded)
  const emailText = [
    t('tour.email.subject', { address: addressLine }),
    '',
    answers.landlord ? t('tour.email.hello', { name: answers.landlord }) : t('tour.email.helloPlain'),
    '',
    t('tour.email.line1', { address: addressLine, when: recorded }),
    '',
    recordText,
    '',
    t('tour.email.line2'),
    '',
    t('tour.email.signoff'),
    answers.tenant || '',
  ].join('\n')
  const pairText = [
    t('tour.pair.sheetTitle'),
    `${t('tour.sheet.address')}: ${addressLine}`,
    '',
    ...[1, 2, 3, 4, 5].map((n) => `${t.num(n)}. ${t(`tour.pair.r${n}`)}`),
    '',
    t('tour.disclaimer'),
  ].join('\n')

  return (
    <>
      <div className="tour-in">{hero}</div>
      <div className="tour-in"><Routes mode={mode} /></div>

      {mode === 'tour' && (
        <>
          <CheckerDetail>
          <section className="tour-in grid grid-cols-2 gap-3" aria-label={t('tour.mode.tour')}>
            <StatTile value={t.num(tally.fine)} label={t('tour.mark.fine')} />
            <StatTile value={t.num(tally.red)} label={t('level.red')} />
            <StatTile value={t.num(ask.paper)} label={t('tour.mark.paper')} />
            <StatTile value={t.num(ask.open)} label={t('tour.sheet.askStatus.open')} />
          </section>
          </CheckerDetail>
          <Card heading={t('tour.sheet.heading')} icon={FileText}>
            <div ref={sheetRef} className="print-target">
              <p className="text-body-sm font-bold text-ink/80">{t('tour.sheet.note')}</p>
              <pre data-testid="tour-sheet" className="mt-3 whitespace-pre-wrap rounded-[20px] border border-dashed border-ink/25 bg-paper p-4 font-sans text-body-sm leading-relaxed wrap-anywhere">
                {sheetText}
              </pre>
              <TextActions text={sheetText} title={t('tour.sheet.title')} filename="tour-sheet.txt" printRef={sheetRef} />
            </div>
          </Card>
        </>
      )}

      {mode === 'movein' && (
        <>
          <Card heading={t('tour.record.heading')} icon={FileText}>
            <div ref={recordRef} className="print-target">
              <p className="text-body-sm font-bold text-ink/80">{t('tour.record.note')}</p>
              <pre data-testid="movein-record" className="mt-3 whitespace-pre-wrap rounded-[20px] border border-dashed border-ink/25 bg-paper p-4 font-sans text-body-sm leading-relaxed wrap-anywhere">
                {recordText}
              </pre>
              <TextActions text={recordText} title={t('tour.record.title')} filename="move-in-condition-record.txt" printRef={recordRef} />
            </div>
          </Card>
          <Card detail heading={t('tour.rights.heading')} icon={Scale}>
            <EvidenceList items={[1, 2, 3, 4].map((n) => t(`tour.rights.r${n}`))} />
          </Card>
          <Card heading={t('tour.email.heading')} icon={FileText}>
            <div ref={emailRef} className="print-target">
              <p className="text-body-sm font-bold text-ink/80">{t('tour.email.note')}</p>
              <pre data-testid="movein-email" className="mt-3 whitespace-pre-wrap rounded-[20px] border border-dashed border-ink/25 bg-paper p-4 font-sans text-body-sm leading-relaxed wrap-anywhere">
                {emailText}
              </pre>
              <TextActions text={emailText} title={t('tour.email.heading')} filename="move-in-email.txt" printRef={emailRef} />
            </div>
          </Card>
          <Card detail heading={t('tour.pair.heading')} icon={LogOut}>
            <p className="text-ink/80">{t('tour.pair.body')}</p>
            <button type="button" onClick={() => onMode('moveout')} className="btn-secondary press mt-3">
              <LogOut aria-hidden size={18} strokeWidth={2} className="shrink-0" /> {t('tour.mode.moveout')}
            </button>
          </Card>
        </>
      )}

      {mode === 'moveout' && (
        <>
          <Card heading={t('tour.pair.sheetTitle')} icon={ClipboardCheck}>
            <div ref={pairRef} className="print-target">
              <ol className="grid gap-3">
                {[1, 2, 3, 4, 5].map((n) => (
                  <li key={n} className="surface-flat flex items-start gap-3 bg-canvas p-4">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-canvas-deep text-body-sm font-bold">
                      {t.num(n)}
                    </span>
                    <span className="min-w-0">{t(`tour.pair.r${n}`)}</span>
                  </li>
                ))}
              </ol>
              <TextActions text={pairText} title={t('tour.pair.sheetTitle')} filename="move-out-pairing.txt" printRef={pairRef} />
            </div>
          </Card>
          <Card detail heading={t('tour.deposit.heading')} icon={PiggyBank}>
            <p className="text-ink/80">{t('tour.deposit.body')}</p>
            {onDeposit && (
              <button type="button" onClick={onDeposit} className="btn-primary press mt-3">
                <PiggyBank aria-hidden size={18} strokeWidth={2} className="shrink-0" /> {t('tour.deposit.cta')}
              </button>
            )}
          </Card>
        </>
      )}

      <ModePicker mode={mode} onMode={onMode} />
      <div className="tour-in flex flex-wrap items-center gap-2">
        <button type="button" onClick={onEdit} className="btn-secondary press">
          {t('tour.edit')}
        </button>
        <button type="button" onClick={onRestart} className="flex min-h-12 items-center px-2 font-bold underline decoration-1 underline-offset-4">
          {t('tour.restart')}
        </button>
      </div>
      <p className="tour-in text-center text-body-sm text-ink/70">{t('tour.sources')}</p>
    </>
  )
}
