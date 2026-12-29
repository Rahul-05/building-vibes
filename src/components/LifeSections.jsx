import { useMemo, useState } from 'react'
import { AlertTriangle, MoonStar, Sun, Thermometer, Waves, Wind } from 'lucide-react'
import Accordion from './Accordion.jsx'
import { ROW_ICONS } from './toolIcons.js'
import { BarCompare, DayArc, EmptyPicture, InfoHead, MoreDetail, ScaleMarker, StackBar } from './VisualKit.jsx'
import { FACINGS, PRESETS, prepareObstructions, sunWindowsForDay, windowHeightForFloor, windowPointM } from '../lib/sun.js'
import { fetchFootprints } from '../data/footprints.js'
import { useT } from '../i18n/index.jsx'

// Chunk D1 record sections: sunlight at breakfast (floor + facing picker,
// on-device solar math + footprint ray-cast), sleep pattern (311 noise
// complaints, never decibels), and climate cards (heat / flood / air
// bands with reasons). Pattern language throughout: bands and ranges,
// sources and as-of dates next to every number, honest gaps where a join
// found nothing. Floor and facing live in state only — never in a URL.

const Note = ({ children }) => <p className="text-meta text-ink/70">{children}</p>

function Gap({ label, caveat }) {
  const t = useT()
  return <EmptyPicture kind="unknown" label={label || t('info.couldNotLoad')} caveat={caveat} />
}

// Minutes after midnight -> localized clock time, rounded to about a
// quarter hour so the display never claims minute precision.
function clock(t, minutes) {
  if (minutes == null) return ''
  const rounded = Math.round(minutes / 15) * 15
  const d = new Date(2026, 0, 1, Math.floor(rounded / 60) % 24, rounded % 60)
  try {
    return new Intl.DateTimeFormat([t.code, 'en'], { hour: 'numeric', minute: '2-digit' }).format(d)
  } catch {
    return d.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })
  }
}

const hoursRange = (t, minutes) => {
  const lo = Math.max(0, (minutes - 30) / 60)
  const hi = (minutes + 30) / 60
  const fmt = (h) => (Number.isInteger(h) ? t.num(h) : h.toFixed(1))
  return minutes === 0 ? t('sun.hours.none') : t('sun.hours.range', { lo: fmt(Math.round(lo * 2) / 2), hi: fmt(Math.round(hi * 2) / 2) })
}

export function SunlightSection({ place, building }) {
  const t = useT()
  const floors = building?.numFloors ?? place.numFloors ?? null
  const [floor, setFloor] = useState(() => (floors ? Math.max(1, Math.ceil(floors / 2)) : 3))
  const [facing, setFacing] = useState('s')
  const [state, setState] = useState({ status: 'idle' }) // idle | loading | ready | error
  const lng = place.lng ?? building?.lng
  const lat = place.lat ?? building?.lat
  const hasCoords = Number.isFinite(lng) && Number.isFinite(lat)
  const facingAzimuth = FACINGS.find((f) => f.id === facing)?.azimuth ?? 180

  async function load() {
    setState({ status: 'loading' })
    try {
      const data = await fetchFootprints({
        center: [lng, lat],
        exactBin: place.bin,
        exactFloors: floors,
      })
      setState({ status: 'ready', data })
    } catch {
      setState({ status: 'error' })
    }
  }

  const result = useMemo(() => {
    if (state.status !== 'ready') return null
    const { data } = state
    const center = [lng, lat]
    const exact = data.exact
    const { point, onWall } = windowPointM(exact, center, facingAzimuth)
    const { heightM: windowHeightM, assumed } = windowHeightForFloor({
      floor,
      floors,
      heightM: exact?.heightM ?? null,
    })
    const obstructions = prepareObstructions(data.buildings, center, place.bin)
    const near = obstructions.filter((o) => o.distanceM <= 200)
    const estimatedShare = near.length
      ? near.filter((o) => o.estimated).length / near.length
      : 0
    const now = new Date()
    const rows = PRESETS.map((preset) => {
      const date =
        preset.id === 'today'
          ? { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() }
          : { year: now.getFullYear(), month: preset.month, day: preset.day }
      return {
        id: preset.id,
        ...sunWindowsForDay({
          ...date,
          lat,
          lng,
          facingAzimuth,
          windowM: point,
          windowHeightM,
          obstructions,
        }),
      }
    })
    const confidence = !exact || !onWall || estimatedShare > 0.4 ? 'low' : estimatedShare > 0.15 || assumed ? 'medium' : 'higher'
    return { rows, confidence, exactFound: Boolean(exact), neighbors: data.total, dropped: data.dropped }
  }, [state, floor, facingAzimuth, floors, lat, lng, place.bin])

  const floorChips = [1, 2, 3, 4, 5, 8, 12, 20, 30, 45].filter((f) => !floors || f <= floors)

  return (
    <Accordion
      id="sunlight"
      icon={ROW_ICONS.sunlight}
      title={t('sun.title')}
      caveat={t('sun.caveatShort')} fullCaveat={t('sun.caveat')}
      defaultOpen={false}
    >
      <div className="space-y-4">
        {!hasCoords ? (
          <Gap label={t('info.notAvailable')} caveat={t('sun.noCoords')} />
        ) : (
          <>
            {state.status !== 'ready' && (
              <InfoHead icon={Sun} label={t('info.pickFloorFacing')} caveat={t('info.example')}>
                <DayArc sunrise={420} sunset={1080} windows={[{ start: 480, end: 720 }]} />
                <p className="mt-2 text-meta font-bold text-ink/70">{t('info.sunBreakfast')} · {t('info.yes')}</p>
              </InfoHead>
            )}
            <div>
              <p className="label-soft">{t('sun.floor.label')}</p>
              <div className="mt-1 flex flex-wrap items-center gap-2" role="group" aria-label={t('sun.floor.label')}>
                {floorChips.map((f) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={floor === f}
                    onClick={() => setFloor(f)}
                    className={`chip press min-h-11 ${floor === f ? 'selected-choice' : 'bg-paper'}`}
                  >
                    {t.num(f)}
                  </button>
                ))}
                <label className="flex items-center gap-2 text-body-sm font-bold">
                  {t('sun.floor.other')}
                  <input
                    type="number"
                    min="1"
                    max="120"
                    inputMode="numeric"
                    value={floor}
                    onChange={(e) => {
                      const n = Math.round(Number(e.target.value))
                      if (n >= 1 && n <= 120) setFloor(n)
                    }}
                    className="surface-flat focus-shell min-h-11 w-20 bg-canvas px-2 text-center text-body font-bold"
                  />
                </label>
              </div>
              {floors && <Note>{t('sun.floor.building', { floors })}</Note>}
            </div>
            <div>
              <p className="label-soft">{t('sun.facing.label')}</p>
              <div className="mt-1 flex flex-wrap gap-2" role="group" aria-label={t('sun.facing.label')}>
                {FACINGS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={facing === f.id}
                    onClick={() => setFacing(f.id)}
                    className={`chip press min-h-11 ${facing === f.id ? 'selected-choice' : 'bg-paper'}`}
                  >
                    {t(`sun.face.${f.id}`)}
                  </button>
                ))}
              </div>
              <Note>{t('sun.facing.help')}</Note>
            </div>

            {state.status !== 'ready' && (
              <div className="no-print">
                <button
                  type="button"
                  onClick={load}
                  disabled={state.status === 'loading'}
                  className="btn-primary press w-full disabled:opacity-60 sm:w-auto"
                >
                  <Sun aria-hidden size={20} strokeWidth={2} className="shrink-0" />
                  {state.status === 'loading' ? t('sun.loading') : t('sun.check')}
                </button>
                <p className="mt-2 text-meta text-ink/70">{t('sun.privacy')}</p>
                {state.status === 'error' && (
                  <p className="mt-2 flex items-center gap-2 font-semibold" role="alert">
                    <AlertTriangle aria-hidden size={18} className="shrink-0" /> {t('sun.error')}
                  </p>
                )}
              </div>
            )}

            {result && (
              <div className="space-y-3" aria-live="polite">
                <p className="text-h3 font-bold">
                  {t('sun.result.heading', { floor, facing: t(`sun.face.${facing}`) })}
                </p>
                <ul className="divide-y divide-dashed divide-ink/15">
                  {result.rows.map((row) => (
                    <li key={row.id} className="py-3">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-bold">{t(`sun.preset.${row.id}`)}</span>
                        <span className="text-h3 font-bold">{hoursRange(t, row.totalMinutes)}</span>
                      </div>
                      <DayArc className="mt-2" sunrise={row.sunrise} sunset={row.sunset} windows={row.windows} />
                      <p className="mt-0.5 text-body-sm text-ink/80">
                        {row.windows.length
                          ? row.windows.map((w) => `${clock(t, w.start)}–${clock(t, w.end)}`).join(' · ')
                          : t('sun.windows.none')}
                      </p>
                      <p className="mt-1.5 flex flex-wrap items-center gap-2">
                        <span className="pill bg-canvas-deep px-2.5 py-0.5 text-meta font-bold">
                          {t('info.sunBreakfast')} · {row.breakfast ? t('info.yes') : t('info.no')}
                        </span>
                        <span className="text-meta text-ink/70">
                          {t('sun.sunTimes', { rise: clock(t, row.sunrise), set: clock(t, row.sunset) })}
                        </span>
                      </p>
                      {row.totalMinutes === 0 && <p className="mt-1 font-semibold">{t('info.noDirectSun')}</p>}
                    </li>
                  ))}
                </ul>
                <p className="text-body-sm font-semibold">
                  {t(`sun.confidence.${result.confidence}`, { neighbors: result.neighbors })}
                </p>
                {!result.exactFound && <Note>{t('sun.noExact')}</Note>}
                {result.dropped > 0 && <Note>{t('sun.dropped', { dropped: result.dropped })}</Note>}
                <MoreDetail showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
                  <h3 className="text-h3 font-bold">{t('sun.misses.heading')}</h3>
                  <p className="mt-1 text-body-sm">{t('sun.misses.body')}</p>
                  <Note>{t('sun.sources')}</Note>
                </MoreDetail>
              </div>
            )}
          </>
        )}
      </div>
    </Accordion>
  )
}

// Sleep band from complaint volume + night share. Bands describe the
// complaint pattern only; the copy never converts them to sound levels.
function sleepBand(noise) {
  if (!noise || noise.total === 0) return 'none'
  const perYear = noise.total / (noise.years || 2)
  if (perYear >= 24 || (perYear >= 12 && noise.nightShare >= 0.4)) return 'loud'
  if (perYear >= 6) return 'mixed'
  return 'quiet'
}

export function SleepSection({ life }) {
  const t = useT()
  const noise = life && !life.error ? life.noise : null
  const permits = life && !life.error ? life.nearbyPermits : null
  const band = sleepBand(noise)
  return (
    <Accordion
      id="sleep"
      icon={ROW_ICONS.sleep}
      title={t('sleep.title')}
      caveat={t('sleep.caveatShort')} fullCaveat={t('sleep.caveat')}
      count={noise ? noise.total : null}
      defaultOpen={false}
    >
      <div className="space-y-4">
        {life?.error ? (
          <Gap caveat={t('section.error')} />
        ) : !noise ? (
          <Gap label={t('info.notAvailable')} caveat={t('sleep.gap')} />
        ) : (
          <>
            {noise.total === 0 ? (
              <EmptyPicture kind="none" value={t.num(0)} label={t('info.noNoise')} caveat={t('info.noiseCaveat')} icon={MoonStar} />
            ) : (
              <InfoHead
                icon={MoonStar}
                value={t.num(noise.total)}
                label={t(`info.${band}Pattern`)}
                caveat={t('info.noiseCaveat')}
              >
                <StackBar
                  segments={[
                    { value: noise.night, label: `${t('info.atNight')} · ${t.pct(noise.nightShare || 0)}`, display: t.num(noise.night), tone: 'ink', pattern: 'solid' },
                    { value: Math.max(0, noise.total - noise.night), label: t('info.inDaytime'), display: t.num(Math.max(0, noise.total - noise.night)), tone: 'ink35', pattern: 'dots' },
                  ]}
                />
                <p className="mt-2 flex flex-wrap gap-x-4 text-meta font-bold text-ink/70">
                  <span className="inline-flex items-center gap-1"><MoonStar aria-hidden size={16} strokeWidth={2} /> {t('info.atNight')}</span>
                  <span className="inline-flex items-center gap-1"><Sun aria-hidden size={16} strokeWidth={2} /> {t('info.inDaytime')}</span>
                  {noise.lastDate && <span>{t('info.latest', { date: t.date(noise.lastDate) })}</span>}
                </p>
                {noise.byType.length > 0 && (
                  <BarCompare
                    className="mt-4"
                    rows={noise.byType.slice(0, 3).map((row) => ({
                      label: row.descriptor ? `${row.type} · ${row.descriptor}` : row.type,
                      value: row.count,
                      display: t.num(row.count),
                    }))}
                  />
                )}
                {noise.byType.length > 3 && (
                  <p className="mt-2 text-meta font-bold text-ink/70">{t('info.moreKinds', { n: noise.byType.length - 3 })}</p>
                )}
              </InfoHead>
            )}
            <MoreDetail showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
              <p className="font-semibold">{t(`sleep.band.${band}`)}</p>
              <p className="mt-1 text-body-sm text-ink/80">{t('sleep.totalLabel', { years: noise.years })}</p>
              <ul className="mt-2 space-y-1.5 text-body-sm font-semibold">
                {permits && permits.activeNearby > 0 && (
                  <li>
                    {t('sleep.permits', {
                      permits: permits.activeNearby,
                      buildings: permits.buildingsNearby,
                      radius: permits.radiusM,
                    })}
                    {permits.workTypes.length > 0 && (
                      <span lang="en" className="text-ink/70"> ({permits.workTypes.join(', ')})</span>
                    )}
                  </li>
                )}
                {permits && permits.activeNearby === 0 && (
                  <li>{t('sleep.permits.none', { radius: permits.radiusM })}</li>
                )}
                {permits && permits.ownActive > 0 && (
                  <li>{t('sleep.permits.own', { permits: permits.ownActive })}</li>
                )}
              </ul>
              {noise.byType.length > 3 && (
                <ul className="mt-3 space-y-1 text-body-sm">
                  {noise.byType.slice(3).map((row) => (
                    <li key={`${row.type}-${row.descriptor || ''}`} className="flex justify-between gap-3">
                      <span className="min-w-0">{row.descriptor ? `${row.type} · ${row.descriptor}` : row.type}</span>
                      <span className="shrink-0 font-bold">{t.num(row.count)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </MoreDetail>
            <MoreDetail showLabel={t('sleep.read.heading')} hideLabel={t('visual.lessDetail')}>
              <p className="text-body-sm text-ink/80">{t('sleep.read.body')}</p>
            </MoreDetail>
            <Note>{t('sleep.sources', { years: noise.years })}</Note>
          </>
        )}
      </div>
    </Accordion>
  )
}

const bandWord = (t, value) =>
  value == null ? null : value >= 4 ? t('info.higher') : value === 3 ? t('info.middle') : t('info.lower')

function ClimateCard({ heading, icon: Icon, children }) {
  return (
    <div className="surface-flat bg-paper p-4">
      <h3 className="flex items-center gap-2 text-h3 font-bold">
        {Icon && (
          <span className="icon-tile h-11 w-11 rounded-[20px]">
            <Icon aria-hidden size={22} strokeWidth={2} />
          </span>
        )}
        <span className="min-w-0">{heading}</span>
      </h3>
      <div className="mt-3 space-y-1.5 text-body-sm">{children}</div>
    </div>
  )
}

export function ClimateSection({ life }) {
  const t = useT()
  const ok = life && !life.error
  const heat = ok ? life.heat : null
  const flood = ok ? life.flood : null
  const air = ok ? life.air : null
  const oneDecimal = (n) => (n == null ? '' : (Math.round(n * 10) / 10).toFixed(1))
  const vsCity = (value, city) => {
    if (value == null || city == null) return ''
    const ratio = value / city
    if (ratio > 1.05) return t('climate.air.above')
    if (ratio < 0.95) return t('climate.air.below')
    return t('climate.air.about')
  }
  return (
    <Accordion
      id="climate"
      icon={ROW_ICONS.climate}
      title={t('climate.title')}
      caveat={t('climate.caveatShort')} fullCaveat={t('climate.caveat')}
      defaultOpen={false}
    >
      <div className="space-y-3">
        {life?.error ? (
          <Gap caveat={t('section.error')} />
        ) : (
          <>
            <ClimateCard heading={t('info.heatRisk')} icon={Thermometer}>
              {heat ? (
                <>
                  <p className="text-h3 font-bold">
                    {t('climate.ofFive', { value: heat.hvi })} · {bandWord(t, heat.hvi)}
                  </p>
                  <ScaleMarker
                    value={heat.hvi}
                    min={1}
                    max={5}
                    ticks={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: t.num(n) }))}
                  />
                  <p className="text-body-sm text-ink/70">{t('climate.heat.value', { hvi: heat.hvi, band: bandWord(t, heat.hvi), zip: heat.zip })}</p>
                  <MoreDetail showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
                    <p>{t('climate.heat.body')}</p>
                  </MoreDetail>
                </>
              ) : (
                <EmptyPicture kind="unknown" label={t('info.noDataArea')} caveat={t('climate.heat.gap')} />
              )}
              <Note>{t('climate.heat.source')}</Note>
            </ClimateCard>

            <ClimateCard heading={t('info.floodRisk')} icon={Waves}>
              {flood ? (
                <>
                  {flood.composite != null && (
                    <>
                      <p className="text-h3 font-bold">
                        {t('climate.ofFive', { value: flood.composite })} · {bandWord(t, flood.composite)}
                      </p>
                      <ScaleMarker
                        value={flood.composite}
                        min={1}
                        max={5}
                        ticks={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: t.num(n) }))}
                      />
                      <p className="text-body-sm text-ink/70">{t('climate.flood.value', { value: flood.composite, band: bandWord(t, flood.composite) })}</p>
                    </>
                  )}
                  {(flood.surgeNow != null || flood.surge2050s != null) && (
                    <p>
                      {t('climate.flood.surge', {
                        now: flood.surgeNow ?? '—',
                        future: flood.surge2050s ?? '—',
                      })}
                    </p>
                  )}
                  {(flood.tidal2020s != null || flood.tidal2050s != null) && (
                    <p>
                      {t('climate.flood.tidal', {
                        now: flood.tidal2020s ?? '—',
                        future: flood.tidal2050s ?? '—',
                      })}
                    </p>
                  )}
                  {flood.surgeNow == null && flood.tidal2020s == null && (
                    <p>{t('climate.flood.coastalGap')}</p>
                  )}
                  <MoreDetail showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
                    <p>{t('climate.flood.body')}</p>
                  </MoreDetail>
                </>
              ) : (
                <EmptyPicture kind="unknown" label={t('info.noDataArea')} caveat={t('climate.flood.gap')} />
              )}
              <Note>{t('climate.flood.source')}</Note>
            </ClimateCard>

            <ClimateCard heading={t('info.airHere')} icon={Wind}>
              {air ? (
                <>
                  {air.pm25 != null && (
                    <>
                      <p className="font-bold">{t('climate.air.pm25Label')} — {vsCity(air.pm25, air.cityPm25)}</p>
                      <BarCompare
                        rows={[
                          { label: t('info.here'), value: air.pm25, display: oneDecimal(air.pm25), tone: 'windowlight' },
                          { label: t('info.cityAverage'), value: air.cityPm25 ?? 0, display: oneDecimal(air.cityPm25), tone: 'ink35' },
                        ]}
                      />
                    </>
                  )}
                  {air.no2 != null && (
                    <>
                      <p className="mt-3 font-bold">{t('climate.air.no2Label')} — {vsCity(air.no2, air.cityNo2)}</p>
                      <BarCompare
                        rows={[
                          { label: t('info.here'), value: air.no2, display: oneDecimal(air.no2), tone: 'ink' },
                          { label: t('info.cityAverage'), value: air.cityNo2 ?? 0, display: oneDecimal(air.cityNo2), tone: 'ink35' },
                        ]}
                      />
                    </>
                  )}
                  <MoreDetail showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
                    <p>{t('climate.air.body', { place: air.placeName || '', period: String(air.period) })}</p>
                  </MoreDetail>
                </>
              ) : (
                <EmptyPicture kind="unknown" label={t('info.noDataArea')} caveat={t('climate.air.gap')} />
              )}
              <Note>{t('climate.air.source')}</Note>
            </ClimateCard>
          </>
        )}
      </div>
    </Accordion>
  )
}
