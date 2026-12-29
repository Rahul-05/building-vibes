import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import {
  CalendarClock, ClipboardList, FileText, Footprints, History, Landmark,
  Phone, Plus, Scale, ShieldCheck, Trash2,
} from 'lucide-react'
import {
  CheckerTopBar, ChoiceList, EvidenceList, IntroHero, LetterCard, NextStep,
  OfficialRoutes, OutcomeHero, QuestionShell, ReceiptCard, StepNav,
} from './CheckerKit.jsx'
import { FlagDot, SEVERITY_BG } from './FlagSummary.jsx'
import {
  MAX_PASTE_CHARS, MAX_ROWS, auditHistory, normalizeRows, parsePastedRows,
} from '../lib/history.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { StepChart } from './VisualKit.jsx'
import { useT } from '../i18n/index.jsx'

const STEPS = ['source', 'rows']
const SOURCES = ['history', 'leases', 'none']
const blankRow = (year = '') => ({ year, legal: '', pref: '', term: null, vacancy: false })
const EMPTY = { source: null, rows: [blankRow(), blankRow(), blankRow()] }

// Official pages only (verified Dec 15, 2026; see src/lib/history.js).
// Labels and notes are history.route.<id>.*.
export const HISTORY_ROUTES = [
  { id: 'request', href: 'https://hcr.ny.gov/most-common-rent-regulation-issues-tenants', icon: Landmark },
  { id: 'ra89', href: 'https://hcr.ny.gov/tenant-owner-forms', icon: FileText },
  { id: 'rgb', href: 'https://rentguidelinesboard.cityofnewyork.us/wp-content/uploads/2025/07/RGB-Apartment-Chart.pdf', icon: Landmark },
  { id: 'fact26', href: 'https://hcr.ny.gov/fact-sheet-26', icon: FileText },
  { id: 'legalAid', href: 'https://www.nyc.gov/site/hpd/services-and-information/tenants-rights-legal-assistance.page', icon: Scale },
  { id: 'helpline', href: 'tel:311', icon: Phone, external: false },
]

const money = (t, n) => `$${t.num(Math.round(n * 100) / 100)}`
const pctText = (t, pct) => `${pct > 0 ? '+' : ''}${t.num(pct)}%`

// "Rent-history reader": guided source question, then year-by-year rows the
// renter types or pastes, audited deterministically against the verified
// RGB order table (src/lib/history.js). Rows live in component state on
// this device only: never stored, never in the URL, never sent anywhere.
// onProtected/onRenewal: cross-links (App). initial: SSR check.
export default function HistoryCheck({ onClose, onProtected, onRenewal, initial }) {
  const t = useT()
  const [answers, setAnswers] = useState(initial?.answers || EMPTY)
  const [step, setStep] = useState(initial?.answers ? STEPS.length : 0)
  const done = step >= STEPS.length
  const root = useRef(null)

  const result = useMemo(() => {
    if (!done) return null
    const { rows, problems } = normalizeRows(answers.rows)
    if (answers.source === 'none' || problems.length || rows.length < 2) return { kind: 'getHistory' }
    return { kind: 'audit', ...auditHistory(rows) }
  }, [done, answers])

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.from('.history-in', { y: 6, opacity: 0, duration: 0.35, ease: 'power3.out', clearProps: 'transform' })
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
      <CheckerTopBar title={t('history.heading')} onClose={onClose} />
      {done ? (
        <Outcome result={result} onRestart={restart} onEdit={() => go(0)} onProtected={onProtected} onRenewal={onRenewal} />
      ) : (
        <Question step={step} answers={answers} setAnswers={setAnswers} go={go} />
      )}
    </div>
  )
}

function Question({ step, answers, setAnswers, go }) {
  const t = useT()
  const id = STEPS[step]
  const [error, setError] = useState(null)
  const [errorNonce, setErrorNonce] = useState(0)
  useEffect(() => setError(null), [step])
  const fail = (key, vars) => {
    setError(t(key, vars))
    setErrorNonce((n) => n + 1)
  }
  const set = (key, value) => {
    setError(null)
    setAnswers((a) => ({ ...a, [key]: value }))
  }

  const submit = () => {
    if (id === 'source') {
      if (answers.source == null) return fail('checker.error.choose')
      // No history yet: the outcome is how to get it, no rows to type.
      return go(answers.source === 'none' ? STEPS.length : step + 1)
    }
    const { problems } = normalizeRows(answers.rows)
    if (problems.length) {
      const p = problems[0]
      return fail(`history.error.${p.id}`, { year: p.year ?? '' })
    }
    go(step + 1)
  }

  return (
    <>
      {step === 0 && (
        <div className="history-in">
          <IntroHero
            icon={History}
            title={t('history.heading')}
            intro={t('history.intro')}
            privacy={t('history.privacy')}
          />
        </div>
      )}
      <div className="history-in">
        <QuestionShell
          step={step}
          total={STEPS.length}
          title={t(`history.step.${id}.title`)}
          help={t(`history.step.${id}.help`)}
          error={error}
          errorNonce={errorNonce}
          onSubmit={submit}
          nav={
            <StepNav
              onBack={step > 0 ? () => go(step - 1) : null}
              nextLabel={step === STEPS.length - 1 || answers.source === 'none' ? t('checker.seeResult') : t('checker.next')}
            />
          }
        >
          {(errorId) =>
            id === 'source' ? (
              <ChoiceList
                name="source"
                choices={SOURCES}
                value={answers.source}
                onChange={(c) => set('source', c)}
                labelFor={(c) => t(`history.a.source.${c}`)}
                errorId={errorId}
                error={error}
              />
            ) : (
              <RowsEditor rows={answers.rows} onChange={(rows) => set('rows', rows)} />
            )
          }
        </QuestionShell>
      </div>
    </>
  )
}

function RowsEditor({ rows, onChange }) {
  const t = useT()
  const [paste, setPaste] = useState('')
  const [pasteNote, setPasteNote] = useState(null)
  const update = (i, patch) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  const applyPaste = () => {
    const { rows: parsed, skipped } = parsePastedRows(paste)
    if (!parsed.length) return setPasteNote(t('history.paste.none'))
    onChange(parsed)
    setPasteNote(t('history.paste.done', { n: t.num(parsed.length), skipped: t.num(skipped) }))
  }

  return (
    <div className="grid gap-4">
      <details className="surface-flat bg-canvas p-4">
        <summary className="flex min-h-11 cursor-pointer items-center font-bold">
          {t('history.paste.title')}
        </summary>
        <p className="mt-2 text-body-sm text-ink/80">{t('history.paste.help')}</p>
        <label className="mt-3 block">
          <span className="text-meta font-bold uppercase tracking-widest text-ink/70">{t('history.paste.label')}</span>
          <textarea
            value={paste}
            onChange={(e) => setPaste(e.target.value.slice(0, MAX_PASTE_CHARS))}
            placeholder={t('history.paste.placeholder')}
            rows={5}
            dir="ltr"
            className="surface-flat focus-shell mt-1 block min-h-12 w-full bg-paper p-3 text-body-sm font-semibold placeholder:text-ink/70"
          />
        </label>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={applyPaste} className="btn-secondary press">
            {t('history.paste.apply')}
          </button>
          {pasteNote && (
            <p className="text-body-sm font-bold text-ink/80" aria-live="polite">{pasteNote}</p>
          )}
        </div>
      </details>

      <ol className="grid gap-3">
        {rows.map((row, i) => (
          <li key={i} className="surface-flat bg-canvas p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-extrabold">{t('history.row.title', { n: t.num(i + 1) })}</h3>
              {rows.length > 1 && (
                <button
                  type="button"
                  onClick={() => onChange(rows.filter((_, j) => j !== i))}
                  aria-label={t('history.row.remove', { n: t.num(i + 1) })}
                  className="flex min-h-11 items-center gap-1 px-2 text-body-sm font-bold underline decoration-2 underline-offset-4"
                >
                  <Trash2 aria-hidden size={16} strokeWidth={2.5} /> {t('history.row.removeShort')}
                </button>
              )}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <label className="block">
                <span className="text-meta font-bold uppercase tracking-widest text-ink/70">{t('history.row.year')}</span>
                <input
                  inputMode="numeric"
                  value={row.year}
                  onChange={(e) => update(i, { year: e.target.value.replace(/[^\d]/g, '').slice(0, 4) })}
                  placeholder="2023"
                  dir="ltr"
                  className="surface-flat focus-shell mt-1 block min-h-12 w-full bg-paper px-3 text-body font-semibold placeholder:text-ink/70"
                />
              </label>
              <label className="block">
                <span className="text-meta font-bold uppercase tracking-widest text-ink/70">{t('history.row.legal')}</span>
                <span className="surface-flat focus-shell mt-1 flex min-h-12 items-center bg-paper px-3" dir="ltr">
                  <span aria-hidden className="font-bold text-ink/70">$</span>
                  <input
                    inputMode="decimal"
                    value={row.legal}
                    onChange={(e) => update(i, { legal: e.target.value })}
                    placeholder="1850"
                    maxLength={12}
                    className="ms-1 min-h-12 w-full min-w-0 bg-transparent text-body font-semibold placeholder:text-ink/70 focus:outline-none"
                  />
                </span>
              </label>
              <label className="block">
                <span className="text-meta font-bold uppercase tracking-widest text-ink/70">
                  {t('history.row.pref')} ({t('checker.fill.optional')})
                </span>
                <span className="surface-flat focus-shell mt-1 flex min-h-12 items-center bg-paper px-3" dir="ltr">
                  <span aria-hidden className="font-bold text-ink/70">$</span>
                  <input
                    inputMode="decimal"
                    value={row.pref}
                    onChange={(e) => update(i, { pref: e.target.value })}
                    placeholder="1700"
                    maxLength={12}
                    className="ms-1 min-h-12 w-full min-w-0 bg-transparent text-body font-semibold placeholder:text-ink/70 focus:outline-none"
                  />
                </span>
              </label>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-meta font-bold uppercase tracking-widest text-ink/70">{t('history.row.term')}</span>
              {[1, 2, null].map((term) => (
                <button
                  key={String(term)}
                  type="button"
                  aria-pressed={row.term === term}
                  onClick={() => update(i, { term })}
                  className={`chip press ${row.term === term ? 'selected-choice' : 'bg-paper'}`}
                >
                  {t(term === null ? 'history.row.termUnsure' : `history.row.term${term}`)}
                </button>
              ))}
              <label className="ms-auto flex min-h-11 cursor-pointer items-center gap-2 font-bold">
                <input
                  type="checkbox"
                  checked={row.vacancy}
                  onChange={(e) => update(i, { vacancy: e.target.checked })}
                  className="h-5 w-5 shrink-0 accent-ink"
                />
                {t('history.row.vacancy')}
              </label>
            </div>
          </li>
        ))}
      </ol>

      {rows.length < MAX_ROWS && (
        <button
          type="button"
          onClick={() => {
            const years = rows.map((r) => Number(r.year)).filter(Boolean)
            onChange([...rows, blankRow(years.length ? String(Math.max(...years) + 1) : '')])
          }}
          className="btn-secondary press justify-self-start"
        >
          <Plus aria-hidden size={18} strokeWidth={2.5} className="shrink-0" /> {t('history.row.add')}
        </button>
      )}
      <p className="text-body-sm font-bold text-ink/80">{t('history.rows.note')}</p>
    </div>
  )
}

function guidelineText(t, row) {
  if (!row.candidates.length) return t('history.table.noGuideline')
  const parts = row.candidates.map(
    (c) => `#${t.num(c.order)} ${c.steps.map((s) => `${t.num(s)}%`).join(' + ')}`,
  )
  return t('history.table.guideline', { orders: parts.join(' / ') })
}

function TableCard({ result }) {
  const t = useT()
  return (
    <section aria-labelledby="history-table" className="surface-card bg-paper p-5 sm:p-6">
      <h2 id="history-table" className="flex items-center gap-2 text-h2 font-extrabold">
        <History aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('history.table.heading')}
      </h2>
      <p className="mt-2 text-ink/80">{t('history.table.intro')}</p>
      {/* Step chart first: your rent vs the guideline path (compounded
          highest candidate order). Exact numbers stay in the rows. */}
      <StepChart
        className="mt-4"
        rentLabel={t('history.chart.rent')}
        guidelineLabel={t('history.chart.guideline')}
        ariaLabel={t('history.chart.aria')}
        points={(() => {
          let guide = result.rows[0]?.legal ?? null
          return result.rows.map((row, i) => {
            if (i > 0 && guide != null) {
              guide = row.guidelineMax != null ? guide * (1 + row.guidelineMax / 100) : null
            }
            const worst = row.flags.some((f) => f.level === 'red')
              ? 'red'
              : row.flags.some((f) => f.level === 'yellow')
                ? 'yellow'
                : row.legalPct != null
                  ? 'green'
                  : null
            return {
              label: String(row.year),
              rent: row.legal,
              guideline: guide,
              level: worst,
              flagLabel: worst === 'red' && row.legalPct != null ? pctText(t, row.legalPct) : undefined,
            }
          })
        })()}
      />
      <ol className="mt-4 grid gap-3">
        {result.rows.map((row) => (
          <li key={row.year} className="surface-flat bg-canvas p-4">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-display text-h3 font-extrabold" dir="ltr">{row.year}</span>
              <span className="font-bold">
                {t('history.table.legal', { amount: money(t, row.legal) })}
                {row.pref != null && <> · {t('history.table.pref', { amount: money(t, row.pref) })}</>}
              </span>
              {row.vacancy && (
                <span className="rounded-lg border-2 border-ink bg-paper px-2 py-0.5 text-meta font-bold">
                  {t('history.row.vacancy')}
                </span>
              )}
              {row.legalPct != null && (
                <span className="ms-auto font-display font-extrabold" dir="ltr">{pctText(t, row.legalPct)}</span>
              )}
            </div>
            {row.legalPct != null && (
              <p className="mt-1 text-body-sm font-semibold text-ink/80">{guidelineText(t, row)}</p>
            )}
            {row.flags.length > 0 && (
              <ul className="mt-2 grid gap-1.5">
                {row.flags.map((f) => (
                  <li key={f.id} className="flex items-start gap-2">
                    <span className="mt-1.5 shrink-0"><FlagDot level={f.level} /></span>
                    <span className="min-w-0">
                      {t(`history.flag.${f.id}`, {
                        year: String(row.year),
                        pct: row.legalPct != null ? pctText(t, row.legalPct) : '',
                        prefPct: row.prefPct != null ? pctText(t, row.prefPct) : '',
                        guideline: row.guidelineMax != null ? `${t.num(row.guidelineMax)}%` : '',
                        years: (f.years || []).join(', '),
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
      <p className="mt-3 text-body-sm font-bold text-ink/80">{t('history.table.caveat')}</p>
    </section>
  )
}

function GetHistoryCard() {
  const t = useT()
  return (
    <section aria-labelledby="history-get" className="surface-card bg-paper p-5 sm:p-6">
      <h2 id="history-get" className="flex items-center gap-2 text-h2 font-extrabold">
        <Landmark aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('protected.next.history')}
      </h2>
      <p className="mt-2 text-ink/80">{t('history.get.intro')}</p>
      <div className="mt-4">
        <EvidenceList items={[1, 2, 3, 4].map((n) => t(`protected.next.history${n}`))} />
      </div>
      <p className="mt-3 font-semibold">{t('history.get.then')}</p>
    </section>
  )
}

function PacketCard({ result }) {
  const t = useT()
  const years = result?.redYears?.length ? result.redYears.join(', ') : null
  const letter = [
    t('history.letter.hello'),
    '',
    years ? t('history.letter.line1', { years }) : t('history.letter.line1General'),
    t('history.letter.line2'),
    t('history.letter.ask'),
    '',
    t('history.letter.signoff'),
  ].join('\n')
  return (
    <section aria-labelledby="history-packet" className="surface-card bg-paper p-5 sm:p-6">
      <h2 id="history-packet" className="flex items-center gap-2 text-h2 font-extrabold">
        <ClipboardList aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('history.packet.heading')}
      </h2>
      <p className="mt-2 text-ink/80">{t('history.packet.intro')}</p>
      <p className="mt-2 font-semibold">{t('history.packet.lookback')}</p>
      <ol className="mt-5 grid gap-4">
        <NextStep n={1} icon={FileText} title={t('history.packet.gather')}>
          <EvidenceList items={[1, 2, 3, 4, 5, 6].map((n) => t(`history.packet.item${n}`))} />
        </NextStep>
        <NextStep n={2} icon={FileText} title={t('history.packet.letter')}>
          <LetterCard
            title={t('history.packet.letter')}
            note={t('history.packet.letterNote')}
            text={letter}
            filename="rent-history-letter.txt"
            testId="history-letter"
            fields={['recipient', 'name', 'address', 'date']}
          />
        </NextStep>
        <NextStep n={3} icon={Footprints} title={t('history.packet.file')}>
          <p>{t('history.packet.fileBody')}</p>
        </NextStep>
      </ol>
    </section>
  )
}

function CrossLinks({ onProtected, onRenewal }) {
  const t = useT()
  const link = (onClick, href, icon, titleKey, bodyKey) => {
    const Icon = icon
    const inner = (
      <>
        <Icon aria-hidden size={20} strokeWidth={2.5} className="shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block font-display font-extrabold">{t(titleKey)}</span>
          <span className="mt-0.5 block text-body-sm font-semibold text-ink/80">{t(bodyKey)}</span>
        </span>
      </>
    )
    const cls = 'surface-flat press flex min-h-12 w-full items-center gap-3 bg-paper px-4 py-3 text-start hover:border-ink/50'
    return onClick ? (
      <button type="button" onClick={onClick} className={cls}>{inner}</button>
    ) : (
      <a href={href} className={cls}>{inner}</a>
    )
  }
  return (
    <section aria-labelledby="history-cross" className="surface-card bg-paper p-5 sm:p-6">
      <h2 id="history-cross" className="text-h2 font-extrabold">{t('history.cross.heading')}</h2>
      <div className="mt-4 grid gap-3">
        {link(onProtected, '?tool=protected', ShieldCheck, 'protected.entry.title', 'protected.entry.body')}
        {link(onRenewal, '?tool=renewal', CalendarClock, 'renewal.entry.title', 'renewal.entry.body')}
      </div>
    </section>
  )
}

function Outcome({ result, onRestart, onEdit, onProtected, onRenewal }) {
  const t = useT()
  const audit = result.kind === 'audit' ? result : null
  const title = !audit
    ? t('history.outcome.getTitle')
    : audit.level === 'red'
      ? t('history.outcome.red', { n: t.num(audit.redYears.length) })
      : audit.level === 'yellow'
        ? t('history.outcome.yellow')
        : t('history.outcome.green')
  const receiptLines = audit
    ? [
        {
          label: t('history.receipt.span'),
          value: t('history.receipt.spanValue', {
            first: String(audit.firstYear), last: String(audit.lastYear), n: t.num(audit.rows.length),
          }),
        },
        ...audit.rows.map((row) => ({
          label: String(row.year),
          value: [
            t('history.table.legal', { amount: money(t, row.legal) }),
            row.pref != null ? t('history.table.pref', { amount: money(t, row.pref) }) : null,
            row.legalPct != null ? pctText(t, row.legalPct) : null,
            row.legalPct != null ? guidelineText(t, row) : null,
          ].filter(Boolean).join(' · '),
        })),
        { label: t('checker.receipt.nextRoute'), value: t('history.route.request') },
        t('history.disclaimer'),
      ]
    : [
        { label: t('checker.receipt.nextRoute'), value: t('history.route.request') },
        t('history.disclaimer'),
      ]

  return (
    <>
      <div className="history-in">
        <OutcomeHero
          bg={audit ? SEVERITY_BG[audit.level] : 'bg-sev-amber-tint'}
          level={audit ? audit.level : 'yellow'}
          eyebrow={t('history.heading')}
          title={title}
          bigValue={audit?.largest ? pctText(t, audit.largest.pct) : undefined}
          bigLabel={audit?.largest ? t('history.outcome.bigLabel', { year: String(audit.largest.year) }) : undefined}
          blurb={t(audit ? `history.blurb.${audit.level}` : 'history.blurb.get')}
          disclaimer={t('history.disclaimer')}
          mood={audit ? audit.mood : 'mixed'}
        />
      </div>

      <div className="history-in">
        <OfficialRoutes
          heading={t('checker.official')}
          routes={HISTORY_ROUTES.map((r) => ({
            ...r,
            label: t(`history.route.${r.id}`),
            note: t(`history.route.${r.id}.note`),
          }))}
        />
      </div>

      <div className="history-in">
        <ReceiptCard tool={t('history.heading')} filename="rent-history-result.txt" lines={receiptLines} />
      </div>

      {audit && (
        <div className="history-in">
          <TableCard result={audit} />
        </div>
      )}

      {audit && (
        <section aria-labelledby="history-why" className="history-in surface-card bg-paper p-5 sm:p-6">
          <h2 id="history-why" className="text-h2 font-extrabold">{t('history.why.heading')}</h2>
          <p className="mt-2 text-ink/80">{t('history.why.intro')}</p>
          <ul className="mt-4 grid gap-3">
            {['iai', 'mci', 'dates', 'preferential', 'correction'].map((id) => (
              <li key={id} className="surface-flat bg-canvas p-4">
                <h3 className="font-display font-extrabold">{t(`history.why.${id}.title`)}</h3>
                <p className="mt-1">{t(`history.why.${id}.body`)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="history-in">
        <GetHistoryCard />
      </div>

      <div className="history-in">
        <PacketCard result={audit} />
      </div>

      <div className="history-in">
        <CrossLinks onProtected={onProtected} onRenewal={onRenewal} />
      </div>

      <div className="history-in flex flex-wrap items-center gap-2">
        <button type="button" onClick={onEdit} className="btn-secondary press">
          {t('history.edit')}
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="flex min-h-12 items-center px-2 font-bold underline decoration-2 underline-offset-4"
        >
          {t('history.restart')}
        </button>
      </div>
      <p className="history-in text-center text-body-sm text-ink/70">{t('history.sources')}</p>
    </>
  )
}
