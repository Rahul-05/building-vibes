import { ArrowRight, Check } from 'lucide-react'
import { LANGUAGE_COUNT, PUBLIC_SOURCES, TOOLS } from './capabilities.js'
import IconTile from './IconTile.jsx'
import { TOOL_ICONS } from './toolIcons.js'
import { useT } from '../i18n/index.jsx'

// Capability atlas: everything shipped, grouped by renter journey, never
// gating. Each tool is an icon tile — 48px warm-sand tile, 24px meaningful
// icon (toolIcons registry), title, ≤8-word body — in a 2-column grid at
// 360px so the eye picks a neighbourhood first, then a tile. No building
// illustration in tiles (casual audit §2.1: it buried the icons). Crisis &
// help stays 1-column with larger calm rows: fewer, bigger choices, no
// severity hues, no yellow in any tile. Building-dependent tiles arm the search
// above and open that section of the record; the armed tile shows a
// selected state (ink border + check + words). Roadmap items are plain
// text, visibly not tappable, and never counted. Eligibility triage lives
// in the short bodies as numbers (62+, 14 days, 0%/8.38%); full detail is
// in each checker, not deleted from the product.
export default function Atlas({ pending, compareCount = 0, onRecord, onListing, onCompare, onQuestions, onAsk, onMap, onFeeCheck, onFreeze, onRenewal, onDeposit, onCoach, onProtected, onLease, onEviction, onHistory, onBenefits, onBuyout, onTour, onDiary, onHp, onSuccession, onSoi, onLottery, onTrueCost, onSunlight, onEssentials, onScam, onNegotiate }) {
  const t = useT()
  const groups = [
    {
      id: 'checkHome',
      label: t('atlas.group.checkHome'),
      rows: [
        { id: 'record', arm: 'record', icon: TOOL_ICONS.record, title: t('atlas.record.title'), body: t('atlas.record.body'), onClick: onRecord },
        { id: 'map', arm: 'map', icon: TOOL_ICONS.map, title: t('atlas.map.title'), body: t('atlas.map.body'), onClick: onMap },
        { id: 'listing', arm: 'check', icon: TOOL_ICONS.listing, title: t('atlas.listing.title'), body: t('atlas.listing.body'), onClick: onListing },
        { id: 'compare', arm: 'compare', icon: TOOL_ICONS.compare, title: t('atlas.compare.title'), body: t('atlas.compare.body'), onClick: onCompare },
        { id: 'questions', arm: 'questions', icon: TOOL_ICONS.questions, title: t('atlas.questions.title'), body: t('atlas.questions.body'), onClick: onQuestions },
        { id: 'scam', icon: TOOL_ICONS.scam, title: t('scam.entry.title'), body: t('scam.entry.body'), onClick: onScam },
        { id: 'tour', icon: TOOL_ICONS.tour, title: t('tour.entry.title'), body: t('tour.entry.body'), onClick: onTour },
        { id: 'sunlight', arm: 'sunlight', icon: TOOL_ICONS.sunlight, title: t('sun.entry.title'), body: t('sun.entry.body'), onClick: onSunlight },
        { id: 'essentials', arm: 'essentials', icon: TOOL_ICONS.essentials, title: t('ess.entry.title'), body: t('ess.entry.body'), onClick: onEssentials },
      ],
    },
    {
      id: 'moneyPapers',
      label: t('atlas.group.moneyPapers'),
      rows: [
        { id: 'fare', icon: TOOL_ICONS.fare, title: t('fare.entry.title'), body: t('fare.entry.body'), onClick: onFeeCheck },
        { id: 'lease', icon: TOOL_ICONS.lease, title: t('lease.entry.title'), body: t('lease.entry.body'), onClick: onLease },
        { id: 'soi', icon: TOOL_ICONS.soi, title: t('soi.entry.title'), body: t('soi.entry.body'), onClick: onSoi },
        { id: 'lottery', icon: TOOL_ICONS.lottery, title: t('lottery.entry.title'), body: t('lottery.entry.body'), onClick: onLottery },
        { id: 'truecost', icon: TOOL_ICONS.truecost, title: t('cost.entry.title'), body: t('cost.entry.body'), onClick: onTrueCost },
      ],
    },
    {
      id: 'living',
      label: t('atlas.group.living'),
      rows: [
        { id: 'coach', icon: TOOL_ICONS.coach, title: t('coach.entry.title'), body: t('coach.entry.body'), onClick: onCoach },
        { id: 'protected', icon: TOOL_ICONS.protected, title: t('protected.entry.title'), body: t('protected.entry.body'), onClick: onProtected },
        { id: 'history', icon: TOOL_ICONS.history, title: t('history.entry.title'), body: t('history.entry.body'), onClick: onHistory },
        { id: 'freeze', icon: TOOL_ICONS.freeze, title: t('freeze.entry.title'), body: t('freeze.entry.body'), onClick: onFreeze },
        { id: 'ask', arm: 'ask', icon: TOOL_ICONS.ask, title: t('atlas.ask.title'), body: t('atlas.ask.body'), onClick: onAsk },
      ],
    },
    {
      id: 'crisis',
      label: t('atlas.group.crisis'),
      crisis: true,
      rows: [
        { id: 'eviction', icon: TOOL_ICONS.eviction, title: t('eviction.entry.title'), body: t('eviction.entry.body'), onClick: onEviction },
        { id: 'benefits', icon: TOOL_ICONS.benefits, title: t('benefits.entry.title'), body: t('benefits.entry.body'), onClick: onBenefits },
        { id: 'diary', icon: TOOL_ICONS.diary, title: t('diary.entry.title'), body: t('diary.entry.body'), onClick: onDiary },
        { id: 'hp', icon: TOOL_ICONS.hp, title: t('hp.entry.title'), body: t('hp.entry.body'), onClick: onHp },
      ],
    },
    {
      id: 'renewalMoving',
      label: t('atlas.group.renewalMoving'),
      rows: [
        { id: 'renewal', icon: TOOL_ICONS.renewal, title: t('renewal.entry.title'), body: t('renewal.entry.body'), onClick: onRenewal },
        { id: 'deposit', icon: TOOL_ICONS.deposit, title: t('deposit.entry.title'), body: t('deposit.entry.body'), onClick: onDeposit },
        { id: 'buyout', icon: TOOL_ICONS.buyout, title: t('buyout.entry.title'), body: t('buyout.entry.body'), onClick: onBuyout },
        { id: 'succession', icon: TOOL_ICONS.succession, title: t('succ.entry.title'), body: t('succ.entry.body'), onClick: onSuccession },
        { id: 'negotiate', arm: 'negotiate', icon: TOOL_ICONS.negotiate, title: t('negotiate.entry.title'), body: t('negotiate.entry.body'), onClick: onNegotiate },
      ],
    },
  ]
  const roadmap = []

  const stats = [
    { value: PUBLIC_SOURCES, label: t('atlas.stat.sources') },
    { value: TOOLS, label: t('atlas.stat.tools') },
    { value: LANGUAGE_COUNT, label: t('atlas.stat.languages') },
  ]

  return (
    <section id="atlas" aria-labelledby="atlas-heading" className="mt-12">
      {/* One dominant per section: the title. Counts are secondary
          numbers, labels/caveat tertiary — they support, not shout. */}
      <h2 id="atlas-heading" className="tier-section">{t('atlas.title')}</h2>
      <div className="mt-4 grid max-w-md grid-cols-3 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="min-w-0">
            <span className="num block font-display text-h2 font-extrabold leading-none">{t.num(s.value)}</span>
            <span className="tier-tertiary-sm mt-1 block">{s.label}</span>
          </div>
        ))}
      </div>
      <p className="tier-tertiary-sm mt-2">{t('atlas.countsNote')}</p>

      {groups.map((group) => (
        <div key={group.id} className="mt-8 pt-2">
          {/* Group header is the dominant of its neighbourhood: h2
              sentence case, count demoted to a tertiary aside. */}
          <h3 className="tier-group flex flex-wrap items-baseline gap-x-2">
            {group.label}
            <span className="tier-tertiary-sm">
              <span className="num font-semibold">{t.num(group.rows.length)}</span> {t('atlas.stat.tools')}
            </span>
          </h3>
          <ul className={group.crisis ? 'mt-4 grid gap-3' : 'mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4'}>
            {group.rows.map((row) => {
              const selected = row.arm != null && pending === row.arm && !(row.id === 'compare' && compareCount > 0)
              if (group.crisis) {
                // Crisis is distinct by calm, not alarm: canvas fill,
                // soft start rule, bigger title, 52px icon tile, more
                // padding — fewer, larger, quieter choices. No severity
                // hue, no yellow.
                return (
                  <li key={row.id} className="h-full">
                    <button
                      type="button"
                      onClick={row.onClick}
                      aria-pressed={row.arm != null ? selected : undefined}
                      className={`surface-flat press flex h-full min-h-24 w-full items-center gap-4 border-s-[3px] border-s-ink/35 bg-canvas p-5 text-start hover:border-ink/30 ${selected ? 'selected-choice' : ''}`}
                    >
                      <IconTile icon={row.icon} size="crisis" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-h3 font-bold leading-tight">{row.title}</span>
                        <span className="tier-tertiary mt-1 block">{row.body}</span>
                        {selected && (
                          <span className="mt-2 flex items-center gap-1 text-body-sm font-bold">
                            <Check aria-hidden size={16} strokeWidth={2} /> {t('atlas.selected')}
                          </span>
                        )}
                      </span>
                      <ArrowRight aria-hidden size={20} strokeWidth={2} className="shrink-0 rtl:-scale-x-100" />
                    </button>
                  </li>
                )
              }
              // One featured tile (the building record — the primary
              // journey) spans the row on phones with a horizontal
              // layout; every other tile is the calm standard. Icon tile
              // top-start, title Inter 700, body tertiary. Tile height
              // dropped ~40px when the building left — that air is the
              // casualness; do not backfill with more text.
              const featured = row.id === 'record'
              return (
                <li key={row.id} className={`h-full ${featured ? 'col-span-2 sm:col-span-1' : ''}`}>
                  <button
                    type="button"
                    onClick={row.onClick}
                    aria-pressed={row.arm != null ? selected : undefined}
                    className={`surface-flat press flex h-full w-full p-4 text-start shadow-soft hover:border-ink/30 ${featured ? 'items-center gap-4 sm:flex-col sm:items-start' : 'flex-col items-start'} ${selected ? 'selected-choice' : ''}`}
                  >
                    <IconTile icon={row.icon} size={featured ? 'featured' : 'standard'} />
                    <span className="min-w-0">
                      <span className={`block ${featured ? 'text-h3 font-bold leading-tight sm:mt-3' : 'tier-tile mt-3'}`}>{row.title}</span>
                      <span className="tier-tertiary mt-1 block">{row.body}</span>
                      {selected && (
                        <span className="mt-2 flex items-center gap-1 text-body-sm font-bold">
                          <Check aria-hidden size={16} strokeWidth={2} /> {t('atlas.selected')}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      ))}

      {roadmap.length > 0 && (
      <div className="mt-8 pt-2">
        <h3 className="tier-group">
          {t('atlas.group.roadmap')}
        </h3>
        {/* Plain text list: no pill, no border, nothing that looks tappable. */}
        <ul className="mt-2 grid gap-x-6 gap-y-1 text-body-sm text-ink/70 sm:grid-cols-2" aria-label={t('atlas.group.roadmap')}>
          {roadmap.map((id) => (
            <li key={id} className="flex items-baseline gap-2">
              <span aria-hidden className="text-ink/40">·</span>
              <span>{t(`atlas.road.${id}`)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-meta text-ink/70">{t('atlas.roadmapNote')}</p>
      </div>
      )}
    </section>
  )
}
