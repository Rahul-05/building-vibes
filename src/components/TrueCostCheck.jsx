import { useMemo, useState } from 'react'
import { Calculator, ChevronDown, Zap } from 'lucide-react'
import { CheckerTopBar, IntroHero, MoneyField } from './CheckerKit.jsx'
import { MoreDetail, StackBar } from './VisualKit.jsx'
import { TrueCostIntroPicture, TrueCostRangePicture } from './CheckerPictures.jsx'
import { COST_LINES, DEFAULT_COSTS, round10, trueMonthlyCost } from '../lib/truecost.js'
import { useT } from '../i18n/index.jsx'

// True monthly cost (?tool=truecost): rent plus editable monthly lines,
// one-time fees spread over the lease, and a range total — never a point
// estimate. When opened from a building record, the LL84 whole-building
// energy pattern for that building rides along as context (it is not a
// unit bill and never changes the math). Amounts stay in state only.

const money = (t, n) => `$${t.num(round10(n))}`

export default function TrueCostCheck({ onClose, building, initial }) {
  const t = useT()
  const [values, setValues] = useState(initial?.values || DEFAULT_COSTS)
  const [showAssumptions, setShowAssumptions] = useState(false)
  const result = useMemo(() => trueMonthlyCost(values), [values])
  const set = (id) => (v) => setValues((prev) => ({ ...prev, [id]: v }))
  const energy = building?.energy || null

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 pb-16 sm:px-6">
      <CheckerTopBar title={t('cost.heading')} onClose={onClose} />
      <IntroHero
        icon={Calculator}
        title={t('cost.heading')}
        intro={building?.name ? t('cost.intro.building', { name: building.name }) : t('cost.intro')}
        privacy={t('cost.privacy')}
        visual={<TrueCostIntroPicture />}
      />

      <section className="surface-card bg-paper p-5 sm:p-6" aria-label={t('cost.fields.heading')}>
        <h2 className="text-h2 font-bold">{t('cost.fields.heading')}</h2>
        <p className="mt-1 text-body-sm text-ink/80">{t('cost.fields.help')}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <MoneyField label={t('cost.field.rent')} value={values.rent} onChange={set('rent')} placeholder="3200" />
          {COST_LINES.map((line) => (
            <MoneyField
              key={line.id}
              label={t(`cost.field.${line.id}`)}
              value={values[line.id]}
              onChange={set(line.id)}
            />
          ))}
          <MoneyField label={t('cost.field.feesOnce')} value={values.feesOnce} onChange={set('feesOnce')} />
          <label className="block">
            <span className="label-soft">
              {t('cost.field.leaseMonths')}
            </span>
            <input
              type="number"
              min="1"
              max="36"
              inputMode="numeric"
              value={values.leaseMonths}
              onChange={(e) => set('leaseMonths')(e.target.value)}
              className="surface-flat focus-shell mt-1 block min-h-12 w-full bg-canvas px-3 text-body font-semibold"
            />
          </label>
        </div>
        <p className="mt-3 text-meta text-ink/70">{t('cost.depositNote')}</p>
      </section>

      {result ? (
        <section className="surface-card bg-canvas p-5 sm:p-6" aria-live="polite">
          <p className="label-soft">
            {t('cost.result.eyebrow')}
          </p>
          <h2 className="mt-1 font-display text-display font-extrabold leading-tight">
            {money(t, result.totalLow)}–{money(t, result.totalHigh)}
          </h2>
          <p className="mt-1 font-semibold">
            {t('cost.result.body', {
              rent: money(t, result.rent),
              extraLow: money(t, result.extraLow),
              extraHigh: money(t, result.extraHigh),
            })}
          </p>
          {/* Stacked bar first: rent + each line at its range middle;
              the exact low–high list below is the receipt. */}
          <StackBar
            className="mt-4"
            segments={[
              { value: result.rent, label: t('cost.field.rent'), display: money(t, result.rent), tone: 'ink', pattern: 'solid' },
              ...result.lines.filter((l) => l.amount > 0).map((l, i) => ({
                value: (l.low + l.high) / 2,
                label: t(`cost.field.${l.id}`),
                display: `${money(t, l.low)}–${money(t, l.high)}`,
                tone: i % 2 ? 'ink70' : 'ink35',
                pattern: i % 2 ? 'hatch' : 'dots',
              })),
              ...(result.feesOnceMonthly > 0
                ? [{ value: result.feesOnceMonthly, label: t('cost.result.feesShort'), display: money(t, result.feesOnceMonthly), tone: 'windowlight', pattern: 'solid' }]
                : []),
            ]}
          />
          <p className="mt-1 text-meta font-bold text-ink/70">{t('cost.stackLabel')}</p>
          <div className="mt-4"><TrueCostRangePicture result={result} /></div>
          <MoreDetail showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')} className="mt-2">
          <ul className="mt-4 divide-y divide-dashed divide-ink/15">
            <li className="flex items-baseline justify-between gap-3 py-2 font-bold">
              <span>{t('cost.field.rent')}</span>
              <span>{money(t, result.rent)}</span>
            </li>
            {result.lines.map((line) => (
              <li key={line.id} className="flex items-baseline justify-between gap-3 py-2">
                <span className="min-w-0">{t(`cost.field.${line.id}`)}</span>
                <span className="shrink-0 font-semibold">
                  {money(t, line.low)}–{money(t, line.high)}
                </span>
              </li>
            ))}
            {result.feesOnceMonthly > 0 && (
              <li className="flex items-baseline justify-between gap-3 py-2">
                <span className="min-w-0">
                  {t('cost.result.feesOnce', {
                    fees: money(t, result.feesOnce),
                    months: result.leaseMonths,
                  })}
                </span>
                <span className="shrink-0 font-semibold">{money(t, result.feesOnceMonthly)}</span>
              </li>
            )}
          </ul>
          </MoreDetail>
        </section>
      ) : (
        <section className="surface-card bg-canvas p-5 sm:p-6" role="note">
          <TrueCostRangePicture result={null} />
          <p className="mt-3 font-semibold">{t('cost.result.empty')}</p>
        </section>
      )}

      <section className="surface-card bg-paper p-5 sm:p-6">
        <button
          type="button"
          aria-expanded={showAssumptions}
          onClick={() => setShowAssumptions((s) => !s)}
          className="flex min-h-12 w-full items-center justify-between gap-3 text-start"
        >
          <span className="text-h2 font-bold">{t('cost.assumptions.heading')}</span>
          <ChevronDown
            aria-hidden
            size={22}
            strokeWidth={2}
            className={`shrink-0 transition-transform duration-200 ${showAssumptions ? 'rotate-180' : ''}`}
          />
        </button>
        <div hidden={!showAssumptions} className="accordion-body mt-2 space-y-2 text-body-sm">
          <p>{t('cost.assumptions.defaults')}</p>
          <ul className="list-disc space-y-1 ps-5">
            {COST_LINES.map((line) => (
              <li key={line.id}>
                {t('cost.assumptions.swing', {
                  label: t(`cost.field.${line.id}`),
                  pct: t.pct(line.swing),
                })}
              </li>
            ))}
          </ul>
          <p>{t('cost.assumptions.fees')}</p>
          <p>{t('cost.assumptions.misses')}</p>
        </div>
      </section>

      {building && (
        <section className="surface-card bg-paper p-5 sm:p-6" aria-label={t('cost.energy.heading')}>
          <h2 className="flex items-center gap-2 text-h2 font-bold">
            <Zap aria-hidden size={22} strokeWidth={2} className="shrink-0" />
            <span className="min-w-0">{t('cost.energy.heading')}</span>
          </h2>
          {energy && energy.eui != null ? (
            <div className="mt-2 space-y-1.5 text-body-sm">
              <p className="font-bold">
                {t('cost.energy.value', {
                  eui: t.num(Math.round(energy.eui)),
                  year: String(energy.reportYear),
                })}
                {energy.energyStar != null
                  ? ` ${t('cost.energy.star', { score: energy.energyStar })}`
                  : ''}
              </p>
              {energy.nationalMedianEui != null && (
                <p>
                  {t('cost.energy.median', {
                    median: t.num(Math.round(energy.nationalMedianEui)),
                  })}
                </p>
              )}
              {energy.nationalMedianEui != null && (
                <div aria-hidden className="relative h-5 overflow-hidden rounded-full bg-canvas-deep">
                  <div className="absolute inset-y-0 start-0 rounded-full bg-ink" style={{ width: `${Math.min(100, (energy.eui / Math.max(energy.eui, energy.nationalMedianEui)) * 100)}%` }} />
                  <div className="absolute inset-y-0 w-1 bg-windowlight ring-1 ring-ink" style={{ insetInlineStart: `${Math.min(98, (energy.nationalMedianEui / Math.max(energy.eui, energy.nationalMedianEui)) * 100)}%` }} />
                </div>
              )}
              <p>{t('cost.energy.body')}</p>
            </div>
          ) : energy ? (
            <p className="mt-2 text-body-sm">
              {t('cost.energy.noEui', { year: String(energy.reportYear) })}
            </p>
          ) : (
            <p className="mt-2 text-body-sm">{t('cost.energy.gap')}</p>
          )}
          <p className="mt-2 text-meta text-ink/70">{t('cost.energy.source')}</p>
        </section>
      )}

      <p className="text-meta text-ink/70">{t('cost.sources')}</p>
    </div>
  )
}
