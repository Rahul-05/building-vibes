import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ChevronDown, GitCompareArrows, Minus, X } from 'lucide-react'
import AddressSearch from './AddressSearch.jsx'
import Disclaimer from './Disclaimer.jsx'
import BuildingScene from './BuildingScene.jsx'
import { FlagDot, SeverityStack } from './FlagSummary.jsx'
import { BarCompare, StackBar } from './VisualKit.jsx'
import { TREND_ICONS } from './Context.jsx'
import { moodLabel, scoreRecord } from '../lib/scoring.js'
import { computeInsights, ratePhrase } from '../lib/insights.js'
import { useT } from '../i18n/index.jsx'
import { prefersReducedMotion } from '../lib/motion.js'

// Phase 4 compare mode. The tray lives in App state only (no storage). The comparison is a
// plain side by side table: no winner, no ranking, the visitor reads the numbers.

export { MAX_PINNED } from './capabilities.js'
import { MAX_PINNED } from './capabilities.js'

// Phones: when the keyboard opens, a bottom fixed bar would sit behind it, so the tray rides on
// the visual viewport instead. Pinch zoom also shrinks the visual viewport; ignore it then.
function useVisualViewport() {
  const [vp, setVp] = useState({ inset: 0, height: 0 })
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const update = () => {
      const zoomed = Math.abs(vv.scale - 1) > 0.01
      setVp({ inset: zoomed ? 0 : Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)), height: zoomed ? 0 : vv.height })
    }
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
    }
  }, [])
  return vp
}

// Search to add a building without leaving the tray or the comparison. Remounted (key) after
// each add so the box clears; a failed add keeps the typed text.
function CompareAdd({ count, adding, onAdd, dropUp, listMaxHeight }) {
  const t = useT()
  if (count >= MAX_PINNED) return <p className="text-body-sm font-semibold text-ink/70">{t('compare.trayFull', { max: MAX_PINNED })}</p>
  const loading = adding?.status === 'loading'
  return (
    <div className="min-w-0">
      <AddressSearch
        key={count}
        onSearch={onAdd}
        compact
        dropUp={dropUp}
        listMaxHeight={listMaxHeight}
        disabled={loading}
        placeholder={count === 1 ? t('compare.addSecond') : t('compare.addAnother')}
        submitLabel={t('compare.add')}
      />
      <p aria-live="polite" className={`px-2 text-body-sm font-semibold empty:hidden ${adding?.status === 'error' ? 'mt-2 text-ink' : 'mt-2 text-ink/70'}`}>
        {loading && t('compare.lookingUp', { label: adding.label })}
        {adding?.status === 'error' && adding.message}
      </p>
    </div>
  )
}

export function CompareTray({ tray, adding, onAdd, onRemove, onClear, onView }) {
  const t = useT()
  const ref = useRef(null)
  const [height, setHeight] = useState(0)
  const vp = useVisualViewport()

  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [tray.length > 0])

  // Publish the room the tray takes so the page padding and the floating Ask button clear it.
  useEffect(() => {
    if (!tray.length) return
    const root = document.documentElement
    root.style.setProperty('--tray-space', `${height + vp.inset}px`)
    return () => root.style.removeProperty('--tray-space')
  }, [tray.length, height, vp.inset])

  if (!tray.length) return null
  // Suggestions open upward from the top of the tray; cap them to the visible room above it.
  const listMaxHeight = vp.height ? `min(20rem, ${Math.max(120, vp.height - height - 12)}px)` : undefined

  return (
    <aside
      ref={ref}
      aria-label={t('compare.trayLabel')}
      style={{
        ...(vp.inset ? { bottom: vp.inset } : null),
        // Physical safe-area padding (notch side is physical, also in RTL).
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left, 0px))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right, 0px))',
      }}
      className="fixed inset-x-0 bottom-0 z-[60] pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-5"
    >
      <div className="surface-card mx-auto flex max-h-[38dvh] max-w-3xl flex-col gap-2 overflow-y-auto bg-paper p-2.5 sm:p-3">
        <CompareAdd count={tray.length} adding={adding} onAdd={onAdd} dropUp listMaxHeight={listMaxHeight} />
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <ul className="flex min-w-0 flex-1 flex-wrap gap-2">
            {tray.map(({ bbl, record }) => (
              <li key={bbl} className="flex min-h-11 min-w-0 max-w-full items-center gap-1 rounded-2xl border-2 border-ink bg-paper ps-3 pe-0.5 text-body-sm font-bold">
                <span className="wrap-anywhere">{record.place.name}</span>
                <button type="button" onClick={() => onRemove(bbl)} aria-label={t('compare.remove', { name: record.place.name })} className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-ink/10">
                  <X aria-hidden size={14} strokeWidth={3} />
                </button>
              </li>
            ))}
          </ul>
          {/* Wrap safety (visual audit §2): no shrink-0/nowrap here — long
              translations (e.g. Russian "Посмотреть сравнение") wrap the
              actions taller instead of spilling off a 360px tray. Zero
              truncated text. */}
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
            <button type="button" onClick={onClear} className="min-h-11 min-w-0 px-2 text-body-sm font-bold underline decoration-2 underline-offset-4">
              <span className="leading-tight wrap-anywhere">{t('compare.clear')}</span>
            </button>
            <button
              type="button"
              onClick={onView}
              className="btn-primary press min-h-11 min-w-0 flex-1 justify-center sm:flex-none"
            >
              <GitCompareArrows aria-hidden size={18} strokeWidth={2.5} className="shrink-0" />
              <span className="min-w-0 text-center leading-tight wrap-anywhere">{t('compare.view')}</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  )
}

// ---------------------------------------------------------------- comparison rows

const money = (n, t) => `$${t.num(Math.round(n))}`
const year = (iso) => (iso ? iso.slice(0, 4) : '')

// Each row: compare.row.<key> label, cell(entry, t). Owner names and dates' city text stay as is.
const ROWS = [
  {
    key: 'flags',
    primary: true,
    cell: ({ scored }) => <SeverityStack counts={scored.counts} />,
  },
  { key: 'facts', cell: ({ insights }, t) => insights.factsLine || t('compare.notInPluto') },
  {
    key: 'open',
    primary: true,
    cell: ({ record, insights }, t, entries) => {
      const v = record.violations
      if (!v || v.error) return t('compare.na')
      const max = Math.max(1, ...entries.map((e) => e.record.violations?.openTotal || 0))
      const rate = insights.units && v.openTotal ? ratePhrase(v.openTotal, insights.units, t) : ''
      const text = t('compare.openCell', { open: v.openTotal, c: v.openByClass.C })
      return (
        <>
          <BarCompare rows={[{ label: text, value: v.openTotal, display: t.num(v.openTotal), max }]} max={max} />
          {rate && <span className="mt-1 block text-meta text-ink/70">{rate}</span>}
        </>
      )
    },
  },
  {
    key: 'perApt',
    primary: true,
    cell: ({ record, insights }, t) => {
      const v = record.violations
      if (!v || v.error) return t('compare.na')
      return insights.units ? (
        <span className="num font-display text-h2 font-extrabold">{t.num(Math.round((v.openTotal / insights.units) * 100) / 100)}</span>
      ) : (
        t('compare.noUnitCount')
      )
    },
  },
  { key: 'compares', cell: ({ insights }) => insights.benchmark.unavailable || insights.benchmark.lines.all },
  {
    key: 'trend',
    cell: ({ insights }, t) => {
      const tr = insights.trend
      if (tr.unavailable) return t('compare.na')
      const Icon = TREND_ICONS[tr.direction] || Minus
      return (
        <span>
          <span className="flex items-start gap-1 font-bold">
            <Icon aria-hidden size={16} strokeWidth={2.75} className="mt-0.5 shrink-0" /> <span className="min-w-0">{tr.headline}</span>
          </span>
          <span className="block text-meta text-ink/70">{t('compare.trendCell', { count: t.count('report', tr.lastTotal), prior: tr.priorTotal })}</span>
        </span>
      )
    },
  },
  {
    key: 'fix',
    primary: true,
    cell: ({ insights }, t) => {
      const f = insights.fixRate
      if (f.unavailable) return t('compare.na')
      if (!f.issued) return t('compare.fixNone')
      return (
        <>
          <span className="num font-display text-h2 font-extrabold">
            {t.pct(Math.round(f.closedShare * 100) / 100)}
          </span>
          <StackBar
            className="mt-2"
            segments={[
              { value: f.closed, label: t('fix.closedLabel'), display: t.num(f.closed), tone: 'ink', pattern: 'solid' },
              { value: f.issued - f.closed, label: t('fix.openLabel'), display: t.num(f.issued - f.closed), tone: 'sevAmber', pattern: 'hatch' },
            ]}
          />
          <span className="mt-1 block text-meta text-ink/70">
            {[
              f.medianDays !== null && t('compare.fixTypical', { count: t.count('day', f.medianDays) }),
              f.openOverYear > 0 && t('compare.fixOld', { n: f.openOverYear }),
            ].filter(Boolean).join(' · ')}
          </span>
        </>
      )
    },
  },
  {
    key: 'lists',
    cell: ({ record }, t) => {
      const { aep, vacateOrders: vac } = record
      const parts = []
      if (aep?.error) parts.push(t('compare.aepFailed'))
      else if (aep?.active) parts.push(t('compare.aepNow'))
      else if (aep?.listings?.length) parts.push(t('compare.aepWas', { year: year(aep.listings[0].startDate) }))
      if (vac?.error) parts.push(t('compare.vacateFailed'))
      else if (vac?.inEffect) parts.push(t('compare.vacateNotLifted', { count: t.count('vacateOrder', vac.inEffect) }))
      else if (vac?.orders?.length) parts.push(t('compare.vacatePast', { count: t.count('pastVacateOrder', vac.orders.length) }))
      return parts.join(' · ') || t('compare.listsNone')
    },
  },
  {
    key: 'court',
    cell: ({ record }, t) => {
      const l = record.litigations
      if (!l || l.error) return t('compare.na')
      return [
        t('compare.courtCell', { count: t.count('case', l.recentTotal) }),
        l.open > 0 && t('compare.pending', { n: l.open }),
        l.recentHarassmentFindings > 0 && t.count('harassmentFinding', l.recentHarassmentFindings),
      ].filter(Boolean).join(' · ')
    },
  },
  {
    key: 'bedbugs',
    primary: true,
    cell: ({ record }, t) => {
      const b = record.bedbugs
      if (!b || b.error) return t('compare.na')
      if (!b.latest) return t('compare.bedbugsNone')
      const text = t('compare.bedbugsCell', { infested: b.latest.infested, count: t.count('apartment', b.latest.units), year: year(b.latest.periodEnd) })
      if (!b.latest.units) return text
      return (
        <>
          <StackBar
            segments={[
              { value: b.latest.infested, label: text, display: t.num(b.latest.infested), tone: 'sevAmber', pattern: 'hatch' },
              { value: Math.max(0, b.latest.units - b.latest.infested), label: t.count('apartment', b.latest.units), display: t.num(b.latest.units), tone: 'ink35', pattern: 'dots' },
            ]}
          />
        </>
      )
    },
  },
  {
    key: 'owner',
    cell: ({ record }, t) => {
      const o = record.ownership
      if (o?.error) return t('compare.na')
      return o?.owners?.length ? o.owners.join(', ') : t('compare.ownerNone')
    },
  },
  {
    key: 'sale',
    cell: ({ record }, t) => {
      const s = record.lastSale
      if (s?.error) return t('compare.na')
      if (!s?.lastDeed) return t('compare.saleNone')
      const d = s.lastPricedSale && !(s.lastDeed.amount > 0) ? s.lastPricedSale : s.lastDeed
      return `${t.date(d.date)} · ${d.amount > 0 ? money(d.amount, t) : t('compare.noPrice')}`
    },
  },
]

function Head({ entry, onRemove }) {
  const t = useT()
  const { record, scored } = entry
  return (
    <div className="flex items-start gap-2">
      <BuildingScene
        variant="auto"
        floors={record.building?.numFloors}
        units={record.building?.unitsRes}
        buildingClass={record.building?.buildingClass}
        seed={record.place.bin || record.place.bbl}
        lit={1}
        className="hidden w-14 shrink-0 sm:block"
      />
      <div className="min-w-0 flex-1 text-start">
        <p className="font-display text-h3 font-extrabold leading-tight wrap-anywhere">{record.place.name}</p>
        <p className="text-meta font-bold uppercase tracking-widest text-ink/70">{record.place.borough}</p>
        <p className="text-body-sm font-semibold">{moodLabel(scored.mood, t)}</p>
      </div>
      <button type="button" onClick={() => onRemove(record.place.bbl)} aria-label={t('compare.remove', { name: record.place.name })} className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-ink bg-paper hover:bg-ink/10">
        <X aria-hidden size={16} strokeWidth={3} />
      </button>
    </div>
  )
}

export function CompareView({ tray, adding, onAdd, onRemove, onBack }) {
  const t = useT()
  const [moreFacts, setMoreFacts] = useState(false)
  const addRef = useRef(null)
  const entries = useMemo(
    () => tray.map(({ record }) => ({ record, scored: scoreRecord(record, t), insights: computeInsights(record, t) })),
    [tray, t],
  )
  const focusAdd = () => {
    addRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' })
    addRef.current?.querySelector('input')?.focus()
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 pb-16 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-h1 font-extrabold">
          <GitCompareArrows aria-hidden size={30} strokeWidth={2.75} className="shrink-0" /> {t('compare.heading')}
        </h1>
        <button type="button" onClick={onBack} className="btn-secondary press min-h-11 px-3 py-1.5 text-body-sm">
          <ArrowLeft aria-hidden size={16} className="shrink-0 rtl:-scale-x-100" /> {t('compare.back')}
        </button>
      </div>
      <p className="text-ink/80">{t('compare.intro')}</p>
      {/* Positioned + z-50 so the suggestions list stacks over the table below. */}
      <div ref={addRef} className="relative z-50 max-w-xl">
        <CompareAdd count={tray.length} adding={adding} onAdd={onAdd} />
      </div>

      {entries.length === 0 ? (
        <section className="surface-card bg-paper p-5 text-center sm:p-6">
          <GitCompareArrows aria-hidden size={36} strokeWidth={2.25} className="mx-auto" />
          <h2 className="mt-3 text-h2 font-extrabold">{t('compare.emptyTitle')}</h2>
          <p className="mx-auto mt-2 max-w-md text-ink/80">{t('compare.empty')}</p>
          <button type="button" onClick={focusAdd} className="btn-primary press mt-4">
            {t('compare.emptyAction')}
          </button>
        </section>
      ) : (
        <>
          {entries.length >= 3 && (
            <p className="text-meta font-bold uppercase tracking-widest text-ink/70 sm:hidden">{t('compare.scrollHint')}</p>
          )}
          {/* Row-wise A|B (and C) at every width: one table, sticky row labels
              and building header, horizontal scroll only when a third building
              cannot fit. At 360px two buildings fit without scrolling
              (88px labels + 120px each inside 328px of content). */}
          <div className="compare-scroll surface-flat max-h-[75dvh] overflow-auto">
            <table
              className="w-full table-fixed border-collapse text-body-sm"
              style={{ minWidth: `${88 + entries.length * 120}px` }}
            >
              <caption className="sr-only">{t('compare.caption')}</caption>
              <colgroup>
                <col className="w-[5.5rem] sm:w-40" />
                {entries.map((e) => (
                  <col key={e.record.place.bbl} />
                ))}
              </colgroup>
              <thead>
                <tr>
                  <th
                    scope="col"
                    className="sticky start-0 top-0 z-30 border-e border-ink/15 bg-canvas p-3 text-start align-bottom text-meta uppercase tracking-widest text-ink/70 sm:p-4"
                  >
                    {t('compare.building')}
                  </th>
                  {entries.map((e) => (
                    <th key={e.record.place.bbl} scope="col" className="sticky top-0 z-20 bg-paper p-3 align-top font-normal sm:p-4">
                      <Head entry={e} onRemove={onRemove} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROWS.map((row) => (
                  <tr key={row.key} hidden={!row.primary && !moreFacts} className={`${row.primary ? '' : 'sliced'} border-t border-dashed border-ink/15`}>
                    <th
                      scope="row"
                      className="sticky start-0 z-10 border-e border-ink/15 bg-canvas p-3 text-start align-top text-meta font-bold uppercase tracking-widest text-ink/80 sm:p-4 sm:text-body-sm sm:normal-case sm:tracking-normal"
                    >
                      {t(`compare.row.${row.key}`)}
                    </th>
                    {entries.map((e) => (
                      <td key={e.record.place.bbl} className="bg-paper p-3 align-top wrap-anywhere sm:p-4">
                        {row.cell(e, t, entries)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            type="button"
            aria-expanded={moreFacts}
            onClick={() => setMoreFacts((v) => !v)}
            className="inline-flex min-h-11 items-center gap-1 text-body-sm font-bold underline decoration-2 underline-offset-4"
          >
            {moreFacts ? t('compare.fewerFacts') : t('compare.moreFacts')}
            <ChevronDown aria-hidden size={16} strokeWidth={2.75} className={`shrink-0 transition-transform ${moreFacts ? 'rotate-180' : ''}`} />
          </button>
          {entries.length === 1 && (
            <section className="surface-flat flex flex-wrap items-center gap-3 bg-paper p-4">
              <p className="min-w-0 flex-1 font-semibold">{t('compare.onlyOne')}</p>
              <button type="button" onClick={focusAdd} className="btn-primary press">
                {t('compare.emptyAction')}
              </button>
            </section>
          )}
        </>
      )}

      <div className="text-center">
        <Disclaimer />
        <p className="mt-3 text-body-sm text-ink/70">{t('compare.footnote')}</p>
      </div>
    </div>
  )
}
