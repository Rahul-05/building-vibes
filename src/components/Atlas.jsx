import {
  ArrowRight, Building2, CalendarClock, ClipboardList, GitCompareArrows,
  Hammer, MessageCircleQuestion, MessagesSquare, PiggyBank, ReceiptText, Snowflake,
} from 'lucide-react'
import { LANGUAGE_COUNT, PUBLIC_SOURCES, TOOLS } from './capabilities.js'
import { useT } from '../i18n/index.jsx'

// Capability atlas: everything shipped, grouped by renter journey, never gating.
// Every row is directly tappable to its tool (building-dependent rows arm the
// search above and open that section of the record). Roadmap rows are muted,
// non-tappable, and never counted. Eligibility sentences from the old entry
// cards are preserved on the checker rows — they are triage, not decoration.
export default function Atlas({ onRecord, onListing, onCompare, onQuestions, onAsk, onFeeCheck, onFreeze, onRenewal, onDeposit }) {
  const t = useT()
  const groups = [
    {
      id: 'before',
      rows: [
        { id: 'record', icon: Building2, tile: 'bg-bubblegum', title: t('atlas.record.title'), body: t('atlas.record.body'), onClick: onRecord },
        { id: 'listing', icon: ClipboardList, tile: 'bg-lilac', title: t('atlas.listing.title'), body: t('atlas.listing.body'), onClick: onListing },
        { id: 'compare', icon: GitCompareArrows, tile: 'bg-sky/30', title: t('atlas.compare.title'), body: t('atlas.compare.body'), onClick: onCompare },
        { id: 'questions', icon: MessageCircleQuestion, tile: 'bg-lilac', title: t('atlas.questions.title'), body: t('atlas.questions.body'), onClick: onQuestions },
        { id: 'fare', icon: ReceiptText, tile: 'bg-sunny', title: t('fare.entry.title'), body: t('fare.entry.body'), onClick: onFeeCheck },
      ],
    },
    {
      id: 'living',
      rows: [
        { id: 'freeze', icon: Snowflake, tile: 'bg-mint', title: t('freeze.entry.title'), body: t('freeze.entry.body'), onClick: onFreeze },
      ],
    },
    {
      id: 'renewal',
      rows: [
        { id: 'renewal', icon: CalendarClock, tile: 'bg-lilac', title: t('renewal.entry.title'), body: t('renewal.entry.body'), onClick: onRenewal },
      ],
    },
    {
      id: 'moving',
      rows: [
        { id: 'deposit', icon: PiggyBank, tile: 'bg-tangerine', title: t('deposit.entry.title'), body: t('deposit.entry.body'), onClick: onDeposit },
      ],
    },
    {
      id: 'crisis',
      rows: [
        { id: 'ask', icon: MessagesSquare, tile: 'bg-bubblegum', title: t('atlas.ask.title'), body: t('atlas.ask.body'), onClick: onAsk },
      ],
    },
  ]
  const roadmap = ['lease', 'eviction', 'history', 'goodCause', 'coach', 'benefits', 'buyout']

  return (
    <section id="atlas" aria-labelledby="atlas-heading" className="mt-12">
      <h2 id="atlas-heading" className="text-h2 font-extrabold">{t('atlas.title')}</h2>
      <p className="mt-1 text-body-sm font-medium text-ink/70">
        {t('atlas.counts', { sources: t.num(PUBLIC_SOURCES), tools: t.num(TOOLS), languages: t.num(LANGUAGE_COUNT) })}
      </p>

      {groups.map((group) => (
        <div key={group.id} className="mt-6">
          <h3 className="text-micro font-bold uppercase tracking-widest text-ink/70">{t(`atlas.group.${group.id}`)}</h3>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {group.rows.map((row) => {
              const Icon = row.icon
              return (
                <li key={row.id}>
                  <button
                    type="button"
                    onClick={row.onClick}
                    className="surface-flat press flex min-h-12 w-full items-center gap-3 p-4 text-start hover:border-ink/50"
                  >
                    <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-[14px] border-2 border-ink ${row.tile}`}>
                      <Icon aria-hidden size={22} strokeWidth={2.5} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-display text-h3 font-extrabold leading-tight">{row.title}</span>
                      <span className="mt-0.5 block text-body-sm text-ink/70">{row.body}</span>
                    </span>
                    <ArrowRight aria-hidden size={20} strokeWidth={2.75} className="shrink-0 rtl:-scale-x-100" />
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      ))}

      <div className="mt-6">
        <h3 className="flex items-center gap-1.5 text-micro font-bold uppercase tracking-widest text-ink/70">
          <Hammer aria-hidden size={14} strokeWidth={2.5} /> {t('atlas.group.roadmap')}
        </h3>
        <ul className="mt-3 flex flex-wrap gap-2" aria-label={t('atlas.group.roadmap')}>
          {roadmap.map((id) => (
            <li key={id} className="rounded-full border-[1.5px] border-dashed border-ink/40 px-3 py-1.5 text-body-sm font-medium text-ink/70">
              {t(`atlas.road.${id}`)}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-meta text-ink/70">{t('atlas.roadmapNote')}</p>
      </div>
    </section>
  )
}
