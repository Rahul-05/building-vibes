import { useState } from 'react'
import { AlertTriangle, Building2, Flame, Gavel, Phone, Wrench } from 'lucide-react'
import { groupViolations, isHousingComplaint, plainComplaintType } from '../lib/plainLanguage.js'
import Accordion from './Accordion.jsx'
import { ColumnBars, GlanceStat, MoreDetail, StackBar, Timeline } from './VisualKit.jsx'
import { useT } from '../i18n/index.jsx'

// Section chrome is translated; violation and DOB complaint descriptions are the city's own text
// and stay in English as published.

// Shared shell: an evidence accordion whose header carries count, severity,
// and the caveat, with unavailable/empty states inside. Quiet or empty
// sections collapse to the header, which then carries the empty line itself.
function Section({ id, icon, title, subtitle, caveat, fullCaveat, data, isEmpty, emptyText, severity, count, defaultOpen, children }) {
  const t = useT()
  let body = children
  if (data?.error) {
    body = (
      <p className="flex items-center gap-2 rounded-2xl bg-ink/5 p-3 text-ink/80">
        <AlertTriangle aria-hidden size={18} className="shrink-0" /> {t('section.error')}
      </p>
    )
  } else if (isEmpty) {
    body = <p className="rounded-2xl bg-canvas p-3 font-semibold">{emptyText}</p>
  } else if (subtitle) {
    body = (
      <>
        <p className="text-meta font-semibold text-ink/70">{subtitle}</p>
        <div className="mt-2">{children}</div>
      </>
    )
  }

  return (
    <Accordion
      id={id}
      icon={icon}
      title={title}
      caveat={data?.error ? t('section.error') : isEmpty ? emptyText : caveat}
      fullCaveat={data?.error || isEmpty ? undefined : fullCaveat}
      severity={data?.error ? null : severity}
      count={data?.error ? null : count}
      defaultOpen={defaultOpen && !data?.error && !isEmpty}
    >
      {body}
    </Accordion>
  )
}

// Show-more toggle for sliced lists. Sliced rows stay in the DOM hidden, so
// print expands every row and find-in-page sees the whole list.
function ShowMore({ total, shown, showAll, onToggle }) {
  const t = useT()
  if (total <= shown) return null
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={showAll}
      className="mt-1 inline-flex min-h-11 items-center text-body-sm font-bold underline decoration-2 underline-offset-4"
    >
      {showAll ? t('section.showFewer') : t('section.showMore', { more: total - shown })}
    </button>
  )
}

// Notes are class.<C|B|A>.note in the dictionary.
const CLASS_INFO = {
  C: { cls: 'bg-sev-red-tint' },
  B: { cls: 'bg-sev-amber-tint' },
  A: { cls: 'bg-paper' },
}

export function ViolationsSection({ data }) {
  const t = useT()
  const [showAll, setShowAll] = useState(false)
  const items = groupViolations(data?.openItems || [])
  const shown = showAll ? items.length : 5

  return (
    <Section
      id="violations"
      severity={data && !data.error ? (data.openByClass.C > 0 ? 'red' : data.openTotal > 0 ? 'yellow' : 'green') : null}
      count={data && !data.error ? data.openTotal : null}
      defaultOpen={false}
      icon={Wrench}
      title={t('viol.title')}
      subtitle={t('viol.subtitle')}
      caveat={t('viol.caveatShort')} fullCaveat={t('viol.caveat')}
      data={data}
      isEmpty={data && !data.error && data.openTotal === 0}
      emptyText={`${t('viol.empty')}${data?.recentTotal ? ` ${t('viol.emptyClosed', { count: t.count('violation', data.recentTotal) })}` : ''}`}
    >
      {data && !data.error && (
        <>
          <GlanceStat value={t.num(data.openTotal)} label={t('viol.openTotalLabel')} />
          <StackBar
            className="mt-3"
            segments={[
              { value: data.openByClass.C, label: `C · ${t('class.C.note')}`, display: t.num(data.openByClass.C), tone: 'sevRed', pattern: 'solid' },
              { value: data.openByClass.B, label: `B · ${t('class.B.note')}`, display: t.num(data.openByClass.B), tone: 'sevAmber', pattern: 'hatch' },
              { value: data.openByClass.A, label: `A · ${t('class.A.note')}`, display: t.num(data.openByClass.A), tone: 'ink35', pattern: 'dots' },
            ]}
          />
          <p className="mt-2 text-body-sm text-ink/70">{t('viol.issued', { count: t.count('violation', data.recentTotal) })}</p>

          <MoreDetail className="mt-3" showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
          <h3 className="font-display text-h3 font-extrabold">{t('viol.telling')}</h3>
          <ul className="mt-2 divide-y-2 divide-dashed divide-ink/15">
            {items.map((v, i) => (
              <li key={`${v.class}|${v.text}`} hidden={i >= shown} className="sliced flex gap-3 py-3">
                <span className={`mt-0.5 h-fit shrink-0 rounded-lg border-2 border-ink px-1.5 text-meta font-extrabold ${CLASS_INFO[v.class]?.cls || 'bg-paper'}`}>
                  {v.class}
                </span>
                <div className="min-w-0">
                  <p className="badge-row font-semibold">
                    <span lang="en">{v.text}</span>
                    {v.count > 1 && <span className="pill bg-ink px-2 py-0.5 text-meta font-bold text-canvas">×{t.num(v.count)}</span>}
                  </p>
                  <p className="text-body-sm text-ink/70">
                    {v.count > 1 ? t('viol.latest', { date: t.date(v.date) }) : t.date(v.date)}
                    {v.units.size === 1 && ` · ${t('viol.apt', { unit: [...v.units][0] })}`}
                    {v.units.size > 1 && ` · ${t.count('apartment', v.units.size)}`}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <ShowMore total={items.length} shown={5} showAll={showAll} onToggle={() => setShowAll((s) => !s)} />
          </MoreDetail>
        </>
      )}
    </Section>
  )
}

export function ComplaintsSection({ data }) {
  const t = useT()
  const [showAll, setShowAll] = useState(false)
  const housing = data?.byType?.filter((t) => isHousingComplaint(t.type)) || []
  const other = data?.byType?.filter((t) => !isHousingComplaint(t.type)) || []
  const otherTotal = other.reduce((n, t) => n + t.count, 0)
  const max = housing[0]?.count || 1

  return (
    <Section
      id="complaints"
      severity={data && !data.error ? (data.total > 0 ? 'yellow' : 'green') : null}
      count={data && !data.error ? data.total : null}
      icon={Phone}
      title={t('complaints.title')}
      subtitle={t('complaints.subtitle')}
      caveat={t('complaints.caveatShort')} fullCaveat={t('complaints.caveat')}
      data={data}
      isEmpty={data && !data.error && data.total === 0}
      emptyText={t('complaints.empty')}
    >
      {data && !data.error && (
        <>
          <GlanceStat value={t.num(data.total)} label={t('complaints.totalLabel')} />
          {housing.length > 0 ? (
            <ul className="mt-4 space-y-3">
              {housing.map((c, i) => (
                <li key={c.type} hidden={!showAll && i >= 7} className="sliced">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 font-semibold">{plainComplaintType(c.type, t)}</span>
                    <span className="shrink-0 font-display text-h3 font-extrabold">{t.num(c.count)}</span>
                  </div>
                  {/* Ink fill on canvas-deep track (was canvas on ink/5 —
                      nearly invisible). Decorative: the count is text above. */}
                  <div aria-hidden className="mt-1 h-3 overflow-hidden rounded-full bg-canvas-deep">
                    <div className="bar h-full rounded-full bg-ink" style={{ width: `${Math.max(6, (c.count / max) * 100)}%` }} />
                  </div>
                  <p className="mt-0.5 text-meta text-ink/70">{t('complaints.latest', { date: t.date(c.lastDate) })}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl bg-canvas p-3 font-semibold">{t('complaints.noInside')}</p>
          )}
          <ShowMore total={housing.length} shown={7} showAll={showAll} onToggle={() => setShowAll((s) => !s)} />
          {otherTotal > 0 && (
            <p className="mt-4 text-body-sm text-ink/70">{t('complaints.street', { count: t.count('streetComplaint', otherTotal) })}</p>
          )}
        </>
      )}
    </Section>
  )
}

export function DobSection({ data }) {
  const t = useT()
  const [showAll, setShowAll] = useState(false)
  const items = data?.items || []
  return (
    <Section
      id="dob"
      severity={data && !data.error ? (data.active > 0 ? 'yellow' : 'green') : null}
      count={data && !data.error ? data.total : null}
      icon={Building2}
      title={t('dob.title')}
      subtitle={t('dob.subtitle')}
      caveat={t('dob.caveatShort')} fullCaveat={t('dob.caveat')}
      data={data}
      isEmpty={!data || (!data.error && data.total === 0)}
      emptyText={data ? t('dob.empty') : t('dob.noBin')}
    >
      {data && !data.error && (
        <>
          <GlanceStat
            value={t.num(data.active)}
            label={t('dob.activeLabel')}
            caveat={t('dob.totalLabel', { count: t.count('complaint', data.total) })}
            bar={{ value: data.active, max: Math.max(1, data.total), tone: data.active > 0 ? 'sevAmber' : 'ink' }}
          />
          <MoreDetail className="mt-3" showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
            <Timeline
              events={(showAll ? items : items.slice(0, 6)).map((c) => ({
                date: t.date(c.date),
                label: c.label,
                detail: t(`status.${c.status}`),
                tone: c.status === 'Active' ? 'sevAmber' : 'ink35',
              }))}
            />
            <ShowMore total={items.length} shown={6} showAll={showAll} onToggle={() => setShowAll((s) => !s)} />
          </MoreDetail>
        </>
      )}
    </Section>
  )
}

export function EvictionsSection({ data }) {
  const t = useT()
  const years = data?.byYear ? Object.entries(data.byYear).sort(([a], [b]) => a.localeCompare(b)) : []
  return (
    <Section
      id="evictions"
      severity={data && !data.error ? (data.total > 0 ? 'yellow' : 'green') : null}
      count={data && !data.error ? data.total : null}
      icon={Gavel}
      title={t('evictions.title')}
      subtitle={t('evictions.subtitle')}
      caveat={t('evictions.caveatShort')} fullCaveat={t('evictions.caveat')}
      data={data}
      isEmpty={data && !data.error && data.total === 0}
      emptyText={t('evictions.empty')}
    >
      {data && !data.error && (
        <>
          <GlanceStat
            value={t.num(data.total)}
            label={t('evictions.totalLabel')}
            caveat={data.lastDate ? t('evictions.latestLabel', { date: t.date(data.lastDate) }) : undefined}
          />
          {years.length > 0 && (
            <ColumnBars
              className="mt-4"
              rows={years.map(([y, n]) => ({ label: y, value: n, display: t.num(n), tone: n > 0 ? 'sevAmber' : 'ink35' }))}
            />
          )}
          <p className="mt-3 text-meta text-ink/70">{t('evictions.note')}</p>
        </>
      )}
    </Section>
  )
}

// Lead split by HPD order number plus the heat-season pattern from 311, with the city's
// escalated lists (heat sensors, underlying conditions) when this building is on them.
// Reports are not findings, and absence of lead orders is not proof of no lead; copy says so.
export function HealthHeatSection({ violations, complaints, healthHeat }) {
  const t = useT()
  const lead = violations && !violations.error ? violations.lead : null
  const heat = complaints && !complaints.error ? complaints.heat : null
  const escalated = healthHeat && !healthHeat.error ? healthHeat : null
  if (!lead && !heat && !escalated) return null
  const maxSeason = Math.max(1, ...(heat?.seasons.map((s) => s.count) || [1]))

  const severity =
    (lead && (lead.open['617'] > 0 || lead.open['616'] > 0)) || escalated?.heatSensor?.active || escalated?.underlying?.active
      ? 'red'
      : (lead && lead.openTotal > 0) || (heat && heat.total > 0) || escalated?.heatSensor || escalated?.underlying
        ? 'yellow'
        : 'green'
  return (
    <Section
      id="health"
      severity={severity}
      count={(lead?.openTotal || 0) + (heat?.total || 0)}
      defaultOpen={false}
      icon={Flame}
      title={t('health.title')}
      subtitle={t('health.subtitle')}
      caveat={t('health.caveatShort')} fullCaveat={t('health.caveat')}
      data={null}
      isEmpty={false}
    >
      <div className="space-y-6">
        {lead && (
          <div>
            <h3 className="font-display text-h3 font-extrabold">{t('health.lead.heading')}</h3>
            {lead.openTotal > 0 ? (
              <>
                <GlanceStat className="mt-3" value={t.num(lead.openTotal)} label={t('health.lead.openLabel')} />
                <StackBar
                  className="mt-3"
                  segments={[
                    { value: lead.open['617'] || 0, label: t('health.lead.tested', { n: lead.open['617'] || 0 }), display: t.num(lead.open['617'] || 0), tone: 'sevRed', pattern: 'solid' },
                    { value: lead.open['616'] || 0, label: t('health.lead.presumed', { n: lead.open['616'] || 0 }), display: t.num(lead.open['616'] || 0), tone: 'sevAmber', pattern: 'hatch' },
                    { value: lead.open['624'] || 0, label: t('health.lead.inconclusive', { n: lead.open['624'] || 0 }), display: t.num(lead.open['624'] || 0), tone: 'ink35', pattern: 'dots' },
                  ]}
                />
                <p className="mt-2 text-body-sm text-ink/70">
                  {lead.latestOpen ? t('health.lead.latest', { date: t.date(lead.latestOpen) }) : ''}
                  {lead.closed ? ` ${t('health.lead.closed', { n: lead.closed })}` : ''}
                </p>
                <MoreDetail className="mt-1" showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
                  <p className="text-body-sm text-ink/80">{t('health.lead.openLine', { count: t.count('leadOrder', lead.openTotal) })}</p>
                </MoreDetail>
              </>
            ) : (
              <p className="mt-2 rounded-2xl bg-canvas p-4 font-semibold">
                {t('health.lead.none')}
                {lead.closed ? ` ${t('health.lead.closed', { n: lead.closed })}` : ''}
              </p>
            )}
            <p className="mt-2 text-meta text-ink/70">{t('health.lead.caveat')}</p>
          </div>
        )}

        {heat && (
          <div>
            <h3 className="font-display text-h3 font-extrabold">{t('health.heat.heading')}</h3>
            {heat.total > 0 ? (
              <>
                <GlanceStat className="mt-3" value={t.num(heat.total)} label={t('health.heat.totalLabel')} />
                <ul className="mt-4 space-y-3">
                  {heat.seasons.map((s) => (
                    <li key={s.startYear}>
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0 font-semibold">{t('health.heat.season', { start: String(s.startYear), end: String(s.startYear + 1) })}</span>
                        <span className="shrink-0 font-display text-h3 font-extrabold">{t.num(s.count)}</span>
                      </div>
                      <div aria-hidden className="mt-1 h-3 overflow-hidden rounded-full bg-canvas-deep">
                        <div className="bar h-full rounded-full bg-ink" style={{ width: `${Math.max(s.count ? 6 : 0, (s.count / maxSeason) * 100)}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
                {(heat.entireBuilding > 0 || heat.apartmentOnly > 0) && (
                  <StackBar
                    className="mt-4"
                    segments={[
                      { value: heat.entireBuilding, label: t('health.heat.entire'), display: t.num(heat.entireBuilding), tone: 'ink', pattern: 'solid' },
                      { value: heat.apartmentOnly, label: t('health.heat.apartment'), display: t.num(heat.apartmentOnly), tone: 'ink35', pattern: 'hatch' },
                    ]}
                  />
                )}
                {heat.lastDate && <p className="mt-2 text-body-sm text-ink/70">{t('health.heat.latest', { date: t.date(heat.lastDate) })}</p>}
              </>
            ) : (
              <p className="mt-2 rounded-2xl bg-canvas p-4 font-semibold">{t('health.heat.none')}</p>
            )}
            <p className="mt-2 text-meta text-ink/70">{t('health.heat.caveat')}</p>
          </div>
        )}

        {escalated && (escalated.heatSensor || escalated.underlying) && (
          <div>
            <h3 className="font-display text-h3 font-extrabold">{t('health.city.heading')}</h3>
            <ul className="mt-3 space-y-3">
              {escalated.heatSensor && (
                <li className="flex items-start gap-3 rounded-2xl bg-sev-amber-tint p-3">
                  <Flame aria-hidden size={18} strokeWidth={2.5} className="mt-0.5 shrink-0" />
                  <p className="min-w-0 flex-1">
                    {t(escalated.heatSensor.active ? 'health.city.sensorActive' : 'health.city.sensorPast', {
                      date: escalated.heatSensor.since ? t.date(escalated.heatSensor.since) : '',
                    })}
                    {escalated.heatSensor.scope === 'lot' ? ` ${t('flag.sameLot')}` : ''}
                  </p>
                </li>
              )}
              {escalated.underlying && (
                <li className="flex items-start gap-3 rounded-2xl bg-sev-amber-tint p-3">
                  <Wrench aria-hidden size={18} strokeWidth={2.5} className="mt-0.5 shrink-0" />
                  <p className="min-w-0 flex-1">
                    {t(escalated.underlying.active ? 'health.city.underlyingActive' : 'health.city.underlyingPast', {
                      date: escalated.underlying.latestOrder ? t.date(escalated.underlying.latestOrder) : '',
                    })}
                    {escalated.underlying.scope === 'lot' ? ` ${t('flag.sameLot')}` : ''}
                  </p>
                </li>
              )}
            </ul>
            <p className="mt-2 text-meta text-ink/70">{t('health.city.caveat')}</p>
          </div>
        )}
      </div>
    </Section>
  )
}
