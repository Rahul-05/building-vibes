import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { Home, KeyRound, Landmark, Phone, Scale, TicketCheck, Users } from 'lucide-react'
import {
  CheckerDetail, CheckerTopBar, EvidenceList, IntroHero, OfficialRoutes, OutcomeHero,
  QuestionShell, StatTile, StepNav,
} from './CheckerKit.jsx'
import { Card, ChipGroup, ModePicker, SheetCard, TextArea, TextField, todayIso } from './RecordKit.jsx'
import {
  DENIAL_PATTERNS, EVIDENCE_ITEMS, RELATIONSHIPS, VOUCHERS,
  assessSuccession, filledDenials, tallySoi,
} from '../lib/rights.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'
import { SoiIntroPicture, SoiResultPicture, SuccessionIntroPicture, SuccessionResultPicture } from './CheckerPictures.jsx'

// Two modes in one overlay: the succession screener (relationship, time living
// together, evidence) and the source-of-income kit (denial log, broker script,
// complaint draft). Guided, answer first, sheets never collapsed. Answers stay
// in state only — never stored, never in a URL. initial: SSR check.
const MODES = [
  { id: 'succession', icon: Users },
  { id: 'soi', icon: TicketCheck },
]
const STEPS = {
  succession: ['regulated', 'relationship', 'time', 'evidence'],
  soi: ['voucher', 'denials', 'patterns'],
}
const EMPTY_DENIAL = { date: '', who: '', what: '', evidence: '' }
const EMPTY = {
  regulated: '', relationship: '', movedIn: '', tenantStatus: '', tenantLeft: '',
  seniorDisabled: '', fromStart: '', evidence: [],
  name: '', address: '', unit: '', tenantName: '',
  voucher: '', denials: [{ ...EMPTY_DENIAL }], patterns: [],
}

export const RIGHTS_ROUTES = {
  factSheet: 'https://hcr.ny.gov/succession',
  ra235: 'https://hcr.ny.gov/form-ra-23.5',
  legal: 'https://www.nyc.gov/site/hra/help/legal-services-for-tenants.page',
  cchr: 'https://www.nyc.gov/site/fairhousing/contact-us/file-a-complaint.page',
  hra: 'https://www.nyc.gov/site/hra/help/income-discrimination.page',
  dhr: 'https://dhr.ny.gov/system/files/documents/2022/05/nysdhr-soi-guidance-2020.pdf',
}

export default function RightsCheck({ onClose, mode: modeProp, onModeChange, initial }) {
  const t = useT()
  const [mode, setMode] = useState(initial?.mode || modeProp || 'succession')
  const [answers, setAnswers] = useState(initial?.answers || EMPTY)
  const [step, setStep] = useState(initial?.answers ? STEPS[initial.mode || 'succession'].length : 0)
  const root = useRef(null)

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
      gsap.from('.rights-in', { y: 6, opacity: 0, duration: 0.35, ease: 'power3.out', clearProps: 'transform' })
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
  const done = step >= STEPS[mode].length

  return (
    <div ref={root} className="mx-auto w-full max-w-3xl scroll-mt-4 space-y-6 px-4 pb-16 sm:px-6">
      <CheckerTopBar title={t(mode === 'soi' ? 'soi.heading' : 'succ.heading')} onClose={onClose} />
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
      className="rights-in"
      label={t('succ.pickMode')}
      modes={MODES}
      mode={mode}
      onMode={onMode}
      labelFor={(id) => t(`succ.mode.${id}`)}
      bodyFor={(id) => t(`succ.mode.${id}.body`)}
    />
  )
}

const YES_NO = ['yes', 'no']

function Question({ mode, step, answers, set, go, onMode }) {
  const t = useT()
  const id = STEPS[mode][step]
  const ns = mode === 'soi' ? 'soi' : 'succ'
  const [error, setError] = useState(null)
  const [errorNonce, setErrorNonce] = useState(0)
  useEffect(() => setError(null), [step, mode])

  const setDenial = (i, patch) =>
    set('denials', answers.denials.map((e, j) => (j === i ? { ...e, ...patch } : e)))

  const submit = () => {
    const need = {
      regulated: answers.regulated, relationship: answers.relationship, voucher: answers.voucher,
    }[id]
    if (need !== undefined && !need) {
      setError(t('checker.error.choose'))
      setErrorNonce((n) => n + 1)
      return
    }
    go(step + 1)
  }

  return (
    <>
      {step === 0 && (
        <>
          <div className="rights-in">
            <IntroHero
              icon={mode === 'soi' ? TicketCheck : Users}
              title={t(`${ns}.heading`)}
              intro={t(`${ns}.intro`)}
              privacy={t('succ.privacy')}
              visual={mode === 'soi' ? <SoiIntroPicture /> : <SuccessionIntroPicture />}
            />
          </div>
          <Picker mode={mode} onMode={onMode} />
        </>
      )}
      <div className="rights-in">
        <QuestionShell
          step={step}
          total={STEPS[mode].length}
          title={t(`${ns}.q.${id}`)}
          help={t(`${ns}.q.${id}.help`)}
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
            {id === 'regulated' && (
              <>
                <ChipGroup
                  label={t('succ.q.regulated')}
                  options={['yes', 'unsure', 'no']}
                  value={answers.regulated}
                  onChange={(v) => set('regulated', v)}
                  labelFor={(x) => t(`succ.regulated.${x}`)}
                />
                <TextField label={t('rec.name')} value={answers.name} onChange={(v) => set('name', v)} />
                <TextField label={t('rec.address')} value={answers.address} onChange={(v) => set('address', v)} placeholder="1520 Sedgwick Ave, Bronx" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField label={t('rec.unit')} value={answers.unit} onChange={(v) => set('unit', v)} />
                  <TextField label={t('succ.field.tenantName')} value={answers.tenantName} onChange={(v) => set('tenantName', v)} />
                </div>
              </>
            )}
            {id === 'relationship' && (
              <ChipGroup
                label={t('succ.q.relationship')}
                options={RELATIONSHIPS}
                value={answers.relationship}
                onChange={(v) => set('relationship', v)}
                labelFor={(x) => t(`succ.rel.${x}`)}
              />
            )}
            {id === 'time' && (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField label={t('succ.field.movedIn')} type="date" value={answers.movedIn} onChange={(v) => set('movedIn', v)} />
                  <TextField label={t('succ.field.tenantLeft')} type="date" value={answers.tenantLeft} onChange={(v) => set('tenantLeft', v)} />
                </div>
                <ChipGroup
                  label={t('succ.field.tenantStatus')}
                  options={['still', 'died', 'left']}
                  value={answers.tenantStatus}
                  onChange={(v) => set('tenantStatus', v)}
                  labelFor={(x) => t(`succ.status.${x}`)}
                />
                <ChipGroup
                  label={t('succ.field.seniorDisabled')}
                  options={YES_NO}
                  value={answers.seniorDisabled}
                  onChange={(v) => set('seniorDisabled', v)}
                  labelFor={(x) => t(`succ.yesNo.${x}`)}
                />
                <ChipGroup
                  label={t('succ.field.fromStart')}
                  options={YES_NO}
                  value={answers.fromStart}
                  onChange={(v) => set('fromStart', v)}
                  labelFor={(x) => t(`succ.yesNo.${x}`)}
                />
              </>
            )}
            {id === 'evidence' && (
              <ChipGroup
                multi
                label={t('succ.q.evidence')}
                options={EVIDENCE_ITEMS}
                value={answers.evidence}
                onChange={(v) => set('evidence', v)}
                labelFor={(x) => t(`succ.ev.${x}`)}
              />
            )}
            {id === 'voucher' && (
              <>
                <ChipGroup
                  label={t('soi.q.voucher')}
                  options={VOUCHERS}
                  value={answers.voucher}
                  onChange={(v) => set('voucher', v)}
                  labelFor={(x) => t(`soi.voucher.${x}`)}
                />
                <TextField label={t('rec.name')} value={answers.name} onChange={(v) => set('name', v)} />
              </>
            )}
            {id === 'denials' &&
              answers.denials.map((e, i) => (
                <fieldset key={i} className="surface-flat grid gap-3 bg-paper p-4">
                  <legend className="px-1 text-h3 font-bold">
                    {t('rec.entry', { n: i + 1 })}
                  </legend>
                  <TextField label={t('rec.date')} type="date" value={e.date} onChange={(v) => setDenial(i, { date: v })} />
                  <TextField label={t('soi.field.who')} value={e.who} onChange={(v) => setDenial(i, { who: v })} placeholder={t('soi.field.whoPlaceholder')} />
                  <TextArea label={t('soi.field.what')} value={e.what} onChange={(v) => setDenial(i, { what: v })} placeholder={t('soi.field.whatPlaceholder')} />
                  <TextField label={t('rec.evidence')} value={e.evidence} onChange={(v) => setDenial(i, { evidence: v })} placeholder={t('soi.field.evidencePlaceholder')} />
                  {answers.denials.length > 1 && (
                    <button
                      type="button"
                      onClick={() => set('denials', answers.denials.filter((_, j) => j !== i))}
                      className="justify-self-start font-bold underline decoration-1 underline-offset-4"
                    >
                      {t('rec.remove')}
                    </button>
                  )}
                </fieldset>
              ))}
            {id === 'denials' && answers.denials.length < 12 && (
              <button
                type="button"
                onClick={() => set('denials', [...answers.denials, { ...EMPTY_DENIAL }])}
                className="btn-secondary press justify-self-start"
              >
                {t('rec.add')}
              </button>
            )}
            {id === 'patterns' && (
              <ChipGroup
                multi
                label={t('soi.q.patterns')}
                options={DENIAL_PATTERNS}
                value={answers.patterns}
                onChange={(v) => set('patterns', v)}
                labelFor={(x) => t(`soi.pattern.${x}`)}
              />
            )}
          </div>
        </QuestionShell>
      </div>
    </>
  )
}

function Routes({ mode }) {
  const t = useT()
  const list =
    mode === 'soi'
      ? [
          { id: 'cchr', href: RIGHTS_ROUTES.cchr, icon: Scale },
          { id: 'hra', href: RIGHTS_ROUTES.hra, icon: Home },
          { id: 'dhr', href: RIGHTS_ROUTES.dhr, icon: Landmark },
          { id: 'helpline', href: 'tel:311', icon: Phone, external: false },
        ]
      : [
          { id: 'factSheet', href: RIGHTS_ROUTES.factSheet, icon: Landmark },
          { id: 'ra235', href: RIGHTS_ROUTES.ra235, icon: KeyRound },
          { id: 'legal', href: RIGHTS_ROUTES.legal, icon: Scale },
          { id: 'helpline', href: 'tel:311', icon: Phone, external: false },
        ]
  const ns = mode === 'soi' ? 'soi' : 'succ'
  return (
    <OfficialRoutes
      heading={t('checker.official')}
      routes={list.map((r) => ({ ...r, label: t(`${ns}.route.${r.id}`), note: t(`${ns}.route.${r.id}.note`) }))}
    />
  )
}

function successionSheet(t, answers, result) {
  const blank = t('rec.blank')
  const lines = [
    t('succ.sheet.title'),
    `${t('rec.name')}: ${answers.name || blank}`,
    `${t('succ.field.tenantName')}: ${answers.tenantName || blank}`,
    `${t('rec.address')}: ${answers.address || blank}${answers.unit ? `, ${t('rec.unit')} ${answers.unit}` : ''}`,
    `${t('succ.q.relationship')}: ${answers.relationship ? t(`succ.rel.${answers.relationship}`) : blank}`,
    `${t('succ.field.movedIn')}: ${answers.movedIn ? t.date(answers.movedIn) : blank}`,
    `${t('succ.field.tenantStatus')}: ${answers.tenantStatus ? t(`succ.status.${answers.tenantStatus}`) : blank}${answers.tenantLeft ? ` (${t.date(answers.tenantLeft)})` : ''}`,
    `${t('succ.sheet.required')}: ${t('succ.sheet.years', { years: result.requiredYears })}`,
    `${t('succ.sheet.lived')}: ${result.months == null ? blank : t('succ.sheet.months', { months: result.months })}`,
    '',
    t('succ.sheet.evidence'),
    ...EVIDENCE_ITEMS.map(
      (id) => `- (${answers.evidence.includes(id) ? t('succ.sheet.have') : t('succ.sheet.need')}) ${t(`succ.ev.${id}`)}`,
    ),
    '',
    t('succ.ra235.body'),
    '',
    t('succ.disclaimer'),
  ]
  return lines.join('\n')
}

function complaintDraft(t, answers, soi) {
  const blank = t('rec.blank')
  const entries = [...filledDenials(answers.denials)].sort((a, b) => a.date.localeCompare(b.date))
  const lines = [
    t('soi.draft.title'),
    `${t('rec.name')}: ${answers.name || blank}`,
    `${t('soi.q.voucher')}: ${answers.voucher ? t(`soi.voucher.${answers.voucher}`) : blank}`,
    '',
    t('soi.draft.intro'),
    '',
  ]
  entries.forEach((e, i) => {
    lines.push(`${t.num(i + 1)}. ${e.date ? t.date(e.date) : blank} — ${e.who.trim() || blank}`)
    if (e.what.trim()) lines.push(`   ${e.what.trim()}`)
    if (e.evidence.trim()) lines.push(`   ${t('rec.evidence')}: ${e.evidence.trim()}`)
  })
  if (answers.patterns.length) {
    lines.push('', t('soi.draft.patterns'), ...answers.patterns.map((p) => `- ${t(`soi.pattern.${p}`)}`))
  }
  lines.push(
    '',
    t('soi.draft.law'),
    soi.deadline ? t('soi.draft.deadline', { date: t.date(soi.deadline) }) : '',
    '',
    t('soi.disclaimer'),
  )
  return lines.filter((l) => l !== '').join('\n')
}

function Outcome({ mode, answers, onRestart, onEdit, onMode }) {
  const t = useT()
  const succ = useMemo(() => assessSuccession(answers, todayIso()), [answers])
  const soi = useMemo(() => tallySoi(answers.denials, answers.patterns), [answers])

  let hero
  if (mode === 'succession') {
    const level = succ.pattern === 'strong' ? 'green' : succ.pattern === 'gaps' || succ.pattern === 'notRegulated' ? 'red' : 'yellow'
    hero = (
      <OutcomeHero
        bg={level === 'green' ? 'bg-sev-green-tint' : level === 'red' ? 'bg-sev-red-tint' : 'bg-sev-amber-tint'}
        level={level}
        eyebrow={t('succ.mode.succession')}
        title={t(`succ.outcome.${succ.pattern}`)}
        bigValue={succ.months == null ? '—' : t.num(succ.months)}
        bigLabel={t('succ.outcome.bigLabel', { years: succ.requiredYears })}
        blurb={t(`succ.blurb.${succ.pattern}`, { years: succ.requiredYears, months: succ.months ?? 0 })}
        disclaimer={t('succ.disclaimer')}
        mood={level === 'green' ? 'happy' : level === 'red' ? 'worried' : 'mixed'}
        visual={<SuccessionResultPicture succ={succ} evidence={answers.evidence} evidenceItems={EVIDENCE_ITEMS} />}
      />
    )
  } else {
    const level = soi.pattern === 'pattern' ? 'red' : 'yellow'
    hero = (
      <OutcomeHero
        bg={level === 'red' ? 'bg-sev-red-tint' : 'bg-sev-amber-tint'}
        level={level}
        eyebrow={t('succ.mode.soi')}
        title={t(`soi.outcome.${soi.pattern}`)}
        bigValue={t.num(soi.count)}
        bigLabel={t('soi.outcome.bigLabel')}
        blurb={t(`soi.blurb.${soi.pattern}`, { count: soi.count, patterns: answers.patterns.length })}
        disclaimer={t('soi.disclaimer')}
        mood={level === 'red' ? 'worried' : 'mixed'}
        visual={<SoiResultPicture soi={soi} denials={answers.denials} patterns={answers.patterns} />}
      />
    )
  }

  return (
    <>
      <div className="rights-in">{hero}</div>
      <div className="rights-in"><Routes mode={mode} /></div>

      {mode === 'succession' && (
        <>
          <CheckerDetail>
          <section className="rights-in grid grid-cols-2 gap-3" aria-label={t('succ.mode.succession')}>
            <StatTile value={t.num(succ.requiredYears)} label={t('succ.stat.required')} />
            <StatTile value={t.num(succ.evidenceCount)} label={t('succ.stat.evidence')} />
          </section>
          </CheckerDetail>
          <Card detail className="rights-in" heading={t('succ.early.heading')} icon={Scale}>
            <EvidenceList items={[1, 2, 3].map((n) => t(`succ.early.r${n}`))} />
          </Card>
          <SheetCard
            className="rights-in"
            heading={t('succ.sheet.heading')}
            note={t('succ.sheet.note')}
            text={successionSheet(t, answers, succ)}
            title={t('succ.sheet.title')}
            filename="succession-worksheet.txt"
            testId="succession-sheet"
          />
        </>
      )}

      {mode === 'soi' && (
        <>
          {soi.deadline && (
            <Card className="rights-in" heading={t('soi.deadline.heading')} icon={Scale}>
              <p className="text-ink/80">{t('soi.deadline.body', { date: t.date(soi.deadline) })}</p>
            </Card>
          )}
          <SheetCard
            className="rights-in"
            heading={t('soi.script.heading')}
            note={t('soi.script.note')}
            text={[1, 2, 3, 4, 5].map((n) => t(`soi.script.r${n}`, { voucher: answers.voucher ? t(`soi.voucher.${answers.voucher}`) : t('soi.script.voucher') })).join('\n\n')}
            title={t('soi.script.heading')}
            filename="broker-call-script.txt"
            testId="soi-script"
          />
          <SheetCard
            className="rights-in"
            heading={t('soi.draft.heading')}
            note={t('soi.draft.note')}
            text={complaintDraft(t, answers, soi)}
            title={t('soi.draft.title')}
            filename="soi-complaint-draft.txt"
            testId="soi-draft"
          />
          <Card detail className="rights-in" heading={t('soi.rights.heading')} icon={TicketCheck}>
            <EvidenceList items={[1, 2, 3].map((n) => t(`soi.rights.r${n}`))} />
          </Card>
        </>
      )}

      <Picker mode={mode} onMode={onMode} />
      <div className="rights-in flex flex-wrap items-center gap-2">
        <button type="button" onClick={onEdit} className="btn-secondary press">{t('rec.edit')}</button>
        <button type="button" onClick={onRestart} className="flex min-h-12 items-center px-2 font-bold underline decoration-1 underline-offset-4">
          {t('rec.restart')}
        </button>
      </div>
      <p className="rights-in text-center text-body-sm text-ink/70">
        {t(mode === 'soi' ? 'soi.sources' : 'succ.sources')}
      </p>
    </>
  )
}
