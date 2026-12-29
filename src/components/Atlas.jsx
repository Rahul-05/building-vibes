import {
  ArrowRight, Box, CalendarClock, Check, ClipboardCheck, ClipboardList,
  Calculator, FileSearch, Footprints, FileWarning, Hammer, HandCoins, HandHeart,
  Handshake, History, KeyRound, MessageCircleQuestion, MessagesSquare, NotebookPen,
  PiggyBank, ReceiptText, Search, ShieldCheck, Snowflake, Star, Sun, Ticket,
  Users, Wrench, GitCompareArrows,
} from 'lucide-react'
import { LANGUAGE_COUNT, PUBLIC_SOURCES, TOOLS } from './capabilities.js'
import { ToolScene } from './SceneTile.jsx'
import { useT } from '../i18n/index.jsx'

// Capability atlas: everything shipped, grouped by renter journey, never
// gating (visual chunk 3). Each tool is a scene tile — one building + one
// prop, title, ≤8-word body — in a 2-column grid at 360px so the eye picks
// a neighbourhood first, then a tile. Crisis & help stays 1-column with
// larger calm rows: fewer, bigger choices, no scene clutter, no severity
// hues, no yellow in any tile. Building-dependent tiles arm the search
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
        { id: 'record', arm: 'record', icon: Search, variant: 'brownstone', title: t('atlas.record.title'), body: t('atlas.record.body'), onClick: onRecord },
        { id: 'map', arm: 'map', icon: Box, variant: 'tower', title: t('atlas.map.title'), body: t('atlas.map.body'), onClick: onMap },
        { id: 'listing', arm: 'check', icon: ClipboardList, variant: 'walkup', title: t('atlas.listing.title'), body: t('atlas.listing.body'), onClick: onListing },
        { id: 'compare', arm: 'compare', icon: GitCompareArrows, variant: 'brownstone', title: t('atlas.compare.title'), body: t('atlas.compare.body'), onClick: onCompare },
        { id: 'questions', arm: 'questions', icon: MessageCircleQuestion, variant: 'brownstone', title: t('atlas.questions.title'), body: t('atlas.questions.body'), onClick: onQuestions },
        { id: 'scam', icon: KeyRound, variant: 'brownstone', title: t('scam.entry.title'), body: t('scam.entry.body'), onClick: onScam },
        { id: 'tour', icon: ClipboardCheck, variant: 'walkup', title: t('tour.entry.title'), body: t('tour.entry.body'), onClick: onTour },
        { id: 'sunlight', arm: 'sunlight', icon: Sun, variant: 'brownstone', title: t('sun.entry.title'), body: t('sun.entry.body'), onClick: onSunlight },
        { id: 'essentials', arm: 'essentials', icon: Footprints, variant: 'walkup', title: t('ess.entry.title'), body: t('ess.entry.body'), onClick: onEssentials },
      ],
    },
    {
      id: 'moneyPapers',
      label: t('atlas.group.moneyPapers'),
      rows: [
        { id: 'fare', icon: ReceiptText, variant: 'walkup', title: t('fare.entry.title'), body: t('fare.entry.body'), onClick: onFeeCheck },
        { id: 'lease', icon: FileSearch, variant: 'brownstone', title: t('lease.entry.title'), body: t('lease.entry.body'), onClick: onLease },
        { id: 'soi', icon: Ticket, variant: 'tower', title: t('soi.entry.title'), body: t('soi.entry.body'), onClick: onSoi },
        { id: 'lottery', icon: Star, variant: 'brownstone', title: t('lottery.entry.title'), body: t('lottery.entry.body'), onClick: onLottery },
        { id: 'truecost', icon: Calculator, variant: 'tower', title: t('cost.entry.title'), body: t('cost.entry.body'), onClick: onTrueCost },
      ],
    },
    {
      id: 'living',
      label: t('atlas.group.living'),
      rows: [
        { id: 'coach', icon: Wrench, variant: 'walkup', title: t('coach.entry.title'), body: t('coach.entry.body'), onClick: onCoach },
        { id: 'protected', icon: ShieldCheck, variant: 'brownstone', title: t('protected.entry.title'), body: t('protected.entry.body'), onClick: onProtected },
        { id: 'history', icon: History, variant: 'walkup', title: t('history.entry.title'), body: t('history.entry.body'), onClick: onHistory },
        { id: 'freeze', icon: Snowflake, variant: 'brownstone', title: t('freeze.entry.title'), body: t('freeze.entry.body'), onClick: onFreeze },
        { id: 'ask', arm: 'ask', icon: MessagesSquare, variant: 'tower', title: t('atlas.ask.title'), body: t('atlas.ask.body'), onClick: onAsk },
      ],
    },
    {
      id: 'crisis',
      label: t('atlas.group.crisis'),
      crisis: true,
      rows: [
        { id: 'eviction', icon: FileWarning, variant: 'brownstone', title: t('eviction.entry.title'), body: t('eviction.entry.body'), onClick: onEviction },
        { id: 'benefits', icon: HandHeart, variant: 'walkup', title: t('benefits.entry.title'), body: t('benefits.entry.body'), onClick: onBenefits },
        { id: 'diary', icon: NotebookPen, variant: 'brownstone', title: t('diary.entry.title'), body: t('diary.entry.body'), onClick: onDiary },
        { id: 'hp', icon: Hammer, variant: 'walkup', title: t('hp.entry.title'), body: t('hp.entry.body'), onClick: onHp },
      ],
    },
    {
      id: 'renewalMoving',
      label: t('atlas.group.renewalMoving'),
      rows: [
        { id: 'renewal', icon: CalendarClock, variant: 'tower', title: t('renewal.entry.title'), body: t('renewal.entry.body'), onClick: onRenewal },
        { id: 'deposit', icon: PiggyBank, variant: 'brownstone', title: t('deposit.entry.title'), body: t('deposit.entry.body'), onClick: onDeposit },
        { id: 'buyout', icon: HandCoins, variant: 'walkup', title: t('buyout.entry.title'), body: t('buyout.entry.body'), onClick: onBuyout },
        { id: 'succession', icon: Users, variant: 'house', title: t('succ.entry.title'), body: t('succ.entry.body'), onClick: onSuccession },
        { id: 'negotiate', arm: 'negotiate', icon: Handshake, variant: 'walkup', title: t('negotiate.entry.title'), body: t('negotiate.entry.body'), onClick: onNegotiate },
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
    <section id="atlas" aria-labelledby="atlas-heading" className="mt-10">
      <h2 id="atlas-heading" className="text-h2 font-extrabold">{t('atlas.title')}</h2>
      {/* Honest counts as three glanceable numbers, caveat one short line. */}
      <div className="mt-3 grid max-w-md grid-cols-3 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="min-w-0">
            <span className="num block font-display text-h1 font-extrabold leading-none">{t.num(s.value)}</span>
            <span className="mt-1 block text-body-sm font-semibold leading-snug text-ink/70">{s.label}</span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-body-sm font-semibold text-ink/70">{t('atlas.countsNote')}</p>

      {groups.map((group) => (
        <div key={group.id} className="mt-8">
          <h3 className="flex flex-wrap items-baseline gap-x-2 ps-1 text-meta font-extrabold uppercase tracking-widestst text-ink/70">
            {group.label}
            <span className="num font-display text-h3 normal-case tracking-normal text-ink">{t.num(group.rows.length)}</span>
          </h3>
          <ul className={group.crisis ? 'mt-3 grid gap-3' : 'mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4'}>
            {group.rows.map((row, i) => {
              const selected = row.arm != null && pending === row.arm && !(row.id === 'compare' && compareCount > 0)
              const tone = i % 2 === 0 ? 'paper' : 'canvas'
              if (group.crisis) {
                return (
                  <li key={row.id} className="h-full">
                    <button
                      type="button"
                      onClick={row.onClick}
                      aria-pressed={row.arm != null ? selected : undefined}
                      className={`surface-flat press flex h-full min-h-[88px] w-full items-center gap-4 p-4 text-start hover:border-ink/50 ${selected ? 'selected-choice' : ''}`}
                    >
                      <ToolScene icon={row.icon} variant={row.variant} tone={tone} seed={row.id} className="w-20 sm:w-24" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-display text-h3 font-extrabold leading-tight">{row.title}</span>
                        <span className="mt-0.5 block text-body-sm text-ink/70">{row.body}</span>
                        {selected && (
                          <span className="mt-1 flex items-center gap-1 text-body-sm font-bold">
                            <Check aria-hidden size={16} strokeWidth={3} /> {t('atlas.selected')}
                          </span>
                        )}
                      </span>
                      <ArrowRight aria-hidden size={20} strokeWidth={2.75} className="shrink-0 rtl:-scale-x-100" />
                    </button>
                  </li>
                )
              }
              return (
                <li key={row.id} className="h-full">
                  <button
                    type="button"
                    onClick={row.onClick}
                    aria-pressed={row.arm != null ? selected : undefined}
                    className={`surface-flat press flex h-full min-h-16 w-full flex-col items-start gap-2 p-3 text-start hover:border-ink/50 ${selected ? 'selected-choice' : ''}`}
                  >
                    <span aria-hidden className="flex w-full justify-center rounded-2xl border border-ink/10 bg-canvas px-2 py-2.5">
                      <ToolScene icon={row.icon} variant={row.variant} tone={tone} seed={row.id} className="w-20 sm:w-24" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-display text-h3 font-extrabold leading-tight">{row.title}</span>
                      <span className="mt-0.5 block text-body-sm leading-snug text-ink/70">{row.body}</span>
                      {selected && (
                        <span className="mt-1 flex items-center gap-1 text-body-sm font-bold">
                          <Check aria-hidden size={16} strokeWidth={3} /> {t('atlas.selected')}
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
      <div className="mt-8">
        <h3 className="text-micro font-bold uppercase tracking-widestst text-ink/70">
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
