// Checker infographics (casual chunk 3, ui-casual-infographics-spec §4):
// every checker intro + result leads with a picture composed only from
// VisualKit pieces — big number (in OutcomeHero) + picture + labels ≤4
// words + one honest caveat. Exact numbers sit beside every picture;
// unknown is a dashed "?" picture, never zero; schematic/example numbers
// are labelled as examples; one windowlight accent per picture; severity
// is always dot + word (Serious / Worth asking / Looks fine).
import {
  Bath, BedDouble, Building2, Bus, CalendarClock, Camera, ClipboardList, Clock,
  DoorOpen, Eye, FileText, Flame, Gavel, HandCoins, Home, HouseHeart, IdCard,
  KeyRound, Landmark, LifeBuoy, Mail, PhoneCall, ReceiptText, Scale,
  ShieldAlert, ShieldCheck, Snowflake, Sofa, Ticket, User, Users, UtensilsCrossed, Wrench,
} from 'lucide-react'
import {
  BarCompare, BuildingDiagram, CalendarStrip, ChecklistMeter, ColumnBars,
  EmptyPicture, FlowDiagram, GlanceStat, IconRow, MoneyStack, RangeBar,
  RentLines, ScaleMarker, SeverityWord, StackBar, StepChart, Timeline, TwoPath,
} from './VisualKit.jsx'
import { useT } from '../i18n/index.jsx'

const money = (t, n) => `$${t.num(Math.round((n || 0) * 100) / 100)}`
const Caveat = ({ children }) =>
  children ? <p className="mt-3 text-body-sm leading-snug text-ink/70">{children}</p> : null
const sevWord = (t, level) => t(`info.sev.${level}`)

// ------------------------------------------------------------- broker fee
export function FeeChargesPicture({ charges, total }) {
  const t = useT()
  if (!charges?.length || !(total > 0)) {
    return <EmptyPicture kind="none" value={money(t, 0)} label={t('pic.fee.noCharges')} caveat={t('pic.fee.checkLease')} />
  }
  const byKind = new Map()
  for (const c of charges) {
    const cur = byKind.get(c.kind) || { amount: 0, unknown: false, status: c.status }
    if (c.amount == null) cur.unknown = true
    else cur.amount += c.amount
    if (c.status === 'banned') cur.status = 'banned'
    else if (c.status === 'unclear' && cur.status !== 'banned') cur.status = 'unclear'
    byKind.set(c.kind, cur)
  }
  const levelOf = { banned: 'red', unclear: 'yellow', consistent: 'green' }
  return (
    <div className="mt-4">
      <MoneyStack
        totalLabel={t('fare.total')}
        totalDisplay={money(t, total)}
        parts={[...byKind.entries()].map(([kind, v]) => ({
          label: `${t(`pic.fee.kind.${kind}`)} · ${sevWord(t, levelOf[v.status])}`,
          amount: v.amount,
          display: v.unknown && !(v.amount > 0) ? t('pic.fee.amountUnknown') : money(t, v.amount),
          tone: v.status === 'banned' ? 'sevRed' : v.status === 'unclear' ? 'sevAmber' : 'ink',
          pattern: v.status === 'banned' ? 'hatch' : undefined,
        }))}
      />
      <Caveat>{t('pic.fee.checkLease')}</Caveat>
    </div>
  )
}

// ----------------------------------------------------------------- freeze
export function FreezeResultPicture({ result, gap }) {
  const t = useT()
  const matched = new Set(
    result.reasons.map((r) => (r.startsWith('who') ? 'who' : r)),
  )
  const away = new Set(result.pointsAway)
  const points = ['who', 'home', 'income', 'burden'].map((id) => {
    const state = away.has(id) ? 'away' : matched.has(id) ? 'match' : 'unsure'
    return {
      label: t(`pic.freeze.${id}`),
      value: 1,
      display: state === 'match' ? t('pic.matches') : state === 'away' ? t('pic.away') : t('pic.notSure'),
      tone: state === 'match' ? 'sevGreen' : state === 'away' ? 'sevRed' : 'sevAmber',
      pattern: state === 'match' ? 'solid' : 'hatch',
    }
  })
  return (
    <>
      <RentLines flatLabel={t('freeze.lines.flat')} risingLabel={t('freeze.lines.rising')} gapLabel={t('freeze.lines.gap')} />
      <ChecklistMeter
        className="mt-4"
        done={matched.size}
        total={4}
        display={`${t.num(matched.size)}/${t.num(4)}`}
        label={t('pic.freeze.pointsMatch')}
        segments={points}
      />
      {!(gap > 0) && <Caveat>{t('pic.freeze.addRents')}</Caveat>}
    </>
  )
}

// ---------------------------------------------------------------- renewal
export function RenewalResultPicture({ result }) {
  const t = useT()
  const { current, next, diff, pct, capRent } = result
  if (pct == null) {
    return <EmptyPicture kind="unknown" label={t('pic.renewal.addRents')} caveat={t('info.cityDecides')} />
  }
  return (
    <>
      <p className="label-soft">{t('renewal.gauge.yours')}</p>
      <ScaleMarker
        value={pct}
        min={0}
        max={10}
        valueLabel={`${t.num(Math.round(pct * 100) / 100)}%`}
        tone={pct > 8.38 ? 'sevAmber' : 'ink'}
        ticks={[
          { value: 0, label: t('renewal.gauge.stabilized') },
          { value: 8.38, label: t('renewal.gauge.market') },
        ]}
      />
      {diff != null && diff <= 0 && <Caveat>{t('info.noIncrease')}</Caveat>}
      {capRent != null && current != null && next != null && (
        <BarCompare
          className="mt-4"
          rows={[
            { label: t('pic.renewal.now'), value: current, display: money(t, current), tone: 'ink35' },
            { label: t('pic.renewal.ask'), value: next, display: money(t, next), tone: 'windowlight' },
            { label: t('pic.renewal.highest'), value: capRent, display: money(t, capRent), tone: 'ink' },
          ]}
        />
      )}
    </>
  )
}

// ---------------------------------------------------------------- deposit
export function DepositIntroPicture() {
  const t = useT()
  return (
    <CalendarStrip
      days={14}
      marks={[
        { day: 1, label: t('deposit.timeline.movedOut') },
        { day: 14, label: t('deposit.timeline.deadline') },
      ]}
      caption={t('info.example')}
    />
  )
}

export function DepositResultPicture({ result, answers }) {
  const t = useT()
  const { deposit, rent, returned, shortfall, deadline, daysLeft, vacated } = result
  if (answers.stage === 'still') {
    return (
      <>
        {deposit != null && rent != null ? (
          <BarCompare
            rows={[
              { label: t('deposit.amounts.deposit'), value: deposit, display: money(t, deposit), tone: 'windowlight' },
              { label: t('pic.deposit.oneMonth'), value: rent, display: money(t, rent), tone: 'ink' },
            ]}
          />
        ) : (
          <EmptyPicture kind="unknown" label={t('deposit.timeline.still')} />
        )}
        <Caveat>{t('pic.deposit.clockStarts')}</Caveat>
      </>
    )
  }
  const elapsed = vacated
    ? Math.round((Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse(vacated)) / 86400000) + 1
    : null
  return (
    <>
      {vacated && deadline ? (
        <CalendarStrip
          days={14}
          todayIndex={elapsed != null && elapsed >= 1 && elapsed <= 14 ? elapsed : undefined}
          marks={[
            { day: 1, label: `${t('deposit.timeline.movedOut')} · ${t.date(vacated)}` },
            {
              day: 14,
              label: `${t('deposit.timeline.deadline')} · ${t.date(deadline)}`,
              state: daysLeft != null && daysLeft < 0 ? 'bad' : undefined,
            },
            ...(elapsed != null && elapsed > 14
              ? [{ day: 14, label: `${t('deposit.timeline.today')} · ${t('deposit.numbers.daysOver', { n: Math.abs(daysLeft ?? 0) })}`, state: 'bad' }]
              : elapsed != null && elapsed >= 1
                ? [{ day: elapsed, label: t('deposit.timeline.today') }]
                : []),
          ]}
        />
      ) : deadline ? (
        <Timeline
          events={[
            { date: t.date(deadline), label: t('deposit.timeline.deadline'), tone: daysLeft != null && daysLeft < 0 ? 'sevRed' : 'ink' },
            { date: t.date(new Date().toISOString().slice(0, 10)), label: t('deposit.timeline.today'), today: true },
          ]}
        />
      ) : null}
      {deposit != null && deposit > 0 && (
        <StackBar
          className="mt-4"
          segments={[
            { value: Math.min(returned ?? 0, deposit), label: t('deposit.amounts.returnedLabel'), display: money(t, returned ?? 0), tone: 'ink', pattern: 'solid' },
            { value: Math.max(0, shortfall ?? 0), label: t('deposit.amounts.keptLabel'), display: money(t, Math.max(0, shortfall ?? 0)), tone: 'sevAmber', pattern: 'hatch' },
          ]}
        />
      )}
      {deposit != null && deposit > 0 && !(shortfall > 0) && <Caveat>{t('pic.deposit.allReturned')}</Caveat>}
    </>
  )
}

// -------------------------------------------------------------- protected
function reasonMeter(t, reasons, label) {
  const counts = { green: 0, yellow: 0, red: 0 }
  for (const r of reasons) if (counts[r.level] != null) counts[r.level]++
  const total = reasons.length
  return (
    <ChecklistMeter
      done={counts.green}
      total={total}
      display={`${t.num(counts.green)}/${t.num(total)}`}
      label={label}
      segments={[
        { label: t('protected.path.matches'), value: counts.green, display: t.num(counts.green), tone: 'sevGreen', pattern: 'solid' },
        { label: t('protected.path.unclear'), value: counts.yellow, display: t.num(counts.yellow), tone: 'sevAmber', pattern: 'hatch' },
        { label: t('protected.path.away'), value: counts.red, display: t.num(counts.red), tone: 'sevRed', pattern: 'dots' },
      ].filter((s) => s.value > 0)}
    />
  )
}

export function ProtectedResultPicture({ stabilized, goodCause }) {
  const t = useT()
  const stabStatus = stabilized.pattern === 'strong' ? 'matches' : stabilized.pattern === 'weak' ? 'away' : 'unclear'
  const gcStatus = goodCause.pattern === 'covered' ? 'matches' : goodCause.pattern === 'exempt' ? 'away' : 'unclear'
  return (
    <>
      <TwoPath
        paths={[
          {
            icon: ShieldCheck, title: t('protected.stab.heading'),
            pattern: t(`protected.stab.pattern.${stabilized.pattern}`),
            active: stabilized.pattern === 'strong' || stabilized.pattern === 'possible',
            statusLabel: t(`protected.path.${stabStatus}`),
          },
          {
            icon: Scale, title: t('protected.gc.heading'),
            pattern: t(`protected.gc.pattern.${goodCause.pattern}`),
            active: goodCause.pattern === 'covered',
            statusLabel: t(`protected.path.${gcStatus}`),
          },
        ]}
      />
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {reasonMeter(t, stabilized.reasons, t('protected.stab.heading'))}
        {reasonMeter(t, goodCause.reasons, t('protected.gc.heading'))}
      </div>
      {stabStatus === 'unclear' && gcStatus === 'unclear' && (
        <Caveat>{`${t('pic.protected.needFacts')} ${t('pic.protected.leaseDecides')}`}</Caveat>
      )}
    </>
  )
}

// ------------------------------------------------------------------ lease
const LEASE_FIELDS = ['rent', 'deposit', 'advance', 'broker', 'application', 'amenity', 'guarantor', 'other']
export function LeaseIntroPicture() {
  const t = useT()
  const example = { rent: 2000, deposit: 2000, broker: 500, application: 20 }
  return (
    <>
      <MoneyStack
        totalLabel={t('lease.invoice.sum')}
        totalDisplay={money(t, 4520)}
        parts={Object.entries(example).map(([field, amount]) => ({
          label: t(`pic.lease.field.${field}`),
          amount,
          display: money(t, amount),
          tone: field === 'rent' ? 'windowlight' : 'ink',
        }))}
      />
      <Caveat>{t('info.example')}</Caveat>
    </>
  )
}

export function LeaseResultPicture({ amounts, invoice, clauses, reds, yellows }) {
  const t = useT()
  const flagLevel = (field) => {
    const ids = {
      deposit: ['depositOver'], advance: ['advanceOver'], application: ['applicationOver'],
      broker: ['brokerLandlord', 'brokerUnsure'], amenity: ['amenityAsk'],
      guarantor: ['guarantorAsk'], other: ['otherAsk'],
    }[field] || []
    const hit = invoice.flags.find((f) => ids.includes(f.id))
    return hit?.level
  }
  const entered = LEASE_FIELDS.filter((f) => amounts?.[f] != null)
  return (
    <>
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        <GlanceStat value={t.num(reds)} label={sevWord(t, 'red')} />
        <GlanceStat value={t.num(yellows)} label={sevWord(t, 'yellow')} />
      </div>
      {reds + yellows > 0 ? (
        <StackBar
          className="mt-3"
          segments={[
            { value: reds, label: sevWord(t, 'red'), display: t.num(reds), tone: 'sevRed', pattern: 'solid' },
            { value: yellows, label: sevWord(t, 'yellow'), display: t.num(yellows), tone: 'sevAmber', pattern: 'hatch' },
          ]}
        />
      ) : (
        <p className="mt-3 font-bold">{t('pic.lease.noPatterns')}</p>
      )}
      {entered.length > 0 && (
        <MoneyStack
          className="mt-4"
          totalLabel={t('lease.invoice.sum')}
          totalDisplay={money(t, invoice.sum)}
          parts={entered.map((field) => {
            const level = flagLevel(field)
            return {
              label: level ? `${t(`pic.lease.field.${field}`)} · ${sevWord(t, level)}` : t(`pic.lease.field.${field}`),
              amount: amounts[field],
              display: money(t, amounts[field]),
              tone: level === 'red' ? 'sevRed' : level === 'yellow' ? 'sevAmber' : field === 'rent' ? 'windowlight' : 'ink',
              pattern: level ? 'hatch' : undefined,
            }
          })}
        />
      )}
      {clauses.chars === 0 && (
        <p className="mt-3 inline-flex rounded-full border border-dashed border-ink/35 px-3 py-1 text-body-sm font-bold">
          ? · {t('pic.lease.notChecked')}
        </p>
      )}
      <Caveat>{t('pic.lease.onlyPasted')}</Caveat>
    </>
  )
}

// --------------------------------------------------------------- eviction
export function EvictionIntroPicture() {
  const t = useT()
  return (
    <>
      <p className="mb-2 font-bold">{t('pic.eviction.whoSent')}</p>
      <IconRow
        items={[
          { icon: Gavel, label: t('pic.eviction.court'), state: 'on' },
          { icon: ShieldAlert, label: t('pic.eviction.marshal'), state: 'on' },
          { icon: Building2, label: t('pic.eviction.landlord'), state: 'on' },
          { icon: Landmark, label: t('pic.eviction.agency'), state: 'on' },
        ]}
      />
    </>
  )
}

export function EvictionResultPicture({ type, clear, also, deadlines, level }) {
  const t = useT()
  const rows = deadlines?.rows || []
  return (
    <>
      <IconRow
        items={[
          {
            icon: FileText,
            label: clear ? t(`eviction.paper.${type}.title`) : t('pic.eviction.notClear'),
            detail: sevWord(t, level === 'green' ? 'yellow' : level),
            state: clear ? 'bad' : 'unknown',
            level: level === 'green' ? 'yellow' : level,
          },
          ...also.map((m) => ({
            icon: FileText,
            label: t(`eviction.paper.${m.id}.title`),
            detail: t('pic.eviction.alsoPossible'),
            state: 'off',
          })),
        ]}
      />
      {rows.length > 0 && (
        <Timeline
          className="mt-4"
          events={rows.map((row) => ({
            date: row.date ? t.date(row.date) : t('pic.eviction.daysPattern', { n: row.days ?? '' }),
            label: t(`eviction.row.${row.id}`, { days: row.days ? t.num(row.days) : '' }),
            detail: row.weekend ? t('eviction.deadline.weekend') : undefined,
            tone: 'sevAmber',
          }))}
        />
      )}
      <Caveat>{t('pic.eviction.verifyDates')}</Caveat>
    </>
  )
}

// ---------------------------------------------------------------- history
function historyPoints(t, rows) {
  let guide = rows[0]?.legal ?? null
  return rows.map((row, i) => {
    if (i > 0 && guide != null) {
      guide = row.guidelineMax != null ? guide * (1 + row.guidelineMax / 100) : null
    }
    const worst = row.flags.some((f) => f.level === 'red')
      ? 'red'
      : row.flags.some((f) => f.level === 'yellow')
        ? 'yellow'
        : row.legalPct != null ? 'green' : null
    return {
      label: String(row.year),
      rent: row.legal,
      guideline: guide,
      level: worst,
      flagLabel: worst === 'red' && row.legalPct != null ? `${t.num(Math.round(row.legalPct * 10) / 10)}%` : undefined,
    }
  })
}

export function HistoryIntroPicture() {
  const t = useT()
  return (
    <>
      <StepChart
        rentLabel={t('history.chart.rent')}
        guidelineLabel={t('history.chart.guideline')}
        ariaLabel={t('history.chart.aria')}
        points={[
          { label: '2022', rent: 1800, guideline: 1800 },
          { label: '2023', rent: 1850, guideline: 1854 },
          { label: '2024', rent: 2100, guideline: 1900, level: 'red', flagLabel: '13.5%' },
          { label: '2025', rent: 2150, guideline: 1950 },
        ]}
      />
      <Caveat>{t('info.example')}</Caveat>
    </>
  )
}

export function HistoryResultPicture({ audit }) {
  const t = useT()
  if (!audit) {
    return (
      <FlowDiagram
        nodes={[
          { icon: FileText, label: t('pic.history.request') },
          { icon: Mail, label: t('pic.history.dhcrMails') },
          { icon: ClipboardList, label: t('pic.history.pasteHere'), active: true, activeLabel: t('pic.checked') },
        ]}
      />
    )
  }
  const missing = audit.rows.flatMap((r) => r.missing || [])
  return (
    <>
      <StepChart
        rentLabel={t('history.chart.rent')}
        guidelineLabel={t('history.chart.guideline')}
        ariaLabel={t('history.chart.aria')}
        points={historyPoints(t, audit.rows)}
      />
      {audit.rows.length < 2 && <Caveat>{t('pic.history.needYears')}</Caveat>}
      {missing.length > 0 && (
        <p className="mt-3 inline-flex rounded-full border border-dashed border-ink/35 px-3 py-1 text-body-sm font-bold">
          ? · {t('pic.history.missingYears', { years: missing.join(', ') })}
        </p>
      )}
      {audit.redYears?.length > 0 && (
        <p className="mt-3">
          <SeverityWord level="red" word={t('pic.history.yearsAsk')} count={audit.redYears.join(', ')} />
        </p>
      )}
    </>
  )
}

// --------------------------------------------------------------- benefits
const BENEFIT_ICONS = {
  heap: Flame, fairfares: Bus, idnyc: IdCard, oneshot: LifeBuoy,
  homebase: HouseHeart, cityfheps: KeyRound, freeze: Snowflake, access: ClipboardList,
}
const BENEFIT_SHORT = {
  heap: 'heat', fairfares: 'transit', idnyc: 'id', oneshot: 'arrears',
  homebase: 'homebase', cityfheps: 'voucher', freeze: 'freeze', access: 'access',
}
export function BenefitsIntroPicture() {
  const t = useT()
  const ids = Object.keys(BENEFIT_ICONS)
  return (
    <>
      <p className="mb-2 font-bold">{t('pic.benefits.checked', { n: ids.length })}</p>
      <IconRow items={ids.map((id) => ({ icon: BENEFIT_ICONS[id], label: t(`pic.benefits.${BENEFIT_SHORT[id]}`), state: 'on' }))} />
    </>
  )
}

export function BenefitsResultPicture({ counts, results, crisis }) {
  const t = useT()
  return (
    <>
      <StackBar
        segments={[
          { value: counts.likely, label: t('pic.benefits.likely'), display: t.num(counts.likely), tone: 'sevGreen', pattern: 'solid' },
          { value: counts.worth, label: t('pic.benefits.worth'), display: t.num(counts.worth), tone: 'sevAmber', pattern: 'hatch' },
          { value: counts.unlikely, label: t('pic.benefits.unlikely'), display: t.num(counts.unlikely), tone: 'ink35', pattern: 'dots' },
        ]}
      />
      <IconRow
        className="mt-4"
        items={results.map((r) => ({
          icon: BENEFIT_ICONS[r.id],
          label: t(`pic.benefits.${BENEFIT_SHORT[r.id]}`),
          detail: t(`pic.benefits.${r.pattern === 'likely' ? 'likely' : r.pattern === 'worth' ? 'worth' : 'unlikely'}`),
          state: r.pattern === 'likely' ? 'on' : r.pattern === 'worth' ? 'bad' : 'off',
          level: 'yellow',
        }))}
      />
      <Caveat>
        {crisis ? sevWord(t, 'red') : counts.likely === 0 ? t('pic.benefits.stillWorth') : t('info.cityDecides')}
      </Caveat>
    </>
  )
}

// ------------------------------------------------- buyout / roommate / sublet
export function BuyoutModeMini({ mode }) {
  const t = useT()
  if (mode === 'roommate') {
    return (
      <StackBar
        legend={false}
        ariaLabel={t('pic.buyout.peopleSharing')}
        segments={[
          { value: 1, label: t('pic.buyout.you'), tone: 'windowlight' },
          { value: 1, label: t('pic.buyout.sharing'), tone: 'ink35', pattern: 'dots' },
        ]}
      />
    )
  }
  if (mode === 'sublet') {
    return <ChecklistMeter done={1} total={4} display={t.num(30)} label={t('pic.sublet.beforeStart')} />
  }
  return (
    <StackBar
      legend={false}
      ariaLabel={t('pic.buyout.offer')}
      segments={[
        { value: 2, label: t('pic.buyout.offer'), tone: 'windowlight' },
        { value: 3, label: t('pic.buyout.givenUp'), tone: 'ink35', pattern: 'hatch' },
      ]}
    />
  )
}

export function BuyoutResultPicture({ buyout }) {
  const t = useT()
  return (
    <>
      {buyout.flagCount > 0 && (
        <p className="mb-3">
          <SeverityWord level="red" word={t('pic.buyout.pressure')} count={t.num(buyout.flagCount)} />
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <MoneyStack
          totalLabel={t('pic.buyout.offer')}
          totalDisplay={money(t, buyout.offer)}
          parts={[{ label: t('pic.buyout.offer'), amount: buyout.offer, display: money(t, buyout.offer), tone: 'windowlight' }]}
        />
        <MoneyStack
          totalLabel={t('pic.buyout.givenUp')}
          totalDisplay={money(t, buyout.totalCost)}
          parts={[
            { label: t('pic.buyout.givenUp'), amount: buyout.surrendered, display: money(t, buyout.surrendered), tone: 'ink' },
            { label: t('pic.buyout.moving'), amount: buyout.moving, display: money(t, buyout.moving), tone: 'ink35', pattern: 'dots' },
          ]}
        />
      </div>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-bold">
        <span>{t('pic.buyout.gap')} · <span className="num">{money(t, buyout.gap)}</span></span>
        {buyout.monthsCovered != null && (
          <span>{t('pic.buyout.monthsCovered')} · <span className="num">{t.num(Math.round(buyout.monthsCovered))}</span></span>
        )}
      </p>
      {buyout.pattern === 'nodiff' && <Caveat>{t('pic.buyout.noSavings')}</Caveat>}
    </>
  )
}

export function RoommateResultPicture({ room }) {
  const t = useT()
  const stabilized = room.regulated === 'stabilized'
  const people = Array.from({ length: room.people }, (_, i) => i)
  return (
    <>
      <IconRow
        items={people.map((i) => ({
          icon: User,
          label: i < room.named ? t('pic.buyout.named') : t('pic.buyout.sharing'),
          detail: `${t('pic.buyout.peopleSharing')} · ${t.num(room.people)}`,
          state: i < room.named ? 'on' : 'off',
        }))}
      />
      <StackBar
        className="mt-4"
        segments={people.map((i) => ({
          value: room.cap,
          label: i === 0 ? t('pic.buyout.you') : t('pic.buyout.sharing'),
          display: money(t, room.cap),
          tone: i === 0 ? 'windowlight' : 'ink35',
          pattern: i === 0 ? 'solid' : 'dots',
        }))}
      />
      {stabilized && room.charged > 0 ? (
        <>
          <BarCompare
            className="mt-4"
            rows={[
              { label: t('pic.buyout.mostCharge'), value: room.cap, display: money(t, room.cap), tone: 'ink' },
              { label: t('pic.buyout.youCharge'), value: room.charged, display: money(t, room.charged), tone: room.over > 0 ? 'sevRed' : 'ink70' },
            ]}
          />
          {room.over > 0 && (
            <p className="mt-2"><SeverityWord level="red" word={t('pic.buyout.overBy')} count={money(t, room.over)} /></p>
          )}
        </>
      ) : (
        <Caveat>{stabilized ? t('pic.buyout.addCharge') : t('pic.buyout.noCap')}</Caveat>
      )}
    </>
  )
}

export function SubletResultPicture({ sub }) {
  const t = useT()
  const stabilized = sub.regulated === 'stabilized'
  const events = [
    sub.mailBy && { date: t.date(sub.mailBy), label: t('pic.sublet.mailBy'), tone: sub.mailLate ? 'sevRed' : 'ink', detail: sub.mailLate ? `${sevWord(t, 'red')} · ${t('pic.sublet.tight')}` : undefined },
    sub.askBy && { date: t.date(sub.askBy), label: t('pic.sublet.askBy') },
    sub.replyBy && { date: t.date(sub.replyBy), label: t('pic.sublet.replyBy') },
    sub.startDate && { date: t.date(sub.startDate), label: t('pic.sublet.starts'), today: true },
  ].filter(Boolean)
  return (
    <>
      {events.length ? (
        <Timeline events={events} />
      ) : (
        <CalendarStrip days={30} marks={[{ day: 1, label: t('pic.sublet.mailBy') }, { day: 30, label: t('pic.sublet.starts') }]} caption={t('pic.sublet.beforeStart')} />
      )}
      {stabilized && (
        <ChecklistMeter
          className="mt-4"
          done={Math.min(24, sub.totalMonths)}
          total={24}
          display={`${t.num(sub.totalMonths)}/${t.num(24)}`}
          label={t('pic.sublet.monthsUsed')}
          segments={[
            { label: t('pic.checked'), value: Math.min(24, sub.priorMonths), display: t.num(sub.priorMonths), tone: 'ink' },
            { label: t('pic.sublet.starts'), value: Math.min(24, sub.months), display: t.num(sub.months), tone: 'windowlight' },
            { label: t('pic.notChecked'), value: Math.max(0, 24 - sub.totalMonths), display: t.num(Math.max(0, 24 - sub.totalMonths)), tone: 'canvasDeep', pattern: 'dots' },
          ].filter((s) => s.value > 0)}
        />
      )}
      {sub.overTwoOfFour && (
        <p className="mt-2"><SeverityWord level="red" word={t('pic.sublet.monthsUsed')} count={t.num(sub.totalMonths)} /></p>
      )}
    </>
  )
}

// ------------------------------------------------------ tour / move-in / ask
const ROOM_ICONS = {
  entry: DoorOpen, living: Sofa, kitchen: UtensilsCrossed, bath: Bath,
  bedroom: BedDouble, bed1: BedDouble, bed2: BedDouble, building: Building2,
  hall: DoorOpen, other: Home,
}
export function TourIntroPicture() {
  const t = useT()
  return (
    <BuildingDiagram
      floors={4}
      units={16}
      caption={`${t('info.example')} · ${t('info.notToScale')}`}
    />
  )
}

export function TourResultPicture({ tally, ask, marks, rooms }) {
  const t = useT()
  const items = rooms.map((room) => {
    const checked = room.items.filter((i) => marks[i.id]).length
    const red = room.items.filter((i) => marks[i.id] === 'flag' && i.level === 'red').length
    const yellow = room.items.filter((i) => marks[i.id] === 'flag' && i.level !== 'red').length
    return {
      icon: ROOM_ICONS[room.id] || Home,
      label: t(`tour.q.${room.id}`),
      value: `${t.num(checked)}/${t.num(room.items.length)}`,
      detail: red > 0 ? `${sevWord(t, 'red')} · ${t.num(red)}`
        : yellow > 0 ? `${sevWord(t, 'yellow')} · ${t.num(yellow)}`
          : checked === 0 ? t('pic.tour.notCheckedYet') : t('pic.tour.nothingSpotted'),
      state: red > 0 || yellow > 0 ? 'bad' : checked === 0 ? 'unknown' : 'on',
      level: red > 0 ? 'red' : 'yellow',
    }
  })
  return (
    <>
      <IconRow items={items} />
      <ChecklistMeter
        className="mt-4"
        done={tally.checked}
        total={tally.total}
        display={`${t.num(tally.checked)}/${t.num(tally.total)}`}
        label={t('pic.tour.checked')}
        segments={[
          { label: sevWord(t, 'red'), value: tally.red, display: t.num(tally.red), tone: 'sevRed' },
          { label: sevWord(t, 'yellow'), value: tally.yellow, display: t.num(tally.yellow), tone: 'sevAmber', pattern: 'hatch' },
          { label: t('pic.tour.nothingSpotted'), value: tally.fine, display: t.num(tally.fine), tone: 'ink' },
          { label: t('pic.tour.notCheckedYet'), value: tally.skipped, display: t.num(tally.skipped), tone: 'canvasDeep', pattern: 'dots' },
        ].filter((s) => s.value > 0)}
      />
      <ChecklistMeter
        className="mt-4"
        done={ask.paper}
        total={ask.total}
        display={`${t.num(ask.paper)}/${t.num(ask.total)}`}
        label={t('pic.tour.gotPaper')}
        segments={[
          { label: t('pic.tour.gotPaper'), value: ask.paper, display: t.num(ask.paper), tone: 'ink' },
          { label: t('pic.tour.askedWaiting'), value: ask.asked, display: t.num(ask.asked), tone: 'sevAmber', pattern: 'hatch' },
          { label: t('pic.tour.notAsked'), value: ask.open, display: t.num(ask.open), tone: 'canvasDeep', pattern: 'dots' },
        ].filter((s) => s.value > 0)}
      />
      <Caveat>{tally.checked === 0 ? t('pic.tour.nothingChecked') : t('pic.tour.onlyChecked')}</Caveat>
    </>
  )
}

export function MoveInResultPicture({ move, rooms, roomIds }) {
  const t = useT()
  if (!move.present.length) {
    return <EmptyPicture kind="unknown" label={t('pic.move.pickRooms')} caveat={t('pic.move.photosHelp')} />
  }
  return (
    <>
      <IconRow
        items={roomIds.map((id) => {
          const room = rooms[id] || {}
          const condition = room.condition || 'fine'
          return {
            icon: ROOM_ICONS[id] || Home,
            label: t(`tour.room.${id}`),
            detail: !room.present ? t('pic.move.notPicked')
              : condition === 'broken' ? `${sevWord(t, 'red')} · ${t('pic.move.broken')}`
                : condition === 'damage' ? `${sevWord(t, 'yellow')} · ${t('pic.move.damageNoted')}`
                  : t(`tour.cond.${condition}`),
            state: !room.present ? 'unknown' : condition === 'broken' || condition === 'damage' ? 'bad' : 'on',
            level: condition === 'broken' ? 'red' : 'yellow',
          }
        })}
      />
      <ChecklistMeter
        className="mt-4"
        done={move.noted.length}
        total={move.present.length}
        display={`${t.num(move.noted.length)}/${t.num(move.present.length)}`}
        label={t('pic.move.damageNoted')}
      />
      <Caveat>{move.noted.length === 0 ? `${t('pic.move.noDamage')} ${t('pic.move.photosHelp')}` : t('pic.move.photosHelp')}</Caveat>
    </>
  )
}

export function MoveOutPicture() {
  const t = useT()
  return (
    <CalendarStrip
      days={14}
      marks={[{ day: 1, label: t('deposit.timeline.movedOut') }, { day: 14, label: t('deposit.timeline.deadline') }]}
      caption={t('pic.moveout.depositClock')}
    />
  )
}

// ------------------------------------------------------------- diary / HP
export function DiaryIntroPicture({ mode }) {
  const t = useT()
  if (mode === 'hp') {
    return (
      <IconRow
        items={[
          { icon: Flame, label: t('hp.cond.heat'), state: 'bad', level: 'red', detail: t('pic.hp.serious') },
          { icon: Wrench, label: t('hp.cond.leak'), state: 'on', detail: t('pic.hp.listed') },
          { icon: DoorOpen, label: t('hp.cond.locks'), state: 'bad', level: 'red', detail: t('pic.hp.serious') },
          { icon: Home, label: t('hp.cond.other'), state: 'unknown', detail: t('pic.hp.pickFirst') },
        ]}
      />
    )
  }
  return (
    <Timeline
      events={[
        { date: t('pic.diary.thingsLogged'), label: t('diary.type.threats'), tone: 'sevRed' },
        { date: t('pic.diary.withProof'), label: t('pic.checked') },
        { date: t('pic.diary.reported'), label: t('pic.diary.withWitness'), today: true },
      ]}
    />
  )
}

export function DiaryResultPicture({ diary, incidents }) {
  const t = useT()
  const entries = [...incidents]
    .filter((e) => e && (e.date || e.what?.trim() || e.type))
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
  if (!entries.length) {
    return <EmptyPicture kind="none" value={t.num(0)} label={t('pic.diary.logFirst')} />
  }
  return (
    <>
      <Timeline
        events={entries.map((e) => ({
          date: e.date ? t.date(e.date) : t('pic.notChecked'),
          label: e.type ? t(`diary.type.${e.type}`) : t('pic.diary.thingsLogged'),
          detail: ['lockout', 'services', 'threats'].includes(e.type) ? `${sevWord(t, 'red')} · ${t('pic.diary.urgent')}` : undefined,
          tone: ['lockout', 'services', 'threats'].includes(e.type) ? 'sevRed' : 'ink',
        }))}
      />
      <IconRow
        className="mt-4"
        items={[
          { icon: Camera, label: t('pic.diary.withProof'), value: t.num(diary.withEvidence), state: diary.withEvidence ? 'on' : 'off' },
          { icon: Eye, label: t('pic.diary.withWitness'), value: t.num(diary.withWitness), state: diary.withWitness ? 'on' : 'off' },
          { icon: PhoneCall, label: t('pic.diary.reported'), value: t.num(diary.reported), state: diary.reported ? 'on' : 'off' },
          { icon: CalendarClock, label: t('pic.diary.spanDays'), value: entries.length > 1 ? t.num(diary.spanDays) : t('pic.notChecked'), state: entries.length > 1 ? 'on' : 'unknown' },
        ]}
      />
    </>
  )
}

export function HpResultPicture({ hp, conditions }) {
  const t = useT()
  if (!hp.conditions.length) {
    return <EmptyPicture kind="unknown" label={t('pic.hp.pickFirst')} />
  }
  return (
    <>
      <IconRow
        items={conditions.map((id) => {
          const listed = hp.conditions.includes(id)
          const serious = hp.serious.includes(id)
          return {
            icon: id === 'heat' || id === 'hotWater' ? Flame : id === 'locks' ? DoorOpen : Wrench,
            label: t(`hp.cond.${id}`),
            detail: serious ? `${sevWord(t, 'red')} · ${t('pic.hp.serious')}` : listed ? t('pic.hp.listed') : t('pic.hp.notListed'),
            state: serious ? 'bad' : listed ? 'on' : 'off',
            level: 'red',
          }
        })}
      />
      <IconRow
        className="mt-4"
        items={[
          { icon: PhoneCall, label: t('pic.hp.told'), detail: hp.told ? t('pic.hp.yes') : t('pic.hp.no'), state: hp.told ? 'on' : 'unknown' },
          { icon: ClipboardList, label: t('pic.hp.numbersSaved'), value: t.num(hp.srs.length), state: hp.srs.length ? 'on' : 'off' },
        ]}
      />
    </>
  )
}

// ------------------------------------------------------------------- coach
export function CoachIntroPicture() {
  const t = useT()
  return (
    <FlowDiagram
      nodes={[
        { icon: User, label: t('pic.coach.you') },
        { icon: Building2, label: t('pic.coach.landlord') },
        { icon: PhoneCall, label: '311' },
        { icon: Wrench, label: t('pic.coach.inspector') },
      ]}
    />
  )
}

export function CoachResultPicture({ result, heat }) {
  const t = useT()
  if (result.emergency) {
    return (
      <p><SeverityWord level="red" word={sevWord(t, 'red')} count="911" /></p>
    )
  }
  const nodes = result.routeKind === 'nycha'
    ? [
        { icon: User, label: t('pic.coach.you') },
        { icon: Building2, label: t('pic.coach.nycha'), active: true, activeLabel: t('pic.checked') },
        { icon: PhoneCall, label: '311', detail: t('pic.coach.ifNotFixed') },
      ]
    : result.routeKind === 'coop'
      ? [
          { icon: User, label: t('pic.coach.you') },
          { icon: Users, label: t('pic.coach.board'), active: true, activeLabel: t('pic.checked') },
          { icon: PhoneCall, label: '311', detail: t('pic.coach.ifNotFixed') },
        ]
      : result.landlordFirst
        ? [
            { icon: User, label: t('pic.coach.you') },
            { icon: Building2, label: t('pic.coach.landlord'), active: true, activeLabel: t('pic.coach.tellFirst') },
            { icon: PhoneCall, label: '311', detail: t('pic.coach.ifNotFixed') },
            { icon: Wrench, label: t('pic.coach.inspector') },
          ]
        : [
            { icon: User, label: t('pic.coach.you') },
            { icon: PhoneCall, label: '311', active: true, activeLabel: t('pic.coach.callNow') },
            { icon: Wrench, label: t('pic.coach.inspector') },
          ]
  return (
    <>
      <FlowDiagram nodes={nodes} />
      <IconRow
        className="mt-4"
        items={[
          { icon: Landmark, label: t('pic.coach.whoComes'), detail: t(`coach.agency.${result.agency}`), state: 'on' },
          { icon: Clock, label: t('pic.coach.howFast'), detail: t(`coach.clock.${result.clock}`), state: 'on' },
        ]}
      />
      {heat?.seasons?.length > 0 && (
        <>
          <p className="mt-4 font-bold">{t('pic.coach.heatReports')} · <span className="num">{t.num(heat.total)}</span></p>
          <ColumnBars
            className="mt-2"
            rows={heat.seasons.map((s) => ({
              label: String(s.startYear),
              value: s.count,
              display: t.num(s.count),
              tone: 'ink',
            }))}
          />
        </>
      )}
      <Caveat>{t('pic.coach.timesPattern')}</Caveat>
    </>
  )
}

// -------------------------------------------------- succession / SOI rights
export function SuccessionIntroPicture() {
  const t = useT()
  return (
    <FlowDiagram
      nodes={[
        { icon: Users, label: t('pic.succ.family') },
        { icon: Home, label: t('pic.succ.livesTogether') },
        { icon: Clock, label: t('pic.succ.timePasses') },
        { icon: KeyRound, label: t('pic.succ.leasePattern'), active: true, activeLabel: t('pic.matches') },
      ]}
    />
  )
}

export function SuccessionResultPicture({ succ, evidence, evidenceItems }) {
  const t = useT()
  const needed = succ.requiredYears * 12
  return (
    <>
      {succ.months == null ? (
        <EmptyPicture kind="unknown" label={t('pic.succ.addDate')} caveat={`${t('pic.succ.monthsNeeded')} · ${t.num(needed)}`} />
      ) : (
        <>
          <ScaleMarker
            value={succ.months}
            min={0}
            max={Math.max(needed, succ.months)}
            valueLabel={t.num(succ.months)}
            tone={succ.timeMet ? 'sevGreen' : succ.close ? 'sevAmber' : 'ink'}
            ticks={[{ value: needed, label: `${t('pic.succ.monthsNeeded')} · ${t.num(needed)}` }]}
          />
          <p className="font-bold">{t('pic.succ.monthsTogether')}</p>
          {succ.close && <Caveat>{t('pic.succ.closeTime')}</Caveat>}
        </>
      )}
      <p className="mt-4 font-bold">
        {t('pic.succ.proofSaved')} · <span className="num">{t.num(succ.evidenceCount)}/{t.num(evidenceItems.length)}</span>
      </p>
      <IconRow
        className="mt-2"
        items={evidenceItems.map((id) => ({
          icon: FileText,
          label: t(`succ.ev.${id}`),
          detail: evidence.includes(id) ? t('pic.succ.have') : t('pic.succ.missing'),
          state: evidence.includes(id) ? 'on' : 'unknown',
        }))}
      />
    </>
  )
}

const SOI_ICONS = {
  noVouchers: Ticket, wontShow: DoorOpen, extraDeposit: HandCoins,
  minIncome: ReceiptText, creditScore: ClipboardList, ghosted: PhoneCall,
}
export function SoiIntroPicture() {
  const t = useT()
  return (
    <>
      <p className="mb-2 font-bold">{t('pic.soi.spotThese')}</p>
      <IconRow
        items={Object.keys(SOI_ICONS).map((id) => ({
          icon: SOI_ICONS[id], label: t(`pic.soi.${id}`), state: 'bad', level: 'yellow', detail: sevWord(t, 'yellow'),
        }))}
      />
    </>
  )
}

export function SoiResultPicture({ soi, denials, patterns }) {
  const t = useT()
  const entries = [...denials]
    .filter((e) => e && (e.date || e.what?.trim() || e.who?.trim()))
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
  if (!entries.length && !patterns.length) {
    return <EmptyPicture kind="none" value={t.num(0)} label={t('pic.soi.logHappened')} caveat={t('pic.soi.addDate')} />
  }
  return (
    <>
      {entries.length > 0 && (
        <Timeline
          events={[
            ...entries.map((e) => ({
              date: e.date ? t.date(e.date) : t('pic.notChecked'),
              label: t('pic.soi.timesAway'),
              detail: e.who?.trim() || undefined,
              tone: 'sevRed',
            })),
            ...(soi.deadline
              ? [{ date: t.date(soi.deadline), label: t('pic.soi.complainBy'), today: true }]
              : []),
          ]}
        />
      )}
      {patterns.length > 0 && (
        <IconRow
          className="mt-4"
          items={patterns.filter((id) => SOI_ICONS[id]).map((id) => ({
            icon: SOI_ICONS[id], label: t(`pic.soi.${id}`), detail: sevWord(t, 'red'), state: 'bad', level: 'red',
          }))}
        />
      )}
      {!soi.deadline && <Caveat>{t('pic.soi.addDate')}</Caveat>}
    </>
  )
}

// ----------------------------------------------------------------- lottery
function AmiStaircase({ ceilings, lowestBand, aboveAll }) {
  const t = useT()
  const max = Math.max(...ceilings.map((c) => c.band))
  return (
    <figure className="min-w-0">
      <div
        role="img"
        aria-label={`${t('pic.lottery.bandsFit')}: ${ceilings.filter((c) => c.under).map((c) => `${c.band}%`).join(', ') || t('pic.lottery.aboveBands')}`}
        dir="ltr"
        className="flex items-end gap-1"
      >
        {ceilings.map((c) => (
          <span key={c.band} aria-hidden className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <span
              className={`w-full rounded-t-[10px] ${
                c.band === lowestBand
                  ? 'bg-windowlight ring-2 ring-ink'
                  : c.under ? 'bg-ink' : 'bg-canvas-deep ring-1 ring-ink/10'
              }`}
              style={{ height: `${28 + (c.band / max) * 92}px` }}
            />
            <span className="num text-meta font-bold leading-none">{c.band}%</span>
          </span>
        ))}
      </div>
      <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-body-sm font-semibold">
        <span>{t('pic.lottery.bandsFit')} · <span className="num">{t.num(ceilings.filter((c) => c.under).length)}</span></span>
        {lowestBand != null && <span>{t('pic.lottery.yourBand')} · <span className="num">{t.num(lowestBand)}%</span></span>}
        {aboveAll && <span>{t('pic.lottery.aboveBands')}</span>}
      </figcaption>
    </figure>
  )
}

export function LotteryIntroPicture() {
  const t = useT()
  const bands = [30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 165]
  return (
    <>
      <p className="mb-2 font-bold">{t('pic.lottery.incomeBands')}</p>
      <AmiStaircase
        ceilings={bands.map((band) => ({ band, under: band >= 60 }))}
        lowestBand={60}
        aboveAll={false}
      />
      <Caveat>{t('info.example')}</Caveat>
    </>
  )
}

const UNIT_SIZES = ['studio', 'oneBed', 'twoBed', 'threeBed', 'fourBed']
export function LotteryResultPicture({ result }) {
  const t = useT()
  return (
    <>
      <AmiStaircase ceilings={result.ceilings} lowestBand={result.lowestBand} aboveAll={result.aboveAll} />
      <p className="mt-4 font-bold">{t('pic.lottery.homeSizes')}</p>
      <IconRow
        className="mt-2"
        items={UNIT_SIZES.map((id) => ({
          icon: BedDouble,
          label: t(`lottery.unit.${id}`),
          detail: result.unitSizes.includes(id) ? t('pic.lottery.fits') : t('pic.lottery.notFit'),
          state: result.unitSizes.includes(id) ? 'on' : 'off',
        }))}
      />
      <Caveat>{result.aboveAll ? t('pic.lottery.otherPrograms') : t('pic.lottery.underCeiling')}</Caveat>
    </>
  )
}

// --------------------------------------------------------------- true cost
export function TrueCostIntroPicture() {
  const t = useT()
  const example = [
    { label: t('cost.field.rent'), amount: 2000 },
    { label: t('pic.cost.everythingElse'), amount: 770 },
  ]
  return (
    <>
      <MoneyStack
        totalLabel={t('pic.cost.realMonth')}
        totalDisplay={money(t, 2770)}
        parts={example.map((p, i) => ({
          ...p, display: money(t, p.amount), tone: i === 0 ? 'windowlight' : 'ink',
        }))}
      />
      <Caveat>{t('info.exampleAddRent')}</Caveat>
    </>
  )
}

export function TrueCostRangePicture({ result }) {
  const t = useT()
  if (!result) {
    return <EmptyPicture kind="unknown" label={t('pic.cost.addRent')} caveat={t('pic.cost.rangeNotExact')} />
  }
  return (
    <>
      <RangeBar
        low={result.totalLow}
        high={result.totalHigh}
        lowLabel={money(t, result.totalLow)}
        highLabel={money(t, result.totalHigh)}
      />
      <Caveat>{`${t('pic.cost.realMonth')} · ${t('pic.cost.rangeNotExact')}`}</Caveat>
    </>
  )
}

// -------------------------------------------------------------------- scam
export function ScamIntroPicture() {
  const t = useT()
  return (
    <IconRow
      items={[
        { icon: FileText, label: t('pic.scam.words'), state: 'on' },
        { icon: ReceiptText, label: t('pic.scam.fees'), state: 'on' },
        { icon: HandCoins, label: t('pic.scam.price'), state: 'on' },
      ]}
    />
  )
}

export function ScamCheckedPicture({ checked, anyChecked, patterns }) {
  const t = useT()
  if (!anyChecked) {
    return <EmptyPicture kind="unknown" label={t('pic.scam.addSomething')} caveat={t('pic.scam.cleanNotProof')} />
  }
  const item = (icon, label, done) => ({
    icon, label,
    detail: done ? t('pic.checked') : t('pic.notChecked'),
    state: done ? 'on' : 'unknown',
  })
  return (
    <>
      <IconRow
        className="mt-4"
        items={[
          item(FileText, t('pic.scam.words'), checked.text),
          item(ReceiptText, t('pic.scam.fees'), checked.fees),
          item(HandCoins, t('pic.scam.price'), checked.price),
        ]}
      />
      <Caveat>{patterns === 0 ? `${t('pic.scam.noPatterns')} ${t('pic.scam.cleanNotProof')}` : t('pic.scam.cleanNotProof')}</Caveat>
    </>
  )
}
