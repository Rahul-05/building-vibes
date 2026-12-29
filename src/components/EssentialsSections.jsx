import { useState } from 'react'
import { Baby, BookOpen, Carrot, Droplets, Footprints, Rat, ShoppingBasket, Stethoscope, TreePine, Trees, UtensilsCrossed, WashingMachine } from 'lucide-react'
import Accordion from './Accordion.jsx'
import { ROW_ICONS } from './toolIcons.js'
import { BarCompare, EmptyPicture, IconRow, InfoHead, MoreDetail } from './VisualKit.jsx'
import { useT } from '../i18n/index.jsx'

// Chunk D2 record sections: 15-minute essentials (public point lists
// within about 800 m, counts + nearest, straight-line walk estimate
// labeled) and language/community access (ACS limited-English table by
// community district, vintage loud, plus a user-chosen needs checklist
// that lives in state only). Access framing throughout: options and
// services, never a desirability score or steering. Absence copy says
// the list can miss places. Laundromats get an honest no-count row.

const Note = ({ children }) => <p className="text-meta text-ink/70">{children}</p>

function Gap({ label, caveat }) {
  const t = useT()
  return <EmptyPicture kind="unknown" label={label || t('info.couldNotLoad')} caveat={caveat} />
}

// Straight-line metres -> "320 m · about 4 min walk, straight line".
const distText = (t, distM) =>
  distM == null ? '' : t('ess.dist', { dist: t.num(distM), min: Math.max(1, Math.round(distM / 80)) })

function Row({ icon: Icon, label, count, distM, children }) {
  const t = useT()
  return (
    <li className="flex items-start gap-3 py-3">
      <span className="icon-tile h-11 w-11 rounded-[20px]">
        <Icon aria-hidden size={22} strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="font-bold">{label}</span>
          {count != null && <span className="text-h3 font-bold">{t.num(count)}</span>}
        </p>
        {distM != null && (
          <div aria-hidden className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-canvas-deep" title={t('ess.walkBar')}>
            <div className="h-full rounded-full bg-ink" style={{ width: `${Math.max(3, Math.min(100, (distM / 800) * 100))}%` }} />
          </div>
        )}
        <div className="mt-0.5 space-y-1 text-body-sm text-ink/80">{children}</div>
      </div>
    </li>
  )
}

// One POI category: count, nearest named place, or honest absence.
function PoiRow({ icon, label, data, note }) {
  const t = useT()
  if (!data) return null
  return (
    <Row icon={icon} label={label} count={data.count} distM={data.nearest?.distM}>
      {data.count === 0 || !data.nearest ? (
        <p>{t('ess.none', { what: label.toLowerCase() })}</p>
      ) : (
        <p>
          <span lang="en" className="font-semibold text-ink">{t('ess.nearest', { name: data.nearest.name || label })}</span>
          {data.nearest.address && <span lang="en"> · {data.nearest.address}</span>}
          <span> · {distText(t, data.nearest.distM)}</span>
        </p>
      )}
      {note}
    </Row>
  )
}

function leadMaterialKey(material) {
  const m = String(material || '')
  if (/^lead$/i.test(m)) return 'lead'
  if (/non-lead/i.test(m)) return 'nonlead'
  if (/galvanized/i.test(m)) return 'galvanized'
  if (/unknown/i.test(m)) return 'unknown'
  return 'other'
}

function leadHowKey(recordType) {
  const r = String(recordType || '')
  if (/^records$/i.test(r)) return 'records'
  if (/field/i.test(r)) return 'field'
  if (/excavation/i.test(r)) return 'excavation'
  if (/statistical|model/i.test(r)) return 'model'
  if (/customer/i.test(r)) return 'customer'
  return 'other'
}

export function EssentialsSection({ essentials }) {
  const t = useT()
  const ok = essentials && !essentials.error
  const e = ok ? essentials : {}
  const grocery = e.grocery
  const farmers = e.farmers
  const parks = e.parks
  const fac = e.facilities
  const rest = e.restaurants
  const trees = e.trees
  const rodent = e.rodent
  const shed = e.shed
  const lead = e.leadLine
  const shedYears = shed?.chainStart
    ? Math.max(0, Math.round(((Date.now() - Date.parse(shed.chainStart)) / 31557600000) * 10) / 10)
    : null

  return (
    <Accordion
      id="essentials"
      icon={ROW_ICONS.essentials}
      title={t('ess.title')}
      caveat={t('ess.caveatShort')} fullCaveat={t('ess.caveat')}
      defaultOpen={false}
    >
      <div className="space-y-3">
        {essentials?.error ? (
          <Gap caveat={t('ess.gap')} />
        ) : (
          <>
            <InfoHead label={t('info.nearbyCounts')} caveat={t('info.listCanMiss')}>
              <IconRow
                items={[
                  { icon: ShoppingBasket, label: t('ess.grocery.label'), data: grocery },
                  { icon: Carrot, label: t('ess.farmers.label'), data: farmers },
                  { icon: TreePine, label: t('ess.parks.label'), data: parks },
                  { icon: BookOpen, label: t('ess.library.label'), data: fac?.library },
                  { icon: Stethoscope, label: t('ess.clinic.label'), data: fac?.clinic },
                  { icon: Baby, label: t('ess.childcare.label'), data: fac?.childcare },
                ].map(({ icon, label, data }) => ({
                  icon,
                  label,
                  value: data ? t.num(data.count) : undefined,
                  state: !data ? 'unknown' : data.count > 0 ? 'on' : 'off',
                  detail: !data
                    ? t('info.notChecked')
                    : data.count === 0
                      ? t('info.noneListed')
                      : data.nearest?.distM != null
                        ? t('info.minWalk', { n: Math.max(1, Math.round(data.nearest.distM / 80)) })
                        : undefined,
                }))}
              />
              <p className="mt-4 text-body-sm font-bold">{t('info.aroundBuilding')}</p>
              <IconRow
                className="mt-2"
                items={[
                  rest && {
                    icon: UtensilsCrossed,
                    label: t('ess.restaurants.label'),
                    value: t.num(rest.count),
                    state: rest.count > 0 ? 'on' : 'off',
                    detail: rest.count === 0 ? t('info.noneListed') : undefined,
                  },
                  trees && {
                    icon: Trees,
                    label: t('ess.trees.label'),
                    value: t.num(trees.shade),
                    state: trees.shade > 0 ? 'on' : 'off',
                    detail: trees.shade === 0 ? t('info.noneListed') : undefined,
                  },
                  rodent && {
                    icon: Rat,
                    label: t('ess.rat.label'),
                    value: t.num(rodent.own.failedRat),
                    state: rodent.own.failedRat > 0 ? 'bad' : 'off',
                    level: 'yellow',
                    detail: rodent.own.failedRat > 0
                      ? `${t('info.sev.yellow')} · ${t('info.onRecord')}`
                      : t('info.checkedNone'),
                  },
                  shed && {
                    icon: Footprints,
                    label: t('ess.shed.label'),
                    value: shed.active ? t.num(1) : t.num(0),
                    state: shed.active ? 'on' : 'off',
                    detail: shed.active ? t('info.onRecord') : t('info.noneListed'),
                  },
                  {
                    icon: WashingMachine,
                    label: t('ess.laundry.label'),
                    state: 'unknown',
                    detail: t('info.noPublicList'),
                  },
                  {
                    icon: Droplets,
                    label: t('ess.lead.label'),
                    state: !lead || leadMaterialKey(lead.material) === 'unknown' ? 'unknown' : 'on',
                    detail: !lead || leadMaterialKey(lead.material) === 'unknown'
                      ? t('info.notChecked')
                      : leadMaterialKey(lead.material) === 'galvanized'
                        ? t('info.sev.yellow')
                        : t(`ess.lead.material.${leadMaterialKey(lead.material)}`),
                  },
                ].filter(Boolean)}
              />
            </InfoHead>
            <MoreDetail showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
            <ul className="divide-y divide-dashed divide-ink/15">
              <PoiRow
                icon={ShoppingBasket}
                label={t('ess.grocery.label')}
                data={grocery}
                note={
                  grocery &&
                  (grocery.nearestLarger ? (
                    <Note>
                      {t('ess.grocery.note', {
                        larger: grocery.largerCount,
                        name: grocery.nearestLarger.name,
                        dist: distText(t, grocery.nearestLarger.distM),
                      })}
                    </Note>
                  ) : (
                    <Note>{t('ess.grocery.noteNone')}</Note>
                  ))
                }
              />
              <PoiRow
                icon={Carrot}
                label={t('ess.farmers.label')}
                data={farmers}
                note={
                  farmers?.nearest && (
                    <Note>
                      <span lang="en">
                        {t('ess.farmers.detail', {
                          days: farmers.nearest.days || '',
                          hours: farmers.nearest.hours || '',
                          year: String(farmers.nearest.year || ''),
                        })}
                      </span>
                      {farmers.nearest.ebt ? ` · ${t('ess.farmers.ebt')}` : ''}
                      {` · ${t(farmers.nearest.yearRound ? 'ess.farmers.yearRound' : 'ess.farmers.seasonal')}`}
                    </Note>
                  )
                }
              />
              <PoiRow
                icon={TreePine}
                label={t('ess.parks.label')}
                data={parks}
                note={
                  <>
                    {parks?.nearest?.acres != null && (
                      <Note>{t('ess.parks.acres', { acres: Math.round(parks.nearest.acres * 10) / 10 })}</Note>
                    )}
                    <Note>{t('ess.parks.note')}</Note>
                  </>
                }
              />
              <PoiRow icon={BookOpen} label={t('ess.library.label')} data={fac?.library} />
              <PoiRow icon={Stethoscope} label={t('ess.clinic.label')} data={fac?.clinic} />
              <PoiRow
                icon={Baby}
                label={t('ess.childcare.label')}
                data={fac?.childcare}
                note={fac && <Note>{t('ess.facNote')}</Note>}
              />
              {rest && (
                <Row icon={UtensilsCrossed} label={t('ess.restaurants.label')} count={rest.count} distM={rest.nearest?.distM}>
                  {rest.count > 0 && rest.nearest && (
                    <p>
                      <span lang="en" className="font-semibold text-ink">
                        {t('ess.nearest', { name: rest.nearest.name })}
                      </span>
                      {rest.nearest.cuisine && <span lang="en"> · {rest.nearest.cuisine}</span>}
                      <span> · {distText(t, rest.nearest.distM)}</span>
                    </p>
                  )}
                  <Note>
                    {t('ess.restaurants.note', {
                      total: rest.count,
                      years: rest.years,
                      a: rest.byGrade.A,
                      b: rest.byGrade.B,
                      c: rest.byGrade.C,
                    })}
                  </Note>
                  {rest.capped && <Note>{t('ess.restaurants.capped')}</Note>}
                </Row>
              )}
              <Row icon={WashingMachine} label={t('ess.laundry.label')}>
                <p>{t('ess.laundry.note')}</p>
              </Row>
              {trees && (
                <Row icon={Trees} label={t('ess.trees.label')} count={trees.shade}>
                  <p>
                    {t('ess.trees.note', { shade: trees.shade, total: trees.total, radius: trees.radiusM })}
                  </p>
                </Row>
              )}
              {rodent && (
                <Row icon={Rat} label={t('ess.rat.label')}>
                  <p>
                    {rodent.own.passFailTotal > 0
                      ? t('ess.rat.own', {
                          years: rodent.years,
                          failedRat: rodent.own.failedRat,
                          total: rodent.own.passFailTotal,
                          passed: rodent.own.passed,
                          failedOther: rodent.own.failedOther,
                          other: rodent.own.otherVisits,
                        })
                      : t('ess.rat.ownNone', { years: rodent.years })}
                  </p>
                  {rodent.nearby && rodent.nearby.passFailTotal > 0 && (
                    <Note>
                      {t('ess.rat.nearby', {
                        failedRat: rodent.nearby.failedRat,
                        total: rodent.nearby.passFailTotal,
                      })}
                    </Note>
                  )}
                  {rodent.own.lastDate && (
                    <Note>{t('ess.rat.last', { date: t.date(rodent.own.lastDate) })}</Note>
                  )}
                </Row>
              )}
              {shed && (
                <Row icon={Footprints} label={t('ess.shed.label')}>
                  <p>
                    {shed.active && shed.chainStart
                      ? t('ess.shed.active', {
                          since: t.date(shed.chainStart),
                          issued: t.date(shed.issued),
                          expires: t.date(shed.expires),
                          years: shedYears,
                        })
                      : t('ess.shed.none')}
                  </p>
                  {shed.nearbyActive != null && shed.nearbyActive > 0 && (
                    <Note>{t('ess.shed.nearby', { n: shed.nearbyActive })}</Note>
                  )}
                </Row>
              )}
              <Row icon={Droplets} label={t('ess.lead.label')}>
                {lead ? (
                  <p>
                    {t('ess.lead.value', {
                      material:
                        leadMaterialKey(lead.material) === 'other'
                          ? t('ess.lead.material.other', { material: lead.material })
                          : leadMaterialKey(lead.material) === 'galvanized'
                        ? t('info.sev.yellow')
                        : t(`ess.lead.material.${leadMaterialKey(lead.material)}`),
                      how:
                        leadHowKey(lead.recordType) === 'other'
                          ? t('ess.lead.how.other', { how: lead.recordType })
                          : t(`ess.lead.how.${leadHowKey(lead.recordType)}`),
                    })}
                  </p>
                ) : (
                  <p>{t('ess.lead.none')}</p>
                )}
                <Note>{t('ess.lead.note')}</Note>
              </Row>
            </ul>
            <Note>{t('ess.sources')}</Note>
            </MoreDetail>
          </>
        )}
      </div>
    </Accordion>
  )
}

const NEEDS = ['grocery', 'worship', 'clinic', 'school', 'legal', 'library']

export function LanguageSection({ essentials }) {
  const t = useT()
  const [chosen, setChosen] = useState(() => new Set())
  const lang = essentials && !essentials.error ? essentials.language : null
  const fac = essentials && !essentials.error ? essentials.facilities : null

  const toggle = (id) =>
    setChosen((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <Accordion
      id="language"
      icon={ROW_ICONS.language}
      title={t('lang.title')}
      caveat={t('lang.caveatShort')} fullCaveat={t('lang.caveat')}
      defaultOpen={false}
    >
      <div className="space-y-4">
        {lang ? (
          <InfoHead label={t('info.languageHelpShare')} caveat={t('info.districtEstimate')}>
            <BarCompare
              rows={lang.languages.slice(0, 5).map((row) => ({
                label: row.language,
                value: row.sharePct ?? 0,
                display: t('lang.row', {
                  estimate: row.estimate != null ? t.num(row.estimate) : '—',
                  pct: row.sharePct != null ? row.sharePct : '—',
                }),
              }))}
            />
            {lang.languages.length > 5 && (
              <p className="mt-2 text-meta font-bold text-ink/70">
                {t('info.moreKinds', { n: lang.languages.length - 5 })}
              </p>
            )}
            <MoreDetail className="mt-2" showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
              <p className="font-semibold" lang="en">
                {t('lang.district', { district: lang.district || '', period: lang.period || '' })}
              </p>
              <p className="mt-1 text-meta font-bold text-ink/70">{t('lang.shareLabel')}</p>
              <Note>{t('lang.note', { period: lang.period || '' })}</Note>
              {lang.languages.length > 5 && (
                <ul className="mt-2 space-y-1 text-body-sm">
                  {lang.languages.slice(5).map((row) => (
                    <li key={row.language} className="flex justify-between gap-3">
                      <span className="min-w-0">{row.language}</span>
                      <span className="shrink-0 font-bold">
                        {t('lang.row', {
                          estimate: row.estimate != null ? t.num(row.estimate) : '—',
                          pct: row.sharePct != null ? row.sharePct : '—',
                        })}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </MoreDetail>
          </InfoHead>
        ) : (
          <Gap label={t('info.noDataArea')} caveat={t('lang.gap')} />
        )}

        <div>
          <h3 className="text-h3 font-bold">{t('lang.needs.heading')}</h3>
          <p className="mt-0.5 text-body-sm text-ink/80">{t('lang.needs.intro')}</p>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={t('lang.needs.heading')}>
            {NEEDS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={chosen.has(id)}
                onClick={() => toggle(id)}
                className={`chip press min-h-11 ${chosen.has(id) ? 'selected-choice' : 'bg-paper'}`}
              >
                {t(`lang.need.${id}`)}
              </button>
            ))}
          </div>
          {NEEDS.filter((id) => chosen.has(id)).map((id) => (
            <div key={id} className="surface-flat mt-3 bg-canvas p-4">
              <h4 className="font-bold">{t(`lang.need.${id}`)}</h4>
              <p className="mt-1 text-body-sm">{t(`lang.need.${id}.body`)}</p>
              {id === 'library' && fac?.library?.nearest && (
                <p className="mt-1 text-body-sm font-semibold">
                  <span lang="en">
                    {t('lang.nearestLibrary', {
                      name: fac.library.nearest.name,
                      dist: distText(t, fac.library.nearest.distM),
                    })}
                  </span>
                </p>
              )}
              {id === 'clinic' && fac?.clinic?.nearest && (
                <p className="mt-1 text-body-sm font-semibold">
                  <span lang="en">
                    {t('lang.nearestClinic', {
                      name: fac.clinic.nearest.name,
                      dist: distText(t, fac.clinic.nearest.distM),
                    })}
                  </span>
                </p>
              )}
            </div>
          ))}
        </div>
        <Note>{t('lang.sources', { period: lang?.period || '2015-2019' })}</Note>
      </div>
    </Accordion>
  )
}
