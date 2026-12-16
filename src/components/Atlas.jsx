import {
  ArrowRight, Box, Building2, CalendarClock, Check, ClipboardCheck, ClipboardList, GitCompareArrows,
  Calculator, FileSearch, Footprints, FileWarning, Hammer, HandCoins, ShieldAlert, HandHeart, History, KeyRound, MessageCircleQuestion, MessagesSquare, NotebookPen, PiggyBank, ReceiptText, ShieldCheck, Snowflake, Sun, TicketCheck, Wrench,
} from 'lucide-react'
import { LANGUAGE_COUNT, PUBLIC_SOURCES, TOOLS } from './capabilities.js'
import { useT } from '../i18n/index.jsx'

// Capability atlas: everything shipped, grouped by renter journey, never gating.
// Every row is directly tappable to its tool (building-dependent rows arm the
// search above and open that section of the record; the armed row shows a
// selected state). Groups are merged until each journey has more than one
// tool — no singleton headings. Tile colors follow DESIGN.md identities:
// lilac is Renewal only, sky is links/info and never a tile, sunny is the
// broker fee / primary action. Roadmap items are plain text, visibly not
// tappable, and never counted. Eligibility sentences from the old entry
// cards are preserved on the checker rows — they are triage, not decoration.
export default function Atlas({ pending, compareCount = 0, onRecord, onListing, onCompare, onQuestions, onAsk, onMap, onFeeCheck, onFreeze, onRenewal, onDeposit, onCoach, onProtected, onLease, onEviction, onHistory, onBenefits, onBuyout, onTour, onDiary, onHp, onSuccession, onSoi, onLottery, onTrueCost, onSunlight, onEssentials, onScam, onNegotiate }) {
  const t = useT()
  const groups = [
    {
      id: 'before',
      label: t('atlas.group.before'),
      rows: [
        { id: 'record', arm: 'record', icon: Building2, tile: 'bg-bubblegum', title: t('atlas.record.title'), body: t('atlas.record.body'), onClick: onRecord },
        { id: 'map', arm: 'map', icon: Box, tile: 'bg-bubblegum', title: t('atlas.map.title'), body: t('atlas.map.body'), onClick: onMap },
        { id: 'listing', arm: 'check', icon: ClipboardList, tile: 'bg-paper', title: t('atlas.listing.title'), body: t('atlas.listing.body'), onClick: onListing },
        { id: 'compare', arm: 'compare', icon: GitCompareArrows, tile: 'bg-paper', title: t('atlas.compare.title'), body: t('atlas.compare.body'), onClick: onCompare },
        { id: 'questions', arm: 'questions', icon: MessageCircleQuestion, tile: 'bg-paper', title: t('atlas.questions.title'), body: t('atlas.questions.body'), onClick: onQuestions },
        { id: 'fare', icon: ReceiptText, tile: 'bg-sunny', title: t('fare.entry.title'), body: t('fare.entry.body'), onClick: onFeeCheck },
        { id: 'lease', icon: FileSearch, tile: 'bg-sky-deep text-cream', title: t('lease.entry.title'), body: t('lease.entry.body'), onClick: onLease },
        { id: 'tour', icon: ClipboardCheck, tile: 'bg-sky/15', title: t('tour.entry.title'), body: t('tour.entry.body'), onClick: onTour },
        { id: 'soi', icon: TicketCheck, tile: 'bg-mint/50', title: t('soi.entry.title'), body: t('soi.entry.body'), onClick: onSoi },
        { id: 'lottery', icon: TicketCheck, tile: 'bg-bubblegum/15', title: t('lottery.entry.title'), body: t('lottery.entry.body'), onClick: onLottery },
        { id: 'sunlight', arm: 'sunlight', icon: Sun, tile: 'bg-paper', title: t('sun.entry.title'), body: t('sun.entry.body'), onClick: onSunlight },
        { id: 'essentials', arm: 'essentials', icon: Footprints, tile: 'bg-paper', title: t('ess.entry.title'), body: t('ess.entry.body'), onClick: onEssentials },
        { id: 'truecost', icon: Calculator, tile: 'bg-grape/10', title: t('cost.entry.title'), body: t('cost.entry.body'), onClick: onTrueCost },
        { id: 'scam', icon: ShieldAlert, tile: 'bg-sky/10', title: t('scam.entry.title'), body: t('scam.entry.body'), onClick: onScam },
      ],
    },
    {
      id: 'living',
      label: t('atlas.group.living'),
      rows: [
        { id: 'coach', icon: Wrench, tile: 'bg-bubblegum', title: t('coach.entry.title'), body: t('coach.entry.body'), onClick: onCoach },
        { id: 'protected', icon: ShieldCheck, tile: 'bg-sky/30', title: t('protected.entry.title'), body: t('protected.entry.body'), onClick: onProtected },
        { id: 'history', icon: History, tile: 'bg-ink text-cream', title: t('history.entry.title'), body: t('history.entry.body'), onClick: onHistory },
        { id: 'freeze', icon: Snowflake, tile: 'bg-mint', title: t('freeze.entry.title'), body: t('freeze.entry.body'), onClick: onFreeze },
        { id: 'ask', arm: 'ask', icon: MessagesSquare, tile: 'bg-bubblegum', title: t('atlas.ask.title'), body: t('atlas.ask.body'), onClick: onAsk },
      ],
    },
    {
      id: 'crisis',
      label: t('atlas.group.crisis'),
      rows: [
        { id: 'eviction', icon: FileWarning, tile: 'bg-grape/40', title: t('eviction.entry.title'), body: t('eviction.entry.body'), onClick: onEviction },
        { id: 'benefits', icon: HandHeart, tile: 'bg-bubblegum/25', title: t('benefits.entry.title'), body: t('benefits.entry.body'), onClick: onBenefits },
        { id: 'diary', icon: NotebookPen, tile: 'bg-tangerine/15', title: t('diary.entry.title'), body: t('diary.entry.body'), onClick: onDiary },
        { id: 'hp', icon: Wrench, tile: 'bg-tangerine/15', title: t('hp.entry.title'), body: t('hp.entry.body'), onClick: onHp },
      ],
    },
    {
      id: 'renewalMoving',
      label: t('atlas.group.renewalMoving'),
      rows: [
        { id: 'renewal', icon: CalendarClock, tile: 'bg-lilac', title: t('renewal.entry.title'), body: t('renewal.entry.body'), onClick: onRenewal },
        { id: 'deposit', icon: PiggyBank, tile: 'bg-tangerine/30', title: t('deposit.entry.title'), body: t('deposit.entry.body'), onClick: onDeposit },
        { id: 'buyout', icon: HandCoins, tile: 'bg-grape/20', title: t('buyout.entry.title'), body: t('buyout.entry.body'), onClick: onBuyout },
        { id: 'succession', icon: KeyRound, tile: 'bg-mint/50', title: t('succ.entry.title'), body: t('succ.entry.body'), onClick: onSuccession },
        { id: 'negotiate', arm: 'negotiate', icon: HandCoins, tile: 'bg-paper', title: t('negotiate.entry.title'), body: t('negotiate.entry.body'), onClick: onNegotiate },
      ],
    },
  ]
  const roadmap = []

  return (
    <section id="atlas" aria-labelledby="atlas-heading" className="mt-8">
      <h2 id="atlas-heading" className="text-h2 font-extrabold">{t('atlas.title')}</h2>
      <p className="mt-1 text-body-sm font-medium text-ink/70">
        {t('atlas.counts', { sources: t.num(PUBLIC_SOURCES), tools: t.num(TOOLS), languages: t.num(LANGUAGE_COUNT) })}
      </p>

      {groups.map((group) => (
        <div key={group.id} className="mt-6">
          <h3 className="text-micro font-bold uppercase tracking-widest text-ink/70">{group.label}</h3>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {group.rows.map((row) => {
              const Icon = row.icon
              const selected = row.arm != null && pending === row.arm && !(row.id === 'compare' && compareCount > 0)
              return (
                <li key={row.id} className="h-full">
                  <button
                    type="button"
                    onClick={row.onClick}
                    aria-pressed={row.arm != null ? selected : undefined}
                    className={`surface-flat press flex h-full min-h-12 w-full items-center gap-3 p-4 text-start hover:border-ink/50 ${selected ? 'border-ink bg-sunny/40 shadow-pop-sm' : ''}`}
                  >
                    <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-[14px] border-2 border-ink ${row.tile}`}>
                      <Icon aria-hidden size={22} strokeWidth={2.5} />
                    </span>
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
            })}
          </ul>
        </div>
      ))}

      {roadmap.length > 0 && (
      <div className="mt-6">
        <h3 className="flex items-center gap-1.5 text-micro font-bold uppercase tracking-widest text-ink/70">
          <Hammer aria-hidden size={14} strokeWidth={2.5} /> {t('atlas.group.roadmap')}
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
