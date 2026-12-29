import { useMemo, useState } from 'react'
import { AlertTriangle, CalendarClock, HandCoins, Landmark, Zap } from 'lucide-react'
import Accordion from './Accordion.jsx'
import { FlagDot } from './FlagSummary.jsx'
import { LetterCard, MoneyField } from './CheckerKit.jsx'
import { futureSignals } from '../lib/future.js'
import { negotiateMath, recordAsks } from '../lib/negotiate.js'
import { parseAmount } from '../lib/lease.js'
import { useT } from '../i18n/index.jsx'

// Chunk D3 record sections: Building Future (sale/mortgage/benefit/LL97
// patterns with every input named, never a prediction) and the Negotiation
// leverage card (record-backed asks + the renter's own comps, letter never
// collapsed). Paper accent, no identity tint: future is a record section;
// negotiation counts as a tool because it is a named, directly tappable
// capability with its own inputs, like sunlight and essentials.

const money = (t, n) => `$${t.num(Math.round(n))}`
const Note = ({ children }) => <p className="text-meta text-ink/70">{children}</p>

function Shell({ id, icon, title, caveat, fullCaveat, severity, count, defaultOpen, children }) {
  return (
    <Accordion
      id={id}
      icon={icon}
      title={title}
      caveat={caveat}
      fullCaveat={fullCaveat}
      severity={severity}
      count={count}
      defaultOpen={defaultOpen}
    >
      {children}
    </Accordion>
  )
}

function signalVars(t, signal) {
  const v = { ...signal.vars }
  if (v.amount != null) v.amount = money(t, v.amount)
  if (v.exposure != null) v.exposure = money(t, v.exposure)
  if (v.date) v.date = signal.vars.yearOnly ? String(signal.vars.date).slice(0, 4) : t.monthYear(signal.vars.date, 'long')
  if (v.code) v.code = v.code === '421-a' ? '421-a' : v.code
  return v
}

export function FutureSection({ record }) {
  const t = useT()
  const data = record.future
  const ok = data && !data.error
  const { signals, checked, estimate, deeds, mortgages, latestMortgage, pricedDeed } = useMemo(
    () => futureSignals(record),
    [record],
  )
  const acris = ok ? data.acris : null
  const satisfactions = acris?.docs?.filter((d) => d.type === 'SAT' || d.type === 'PSAT').length || 0
  const assignments = acris?.docs?.filter((d) => d.type === 'ASST').length || 0
  const partyLine = (doc) => {
    const p = doc?.parties
    if (!p) return null
    const left = p.party1.slice(0, 2).join(', ')
    const right = p.party2.slice(0, 2).join(', ')
    return left && right ? `${left} → ${right}` : left || right || null
  }

  return (
    <Shell
      id="future"
      icon={CalendarClock}
      title={t('future.title')}
      caveat={t('future.caveatShort')} fullCaveat={t('future.caveat')}
      severity={ok ? (signals.length ? 'yellow' : 'green') : null}
      count={ok ? signals.length : null}
      defaultOpen={false}
    >
      {!ok ? (
        <p className="flex items-center gap-2 rounded-2xl bg-ink/5 p-3 text-ink/80">
          <AlertTriangle aria-hidden size={18} className="shrink-0" /> {t('section.error')}
        </p>
      ) : (
        <div className="space-y-4">
          <p className="text-body-sm text-ink/80">{t('future.intro')}</p>

          <div>
            <h3 className="font-display text-h3 font-extrabold">{t('future.signals.heading')}</h3>
            {signals.length ? (
              <ul className="mt-2 space-y-2">
                {signals.map((s, i) => (
                  <li key={`${s.id}-${i}`} className="surface-flat flex items-start gap-2.5 border-sev-amber bg-sev-amber-tint p-3">
                    <FlagDot level="yellow" size="mt-1 h-3.5 w-3.5" />
                    <span className="min-w-0 font-semibold">{t(`future.signal.${s.id}`, signalVars(t, s))}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 rounded-2xl bg-canvas p-3 font-semibold">{t('future.signals.none')}</p>
            )}
            {checked.length > 0 && (
              <Note>
                {t('future.signals.checked', {
                  list: checked.map((id) => t(`future.checked.${id}`)).join(' · '),
                })}
              </Note>
            )}
          </div>

          <div className="surface-flat bg-paper p-4">
            <h3 className="flex items-center gap-2 font-display text-h3 font-extrabold">
              <Landmark aria-hidden size={20} strokeWidth={2.5} className="shrink-0" />
              {t('future.acris.heading')}
            </h3>
            {acris?.covered === false ? (
              <p className="mt-1 font-semibold">{t('future.acris.si')}</p>
            ) : !data.sources.acris ? (
              <p className="mt-1 font-semibold">{t('future.acris.failed')}</p>
            ) : acris.totalDocs === 0 ? (
              <p className="mt-1 font-semibold">{t('future.acris.empty')}</p>
            ) : (
              <div className="mt-1 space-y-1.5">
                {pricedDeed && (
                  <p className="font-semibold">
                    {t('future.acris.deed', { date: t.date(pricedDeed.date), amount: money(t, pricedDeed.amount) })}
                    {pricedDeed.lots > 1 ? ` ${t('future.acris.lots', { count: pricedDeed.lots })}` : ''}
                  </p>
                )}
                {partyLine(pricedDeed) && (
                  <p className="text-body-sm text-ink/80" lang="en">{partyLine(pricedDeed)}</p>
                )}
                {latestMortgage && (
                  <p className="font-semibold">
                    {t('future.acris.mortgage', {
                      date: t.date(latestMortgage.date),
                      amount: latestMortgage.amount ? money(t, latestMortgage.amount) : t('future.acris.noAmount'),
                    })}
                    {latestMortgage.lots > 1 ? ` ${t('future.acris.lots', { count: latestMortgage.lots })}` : ''}
                  </p>
                )}
                {partyLine(latestMortgage) && (
                  <p className="text-body-sm text-ink/80" lang="en">{partyLine(latestMortgage)}</p>
                )}
                <Note>
                  {t('future.acris.counts', {
                    docs: acris.totalDocs,
                    deeds: deeds.length,
                    mortgages: mortgages.length,
                    satisfactions,
                    assignments,
                  })}
                </Note>
                <Note>{t('future.acris.principalNote')}</Note>
              </div>
            )}
            <Note>{t('future.acris.lisPendens')}</Note>
          </div>

          <div className="surface-flat bg-paper p-4">
            <h3 className="font-display text-h3 font-extrabold">{t('future.benefit.heading')}</h3>
            {data.exemption421a || data.abatements?.length ? (
              <ul className="mt-1 space-y-1.5">
                {data.exemption421a && (
                  <li className="font-semibold">
                    {t('future.benefit.421a', {
                      start: data.exemption421a.benefitStart ? String(data.exemption421a.benefitStart) : '?',
                      years: data.exemption421a.benefitYears || '?',
                      ends: data.exemption421a.endsYear ? String(data.exemption421a.endsYear) : '?',
                      taxYear: data.exemption421a.taxYear || '?',
                    })}
                  </li>
                )}
                {(data.abatements || []).map((a) => (
                  <li key={a.code} className="font-semibold">
                    {t(`future.benefit.${a.code.toLowerCase()}`, {
                      ends: a.ends ? t.monthYear(a.ends, 'long') : t('future.benefit.noEnd'),
                      taxYear: a.taxYear || '?',
                    })}
                    {a.applied > 0 ? ` ${t('future.benefit.applied', { amount: money(t, a.applied) })}` : ''}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 font-semibold">{t('future.benefit.none')}</p>
            )}
            <Note>{t('future.benefit.condoNote')}</Note>
          </div>

          <div className="surface-flat bg-paper p-4">
            <h3 className="flex items-center gap-2 font-display text-h3 font-extrabold">
              <Zap aria-hidden size={20} strokeWidth={2.5} className="shrink-0" />
              {t('future.ll97.heading')}
            </h3>
            {!estimate ? (
              <p className="mt-1 font-semibold">{t('future.ll97.none')}</p>
            ) : (
              <div className="mt-1 space-y-1.5">
                <p className="font-semibold">
                  {t('future.ll97.value', {
                    tons: t.num(Math.round(estimate.ghgTons)),
                    sqft: t.num(Math.round(estimate.grossSqFt)),
                    year: String(estimate.reportYear),
                  })}
                </p>
                {estimate.multifamily ? (
                  <>
                    <p className="font-semibold">
                      {estimate.through2029.overTons > 0
                        ? t('future.ll97.over29', {
                            limit: t.num(Math.round(estimate.through2029.limitTons)),
                            over: t.num(Math.round(estimate.through2029.overTons)),
                            exposure: money(t, estimate.through2029.exposure),
                          })
                        : t('future.ll97.under29', { limit: t.num(Math.round(estimate.through2029.limitTons)) })}
                    </p>
                    <p className="font-semibold">
                      {estimate.from2030.overTons > 0
                        ? t('future.ll97.over30', {
                            limit: t.num(Math.round(estimate.from2030.limitTons)),
                            over: t.num(Math.round(estimate.from2030.overTons)),
                            exposure: money(t, estimate.from2030.exposure),
                          })
                        : t('future.ll97.under30', { limit: t.num(Math.round(estimate.from2030.limitTons)) })}
                    </p>
                  </>
                ) : (
                  <p className="font-semibold">{t('future.ll97.otherType', { type: estimate.propertyType || '?' })}</p>
                )}
                <Note>{t('future.ll97.estimateNote')}</Note>
              </div>
            )}
          </div>

          <Note>{t('future.sources')}</Note>
        </div>
      )}
    </Shell>
  )
}

export function NegotiateSection({ record }) {
  const t = useT()
  const [fields, setFields] = useState({ rent: '', renewal: '', comp1: '', comp2: '', comp3: '' })
  const set = (id) => (v) => setFields((f) => ({ ...f, [id]: v }))
  const math = useMemo(
    () =>
      negotiateMath({
        rent: parseAmount(fields.rent),
        renewalRent: parseAmount(fields.renewal),
        comps: [parseAmount(fields.comp1), parseAmount(fields.comp2), parseAmount(fields.comp3)],
      }),
    [fields],
  )
  const asks = useMemo(() => recordAsks(record), [record])

  const rentLine = math.increase
    ? t('negotiate.letter.rentIncrease', {
        rent: money(t, math.rent),
        renewal: money(t, math.renewalRent),
        increase: money(t, math.increase),
        pct: t.pct(math.increasePct),
      })
    : math.rent
      ? t('negotiate.letter.rentOnly', { rent: money(t, math.rent) })
      : t('negotiate.letter.rentBlank')
  const compLine =
    math.compMedian && math.vsComps != null
      ? math.vsComps > 0
        ? t('negotiate.letter.compsAbove', { median: money(t, math.compMedian), count: math.compCount, diff: money(t, math.vsComps) })
        : t('negotiate.letter.compsBelow', { median: money(t, math.compMedian), count: math.compCount })
      : null
  const askLines = [
    ...(math.increase ? [t('negotiate.letter.ask.holdRent', { rent: money(t, math.rent) })] : []),
    ...asks.map((a) => {
      const vars = { ...a.vars }
      if (vars.date) vars.date = vars.yearOnly ? String(vars.date).slice(0, 4) : t.monthYear(vars.date, 'long')
      if (vars.amount != null) vars.amount = money(t, vars.amount)
      if (vars.exposure != null) vars.exposure = money(t, vars.exposure)
      return t(`negotiate.letter.ask.${a.id}`, vars)
    }),
    t('negotiate.letter.ask.writtenTerms'),
  ]
  const letter = [
    t('negotiate.letter.greeting'),
    '',
    t('negotiate.letter.opening', { name: record.place.name }),
    rentLine,
    ...(compLine ? [compLine] : []),
    '',
    t('negotiate.letter.asksIntro'),
    ...askLines.map((line, i) => `${i + 1}. ${line}`),
    '',
    t('negotiate.letter.closing'),
  ].join('\n')

  return (
    <Shell
      id="negotiate"
      icon={HandCoins}
      title={t('negotiate.title')}
      caveat={t('negotiate.caveatShort')} fullCaveat={t('negotiate.caveat')}
      severity={null}
      count={asks.length || null}
      defaultOpen={false}
    >
      <div className="space-y-4">
        <p className="text-body-sm text-ink/80">{t('negotiate.intro')}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <MoneyField label={t('negotiate.field.rent')} value={fields.rent} onChange={set('rent')} placeholder="2800" />
          <MoneyField label={t('negotiate.field.renewal')} value={fields.renewal} onChange={set('renewal')} placeholder="3000" />
          <MoneyField label={t('negotiate.field.comp', { n: 1 })} value={fields.comp1} onChange={set('comp1')} />
          <MoneyField label={t('negotiate.field.comp', { n: 2 })} value={fields.comp2} onChange={set('comp2')} />
          <MoneyField label={t('negotiate.field.comp', { n: 3 })} value={fields.comp3} onChange={set('comp3')} />
        </div>
        <Note>{t('negotiate.fields.help')}</Note>

        {(math.increase || math.compMedian) && (
          <div className="surface-flat bg-canvas p-4" aria-live="polite">
            {math.increase && (
              <p className="font-semibold">
                {t('negotiate.math.increase', {
                  increase: money(t, math.increase),
                  pct: t.pct(math.increasePct),
                  year: money(t, math.increase * 12),
                })}
              </p>
            )}
            {math.compMedian && math.vsComps != null && (
              <p className="mt-1 font-semibold">
                {math.vsComps > 0
                  ? t('negotiate.math.above', { median: money(t, math.compMedian), count: math.compCount, diff: money(t, math.vsComps) })
                  : math.vsComps < 0
                    ? t('negotiate.math.below', { median: money(t, math.compMedian), count: math.compCount, diff: money(t, -math.vsComps) })
                    : t('negotiate.math.equal', { median: money(t, math.compMedian), count: math.compCount })}
              </p>
            )}
          </div>
        )}

        <div>
          <h3 className="font-display text-h3 font-extrabold">{t('negotiate.asks.heading')}</h3>
          {asks.length ? (
            <ul className="mt-2 space-y-2">
              {asks.map((a) => (
                <li key={a.id} className="surface-flat bg-paper p-3">
                  <p className="font-bold">{t(`negotiate.ask.${a.id}.title`)}</p>
                  <p className="mt-0.5 text-body-sm text-ink/80">{t(`negotiate.ask.${a.id}.body`)}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 font-semibold">{t('negotiate.asks.none')}</p>
          )}
        </div>

        <div>
          <h3 className="font-display text-h3 font-extrabold">{t('negotiate.letter.heading')}</h3>
          <LetterCard
            title={t('negotiate.letter.heading')}
            note={t('negotiate.letter.note')}
            text={letter}
            filename="negotiation-letter.txt"
            fields={['name', 'address', 'date']}
          />
        </div>
        <Note>{t('negotiate.sources')}</Note>
      </div>
    </Shell>
  )
}
