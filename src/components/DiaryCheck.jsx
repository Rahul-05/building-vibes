import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { Gavel, Hammer, Landmark, NotebookPen, Phone, Scale, ShieldAlert, Wrench } from 'lucide-react'
import {
  CheckerDetail, CheckerTopBar, EvidenceList, IntroHero, OfficialRoutes, OutcomeHero,
  QuestionShell, StatTile, StepNav,
} from './CheckerKit.jsx'
import { Card, ChipGroup, ModePicker, SheetCard, TextArea, TextField } from './RecordKit.jsx'
import {
  BOROUGHS, COURTS, EVIDENCE_KINDS, HP_CONDITIONS, HP_FEE, INCIDENT_TYPES,
  assessHp, filledIncidents, tallyDiary,
} from '../lib/diary.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'
import { DiaryIntroPicture, DiaryResultPicture, HpResultPicture } from './CheckerPictures.jsx'

// Two modes in one overlay: the harassment diary (incident log + printable
// chronology + routing) and the HP packet builder (conditions, 311 numbers,
// borough Housing Court, petition worksheet). Guided, answer first, records
// never collapsed. Entries stay in state only — never stored, never in a URL.
// initial: SSR check.
const MODES = [
  { id: 'diary', icon: NotebookPen },
  { id: 'hp', icon: Hammer },
]
const STEPS = {
  diary: ['setup', 'incidents', 'safety'],
  hp: ['hsetup', 'conditions', 'reports', 'access'],
}
const EMPTY_INCIDENT = {
  date: '', time: '', type: '', who: '', what: '', witness: '', evidence: [], reported: '',
}
const EMPTY = {
  name: '', address: '', unit: '', landlord: '', landlordAddress: '',
  incidents: [{ ...EMPTY_INCIDENT }],
  safety: '',
  borough: '', conditions: [], conditionNote: '',
  srs: '', toldDate: '', toldHow: '', access: '',
}

export const DIARY_ROUTES = {
  hpd: 'https://www.nyc.gov/assets/hpd/downloads/pdfs/services/tenant-harassment-faq.pdf',
  conh: 'https://www.nyc.gov/site/hpd/services-and-information/certification-of-no-harassment-conh.page',
  legal: 'https://www.nyc.gov/site/hra/help/legal-services-for-tenants.page',
  fees: 'https://www.nycourts.gov/new-york-city-housing-court/nyc-housing-court-fees',
  forms: 'https://www.nycourts.gov/forms?search_api_forms_fulltext=&field_case_type%5B5016%5D=5016',
  courts: 'https://www.nycourts.gov/new-york-city-civil-court/nyc-civil-courts-county',
  waiver: 'https://www.nycourts.gov/new-york-city-housing-court/nyc-housing-court-applications-waive-court-fees',
}

export default function DiaryCheck({ onClose, mode: modeProp, onModeChange, initial }) {
  const t = useT()
  const [mode, setMode] = useState(initial?.mode || modeProp || 'diary')
  const [answers, setAnswers] = useState(initial?.answers || EMPTY)
  const [step, setStep] = useState(initial?.answers ? STEPS[initial.mode || 'diary'].length : 0)
  const steps = STEPS[mode]
  const done = step >= steps.length
  const root = useRef(null)

  // Deep links (?tool=diary / ?tool=hp) drive the mode from App.
  useEffect(() => {
    if (modeProp && modeProp !== mode) {
      setMode(modeProp)
      setStep(0)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modeProp])

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.from('.diary-in', { y: 6, opacity: 0, duration: 0.35, ease: 'power3.out', clearProps: 'transform' })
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
    onModeChange?.(id)
    root.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
  }
  const restart = () => {
    setAnswers(EMPTY)
    go(0)
  }

  return (
    <div ref={root} className="mx-auto w-full max-w-3xl scroll-mt-4 space-y-6 px-4 pb-16 sm:px-6">
      <CheckerTopBar title={t(mode === 'hp' ? 'hp.heading' : 'diary.heading')} onClose={onClose} />
      {done ? (
        <Outcome mode={mode} answers={answers} onRestart={restart} onEdit={() => go(0)} onMode={pickMode} />
      ) : (
        <Question mode={mode} step={step} answers={answers} set={set} go={go} onMode={pickMode} />
      )}
    </div>
  )
}

function Picker({ mode, onMode }) {
  const t = useT()
  return (
    <ModePicker
      className="diary-in"
      label={t('diary.pickMode')}
      modes={MODES}
      mode={mode}
      onMode={onMode}
      labelFor={(id) => t(`diary.mode.${id}`)}
      bodyFor={(id) => t(`diary.mode.${id}.body`)}
    />
  )
}

function Question({ mode, step, answers, set, go, onMode }) {
  const t = useT()
  const id = STEPS[mode][step]
  const [error, setError] = useState(null)
  const [errorNonce, setErrorNonce] = useState(0)
  useEffect(() => setError(null), [step, mode])

  const setIncident = (i, patch) =>
    set('incidents', answers.incidents.map((e, j) => (j === i ? { ...e, ...patch } : e)))

  const submit = () => {
    if (id === 'incidents' && filledIncidents(answers.incidents).length === 0) {
      setError(t('diary.error.incident'))
      setErrorNonce((n) => n + 1)
      return
    }
    if (id === 'conditions' && answers.conditions.length === 0) {
      setError(t('hp.error.condition'))
      setErrorNonce((n) => n + 1)
      return
    }
    go(step + 1)
  }

  return (
    <>
      {step === 0 && (
        <>
          <div className="diary-in">
            <IntroHero
              icon={mode === 'hp' ? Hammer : NotebookPen}
              title={t(mode === 'hp' ? 'hp.heading' : 'diary.heading')}
              intro={t(mode === 'hp' ? 'hp.intro' : 'diary.intro')}
              privacy={t('diary.privacy')}
              visual={<DiaryIntroPicture mode={mode} />}
            />
          </div>
          <Picker mode={mode} onMode={onMode} />
        </>
      )}
      <div className="diary-in">
        <QuestionShell
          step={step}
          total={STEPS[mode].length}
          title={t(`${mode === 'hp' ? 'hp' : 'diary'}.q.${id}`)}
          help={t(`${mode === 'hp' ? 'hp' : 'diary'}.q.${id}.help`)}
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
          <div className="grid gap-4">
            {(id === 'setup' || id === 'hsetup') && (
              <>
                <TextField label={t('rec.name')} value={answers.name} onChange={(v) => set('name', v)} />
                <TextField label={t('rec.address')} value={answers.address} onChange={(v) => set('address', v)} placeholder="1520 Sedgwick Ave, Bronx" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField label={t('rec.unit')} value={answers.unit} onChange={(v) => set('unit', v)} />
                  <TextField label={t('rec.landlord')} value={answers.landlord} onChange={(v) => set('landlord', v)} />
                </div>
                {id === 'hsetup' && (
                  <>
                    <TextField label={t('hp.field.landlordAddress')} value={answers.landlordAddress} onChange={(v) => set('landlordAddress', v)} />
                    <ChipGroup
                      label={t('hp.field.borough')}
                      options={BOROUGHS}
                      value={answers.borough}
                      onChange={(v) => set('borough', v)}
                      labelFor={(b) => t(`hp.borough.${b}`)}
                    />
                  </>
                )}
              </>
            )}
            {id === 'incidents' &&
              answers.incidents.map((e, i) => (
                <fieldset key={i} className="surface-flat grid gap-3 bg-paper p-4">
                  <legend className="px-1 text-h3 font-bold">
                    {t('rec.entry', { n: i + 1 })}
                  </legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <TextField label={t('rec.date')} type="date" value={e.date} onChange={(v) => setIncident(i, { date: v })} />
                    <TextField label={t('rec.time')} type="time" value={e.time} onChange={(v) => setIncident(i, { time: v })} />
                  </div>
                  <ChipGroup
                    label={t('diary.field.type')}
                    options={INCIDENT_TYPES}
                    value={e.type}
                    onChange={(v) => setIncident(i, { type: v })}
                    labelFor={(x) => t(`diary.type.${x}`)}
                  />
                  <TextArea label={t('rec.what')} value={e.what} onChange={(v) => setIncident(i, { what: v })} placeholder={t('diary.field.whatPlaceholder')} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <TextField label={t('rec.who')} value={e.who} onChange={(v) => setIncident(i, { who: v })} />
                    <TextField label={t('rec.witness')} value={e.witness} onChange={(v) => setIncident(i, { witness: v })} />
                  </div>
                  <ChipGroup
                    multi
                    label={t('rec.evidence')}
                    options={EVIDENCE_KINDS}
                    value={e.evidence}
                    onChange={(v) => setIncident(i, { evidence: v })}
                    labelFor={(x) => t(`diary.ev.${x}`)}
                  />
                  <TextField label={t('rec.reported')} value={e.reported} onChange={(v) => setIncident(i, { reported: v })} placeholder="311-12345678" />
                  {answers.incidents.length > 1 && (
                    <button
                      type="button"
                      onClick={() => set('incidents', answers.incidents.filter((_, j) => j !== i))}
                      className="justify-self-start font-bold underline decoration-1 underline-offset-4"
                    >
                      {t('rec.remove')}
                    </button>
                  )}
                </fieldset>
              ))}
            {id === 'incidents' && answers.incidents.length < 12 && (
              <button
                type="button"
                onClick={() => set('incidents', [...answers.incidents, { ...EMPTY_INCIDENT }])}
                className="btn-secondary press justify-self-start"
              >
                {t('rec.add')}
              </button>
            )}
            {id === 'safety' && (
              <ChipGroup
                label={t('diary.q.safety')}
                options={['now', 'recent', 'past']}
                value={answers.safety}
                onChange={(v) => set('safety', v)}
                labelFor={(x) => t(`diary.safety.${x}`)}
              />
            )}
            {id === 'conditions' && (
              <>
                <ChipGroup
                  multi
                  label={t('hp.q.conditions')}
                  options={HP_CONDITIONS}
                  value={answers.conditions}
                  onChange={(v) => set('conditions', v)}
                  labelFor={(x) => t(`hp.cond.${x}`)}
                />
                <TextArea label={t('hp.field.conditionNote')} value={answers.conditionNote} onChange={(v) => set('conditionNote', v)} placeholder={t('hp.field.conditionNotePlaceholder')} />
              </>
            )}
            {id === 'reports' && (
              <>
                <TextField label={t('hp.field.srs')} value={answers.srs} onChange={(v) => set('srs', v)} placeholder="311-12345678, 311-87654321" maxLength={200} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField label={t('hp.field.toldDate')} type="date" value={answers.toldDate} onChange={(v) => set('toldDate', v)} />
                  <TextField label={t('hp.field.toldHow')} value={answers.toldHow} onChange={(v) => set('toldHow', v)} placeholder={t('hp.field.toldHowPlaceholder')} />
                </div>
              </>
            )}
            {id === 'access' && (
              <TextArea label={t('hp.field.access')} value={answers.access} onChange={(v) => set('access', v)} placeholder={t('hp.field.accessPlaceholder')} rows={2} />
            )}
          </div>
        </QuestionShell>
      </div>
    </>
  )
}

function Routes({ mode, urgent }) {
  const t = useT()
  const diary = [
    ...(urgent ? [{ id: 'emergency', href: 'tel:911', icon: ShieldAlert, external: false }] : []),
    { id: 'helpline', href: 'tel:311', icon: Phone, external: false },
    { id: 'hpd', href: DIARY_ROUTES.hpd, icon: Landmark },
    { id: 'legal', href: DIARY_ROUTES.legal, icon: Scale },
    { id: 'court', href: DIARY_ROUTES.courts, icon: Gavel },
  ]
  const hp = [
    { id: 'forms', href: DIARY_ROUTES.forms, icon: Gavel },
    { id: 'fees', href: DIARY_ROUTES.fees, icon: Landmark },
    { id: 'waiver', href: DIARY_ROUTES.waiver, icon: Scale },
    { id: 'helpline', href: 'tel:311', icon: Phone, external: false },
  ]
  const list = mode === 'hp' ? hp : diary
  return (
    <OfficialRoutes
      heading={t('checker.official')}
      routes={list.map((r) => ({
        ...r,
        label: t(`${mode === 'hp' ? 'hp' : 'diary'}.route.${r.id}`),
        note: t(`${mode === 'hp' ? 'hp' : 'diary'}.route.${r.id}.note`),
      }))}
    />
  )
}

function chronologyText(t, answers) {
  const blank = t('rec.blank')
  const entries = [...filledIncidents(answers.incidents)].sort((a, b) =>
    `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`),
  )
  const lines = [
    t('diary.sheet.title'),
    `${t('rec.name')}: ${answers.name || blank}`,
    `${t('rec.address')}: ${answers.address || blank}${answers.unit ? `, ${t('rec.unit')} ${answers.unit}` : ''}`,
    `${t('rec.landlord')}: ${answers.landlord || blank}`,
    '',
  ]
  entries.forEach((e, i) => {
    lines.push(`${t.num(i + 1)}. ${e.date ? t.date(e.date) : blank}${e.time ? ` ${e.time}` : ''}${e.type ? ` — ${t(`diary.type.${e.type}`)}` : ''}`)
    if (e.what.trim()) lines.push(`   ${e.what.trim()}`)
    if (e.who.trim()) lines.push(`   ${t('rec.who')}: ${e.who.trim()}`)
    if (e.witness.trim()) lines.push(`   ${t('rec.witness')}: ${e.witness.trim()}`)
    const ev = (e.evidence || []).filter((k) => k !== 'none')
    if (ev.length) lines.push(`   ${t('rec.evidence')}: ${ev.map((k) => t(`diary.ev.${k}`)).join(', ')}`)
    if (e.reported.trim()) lines.push(`   ${t('rec.reported')}: ${e.reported.trim()}`)
  })
  lines.push('', t('diary.disclaimer'))
  return lines.join('\n')
}

function packetText(t, answers, hp) {
  const blank = t('rec.blank')
  const lines = [
    t('hp.sheet.title'),
    `${t('rec.name')}: ${answers.name || blank}`,
    `${t('rec.address')}: ${answers.address || blank}${answers.unit ? `, ${t('rec.unit')} ${answers.unit}` : ''}`,
    `${t('rec.landlord')}: ${answers.landlord || blank}`,
    `${t('hp.field.landlordAddress')}: ${answers.landlordAddress || blank}`,
    `${t('hp.field.borough')}: ${answers.borough ? t(`hp.borough.${answers.borough}`) : blank}`,
    answers.borough ? `${t('hp.sheet.court')}: ${COURTS[answers.borough]}` : '',
    '',
    t('hp.sheet.conditions'),
    ...hp.conditions.map((c) => `- ${t(`hp.cond.${c}`)}`),
  ]
  if (answers.conditionNote.trim()) lines.push(answers.conditionNote.trim())
  lines.push(
    '',
    `${t('hp.field.srs')}: ${hp.srs.length ? hp.srs.join(', ') : blank}`,
    `${t('hp.field.toldDate')}: ${answers.toldDate ? t.date(answers.toldDate) : blank}${answers.toldHow.trim() ? ` (${answers.toldHow.trim()})` : ''}`,
    `${t('hp.field.access')}: ${answers.access.trim() || blank}`,
    '',
    t('hp.fee.body', { fee: HP_FEE }),
    '',
    t('hp.disclaimer'),
  )
  return lines.filter((l) => l !== '').join('\n')
}

function Outcome({ mode, answers, onRestart, onEdit, onMode }) {
  const t = useT()
  const diary = useMemo(() => tallyDiary(answers.incidents), [answers.incidents])
  const hp = useMemo(() => assessHp(answers), [answers])
  const urgent = answers.safety === 'now' || diary.pattern === 'urgent'

  let hero
  if (mode === 'diary') {
    const level = diary.pattern === 'urgent' ? 'red' : diary.pattern === 'pattern' ? 'yellow' : 'green'
    hero = (
      <OutcomeHero
        bg={level === 'red' ? 'bg-sev-red-tint' : level === 'yellow' ? 'bg-sev-amber-tint' : 'bg-sev-green-tint'}
        level={level}
        eyebrow={t('diary.mode.diary')}
        title={t(`diary.outcome.${diary.pattern}`)}
        bigValue={t.num(diary.count)}
        bigLabel={t('diary.outcome.bigLabel')}
        blurb={t(`diary.blurb.${diary.pattern}`, { count: diary.count, types: diary.types.length, span: diary.spanDays })}
        disclaimer={t('diary.disclaimer')}
        mood={level === 'red' ? 'worried' : level === 'yellow' ? 'mixed' : 'happy'}
        visual={<DiaryResultPicture diary={diary} incidents={answers.incidents} />}
      />
    )
  } else {
    const level = hp.pattern === 'serious' ? 'red' : 'yellow'
    hero = (
      <OutcomeHero
        bg={level === 'red' ? 'bg-sev-red-tint' : 'bg-sev-amber-tint'}
        level={level}
        eyebrow={t('diary.mode.hp')}
        title={t(`hp.outcome.${hp.pattern}`)}
        bigValue={t.num(hp.conditions.length)}
        bigLabel={t('hp.outcome.bigLabel')}
        blurb={t(`hp.blurb.${hp.pattern}`, { count: hp.conditions.length, serious: hp.serious.length, srs: hp.srs.length })}
        disclaimer={t('hp.disclaimer')}
        mood={level === 'red' ? 'worried' : 'mixed'}
        visual={<HpResultPicture hp={hp} conditions={HP_CONDITIONS} />}
      />
    )
  }

  return (
    <>
      <div className="diary-in">{hero}</div>
      <div className="diary-in"><Routes mode={mode} urgent={urgent} /></div>

      {mode === 'diary' && (
        <>
          <CheckerDetail>
          <section className="diary-in grid grid-cols-2 gap-3" aria-label={t('diary.mode.diary')}>
            <StatTile value={t.num(diary.types.length)} label={t('diary.stat.types')} />
            <StatTile value={t.num(diary.withEvidence)} label={t('diary.stat.evidence')} />
            <StatTile value={t.num(diary.withWitness)} label={t('diary.stat.witness')} />
            <StatTile value={t.num(diary.reported)} label={t('diary.stat.reported')} />
          </section>
          </CheckerDetail>
          <SheetCard
            className="diary-in"
            heading={t('diary.sheet.heading')}
            note={t('diary.sheet.note')}
            text={chronologyText(t, answers)}
            title={t('diary.sheet.title')}
            filename="harassment-diary.txt"
            testId="diary-chronology"
          />
          <Card detail className="diary-in" heading={t('diary.tips.heading')} icon={ShieldAlert}>
            <EvidenceList items={[1, 2, 3, 4].map((n) => t(`diary.tips.r${n}`))} />
          </Card>
          <Card detail className="diary-in" heading={t('diary.conh.heading')} icon={Landmark}>
            <p className="text-ink/80">{t('diary.conh.body')}</p>
            <a href={DIARY_ROUTES.conh} target="_blank" rel="noopener noreferrer" className="btn-secondary press mt-3">
              <Landmark aria-hidden size={18} strokeWidth={2} className="shrink-0" /> {t('diary.conh.cta')}
            </a>
          </Card>
        </>
      )}

      {mode === 'hp' && (
        <>
          <Card detail className="diary-in" heading={t('hp.court.heading')} icon={Gavel}>
            {answers.borough ? (
              <p className="text-ink/80">
                <strong>{t(`hp.borough.${answers.borough}`)}:</strong> {COURTS[answers.borough]}
              </p>
            ) : (
              <ul className="grid gap-1 text-ink/80">
                {BOROUGHS.map((b) => (
                  <li key={b}><strong>{t(`hp.borough.${b}`)}:</strong> {COURTS[b]}</li>
                ))}
              </ul>
            )}
            <p className="mt-3 font-bold">{t('hp.fee.body', { fee: HP_FEE })}</p>
          </Card>
          <Card detail className="diary-in" heading={t('hp.steps.heading')} icon={Wrench}>
            <EvidenceList items={[1, 2, 3, 4, 5].map((n) => t(`hp.steps.r${n}`))} />
          </Card>
          <SheetCard
            className="diary-in"
            heading={t('hp.sheet.heading')}
            note={t('hp.sheet.note')}
            text={packetText(t, answers, hp)}
            title={t('hp.sheet.title')}
            filename="hp-packet-worksheet.txt"
            testId="hp-packet"
          />
        </>
      )}

      <Picker mode={mode} onMode={onMode} />
      <div className="diary-in flex flex-wrap items-center gap-2">
        <button type="button" onClick={onEdit} className="btn-secondary press">{t('rec.edit')}</button>
        <button type="button" onClick={onRestart} className="flex min-h-12 items-center px-2 font-bold underline decoration-1 underline-offset-4">
          {t('rec.restart')}
        </button>
      </div>
      <p className="diary-in text-center text-body-sm text-ink/70">
        {t(mode === 'hp' ? 'hp.sources' : 'diary.sources')}
      </p>
    </>
  )
}
