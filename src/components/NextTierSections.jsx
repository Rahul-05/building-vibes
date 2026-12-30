import { useMemo, useState } from 'react'
import { ArrowRight, Check, Copy, Droplets, ExternalLink, Flame, Hammer, HardHat, Landmark, LoaderCircle, Receipt, Signpost, TrendingUp, Wrench, Zap } from 'lucide-react'
import Accordion from './Accordion.jsx'
import { ROW_ICONS } from './toolIcons.js'
import { plainComplaintType } from '../lib/plainLanguage.js'
import { daysAgoIso, isValidSince, whatChanged } from '../lib/changed.js'
import { BarCompare, EmptyPicture, GlanceStat, IconRow, InfoHead, MoreDetail, StackBar } from './VisualKit.jsx'
import { useT } from '../i18n/index.jsx'
import { useActionSwap } from '../lib/actionSwap.js'

// Chunk 8b record sections: construction permits with the tenant protection
// plan honesty note, distress flags with staleness labels, and what changed
// since a picked date. Pattern language throughout; city text (work types,
// descriptions, statuses) stays in English as published.

const money = (n, t) => `$${t.num(Math.round(n))}`
const Note = ({ children }) => <p className="text-meta text-ink/70">{children}</p>
const Badge = ({ cls, children }) => (
  <span className={`pill shrink-0 px-2.5 py-0.5 text-meta font-bold ${cls}`}>{children}</span>
)

function Shell({ id, icon, title, subtitle, caveat, fullCaveat, data, isEmpty, emptyText, emptyLabel, emptyCaveat, severity, count, defaultOpen, children }) {
  const t = useT()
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

// Work kinds grouped from the permit words (city text stays in detail).
// First keyword match wins; anything unmatched is honestly "Other work".
const WORK_KINDS = [
  ['plumbing', Droplets, /plumb|sprinkler|standpipe/i],
  ['electrical', Zap, /electric/i],
  ['heating', Flame, /boiler|heating|hvac|mechanical/i],
  ['facade', HardHat, /facade|scaffold|sidewalk shed|exterior|roof/i],
  ['demolition', Hammer, /demolition/i],
  ['newBuilding', Landmark, /new building/i],
  ['sign', Signpost, /^sign|sign\b/i],
  ['alteration', Wrench, /alteration|renovation|interior/i],
]
function workKinds(items) {
  const counts = new Map()
  for (const item of items) {
    const text = `${item.work} ${item.detail || ''}`
    const kind = WORK_KINDS.find(([, , re]) => re.test(text))?.[0] || 'other'
    counts.set(kind, (counts.get(kind) || 0) + 1)
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([kind, count]) => ({ kind, count, icon: WORK_KINDS.find(([k]) => k === kind)?.[1] || Wrench }))
}

export function ConstructionSection({ data, onCoach }) {
  const t = useT()
  const [showAll, setShowAll] = useState(false)
  const items = data?.items || []
  const ok = data && !data.error
  const kinds = ok ? workKinds(items) : []
  return (
    <Shell
      id="construction"
      icon={ROW_ICONS.construction}
      title={t('construction.title')}
      subtitle={t('construction.subtitle')}
      caveat={t('construction.caveatShort')} fullCaveat={t('construction.caveat')}
      data={data}
      isEmpty={ok && data.total === 0}
      emptyLabel={t('info.noPermits')}
      emptyText={t('construction.empty')}
      emptyCaveat={t('info.noPermitCaveat')}
      severity={ok ? (data.active > 0 ? 'yellow' : 'green') : null}
      count={ok ? data.total : null}
      defaultOpen={false}
    >
      {ok && (
        <div className="space-y-4">
          <InfoHead
            value={t.num(data.active)}
            label={data.active > 0 ? t('info.workNow') : t('info.noWorkNow')}
            caveat={t('info.permitCaveat')}
            severity={data.active > 0 ? { level: 'yellow', word: t('info.sev.yellow'), count: t.num(data.active) } : undefined}
          >
            <StackBar
              segments={[
                { value: data.active, label: t('info.permitsActive'), display: t.num(data.active), tone: 'sevAmber', pattern: 'hatch' },
                { value: Math.max(0, data.total - data.active), label: t('info.permitsEnded'), display: t.num(Math.max(0, data.total - data.active)), tone: 'ink35', pattern: 'dots' },
              ]}
            />
            {kinds.length > 0 && (
              <IconRow
                className="mt-4"
                items={kinds.map(({ kind, count, icon }) => ({
                  icon,
                  label: t(`info.work.${kind}`),
                  value: t.num(count),
                  state: 'on',
                }))}
              />
            )}
          </InfoHead>
          <div className="surface-flat bg-canvas p-4">
            <h3 className="text-h3 font-bold">{t('construction.tpp.heading')}</h3>
            <MoreDetail showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
              <p className="font-semibold">{t('construction.tpp.body')}</p>
              <Note>{t('construction.route.tpp.note')}</Note>
            </MoreDetail>
            <a
              href="https://www.nyc.gov/site/buildings/tenant/tenant-protection-plan.page"
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-flex min-h-11 items-center gap-1.5 font-bold underline decoration-1 underline-offset-4"
            >
              {t('construction.route.tpp')} <ExternalLink aria-hidden size={16} strokeWidth={2} className="shrink-0" />
            </a>
          </div>
          <div className="surface-flat bg-paper p-4">
            <h3 className="text-h3 font-bold">{t('construction.hours.heading')}</h3>
            <MoreDetail showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
              <p className="font-semibold">{t('construction.hours.body')}</p>
            </MoreDetail>
            {onCoach && (
              <button
                type="button"
                onClick={onCoach}
                className="mt-1 inline-flex min-h-11 items-center gap-1.5 font-bold underline decoration-1 underline-offset-4"
              >
                {t('construction.coach')} <ArrowRight aria-hidden size={16} strokeWidth={2} className="shrink-0 rtl:-scale-x-100" />
              </button>
            )}
          </div>
          <MoreDetail showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
            <p className="text-body-sm text-ink/80">
              {t('construction.summary', { count: t.count('permit', data.total), active: data.active })}
            </p>
            <Note>{t('info.workKindNote')}</Note>
            {data.scope === 'lot' && <Note>{t('construction.lotScope')}</Note>}
            {(!data.sources.dobNow || !data.sources.bis) && <Note>{t('construction.oneSource')}</Note>}
            <ol className="divide-y divide-dashed divide-ink/15">
              {items.map((permit, i) => (
                <li key={permit.id} hidden={!showAll && i >= 6} className="sliced flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="font-semibold" lang="en">{permit.work}</p>
                    {permit.detail && permit.detail !== permit.work && (
                      <p className="mt-0.5 text-body-sm text-ink/70" lang="en">{permit.detail}</p>
                    )}
                    <p className="mt-0.5 text-body-sm text-ink/70">
                      {t('construction.issued', { date: t.date(permit.issued) })}
                      {permit.expires && ` · ${t('construction.expires', { date: t.date(permit.expires) })}`}
                      {permit.floor && ` · ${t('construction.floor', { floor: permit.floor })}`}
                    </p>
                  </div>
                  <Badge cls={permit.active ? 'bg-sev-amber-tint' : 'bg-ink/5'}>
                    {permit.active ? t('construction.active') : t('construction.ended')}
                  </Badge>
                </li>
              ))}
            </ol>
            {items.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                aria-expanded={showAll}
                className="inline-flex min-h-11 items-center text-body-sm font-bold underline decoration-1 underline-offset-4"
              >
                {showAll ? t('section.showFewer') : t('section.showMore', { more: items.length - 6 })}
              </button>
            )}
          </MoreDetail>
        </div>
      )}
    </Shell>
  )
}

function FlagBlock({ title, asOf, present, children }) {
  const t = useT()
  return (
    <div className={`surface-flat p-4 ${present ? 'border-sev-amber bg-sev-amber-tint' : ''}`}>
      <h3 className="text-h3 font-bold leading-tight">{title}</h3>
      <p className="mt-0.5 text-meta font-bold text-ink/70">
        {asOf ? t('distress.asOf', { date: t.monthYear(asOf, 'long') }) : t('distress.asOfUnknown')}
      </p>
      <div className="mt-2 space-y-2">{children}</div>
    </div>
  )
}

export function DistressSection({ data }) {
  const t = useT()
  const ok = data && !data.error
  const { taxLien, ecb, speculation, asOf } = ok ? data : {}
  const tile = ({ icon, label, present, sourceOk, asOfDate }) => ({
    icon,
    label,
    state: !sourceOk ? 'unknown' : present ? 'bad' : 'off',
    level: 'yellow',
    detail: !sourceOk
      ? t('info.couldNotLoad')
      : `${present ? `${t('info.sev.yellow')} · ${t('info.onList')}` : t('info.notOnList')}${asOfDate ? ` · ${t('info.asOf', { date: t.monthYear(asOfDate) })}` : ''}`,
  })
  return (
    <Shell
      id="distress"
      icon={ROW_ICONS.distress}
      title={t('distress.title')}
      subtitle={t('distress.subtitle')}
      caveat={t('distress.caveatShort')} fullCaveat={t('distress.caveat')}
      data={data}
      isEmpty={false}
      severity={ok ? (data.present > 0 ? 'yellow' : 'green') : null}
      count={ok ? data.present : null}
      defaultOpen={false}
    >
      {ok && (
        <div className="space-y-4">
          <InfoHead
            value={t.num(data.present)}
            label={data.present > 0 ? t('info.signsToWatch') : t('info.noneOfThree')}
            caveat={t('info.listsSnapshots')}
            severity={data.present > 0 ? { level: 'yellow', word: t('info.sev.yellow'), count: t.num(data.present) } : undefined}
          >
            <IconRow
              items={[
                tile({ icon: Landmark, label: t('info.taxDebtList'), present: !!taxLien, sourceOk: data.sources.taxLien, asOfDate: asOf?.taxLien }),
                tile({ icon: Receipt, label: t('info.cityFines'), present: !!ecb && ecb.active > 0, sourceOk: data.sources.ecb, asOfDate: asOf?.ecb }),
                tile({ icon: TrendingUp, label: t('info.quickFlipList'), present: !!speculation, sourceOk: data.sources.speculation, asOfDate: asOf?.speculation }),
              ]}
            />
            {ecb && ecb.balanceDue > 0 && (
              <GlanceStat className="mt-4" value={money(ecb.balanceDue, t)} label={t('info.finesStillOwed')} />
            )}
          </InfoHead>
          <MoreDetail showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
            <div className="space-y-3">
              {data.present === 0 && <p className="font-semibold">{t('distress.empty')}</p>}
              {(!data.sources.taxLien || !data.sources.ecb || !data.sources.speculation) && (
                <Note>{t('distress.oneSource')}</Note>
              )}
              <FlagBlock title={t('distress.lien.title')} asOf={asOf?.taxLien} present={!!taxLien}>
                {taxLien ? (
                  <>
                    <p className="font-semibold">
                      {t('distress.lien.present', {
                        month: t.monthYear(taxLien.latestMonth, 'long'),
                        cycle: taxLien.latestCycle || '',
                      })}
                    </p>
                    <Note>
                      {t('distress.lien.cycles', {
                        count: taxLien.cycles,
                        start: t.monthYear(taxLien.earliestMonth),
                        end: t.monthYear(taxLien.latestMonth),
                      })}
                      {taxLien.waterDebtOnly ? ` ${t('distress.lien.water')}` : ''}
                    </Note>
                  </>
                ) : (
                  <p className="font-semibold">{t('distress.lien.absent')}</p>
                )}
              </FlagBlock>
              <FlagBlock title={t('distress.ecb.title')} asOf={asOf?.ecb} present={!!ecb && ecb.active > 0}>
                {ecb ? (
                  <>
                    <p className="font-semibold">
                      {t('distress.ecb.present', {
                        active: ecb.active,
                        count: t.count('ecb', ecb.total),
                        balance: money(ecb.balanceDue, t),
                      })}
                      {ecb.latest ? ` ${t('distress.ecb.latest', { date: t.date(ecb.latest) })}.` : ''}
                    </p>
                    <ul className="divide-y divide-dashed divide-ink/15">
                      {ecb.items.map((e) => (
                        <li key={e.id} className="flex items-start justify-between gap-3 py-2">
                          <div className="min-w-0">
                            {e.description && <p className="text-body-sm font-semibold" lang="en">{e.description}</p>}
                            <p className="text-body-sm text-ink/70">
                              {e.date ? t.date(e.date) : ''}
                              {e.severity ? ` · ${e.severity}` : ''}
                              {e.balance > 0 ? ` · ${money(e.balance, t)}` : ''}
                            </p>
                          </div>
                          <Badge cls={e.active ? 'bg-sev-amber-tint' : 'bg-ink/5'}>
                            {e.active ? t('distress.ecb.activeBadge') : t('distress.ecb.resolvedBadge')}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className="font-semibold">{t('distress.ecb.absent')}</p>
                )}
              </FlagBlock>
              <FlagBlock title={t('distress.spec.title')} asOf={asOf?.speculation} present={!!speculation}>
                {speculation ? (
                  <>
                    <p className="font-semibold">
                      {t('distress.spec.present', {
                        date: t.date(speculation.deedDate),
                        price: speculation.price ? t('distress.spec.price', { price: money(speculation.price, t) }) : '',
                      })}
                    </p>
                    {speculation.capRate != null && speculation.boroughCapRate != null && (
                      <>
                        <BarCompare
                          className="mt-2"
                          rows={[
                            { label: t('info.thisBuilding'), value: speculation.capRate, display: `${speculation.capRate.toFixed(2)}%`, tone: 'windowlight' },
                            { label: t('info.boroughTypical'), value: speculation.boroughCapRate, display: `${speculation.boroughCapRate.toFixed(2)}%`, tone: 'ink35' },
                          ]}
                        />
                        <Note>
                          {t('distress.spec.cap', {
                            cap: `${speculation.capRate.toFixed(2)}%`,
                            borough: `${speculation.boroughCapRate.toFixed(2)}%`,
                          })}
                        </Note>
                      </>
                    )}
                    {speculation.scope === 'lot' && <Note>{t('deeper.sameLot')}</Note>}
                  </>
                ) : (
                  <p className="font-semibold">
                    {asOf?.speculationCitywide
                      ? t('distress.spec.absent', { count: asOf.speculationCitywide })
                      : t('distress.spec.absentNoCount')}
                  </p>
                )}
              </FlagBlock>
            </div>
          </MoreDetail>
        </div>
      )}
    </Shell>
  )
}

const PRESETS = [30, 90, 180, 365]

export function WhatChangedSection({ record, since, onSinceChange }) {
  const t = useT()
  const [copyPhase, runCopy] = useActionSwap(2000)
  const effective = isValidSince(since) ? since : daysAgoIso(90)
  const diff = useMemo(() => whatChanged(record, effective), [record, effective])
  const today = new Date().toISOString().slice(0, 10)
  const groupCount = (id) => diff.groups.find((g) => g.id === id)?.items.length || 0
  const otherCount = diff.total - groupCount('violations') - groupCount('complaints311')

  const copyLink = () =>
    runCopy(async () => {
      // Clipboard blocked -> failed phase; the link is in the address bar.
      await navigator.clipboard.writeText(window.location.href)
    })

  const itemLine = (item) => {
    if (item.kind === 'violation') return `${t('changed.classLine', { cls: item.cls })} · ${item.label}`
    if (item.kind === 'complaintType') return plainComplaintType(item.type, t)
    return item.label || item.type || ''
  }
  const itemMeta = (item) => {
    if (item.kind === 'complaintType') return t('changed.typeLine', { date: t.date(item.date), count: item.count })
    return [t.date(item.date), item.status, item.severity].filter(Boolean).join(' · ')
  }

  return (
    <Shell
      id="changed"
      icon={ROW_ICONS.changed}
      title={t('changed.title')}
      subtitle={t('changed.subtitle')}
      caveat={t('changed.caveatShort')} fullCaveat={t('changed.caveat')}
      data={null}
      isEmpty={false}
      severity={diff.total > 0 ? 'yellow' : 'green'}
      count={diff.total}
      defaultOpen={isValidSince(since)}
    >
      <div className="space-y-4">
        <div>
          <label className="block">
            <span className="label-soft">{t('changed.pick')}</span>
            <input
              type="date"
              value={effective}
              max={today}
              min="2010-01-01"
              onChange={(e) => {
                if (isValidSince(e.target.value)) onSinceChange?.(e.target.value)
              }}
              className="surface-flat focus-shell mt-1 block min-h-12 w-full max-w-xs bg-canvas px-3 text-body font-semibold"
            />
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            {PRESETS.map((days) => {
              const value = daysAgoIso(days)
              return (
                <button
                  key={days}
                  type="button"
                  onClick={() => onSinceChange?.(value)}
                  aria-pressed={effective === value}
                  className={`chip press ${effective === value ? 'selected-choice' : ''}`}
                >
                  {t(`changed.preset${days}`)}
                </button>
              )
            })}
          </div>
        </div>
        {diff.total > 0 ? (
          <InfoHead
            value={t.num(diff.total)}
            label={t('info.newSince', { date: t.date(effective) })}
            caveat={t('info.onlyLoaded')}
          >
            <StackBar
              segments={[
                { value: groupCount('violations'), label: t('info.newProblems'), display: t.num(groupCount('violations')), tone: 'ink', pattern: 'solid' },
                { value: groupCount('complaints311'), label: t('info.newComplaints'), display: t.num(groupCount('complaints311')), tone: 'ink70', pattern: 'hatch' },
                { value: otherCount, label: t('info.newOther'), display: t.num(otherCount), tone: 'ink35', pattern: 'dots' },
              ]}
            />
          </InfoHead>
        ) : (
          <EmptyPicture
            kind="none"
            value={t.num(0)}
            label={t('info.nothingNew')}
            caveat={`${t('info.newSince', { date: t.date(effective) })} · ${t('info.onlyLoaded')}`}
          />
        )}
        {diff.total > 0 && (
        <MoreDetail showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
        {diff.groups.filter((g) => g.items.length > 0).map((g) => (
          <div key={g.id}>
            <h3 className="text-h3 font-bold">
              {t(`changed.group.${g.id}`)} · {t.num(g.items.length)}
            </h3>
            <Note>
              {g.id === 'violations'
                ? t('changed.denominator.violations', { loaded: g.loaded, open: g.openTotal })
                : g.id === 'complaints311'
                  ? t('changed.denominator.complaints311', { loaded: g.loaded })
                  : t('changed.denominator.generic', { loaded: g.loaded })}
            </Note>
            <ul className="mt-1 divide-y divide-dashed divide-ink/15">
              {g.items.slice(0, 8).map((item, i) => (
                <li key={`${item.date}-${i}`} className="py-2">
                  <p className="font-semibold" lang={item.kind === 'complaintType' ? undefined : 'en'}>
                    {itemLine(item)}
                  </p>
                  <p className="text-body-sm text-ink/70">{itemMeta(item)}</p>
                </li>
              ))}
            </ul>
          </div>
        ))}
        </MoreDetail>
        )}
        <div className="no-print flex flex-wrap items-center gap-2">
          <button type="button" onClick={copyLink} aria-busy={copyPhase === 'working'} className="chip">
            {copyPhase === 'working' ? (
              <LoaderCircle aria-hidden size={16} strokeWidth={2} className="animate-spin" />
            ) : copyPhase === 'done' ? (
              <Check aria-hidden size={16} strokeWidth={2} className="check-pop" />
            ) : (
              <Copy aria-hidden size={16} strokeWidth={2} />
            )}
            <span className="grid text-start">
              <span aria-hidden={copyPhase === 'done'} className={`col-start-1 row-start-1 ${copyPhase === 'done' ? 'opacity-0' : ''}`}>{t('changed.copy')}</span>
              <span aria-hidden={copyPhase !== 'done'} className={`col-start-1 row-start-1 ${copyPhase === 'done' ? '' : 'opacity-0'}`}>{t('changed.copied')}</span>
            </span>
          </button>
          <span aria-live="polite" className="sr-only">
            {copyPhase === 'done' ? t('changed.copied') : copyPhase === 'failed' ? t('checker.copyFailed') : ''}
          </span>
          <Note>{t('changed.bookmarkNote')}</Note>
        </div>
      </div>
    </Shell>
  )
}
