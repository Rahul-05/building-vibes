import { useMemo, useRef, useState } from 'react'
import { Landmark, Scale, ShieldAlert } from 'lucide-react'
import {
  CheckerTopBar, ChoiceList, EvidenceList, IntroHero, MoneyField,
  NextStep, OfficialRoutes, OutcomeHero, ReceiptCard,
} from './CheckerKit.jsx'
import { FlagDot, SEVERITY_BG } from './FlagSummary.jsx'
import { BarCompare, GlanceStat, MoreDetail, StackBar } from './VisualKit.jsx'
import { ScamCheckedPicture, ScamIntroPicture } from './CheckerPictures.jsx'
import { MAX_SCAM_PASTE_CHARS, parseAmount, scamCheck } from '../lib/scam.js'
import { useT } from '../i18n/index.jsx'
import { prefersReducedMotion } from '../lib/motion.js'

// Scam + broker truth check (?tool=scam): paste a listing or messages and
// type the amounts being asked. Pattern matching and fee-cap arithmetic
// run on this device only; the paste is never stored, never in the URL,
// and never copied into the receipt. Flags are patterns, never a verdict
// that a listing is or is not a scam.

const money = (t, n) => `$${t.num(Math.round(n * 100) / 100)}`
const flagVars = (t, vars) =>
  Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, money(t, v)]))

const EMPTY = { paste: '', rent: '', areaRent: '', deposit: '', broker: '', application: '', hired: null }

export default function ScamCheck({ onClose, onLease, initial }) {
  const t = useT()
  const [answers, setAnswers] = useState(initial?.answers || EMPTY)
  const [checked, setChecked] = useState(!!initial?.answers)
  const resultRef = useRef(null)
  const set = (id) => (v) => setAnswers((a) => ({ ...a, [id]: v }))

  const result = useMemo(() => {
    if (!checked) return null
    return scamCheck({
      text: answers.paste.slice(0, MAX_SCAM_PASTE_CHARS),
      amounts: {
        rent: parseAmount(answers.rent),
        deposit: parseAmount(answers.deposit),
        broker: parseAmount(answers.broker),
        application: parseAmount(answers.application),
      },
      hired: answers.hired,
      areaRent: parseAmount(answers.areaRent),
    })
  }, [checked, answers])

  const runCheck = () => {
    setChecked(true)
    requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' }))
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 pb-16 sm:px-6">
      <CheckerTopBar title={t('scam.heading')} onClose={onClose} />
      <IntroHero
        icon={ShieldAlert}
        title={t('scam.heading')}
        intro={t('scam.intro')}
        privacy={t('scam.privacy')}
        visual={<ScamIntroPicture />}
      />

      <section className="surface-card bg-paper p-5 sm:p-6" aria-label={t('scam.paste.label')}>
        <label className="block">
          <span className="text-h2 font-bold">{t('scam.paste.label')}</span>
          <span className="mt-1 block text-body-sm text-ink/80">{t('scam.paste.help')}</span>
          <textarea
            value={answers.paste}
            onChange={(e) => set('paste')(e.target.value.slice(0, MAX_SCAM_PASTE_CHARS))}
            placeholder={t('scam.paste.placeholder')}
            rows={7}
            dir="auto"
            className="surface-flat focus-shell mt-3 block w-full bg-canvas p-3 text-body font-semibold placeholder:text-ink/70"
          />
        </label>
        <p className="mt-2 text-meta text-ink/70">
          {t('scam.paste.count', { count: answers.paste.trim().length })}
        </p>
      </section>

      <section className="surface-card bg-paper p-5 sm:p-6" aria-label={t('scam.fields.heading')}>
        <h2 className="text-h2 font-bold">{t('scam.fields.heading')}</h2>
        <p className="mt-1 text-body-sm text-ink/80">{t('scam.fields.help')}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <MoneyField label={t('scam.field.rent')} value={answers.rent} onChange={set('rent')} placeholder="1800" />
          <MoneyField label={t('scam.field.areaRent')} value={answers.areaRent} onChange={set('areaRent')} placeholder="3200" />
          <MoneyField label={t('lease.field.deposit')} value={answers.deposit} onChange={set('deposit')} />
          <MoneyField label={t('lease.field.broker')} value={answers.broker} onChange={set('broker')} />
          <MoneyField label={t('lease.field.application')} value={answers.application} onChange={set('application')} />
        </div>
        <fieldset className="mt-5">
          <legend className="text-h3 font-bold">{t('scam.hired.question')}</legend>
          <div className="mt-2">
            <ChoiceList
              name="scam-hired"
              choices={['landlord', 'me', 'unsure']}
              value={answers.hired}
              onChange={set('hired')}
              labelFor={(c) => t(`scam.hired.${c}`)}
            />
          </div>
        </fieldset>
        <button type="button" onClick={runCheck} className="btn-primary press mt-6">
          {t('scam.run')}
        </button>
      </section>

      {result && (
        <div ref={resultRef} className="space-y-6">
          <OutcomeHero
            bg={SEVERITY_BG[result.level]}
            level={result.level}
            eyebrow={t('scam.outcome.eyebrow')}
            title={t(`scam.level.${result.level}`)}
            blurb={
              result.anyChecked
                ? t('scam.outcome.blurb', {
                    checked: [
                      result.checked.text && t('scam.checked.text'),
                      result.checked.fees && t('scam.checked.fees'),
                      result.checked.price && t('scam.checked.price'),
                    ].filter(Boolean).join(' · '),
                  })
                : t('scam.outcome.nothing')
            }
            disclaimer={t('scam.disclaimer')}
            mood={result.level === 'green' ? 'happy' : result.level === 'red' ? 'worried' : 'mixed'}
            visual={(() => {
              const all = [...result.text.flags, ...result.invoice.flags]
              const reds = all.filter((f) => f.level === 'red').length
              const yellows = all.filter((f) => f.level === 'yellow').length
              return (
                <>
                  <GlanceStat value={t.num(reds + yellows)} label={t('scam.summary.patterns')} />
                  {(reds > 0 || yellows > 0) && (
                    <StackBar
                      className="mt-3"
                      segments={[
                        { value: reds, label: t('flags.red'), display: t.num(reds), tone: 'sevRed', pattern: 'solid' },
                        { value: yellows, label: t('flags.yellow'), display: t.num(yellows), tone: 'sevAmber', pattern: 'hatch' },
                      ]}
                    />
                  )}
                  <ScamCheckedPicture checked={result.checked} anyChecked={result.anyChecked} patterns={reds + yellows} />
                  {result.price && (
                    <>
                      <p className="mt-4 font-bold">{t('scam.summary.price')}</p>
                      <BarCompare
                        className="mt-2"
                        rows={[
                          { label: t('scam.summary.asking'), value: result.price.rent, display: money(t, result.price.rent), tone: 'windowlight' },
                          { label: t('scam.summary.typical'), value: result.price.areaRent, display: money(t, result.price.areaRent), tone: 'ink35' },
                        ]}
                      />
                    </>
                  )}
                </>
              )
            })()}
          />

          {result.text.flags.length > 0 && (
            <section className="surface-card bg-paper p-5 sm:p-6" aria-label={t('scam.flags.heading')}>
              <h2 className="text-h2 font-bold">{t('scam.flags.heading')}</h2>
              <MoreDetail showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
              <ul className="mt-3 space-y-3">
                {result.text.flags.map((f) => (
                  <li key={f.id} className={`surface-flat p-4 ${f.level === 'red' ? 'border-sev-red bg-sev-red-tint' : 'border-sev-amber bg-sev-amber-tint'}`}>
                    <p className="flex items-start gap-2 font-bold">
                      <FlagDot level={f.level} size="mt-1 h-3.5 w-3.5" />
                      <span className="min-w-0">{t(`scam.flag.${f.id}.title`)}</span>
                    </p>
                    <p className="mt-1 text-body-sm">{t(`scam.flag.${f.id}.body`)}</p>
                    <p className="mt-2 rounded-[20px] bg-paper p-3 text-body-sm font-semibold" dir="auto" lang="en">
                      “{f.snippet}”
                    </p>
                    <p className="mt-2 text-body-sm font-bold">{t(`scam.flag.${f.id}.ask`)}</p>
                  </li>
                ))}
              </ul>
              </MoreDetail>
            </section>
          )}

          {result.price && (
            <section className="surface-card bg-paper p-5 sm:p-6" aria-label={t('scam.price.heading')}>
              <h2 className="flex items-center gap-2 text-h2 font-bold">
                <FlagDot level={result.price.level} />
                <span className="min-w-0">{t('scam.price.heading')}</span>
              </h2>
              <p className="mt-2 font-semibold">
                {result.price.level === 'green'
                  ? t('scam.price.ok', { rent: money(t, result.price.rent), area: money(t, result.price.areaRent) })
                  : t('scam.price.low', {
                      rent: money(t, result.price.rent),
                      area: money(t, result.price.areaRent),
                      pct: t.pct(1 - result.price.ratio),
                      diff: money(t, result.price.belowBy),
                    })}
              </p>
              <p className="mt-1 text-meta text-ink/70">{t('scam.price.note')}</p>
            </section>
          )}

          {result.invoice.flags.length > 0 && (
            <section className="surface-card bg-paper p-5 sm:p-6" aria-label={t('scam.fees.heading')}>
              <h2 className="text-h2 font-bold">{t('scam.fees.heading')}</h2>
              <MoreDetail showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
              <ul className="mt-3 space-y-3">
                {result.invoice.flags.map((f) => (
                  <li key={f.id} className="flex items-start gap-2.5">
                    <FlagDot level={f.level} size="mt-1 h-3.5 w-3.5" />
                    <span className="min-w-0 font-semibold">{t(`lease.flag.${f.id}`, flagVars(t, f.vars))}</span>
                  </li>
                ))}
              </ul>
              </MoreDetail>
              {onLease && (
                <button
                  type="button"
                  onClick={onLease}
                  className="mt-4 inline-flex min-h-11 items-center font-bold underline decoration-1 underline-offset-4"
                >
                  {t('scam.fees.leaseLink')}
                </button>
              )}
            </section>
          )}

          <section className="surface-card bg-paper p-5 sm:p-6" aria-label={t('scam.verify.heading')}>
            <h2 className="text-h2 font-bold">{t('scam.verify.heading')}</h2>
            <MoreDetail showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
            <ol className="mt-3 space-y-3">
              <NextStep n={1} icon={Landmark} title={t('scam.verify.owner.title')}>
                <p>{t('scam.verify.owner.body')}</p>
              </NextStep>
              <NextStep n={2} icon={ShieldAlert} title={t('scam.verify.duplicate.title')}>
                <p>{t('scam.verify.duplicate.body')}</p>
              </NextStep>
              <NextStep n={3} icon={Scale} title={t('scam.verify.evidence.title')}>
                <EvidenceList
                  items={[
                    t('scam.verify.evidence.screenshots'),
                    t('scam.verify.evidence.headers'),
                    t('scam.verify.evidence.receipts'),
                    t('scam.verify.evidence.names'),
                  ]}
                />
              </NextStep>
            </ol>
            </MoreDetail>
          </section>

          <OfficialRoutes
            heading={t('scam.report.heading')}
            routes={[
              {
                id: 'dcwp',
                href: 'https://www.nyc.gov/site/dca/consumers/file-complaint.page',
                label: t('scam.report.dcwp.label'),
                note: t('scam.report.dcwp.note'),
              },
              {
                id: 'ag',
                href: 'https://ag.ny.gov/complaint-form',
                label: t('scam.report.ag.label'),
                note: t('scam.report.ag.note'),
              },
              {
                id: 'ftc',
                href: 'https://reportfraud.ftc.gov/',
                label: t('scam.report.ftc.label'),
                note: t('scam.report.ftc.note'),
              },
            ]}
          />

          <ReceiptCard
            tool={t('scam.heading')}
            filename="scam-pattern-check.txt"
            lines={[
              { label: t('scam.receipt.patterns'), value: result.text.flags.length ? result.text.flags.map((f) => t(`scam.flag.${f.id}.title`)).join('; ') : t('scam.receipt.none') },
              ...(result.price
                ? [{ label: t('scam.price.heading'), value: t('scam.receipt.price', { rent: money(t, result.price.rent), area: money(t, result.price.areaRent) }) }]
                : []),
              ...(result.invoice.flags.length
                ? [{ label: t('scam.fees.heading'), value: result.invoice.flags.map((f) => t(`lease.flag.${f.id}`, flagVars(t, f.vars))).join(' ') }]
                : []),
              t('scam.disclaimer'),
            ]}
          />
        </div>
      )}

      <p className="text-meta text-ink/70">{t('scam.sources')}</p>
    </div>
  )
}
