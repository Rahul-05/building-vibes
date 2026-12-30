import { Bug, Building2, Check, Copy, DoorClosed, KeyRound, LoaderCircle, Scale, Siren, Wrench } from 'lucide-react'
import Accordion from './Accordion.jsx'
import { ROW_ICONS } from './toolIcons.js'
import { BarCompare, EmptyPicture, FlowDiagram, GlanceStat, IconRow, InfoHead, MoreDetail, Pictogram, StackBar } from './VisualKit.jsx'
import { aepRound, bedbugFilingIsRecent } from '../lib/scoring.js'
import { useT } from '../i18n/index.jsx'
import { useActionSwap } from '../lib/actionSwap.js'

// "Deeper record": AEP + vacate orders, HPD court cases, bedbug filings,
// owner and last sale. Four mini-infographics (casual chunk 2), one per
// block: picture first, block text in collapsed detail. Each block
// handles its own failure; unknown is a dashed "?" picture, never zero.
// Case types, vacate reasons and names are the city's own text, detail only.

const money = (n, t) => `$${t.num(Math.round(n))}`

function Block({ icon: Icon, title, children }) {
  return (
    <div className="surface-flat p-4">
      <h3 className="flex items-center gap-2 text-h3 font-bold leading-tight">
        <span className="icon-tile h-11 w-11 rounded-[20px]">
          <Icon aria-hidden size={22} strokeWidth={2} />
        </span>
        <span className="min-w-0">{title}</span>
      </h3>
      <div className="mt-3 space-y-3">{children}</div>
    </div>
  )
}

function Unavailable({ what }) {
  const t = useT()
  return (
    <EmptyPicture
      kind="error"
      label={t('info.couldNotLoad')}
      caveat={t('deeper.unavailable', { what: t(`deeper.what.${what}`) })}
    />
  )
}
function SameLot() {
  const t = useT()
  return <Note>{t('deeper.sameLot')}</Note>
}
const Note = ({ children }) => <p className="text-meta text-ink/70">{children}</p>
const Badge = ({ cls, children }) => <span className={`pill px-2.5 py-0.5 text-meta font-bold ${cls}`}>{children}</span>
const Detail = ({ children }) => {
  const t = useT()
  return (
    <MoreDetail showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
      <div className="space-y-2">{children}</div>
    </MoreDetail>
  )
}

function StatusBlock({ aep, vacate }) {
  const t = useT()
  const hasAep = aep && !aep.error && aep.listings.length > 0
  const hasVacate = vacate && !vacate.error && vacate.orders.length > 0
  if (!aep && !hasVacate && !vacate?.error) return null
  const listing = hasAep ? aep.listings.find((l) => l.active) || aep.listings[0] : null
  const unlifted = vacate && !vacate.error ? vacate.orders.filter((o) => !o.lifted) : []
  const homesOut = unlifted.reduce((n, o) => n + (o.units || 0), 0)

  return (
    <Block icon={Siren} title={t('deeper.status.title')}>
      <InfoHead
        value={t.num(unlifted.length)}
        label={t('info.vacateOrders')}
        caveat={t('info.listsChange')}
        severity={listing?.active || unlifted.length > 0
          ? { level: 'red', word: t('info.sev.red'), count: t.num(unlifted.length) }
          : undefined}
      >
        <IconRow
          items={[
            {
              icon: Siren,
              label: t('info.worstList'),
              state: aep?.error ? 'unknown' : listing?.active ? 'bad' : listing ? 'on' : 'off',
              detail: aep?.error
                ? t('info.couldNotLoad')
                : listing?.active
                  ? `${t('info.sev.red')} · ${t('info.onCityListNow')}`
                  : listing
                    ? t('info.wasOnList')
                    : t('info.notOnList'),
            },
            {
              icon: DoorClosed,
              label: t('info.vacateOrders'),
              value: vacate?.error ? undefined : t.num(unlifted.length),
              state: vacate?.error ? 'unknown' : unlifted.length > 0 ? 'bad' : 'off',
              detail: vacate?.error
                ? t('info.couldNotLoad')
                : unlifted.length > 0
                  ? `${t('info.sev.red')} · ${t('info.homesToldLeave')}${homesOut ? ` · ${t.num(homesOut)}` : ''}`
                  : hasVacate
                    ? t('info.wasOnList')
                    : t('info.notEitherList'),
            },
          ]}
        />
      </InfoHead>
      <Detail>
        {aep?.error && <Unavailable what="aep" />}
        {aep && !aep.error && !hasAep && <p className="font-semibold">{t('deeper.status.notOnAep')}</p>}
        {listing && (
          <div>
            <p className="font-bold">{listing.active ? t('deeper.status.aepNow') : t('deeper.status.aepWas')}</p>
            <p className="text-body-sm text-ink/80">
              {[
                aepRound(listing.round, t),
                listing.active
                  ? t('deeper.status.since', { date: t.monthYear(listing.startDate) })
                  : t('deeper.status.range', { start: t.monthYear(listing.startDate), end: t.monthYear(listing.dischargeDate) }),
              ].filter(Boolean).join(' · ')}
              {listing.violationsAtStart ? ` · ${t('deeper.status.atStart', { count: t.count('openBC', listing.violationsAtStart) })}` : ''}
            </p>
            {aep.listings.length > 1 && <Note>{t('deeper.status.total', { count: t.count('aepListing', aep.listings.length) })}</Note>}
            {aep.scope === 'lot' && <SameLot />}
          </div>
        )}
        {vacate?.error && <Unavailable what="vacate" />}
        {hasVacate && (
          <div>
            <p className="text-body-sm font-bold">{t.count('hpdVacateOrder', vacate.orders.length)}</p>
            <ul className="mt-1 divide-y divide-dashed divide-ink/15">
              {vacate.orders.map((o, i) => (
                <li key={o.id} hidden={i >= 4} className="sliced flex items-start justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="font-semibold">{[o.type && t('deeper.vacate.type', { type: o.type }), o.reason.toLowerCase()].filter(Boolean).join(' · ')}</p>
                    <p className="text-body-sm text-ink/70">
                      {t.date(o.effectiveDate)}
                      {o.units ? ` · ${t.count('apartment', o.units)}` : ''}
                      {o.lifted && ` · ${t('deeper.vacate.lifted', { date: t.date(o.rescindedDate) })}`}
                    </p>
                  </div>
                  <Badge cls={o.lifted ? 'bg-ink/5' : 'bg-sev-red-tint'}>{o.lifted ? t('deeper.vacate.badgeLifted') : t('deeper.vacate.badgeNotLifted')}</Badge>
                </li>
              ))}
            </ul>
            {vacate.scope === 'lot' && <SameLot />}
          </div>
        )}
      </Detail>
    </Block>
  )
}

function CourtBlock({ data }) {
  const t = useT()
  return (
    <Block icon={Scale} title={t('deeper.court.title')}>
      {data?.error ? (
        <Unavailable what="court" />
      ) : !data || data.total === 0 ? (
        <EmptyPicture kind="none" value={t.num(0)} label={t('info.noCourtCases')} caveat={t('info.recordsCanMiss')} />
      ) : (
        <>
          <InfoHead
            value={t.num(data.recentTotal)}
            label={t('info.casesOpened')}
            caveat={t('info.recordsCanLag')}
            severity={data.recentHarassmentFindings > 0
              ? { level: 'red', word: t('info.harassmentFound'), count: t.num(data.recentHarassmentFindings) }
              : data.open > 0
                ? { level: 'yellow', word: t('info.sev.yellow'), count: t.num(data.open) }
                : undefined}
          >
            <BarCompare
              rows={[
                { label: t('info.casesOpened'), value: data.recentTotal, display: t.num(data.recentTotal) },
                { label: t('info.stillOpen'), value: data.open, display: t.num(data.open), tone: data.open > 0 ? 'sevAmber' : 'ink35' },
              ]}
            />
          </InfoHead>
          <Detail>
            <p className="font-semibold">
              {t('deeper.court.opened', { count: t.count('case', data.recentTotal) })}
              {data.open > 0 && <> · {t('deeper.court.pending', { n: data.open })}</>}
            </p>
            {data.byType.length > 0 && (
              <ul className="space-y-1 text-body-sm">
                {data.byType.map((c, i) => (
                  <li key={c.type} hidden={i >= 4} className="sliced flex justify-between gap-3">
                    <span lang="en" className="min-w-0">{c.type}</span>
                    <span className="shrink-0 font-bold">{t.num(c.count)}</span>
                  </li>
                ))}
              </ul>
            )}
            {data.latest && (
              <p className="text-body-sm text-ink/70">
                {t('deeper.court.latest', { type: data.latest.type.charAt(0).toLowerCase() + data.latest.type.slice(1), date: t.date(data.latest.openedOn), status: data.latest.status.toLowerCase() })}
              </p>
            )}
            {data.recentHarassmentFindings > 0 && (
              <p className="font-bold">{t('deeper.court.harassment', { count: t.count('case', data.recentHarassmentFindings) })}</p>
            )}
            {data.scope === 'lot' && <SameLot />}
            <Note>{t('deeper.court.note', { count: t.count('case', data.total) })}</Note>
          </Detail>
        </>
      )}
    </Block>
  )
}

function BedbugBlock({ data }) {
  const t = useT()
  const f = data?.latest
  const filled = f && f.units >= 5 ? Math.round((f.infested / f.units) * 10) : null
  return (
    <Block icon={Bug} title={t('deeper.bedbugs.title')}>
      {data?.error ? (
        <Unavailable what="bedbugs" />
      ) : !f ? (
        <EmptyPicture kind="unknown" label={t('info.noReportFiled')} caveat={t('info.bedbugCaveat')} />
      ) : (
        <>
          <InfoHead
            value={t.num(f.infested)}
            label={t('info.homesBedbugs')}
            caveat={t('info.bedbugCaveat')}
            severity={f.infested > 0 ? { level: 'yellow', word: t('info.sev.yellow'), count: t.num(f.infested) } : undefined}
          >
            {filled != null && filled >= 1 && filled <= 9 ? (
              <div className="flex items-start gap-3">
                <Pictogram filled={filled} tone="sevAmber" />
                <p className="min-w-0 font-semibold">
                  {t('info.ofHomes', { infested: f.infested, units: f.units })}
                  {(f.eradicated > 0 || f.reinfested > 0) && (
                    <span className="block text-body-sm text-ink/70">
                      {t('info.treated')} · {t.num(f.eradicated)} · {t('info.cameBack')} · {t.num(f.reinfested)}
                    </span>
                  )}
                </p>
              </div>
            ) : (
              <StackBar
                segments={[
                  { value: f.infested, label: t('info.homesBedbugs'), display: t.num(f.infested), tone: 'sevAmber', pattern: 'hatch' },
                  { value: Math.max(0, (f.units || 0) - f.infested), label: t('info.ofHomes', { infested: f.infested, units: f.units || 0 }), display: t.num(f.units || 0), tone: 'ink35', pattern: 'dots' },
                ]}
              />
            )}
            {f.infested === 0 && <p className="mt-2 font-semibold">{t('info.noneReported')}</p>}
          </InfoHead>
          <Detail>
            <p className="font-semibold">{t('deeper.bedbugs.infested', { infested: f.infested, count: t.count('apartment', f.units) })}</p>
            <p className="text-body-sm text-ink/70">
              {t('deeper.bedbugs.filing', { start: t.monthYear(f.periodStart), end: t.monthYear(f.periodEnd), date: t.date(f.filedOn) })}
              {(f.eradicated > 0 || f.reinfested > 0) && ` ${t('deeper.bedbugs.treated', { eradicated: f.eradicated, reinfested: f.reinfested })}`}
            </p>
            {!bedbugFilingIsRecent(data) && <Note>{t('deeper.bedbugs.older')}</Note>}
            {data.scope === 'lot' && <SameLot />}
            <Note>{t('deeper.bedbugs.yearly')}</Note>
          </Detail>
        </>
      )}
    </Block>
  )
}

function DeedLine({ label, deed }) {
  const t = useT()
  return (
    <div>
      <p className="label-soft">{label}</p>
      <p className="badge-row font-semibold">
        <span className="whitespace-nowrap">{t.date(deed.date)}</span>
        <span aria-hidden className="text-ink/70">·</span>
        <span>{deed.amount > 0 ? money(deed.amount, t) : t('deeper.owner.noPrice')}</span>
      </p>
      {deed.lots > 1 && <Note>{t('deeper.owner.lots', { lots: deed.lots })}</Note>}
    </div>
  )
}

function CopyOwner({ owner }) {
  const t = useT()
  const [phase, run] = useActionSwap(2000)
  const copy = () =>
    run(async () => {
      const lines = [
        owner.owners.length > 0 && `${t('deeper.owner.owner')}: ${owner.owners.join(', ')}`,
        owner.managingAgent && `${t('deeper.owner.agent')}: ${owner.managingAgent}`,
        owner.headOfficer && `${t('deeper.owner.headOfficer')}: ${owner.headOfficer}`,
      ].filter(Boolean)
      // Clipboard blocked -> failed phase; details stay on screen to copy by hand.
      await navigator.clipboard.writeText(lines.join('\n'))
    })
  return (
    <>
      <button type="button" onClick={copy} aria-busy={phase === 'working'} className="chip no-print">
        {phase === 'working' ? (
          <LoaderCircle aria-hidden size={16} strokeWidth={2} className="animate-spin" />
        ) : phase === 'done' ? (
          <Check aria-hidden size={16} strokeWidth={2} className="check-pop" />
        ) : (
          <Copy aria-hidden size={16} strokeWidth={2} />
        )}
        <span className="grid text-start">
          <span aria-hidden={phase === 'done'} className={`col-start-1 row-start-1 ${phase === 'done' ? 'opacity-0' : ''}`}>{t('deeper.owner.copy')}</span>
          <span aria-hidden={phase !== 'done'} className={`col-start-1 row-start-1 ${phase === 'done' ? '' : 'opacity-0'}`}>{t('deeper.owner.copied')}</span>
        </span>
      </button>
      <span aria-live="polite" className="sr-only">
        {phase === 'done' ? t('deeper.owner.copied') : phase === 'failed' ? t('checker.copyFailed') : ''}
      </span>
    </>
  )
}

function OwnershipBlock({ owner, sale }) {
  const t = useT()
  if (!owner && !sale) return null
  const ownerOk = owner && !owner.error
  const priced = sale && !sale.error ? sale.lastPricedSale || (sale.lastDeed?.amount > 0 ? sale.lastDeed : null) : null
  return (
    <Block icon={KeyRound} title={t('deeper.owner.title')}>
      {owner?.error ? (
        <Unavailable what="registration" />
      ) : ownerOk && (owner.owners.length > 0 || owner.managingAgent) ? (
        <FlowDiagram
          nodes={[
            owner.owners.length > 0 && {
              icon: Building2,
              label: t('info.owner'),
              detail: owner.owners.join(', '),
              active: !owner.managingAgent,
              activeLabel: t('info.whoToContact'),
            },
            owner.managingAgent && {
              icon: Wrench,
              label: t('info.managesBuilding'),
              detail: owner.managingAgent,
              active: true,
              activeLabel: t('info.whoToContact'),
            },
          ].filter(Boolean)}
        />
      ) : (
        <EmptyPicture kind="unknown" label={t('info.ownerNotListed')} caveat={t('info.recordsCanMiss')} />
      )}
      {sale?.error ? (
        <Unavailable what="acris" />
      ) : sale && !sale.error ? (
        priced ? (
          <GlanceStat value={money(priced.amount, t)} label={`${t('info.lastSold')} · ${t.date(priced.date)}`} />
        ) : (
          <p className="font-semibold">
            {t('info.lastSold')} · {sale.lastDeed ? t.date(sale.lastDeed.date) : ''} · {t('info.priceNotShown')}
          </p>
        )
      ) : null}
      {ownerOk && (owner.owners.length > 0 || owner.managingAgent) && <CopyOwner owner={owner} />}
      <Detail>
        {ownerOk && (
          <dl className="space-y-2">
            {owner.owners.length > 0 && (
              <div>
                <dt className="label-soft">{t('deeper.owner.owner')}</dt>
                <dd className="font-semibold wrap-anywhere">{owner.owners.join(', ')}</dd>
              </div>
            )}
            {owner.managingAgent && (
              <div>
                <dt className="label-soft">{t('deeper.owner.agent')}</dt>
                <dd className="font-semibold wrap-anywhere">{owner.managingAgent}</dd>
              </div>
            )}
            {owner.headOfficer && (
              <div>
                <dt className="label-soft">{t('deeper.owner.headOfficer')}</dt>
                <dd className="font-semibold wrap-anywhere">{owner.headOfficer}</dd>
              </div>
            )}
            <Note>{t('deeper.owner.registration', { date: t.date(owner.registeredOn) })}</Note>
          </dl>
        )}
        {sale && !sale.error && (
          <div className="space-y-2 border-t border-dashed border-ink/15 pt-3">
            <DeedLine label={t('deeper.owner.lastDeed')} deed={sale.lastDeed} />
            {sale.lastPricedSale && <DeedLine label={t('deeper.owner.lastPriced')} deed={sale.lastPricedSale} />}
            <Note>{t('deeper.owner.acris')}</Note>
          </div>
        )}
      </Detail>
    </Block>
  )
}

export default function DeeperRecord({ record }) {
  const t = useT()
  const danger =
    record.aep?.listings?.some((l) => l.active) ||
    record.vacateOrders?.orders?.some((o) => !o.lifted) ||
    record.litigations?.recentHarassmentFindings > 0
  const notable =
    (record.aep?.listings?.length || 0) +
    (record.vacateOrders?.orders?.length || 0) +
    (record.litigations?.recentTotal || 0) +
    (record.bedbugs?.latest?.infested > 0 ? 1 : 0)
  return (
    <Accordion
      id="deeper"
      icon={ROW_ICONS.deeper}
      title={t('deeper.heading')}
      caveat={t('deeper.caveatShort')} fullCaveat={t('deeper.caveat')}
      severity={danger ? 'red' : notable > 0 ? 'yellow' : 'green'}
      count={notable}
      defaultOpen={false}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <StatusBlock aep={record.aep} vacate={record.vacateOrders} />
        <CourtBlock data={record.litigations} />
        <BedbugBlock data={record.bedbugs} />
        <OwnershipBlock owner={record.ownership} sale={record.lastSale} />
      </div>
    </Accordion>
  )
}
