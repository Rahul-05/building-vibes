import { ArrowDownRight, ArrowRight, ArrowUpRight, BarChart3, Minus, TrendingUp } from 'lucide-react'
import { BarCompare, GlanceStat, MoreDetail, StackBar } from './VisualKit.jsx'
import { useT } from '../i18n/index.jsx'

// Phase 4 context blocks: "How it compares" (sits inside the flags card) and the trend and
// fix rate card. Factual lines only; nothing here changes flags or the mascot.

export function HowItCompares({ benchmark }) {
  const t = useT()
  return (
    <div className="mt-4 rounded-2xl border border-dashed border-ink/25 bg-ink/5 p-4">
      <h3 className="flex items-center gap-2 font-display text-h3 font-extrabold">
        <BarChart3 aria-hidden size={18} strokeWidth={2.5} /> {t('bench.heading')}
      </h3>
      {benchmark.unavailable ? (
        <p className="mt-1 text-body-sm text-ink/70">{benchmark.unavailable}</p>
      ) : (
        <>
          {/* Benchmark bar first: this building vs the typical similar
              building, per apartment. The percentile sentences stay as
              the honest detail below. */}
          <BarCompare
            className="mt-3"
            rows={[
              { label: t('bench.thisBuilding'), value: benchmark.rate, display: t.num(Math.round(benchmark.rate * 100) / 100), tone: 'windowlight' },
              { label: t('bench.typical'), value: benchmark.median ?? 0, display: t.num(Math.round((benchmark.median ?? 0) * 100) / 100), tone: 'ink35' },
            ]}
          />
          <p className="mt-1 text-meta font-bold text-ink/70">{t('bench.perApartment')} · {benchmark.peers}</p>
          <MoreDetail className="mt-1" showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
            <p className="font-semibold">{benchmark.lines.all}</p>
            <p className="mt-1 text-body-sm text-ink/80">{benchmark.lines.classC}</p>
          </MoreDetail>
          <p className="mt-2 text-meta text-ink/70">{benchmark.basis}</p>
        </>
      )}
    </div>
  )
}

export const TREND_ICONS = { up: ArrowUpRight, down: ArrowDownRight, flat: ArrowRight, quiet: Minus }

// One small single series line per measure (they differ in scale, so each gets its own).
// The last year is partial: dashed segment, hollow marker, "so far" label. Time runs left to
// right in every language, so the chart keeps dir="ltr".
function Sparkline({ label, color, points }) {
  const t = useT()
  const W = 160
  const H = 44
  const pad = 6
  const max = Math.max(1, ...points.map((p) => p.value))
  const x = (i) => pad + (i * (W - pad * 2)) / (points.length - 1)
  const y = (v) => H - pad - (v / max) * (H - pad * 2)
  const solid = points.slice(0, -1).map((p, i) => `${x(i)},${y(p.value)}`).join(' ')
  const n = points.length
  const tail = `${x(n - 2)},${y(points[n - 2].value)} ${x(n - 1)},${y(points[n - 1].value)}`

  return (
    <figure className="min-w-0">
      <figcaption className="flex items-center gap-2 text-body-sm font-bold">
        <span aria-hidden className="h-1 w-4 rounded-full" style={{ background: color }} /> {label}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 h-12 w-full max-w-56 overflow-visible" role="img" aria-label={t('trend.byYear', { label, values: points.map((p) => `${p.year}${p.partial ? ` ${t('trend.soFar')}` : ''} ${t.num(p.value)}`).join(', ') })}>
        <line x1={pad} x2={W - pad} y1={H - pad} y2={H - pad} stroke="#17263f" strokeOpacity="0.15" strokeWidth="1" />
        <polyline points={solid} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <polyline points={tail} fill="none" stroke={color} strokeWidth="2" strokeDasharray="3 3" strokeLinecap="round" />
        {points.map((p, i) => (
          <g key={p.year}>
            <circle cx={x(i)} cy={y(p.value)} r="4" fill={p.partial ? '#ffffff' : color} stroke={p.partial ? color : '#ffffff'} strokeWidth="2" />
            {/* larger invisible hit target carries the hover tooltip */}
            <circle cx={x(i)} cy={y(p.value)} r="10" fill="transparent">
              <title>{`${p.year}${p.partial ? ` ${t('trend.soFar')}` : ''}: ${t.num(p.value)}`}</title>
            </circle>
          </g>
        ))}
      </svg>
      <ol dir="ltr" className="mt-1 flex max-w-56 justify-between text-meta leading-tight text-ink/70">
        {points.map((p) => (
          <li key={p.year} className="text-center">
            <span className="block font-bold text-ink">{t.num(p.value)}</span>
            {`’${String(p.year).slice(2)}`}
            {p.partial && <span className="block whitespace-nowrap">{t('trend.soFar')}</span>}
          </li>
        ))}
      </ol>
    </figure>
  )
}

export function TrendAndFixes({ trend, fixRate }) {
  const t = useT()
  if (trend.unavailable && fixRate.unavailable) {
    return (
      <section id="trend" className="surface-flat p-4 sm:p-5">
        <h2 className="flex items-center gap-2 text-h2 font-extrabold">
          <TrendingUp aria-hidden strokeWidth={2.75} /> {t('trend.heading')}
        </h2>
        <p className="mt-3 rounded-2xl bg-ink/5 p-3 text-ink/80">{t('trend.unavailable')}</p>
      </section>
    )
  }
  const Icon = TREND_ICONS[trend.direction] || Minus

  return (
    <section id="trend" aria-labelledby="trend-heading" className="surface-flat p-4 sm:p-5">
      <h2 id="trend-heading" className="flex items-center gap-2 text-h2 font-extrabold">
        <TrendingUp aria-hidden strokeWidth={2.75} /> {t('trend.heading')}
      </h2>

      {!trend.unavailable && (
        <div className="mt-4">
          <p className="flex items-center gap-2 font-display text-h3 font-extrabold">
            <span className="grid h-9 w-9 rounded-2xl border border-ink/12 shrink-0 place-items-center bg-paper">
              <Icon aria-hidden size={20} strokeWidth={2.75} />
            </span>
            <span className="min-w-0">{trend.headline}</span>
          </p>
          <p className="mt-2 text-ink/80">{trend.detail}</p>
          <div className="mt-4 grid gap-5 sm:grid-cols-2">
            {trend.sources.violations && <Sparkline label={t('trend.violationsLabel')} color="#0f639e" points={trend.years.map((y) => ({ ...y, value: y.violations }))} />}
            {trend.sources.complaints && <Sparkline label={t('trend.complaintsLabel')} color="#17263f" points={trend.years.map((y) => ({ ...y, value: y.complaints }))} />}
          </div>
          {!(trend.sources.violations && trend.sources.complaints) && (
            <p className="mt-2 text-meta text-ink/70">{t('trend.oneSource', { source: t(trend.sources.violations ? 'source.complaintHistory' : 'source.violationHistory') })}</p>
          )}
        </div>
      )}

      {!fixRate.unavailable && (
        <div className="mt-6 border-t-2 border-dashed border-ink/15 pt-5">
          <h3 className="font-display text-h3 font-extrabold">{t('fix.heading')}</h3>
          {fixRate.issued > 0 ? (
            <>
              <div className="mt-3 flex flex-wrap items-start gap-x-8 gap-y-4">
                <GlanceStat
                  value={t.pct(Math.round(fixRate.closedShare * 100) / 100)}
                  label={t('fix.closedLabel')}
                  caveat={fixRate.openOverYear > 0 ? t('fix.oldPill', { n: fixRate.openOverYear }) : undefined}
                />
                {fixRate.medianDays !== null && (
                  <GlanceStat value={t.num(fixRate.medianDays)} label={t('fix.medianLabel')} />
                )}
              </div>
              <StackBar
                className="mt-3"
                segments={[
                  { value: fixRate.closed, label: t('fix.closedLabel'), display: t.num(fixRate.closed), tone: 'ink', pattern: 'solid' },
                  { value: fixRate.issued - fixRate.closed, label: t('fix.openLabel'), display: t.num(fixRate.issued - fixRate.closed), tone: 'sevAmber', pattern: 'hatch' },
                ]}
              />
              <MoreDetail className="mt-1" showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
                <p className="text-ink/80">{fixRate.sentence}</p>
              </MoreDetail>
            </>
          ) : (
            <p className="mt-1 text-ink/80">{fixRate.sentence}</p>
          )}
          <p className="mt-3 text-meta text-ink/70">
            {t('fix.note')}
            {fixRate.medianSampled && ` ${t('fix.sampled', { max: 5000 })}`}
          </p>
        </div>
      )}
    </section>
  )
}
