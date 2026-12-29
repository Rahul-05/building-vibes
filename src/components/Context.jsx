import { ArrowDownRight, ArrowRight, ArrowUpRight, BarChart3, Minus } from 'lucide-react'
import { BarCompare, ColumnBars, EmptyPicture, GlanceStat, InfoHead, MoreDetail, StackBar } from './VisualKit.jsx'
import { useT } from '../i18n/index.jsx'

// Phase 4 context blocks: "How it compares" (sits inside the flags card) and the trend and
// fix rate card. Factual lines only; nothing here changes flags or the mascot.
// Casual chunk 2: pictures lead, labels ≤4 words, prose in collapsed detail.

export function HowItCompares({ benchmark }) {
  const t = useT()
  if (benchmark.unavailable) {
    return (
      <div className="mt-4">
        <EmptyPicture kind="unknown" label={t('info.notAvailable')} caveat={benchmark.unavailable} />
      </div>
    )
  }
  return (
    <div className="mt-4">
      <h3 className="flex items-center gap-2 text-h3 font-bold">
        <BarChart3 aria-hidden size={18} strokeWidth={2} /> {t('bench.heading')}
      </h3>
      <BarCompare
        className="mt-3"
        rows={[
          { label: t('info.thisBuilding'), value: benchmark.rate, display: t.num(Math.round(benchmark.rate * 100) / 100), tone: 'windowlight' },
          { label: t('info.typicalNearby'), value: benchmark.median ?? 0, display: t.num(Math.round((benchmark.median ?? 0) * 100) / 100), tone: 'ink35' },
        ]}
      />
      <p className="mt-1 text-meta font-bold text-ink/70">{t('info.perHome')} · {benchmark.peers}</p>
      <MoreDetail className="mt-1" showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
        <p className="font-semibold">{benchmark.lines.all}</p>
        <p className="mt-1 text-body-sm text-ink/80">{benchmark.lines.classC}</p>
        <p className="mt-2 text-meta text-ink/70">{benchmark.basis}</p>
      </MoreDetail>
    </div>
  )
}

export const TREND_ICONS = { up: ArrowUpRight, down: ArrowDownRight, flat: ArrowRight, quiet: Minus }

const DIRECTION_LABEL = {
  up: 'info.gettingWorse',
  down: 'info.gettingBetter',
  flat: 'info.aboutSame',
  quiet: 'info.veryFewReports',
}

export function TrendAndFixes({ trend, fixRate }) {
  const t = useT()
  if (trend.unavailable && fixRate.unavailable) {
    return <EmptyPicture kind="error" label={t('info.couldNotLoad')} caveat={t('trend.unavailable')} />
  }
  const Icon = TREND_ICONS[trend.direction] || Minus
  const yearRows = (get) =>
    trend.years.map((y) => ({
      label: y.partial ? `${String(y.year).slice(2)} ${t('trend.soFar')}` : String(y.year).slice(2),
      value: get(y) ?? 0,
      display: t.num(get(y) ?? 0),
      pattern: y.partial ? 'hatch' : 'solid',
    }))

  return (
    <div className="space-y-6">
      {!trend.unavailable && (
        <InfoHead
          icon={Icon}
          label={t(DIRECTION_LABEL[trend.direction] || 'info.aboutSame')}
          caveat={t('info.reportsNotProof')}
        >
          <div className="grid gap-5 sm:grid-cols-2">
            {trend.sources.violations && (
              <div>
                <p className="text-body-sm font-bold">{t('trend.violationsLabel')}</p>
                <ColumnBars className="mt-2" rows={yearRows((y) => y.violations)} />
              </div>
            )}
            {trend.sources.complaints && (
              <div>
                <p className="text-body-sm font-bold">{t('info.complaintsFiled')}</p>
                <ColumnBars className="mt-2" rows={yearRows((y) => y.complaints)} />
              </div>
            )}
          </div>
          <MoreDetail className="mt-2" showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
            <p className="font-semibold">{trend.headline}</p>
            <p className="mt-1 text-body-sm text-ink/80">{trend.detail}</p>
            {!(trend.sources.violations && trend.sources.complaints) && (
              <p className="mt-1 text-meta text-ink/70">{t('trend.oneSource', { source: t(trend.sources.violations ? 'source.complaintHistory' : 'source.violationHistory') })}</p>
            )}
          </MoreDetail>
        </InfoHead>
      )}

      {!fixRate.unavailable && (
        <div className="border-t border-dashed border-ink/15 pt-5">
          <h3 className="text-h3 font-bold">{t('fix.heading')}</h3>
          {fixRate.issued > 0 ? (
            <>
              <InfoHead
                className="mt-3"
                value={t.pct(Math.round(fixRate.closedShare * 100) / 100)}
                label={t('info.fixedAlready')}
                caveat={fixRate.openOverYear > 0 ? t('fix.oldPill', { n: fixRate.openOverYear }) : t('info.recordsCanLag')}
              >
                <StackBar
                  segments={[
                    { value: fixRate.closed, label: t('info.fixedAlready'), display: t.num(fixRate.closed), tone: 'ink', pattern: 'solid' },
                    { value: fixRate.issued - fixRate.closed, label: t('info.stillOpen'), display: t.num(fixRate.issued - fixRate.closed), tone: 'sevAmber', pattern: 'hatch' },
                  ]}
                />
                {fixRate.medianDays !== null && (
                  <GlanceStat className="mt-4" value={t.num(fixRate.medianDays)} label={t('fix.medianLabel')} />
                )}
              </InfoHead>
              <MoreDetail className="mt-2" showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
                <p className="text-ink/80">{fixRate.sentence}</p>
                <p className="mt-2 text-meta text-ink/70">
                  {t('fix.note')}
                  {fixRate.medianSampled && ` ${t('fix.sampled', { max: 5000 })}`}
                </p>
              </MoreDetail>
            </>
          ) : (
            <EmptyPicture
              className="mt-3"
              kind="none"
              value={t.num(0)}
              label={t('info.nothingToFix')}
              caveat={fixRate.sentence}
            />
          )}
        </div>
      )}
    </div>
  )
}
