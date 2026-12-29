import { useState } from 'react'
import { Thermometer, Wrench } from 'lucide-react'
import { groupViolations, isHousingComplaint, plainComplaintType } from '../lib/plainLanguage.js'
import Accordion from './Accordion.jsx'
import { ROW_ICONS } from './toolIcons.js'
import { BarCompare, BuildingDiagram, ColumnBars, EmptyPicture, IconRow, InfoHead, MoreDetail, StackBar, Timeline } from './VisualKit.jsx'
import { useT } from '../i18n/index.jsx'

// Section chrome is translated; violation and DOB complaint descriptions are the city's own text
// and stay in English as published.

// Shared shell: an evidence accordion whose header carries count, severity,
// and the caveat, with unavailable/empty states inside. Quiet or empty
// sections collapse to the header, which then carries the empty line itself.
function Section({ id, icon, title, subtitle, caveat, fullCaveat, data, isEmpty, emptyText, emptyLabel, emptyCaveat, severity, count, defaultOpen, children }) {
  const t = useT()
  // Picture first (casual chunk 2): subtitle/source words wait in the
  // collapsed caveats detail; error is a dashed "?" picture and zero is
  // a calm 0 picture — never the same shape.
  let body = children
  if (data?.error) {
    body = <EmptyPicture kind="error" label={t('info.couldNotLoad')} caveat={t('section.error')} />
  } else if (isEmpty) {
    body = <EmptyPicture kind="none" value={t.num(0)} label={emptyLabel || t('info.noneFound')} caveat={emptyCaveat || emptyText} />
  }
  return (
    <Accordion
      id={id}
      icon={icon}
      title={title}
      caveat={data?.error ? t('info.couldNotLoad') : isEmpty ? (emptyLabel || emptyText) : caveat}
      fullCaveat={data?.error || isEmpty ? undefined : [subtitle, fullCaveat].filter(Boolean).join(' · ')}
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
      className="mt-1 inline-flex min-h-11 items-center text-body-sm font-bold underline decoration-1 underline-offset-4"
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

export function ViolationsSection({ data, building }) {
  const t = useT()
  const [showAll, setShowAll] = useState(false)
  const items = groupViolations(data?.openItems || [])
  const shown = showAll ? items.length : 5
  // Floors only where an open item names an apartment with a floor number
  // ("3B" -> floor 3). No apartment, no invented floor: diagram skipped.
  const floorOf = (apt) => {
    const m = String(apt || '').match(/^(\d{1,2})/)
    const n = m ? Number(m[1]) : null
    return n && n >= 1 && n <= 60 ? n : null
  }
  const byFloor = new Map()
  for (const v of data?.openItems || []) {
    const floor = floorOf(v.apartment)
    if (!floor) continue
    const prev = byFloor.get(floor)
    byFloor.set(floor, { floor, count: (prev?.count || 0) + 1, serious: prev?.serious || v.class === 'C' })
  }
  const highlights = [...byFloor.values()].sort((a, b) => b.floor - a.floor).slice(0, 6).map((f) => ({
    floor: f.floor,
    state: f.serious ? 'bad' : 'warn',
    label: `${t('info.floorProblems', { floor: t.num(f.floor) })} · ${t.num(f.count)}`,
  }))

  return (
    <Section
      id="violations"
      severity={data && !data.error ? (data.openByClass.C > 0 ? 'red' : data.openTotal > 0 ? 'yellow' : 'green') : null}
      count={data && !data.error ? data.openTotal : null}
      defaultOpen={false}
      icon={ROW_ICONS.violations}
      title={t('viol.title')}
      subtitle={t('viol.subtitle')}
      caveat={t('viol.caveatShort')} fullCaveat={t('viol.caveat')}
      data={data}
      isEmpty={data && !data.error && data.openTotal === 0}
      emptyLabel={t('info.noneStillOpen')}
      emptyText={`${t('viol.empty')}${data?.recentTotal ? ` ${t('viol.emptyClosed', { count: t.count('violation', data.recentTotal) })}` : ''}`}
      emptyCaveat={t('info.recordsCanLag')}
    >
      {data && !data.error && (
        <>
          <InfoHead
            value={t.num(data.openTotal)}
            label={t('info.stillOpen')}
            caveat={t('info.recordsCanLag')}
            severity={data.openByClass.C > 0
              ? { level: 'red', word: t('info.sev.red'), count: t.num(data.openByClass.C) }
              : data.openTotal > 0
                ? { level: 'yellow', word: t('info.sev.yellow'), count: t.num(data.openTotal) }
                : undefined}
          >
            <StackBar
              segments={[
                { value: data.openByClass.C, label: t('info.classC'), display: t.num(data.openByClass.C), tone: 'sevRed', pattern: 'solid' },
                { value: data.openByClass.B, label: t('info.classB'), display: t.num(data.openByClass.B), tone: 'sevAmber', pattern: 'hatch' },
                { value: data.openByClass.A, label: t('info.classA'), display: t.num(data.openByClass.A), tone: 'ink35', pattern: 'dots' },
              ]}
            />
            {highlights.length > 0 && (
              <BuildingDiagram
                className="mt-4"
                floors={building?.numFloors || Math.max(...highlights.map((h) => h.floor))}
                units={building?.unitsRes}
                highlights={highlights}
                caption={`${t('info.floorsWithProblems')} · ${t('info.notToScale')}`}
              />
            )}
          </InfoHead>
          <MoreDetail className="mt-3" showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
            <p className="text-body-sm text-ink/70">{t('viol.issued', { count: t.count('violation', data.recentTotal) })}</p>
            <h3 className="mt-3 text-h3 font-bold">{t('viol.telling')}</h3>
            <ul className="mt-2 divide-y divide-dashed divide-ink/15">
              {items.map((v, i) => (
                <li key={`${v.class}|${v.text}`} hidden={i >= shown} className="sliced flex gap-3 py-3">
                  <span className={`mt-0.5 h-fit shrink-0 rounded-[10px] px-1.5 ring-1 ring-ink/15 text-meta font-bold ${CLASS_INFO[v.class]?.cls || 'bg-paper'}`}>
                    {v.class}
                  </span>
                  <div className="min-w-0">
                    <p className="badge-row font-semibold">
                      <span lang="en">{v.text}</span>
                      {v.count > 1 && <span className="pill bg-canvas-deep px-2 py-0.5 text-meta font-bold text-ink">×{t.num(v.count)}</span>}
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
  const housing = data?.byType?.filter((c) => isHousingComplaint(c.type)) || []
  const other = data?.byType?.filter((c) => !isHousingComplaint(c.type)) || []
  const otherTotal = other.reduce((n, c) => n + c.count, 0)
  const top = housing.slice(0, 3)
  const restKinds = housing.length - top.length

  return (
    <Section
      id="complaints"
      severity={data && !data.error ? (data.total > 0 ? 'yellow' : 'green') : null}
      count={data && !data.error ? data.total : null}
      icon={ROW_ICONS.complaints}
      title={t('complaints.title')}
      subtitle={t('complaints.subtitle')}
      caveat={t('complaints.caveatShort')} fullCaveat={t('complaints.caveat')}
      data={data}
      isEmpty={data && !data.error && data.total === 0}
      emptyLabel={t('info.noComplaints')}
      emptyText={t('complaints.empty')}
      emptyCaveat={t('info.noComplaintsCaveat')}
    >
      {data && !data.error && (
        <>
          <InfoHead value={t.num(data.total)} label={t('info.complaintsFiled')} caveat={t('info.reportsNotProof')}>
            {top.length > 0 ? (
              <>
                <BarCompare
                  rows={top.map((c) => ({
                    label: plainComplaintType(c.type, t),
                    value: c.count,
                    display: t.num(c.count),
                  }))}
                />
                <p className="mt-2 flex flex-wrap gap-x-3 text-meta font-bold text-ink/70">
                  {top[0]?.lastDate && <span>{t('info.latest', { date: t.date(top[0].lastDate) })}</span>}
                  {restKinds > 0 && <span>{t('info.moreKinds', { n: restKinds })}</span>}
                </p>
              </>
            ) : (
              <BarCompare
                rows={[{ label: t('info.streetComplaints'), value: otherTotal, display: t.num(otherTotal), tone: 'ink35' }]}
              />
            )}
          </InfoHead>
          <MoreDetail className="mt-3" showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
            {housing.length > 0 ? (
              <ul className="space-y-3">
                {housing.map((c, i) => (
                  <li key={c.type} hidden={!showAll && i >= 7} className="sliced">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 font-semibold">{plainComplaintType(c.type, t)}</span>
                      <span className="shrink-0 text-h3 font-bold">{t.num(c.count)}</span>
                    </div>
                    <p className="mt-0.5 text-meta text-ink/70">{t('complaints.latest', { date: t.date(c.lastDate) })}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="font-semibold">{t('complaints.noInside')}</p>
            )}
            <ShowMore total={housing.length} shown={7} showAll={showAll} onToggle={() => setShowAll((s) => !s)} />
            {otherTotal > 0 && (
              <p className="mt-4 text-body-sm text-ink/70">{t('complaints.street', { count: t.count('streetComplaint', otherTotal) })}</p>
            )}
          </MoreDetail>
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
      icon={ROW_ICONS.dob}
      title={t('dob.title')}
      subtitle={t('dob.subtitle')}
      caveat={t('dob.caveatShort')} fullCaveat={t('dob.caveat')}
      data={data}
      isEmpty={!data || (!data.error && data.total === 0)}
      emptyLabel={data ? t('info.noneActive') : t('info.noBuildingId')}
      emptyText={data ? t('dob.empty') : t('dob.noBin')}
      emptyCaveat={data ? t('info.recordsCanLag') : t('info.noneNotNone')}
    >
      {data && !data.error && (
        <>
          <InfoHead
            value={t.num(data.active)}
            label={`${t('info.stillActive')} · ${t('info.ofComplaints', { total: data.total })}`}
            caveat={t('info.recordsCanLag')}
            severity={data.active > 0 ? { level: 'yellow', word: t('info.sev.yellow'), count: t.num(data.active) } : undefined}
          >
            <StackBar
              segments={[
                { value: data.active, label: t('info.stillActive'), display: t.num(data.active), tone: 'sevAmber', pattern: 'hatch' },
                { value: Math.max(0, data.total - data.active), label: t('info.notActive'), display: t.num(Math.max(0, data.total - data.active)), tone: 'ink35', pattern: 'dots' },
              ]}
            />
          </InfoHead>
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
      icon={ROW_ICONS.evictions}
      title={t('evictions.title')}
      subtitle={t('evictions.subtitle')}
      caveat={t('evictions.caveatShort')} fullCaveat={t('evictions.caveat')}
      data={data}
      isEmpty={data && !data.error && data.total === 0}
      emptyLabel={t('info.noneRecorded')}
      emptyText={t('evictions.empty')}
      emptyCaveat={t('info.evictionsCaveat')}
    >
      {data && !data.error && (
        <>
          <InfoHead
            value={t.num(data.total)}
            label={t('info.evictionsRecorded')}
            caveat={t('info.evictionsCaveat')}
            severity={data.total > 0 ? { level: 'yellow', word: t('info.sev.yellow'), count: t.num(data.total) } : undefined}
          >
            {years.length > 0 && (
              <ColumnBars
                rows={years.map(([y, n]) => ({ label: y, value: n, display: t.num(n), tone: n > 0 ? 'sevAmber' : 'ink35' }))}
              />
            )}
            {data.lastDate && <p className="mt-2 text-meta font-bold text-ink/70">{t('info.latest', { date: t.date(data.lastDate) })}</p>}
          </InfoHead>
          <MoreDetail className="mt-3" showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
            <p className="text-body-sm text-ink/80">{t('evictions.note')}</p>
          </MoreDetail>
        </>
      )}
    </Section>
  )
}

// Lead split by HPD order number plus the heat-season pattern from 311, with the city's
// escalated lists (heat sensors, underlying conditions) when this building is on them.
// Two mini-pictures (casual chunk 2): lead stack, heat seasons + scope stack,
// city lists as icon tiles. Each half gets its own zero picture.
export function HealthHeatSection({ violations, complaints, healthHeat }) {
  const t = useT()
  const lead = violations && !violations.error ? violations.lead : null
  const heat = complaints && !complaints.error ? complaints.heat : null
  const escalated = healthHeat && !healthHeat.error ? healthHeat : null
  if (!lead && !heat && !escalated) return null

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
      icon={ROW_ICONS.health}
      title={t('health.title')}
      subtitle={t('health.subtitle')}
      caveat={t('health.caveatShort')} fullCaveat={t('health.caveat')}
      data={null}
      isEmpty={false}
    >
      <div className="space-y-6">
        {lead && (
          <div>
            <h3 className="text-h3 font-bold">{t('health.lead.heading')}</h3>
            <div className="mt-3">
              {lead.openTotal > 0 ? (
                <InfoHead
                  value={t.num(lead.openTotal)}
                  label={t('info.leadOrdersOpen')}
                  caveat={t('info.noLeadCaveat')}
                  severity={lead.open['617'] > 0
                    ? { level: 'red', word: t('info.sev.red'), count: t.num(lead.open['617']) }
                    : { level: 'yellow', word: t('info.sev.yellow'), count: t.num(lead.openTotal) }}
                >
                  <StackBar
                    segments={[
                      { value: lead.open['617'] || 0, label: t('info.leadTested'), display: t.num(lead.open['617'] || 0), tone: 'sevRed', pattern: 'solid' },
                      { value: lead.open['616'] || 0, label: t('info.leadPresumed'), display: t.num(lead.open['616'] || 0), tone: 'sevAmber', pattern: 'hatch' },
                      { value: lead.open['624'] || 0, label: t('info.leadNotClear'), display: t.num(lead.open['624'] || 0), tone: 'ink35', pattern: 'dots' },
                    ]}
                  />
                  {lead.latestOpen && <p className="mt-2 text-meta font-bold text-ink/70">{t('info.latest', { date: t.date(lead.latestOpen) })}</p>}
                </InfoHead>
              ) : (
                <EmptyPicture kind="none" value={t.num(0)} label={t('info.noLeadOrders')} caveat={t('info.noLeadCaveat')} />
              )}
            </div>
            <MoreDetail className="mt-2" showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
              <p className="text-body-sm text-ink/80">{t('health.lead.openLine', { count: t.count('leadOrder', lead.openTotal) })}</p>
              {lead.closed ? <p className="mt-1 text-body-sm text-ink/80">{t('health.lead.closed', { n: lead.closed })}</p> : null}
              <p className="mt-1 text-body-sm text-ink/80">{t('health.lead.caveat')}</p>
            </MoreDetail>
          </div>
        )}

        {heat && (
          <div>
            <h3 className="text-h3 font-bold">{t('health.heat.heading')}</h3>
            <div className="mt-3">
              {heat.total > 0 ? (
                <InfoHead value={t.num(heat.total)} label={t('info.heatComplaints')} caveat={t('info.heatCaveat')}>
                  <ColumnBars
                    rows={heat.seasons.map((season) => ({
                      label: `${String(season.startYear).slice(2)}–${String(season.startYear + 1).slice(2)}`,
                      value: season.count,
                      display: t.num(season.count),
                    }))}
                  />
                  {(heat.entireBuilding > 0 || heat.apartmentOnly > 0) && (
                    <StackBar
                      className="mt-4"
                      segments={[
                        { value: heat.entireBuilding, label: t('info.wholeBuilding'), display: t.num(heat.entireBuilding), tone: 'ink', pattern: 'solid' },
                        { value: heat.apartmentOnly, label: t('info.oneHome'), display: t.num(heat.apartmentOnly), tone: 'ink35', pattern: 'hatch' },
                      ]}
                    />
                  )}
                  {heat.lastDate && <p className="mt-2 text-meta font-bold text-ink/70">{t('info.latest', { date: t.date(heat.lastDate) })}</p>}
                </InfoHead>
              ) : (
                <EmptyPicture kind="none" value={t.num(0)} label={t('info.noHeatComplaints')} caveat={t('info.heatCaveat')} />
              )}
            </div>
            <MoreDetail className="mt-2" showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
              <p className="text-body-sm text-ink/80">{t('health.heat.caveat')}</p>
              {heat.seasons.map((season) => (
                <p key={season.startYear} className="mt-1 text-body-sm text-ink/80">
                  {t('health.heat.season', { start: String(season.startYear), end: String(season.startYear + 1) })} · {t.num(season.count)}
                </p>
              ))}
            </MoreDetail>
          </div>
        )}

        {escalated && (escalated.heatSensor || escalated.underlying) && (
          <div>
            <h3 className="text-h3 font-bold">{t('info.cityLists')}</h3>
            <IconRow
              className="mt-3"
              items={[
                escalated.heatSensor && {
                  icon: Thermometer,
                  label: t('info.heatSensor'),
                  state: escalated.heatSensor.active ? 'bad' : 'off',
                  detail: escalated.heatSensor.active
                    ? `${t('info.sev.red')} · ${t('info.onList')}`
                    : t('info.wasOnList'),
                },
                escalated.underlying && {
                  icon: Wrench,
                  label: t('info.underlyingOrder'),
                  state: escalated.underlying.active ? 'bad' : 'off',
                  detail: escalated.underlying.active
                    ? `${t('info.sev.red')} · ${t('info.onList')}`
                    : t('info.wasOnList'),
                },
              ].filter(Boolean)}
            />
            <MoreDetail className="mt-2" showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
              {escalated.heatSensor && (
                <p className="text-body-sm text-ink/80">
                  {t(escalated.heatSensor.active ? 'health.city.sensorActive' : 'health.city.sensorPast', {
                    date: escalated.heatSensor.since ? t.date(escalated.heatSensor.since) : '',
                  })}
                  {escalated.heatSensor.scope === 'lot' ? ` ${t('flag.sameLot')}` : ''}
                </p>
              )}
              {escalated.underlying && (
                <p className="mt-1 text-body-sm text-ink/80">
                  {t(escalated.underlying.active ? 'health.city.underlyingActive' : 'health.city.underlyingPast', {
                    date: escalated.underlying.latestOrder ? t.date(escalated.underlying.latestOrder) : '',
                  })}
                  {escalated.underlying.scope === 'lot' ? ` ${t('flag.sameLot')}` : ''}
                </p>
              )}
              <p className="mt-1 text-body-sm text-ink/80">{t('health.city.caveat')}</p>
            </MoreDetail>
          </div>
        )}
      </div>
    </Section>
  )
}
