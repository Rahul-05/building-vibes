import { useMemo, useState } from 'react'
import {
  AlertTriangle, ArrowRight, Check, Copy, ExternalLink, HardHat, History, Landmark,
} from 'lucide-react'
import Accordion from './Accordion.jsx'
import { plainComplaintType } from '../lib/plainLanguage.js'
import { daysAgoIso, isValidSince, whatChanged } from '../lib/changed.js'
import { useT } from '../i18n/index.jsx'

// Chunk 8b record sections: construction permits with the tenant protection
// plan honesty note, distress flags with staleness labels, and what changed
// since a picked date. Pattern language throughout; city text (work types,
// descriptions, statuses) stays in English as published.

const money = (n, t) => `$${t.num(Math.round(n))}`
const Note = ({ children }) => <p className="text-meta text-ink/70">{children}</p>
const Badge = ({ cls, children }) => (
  <span className={`pill shrink-0 border-2 border-ink px-2.5 py-0.5 text-meta font-bold ${cls}`}>{children}</span>
)

function Shell({ id, icon, title, subtitle, caveat, fullCaveat, data, isEmpty, emptyText, severity, count, defaultOpen, children }) {
  const t = useT()
  let body = children
  if (data?.error) {
    body = (
      <p className="flex items-center gap-2 rounded-2xl bg-ink/5 p-3 text-ink/80">
        <AlertTriangle aria-hidden size={18} className="shrink-0" /> {t('section.error')}
      </p>
    )
  } else if (isEmpty) {
    body = <p className="rounded-2xl bg-canvas p-3 font-semibold">{emptyText}</p>
  } else if (subtitle) {
    body = (
      <>
        <p className="text-meta font-semibold text-ink/70">{subtitle}</p>
        <div className="mt-2">{children}</div>
      </>
    )
  }
  return (
    <Accordion
      id={id}
      icon={icon}
      title={title}
      caveat={data?.error ? t('section.error') : isEmpty ? emptyText : caveat}
      fullCaveat={data?.error || isEmpty ? undefined : fullCaveat}
      severity={data?.error ? null : severity}
      count={data?.error ? null : count}
      defaultOpen={defaultOpen && !data?.error && !isEmpty}
    >
      {body}
    </Accordion>
  )
}

export function ConstructionSection({ data, onCoach }) {
  const t = useT()
  const [showAll, setShowAll] = useState(false)
  const items = data?.items || []
  const ok = data && !data.error
  return (
    <Shell
      id="construction"
      icon={HardHat}
      title={t('construction.title')}
      subtitle={t('construction.subtitle')}
      caveat={t('construction.caveatShort')} fullCaveat={t('construction.caveat')}
      data={data}
      isEmpty={ok && data.total === 0}
      emptyText={t('construction.empty')}
      severity={ok ? (data.active > 0 ? 'yellow' : 'green') : null}
      count={ok ? data.total : null}
      defaultOpen={false}
    >
      {ok && (
        <div className="space-y-4">
          <p className="text-body-sm text-ink/70">
            {t('construction.summary', { count: t.count('permit', data.total), active: data.active })}
          </p>
          {data.scope === 'lot' && <Note>{t('construction.lotScope')}</Note>}
          {(!data.sources.dobNow || !data.sources.bis) && <Note>{t('construction.oneSource')}</Note>}
          <ol className="divide-y-2 divide-dashed divide-ink/15">
            {items.map((p, i) => (
              <li key={p.id} hidden={!showAll && i >= 6} className="sliced flex items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-semibold" lang="en">{p.work}</p>
                  {p.detail && p.detail !== p.work && (
                    <p className="mt-0.5 text-body-sm text-ink/70" lang="en">{p.detail}</p>
                  )}
                  <p className="mt-0.5 text-body-sm text-ink/70">
                    {t('construction.issued', { date: t.date(p.issued) })}
                    {p.expires && ` · ${t('construction.expires', { date: t.date(p.expires) })}`}
                    {p.floor && ` · ${t('construction.floor', { floor: p.floor })}`}
                  </p>
                </div>
                <Badge cls={p.active ? 'bg-sev-amber-tint' : 'bg-ink/5'}>
                  {p.active ? t('construction.active') : t('construction.ended')}
                </Badge>
              </li>
            ))}
          </ol>
          {items.length > 6 && (
            <button
              type="button"
              onClick={() => setShowAll((s) => !s)}
              aria-expanded={showAll}
              className="inline-flex min-h-11 items-center text-body-sm font-bold underline decoration-2 underline-offset-4"
            >
              {showAll ? t('section.showFewer') : t('section.showMore', { more: items.length - 6 })}
            </button>
          )}
          <div className="surface-flat bg-canvas p-4">
            <h3 className="font-display text-h3 font-extrabold">{t('construction.tpp.heading')}</h3>
            <p className="mt-1 font-semibold">{t('construction.tpp.body')}</p>
            <a
              href="https://www.nyc.gov/site/buildings/tenant/tenant-protection-plan.page"
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex min-h-11 items-center gap-1.5 font-bold underline decoration-2 underline-offset-4"
            >
              {t('construction.route.tpp')} <ExternalLink aria-hidden size={16} strokeWidth={2.5} className="shrink-0" />
            </a>
            <Note>{t('construction.route.tpp.note')}</Note>
          </div>
          <div className="surface-flat bg-paper p-4">
            <h3 className="font-display text-h3 font-extrabold">{t('construction.hours.heading')}</h3>
            <p className="mt-1 font-semibold">{t('construction.hours.body')}</p>
            {onCoach && (
              <button
                type="button"
                onClick={onCoach}
                className="mt-2 inline-flex min-h-11 items-center gap-1.5 font-bold underline decoration-2 underline-offset-4"
              >
                {t('construction.coach')} <ArrowRight aria-hidden size={16} strokeWidth={2.75} className="shrink-0 rtl:-scale-x-100" />
              </button>
            )}
          </div>
        </div>
      )}
    </Shell>
  )
}

function FlagBlock({ title, asOf, present, children }) {
  const t = useT()
  return (
    <div className={`surface-flat p-4 ${present ? 'border-sev-amber bg-sev-amber-tint' : ''}`}>
      <h3 className="font-display text-h3 font-extrabold leading-tight">{title}</h3>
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
  return (
    <Shell
      id="distress"
      icon={Landmark}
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
        <div className="space-y-3">
          {data.present === 0 && <p className="rounded-2xl bg-canvas p-3 font-semibold">{t('distress.empty')}</p>}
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
                <ul className="divide-y-2 divide-dashed divide-ink/15">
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
                  <Note>
                    {t('distress.spec.cap', {
                      cap: `${speculation.capRate.toFixed(2)}%`,
                      borough: `${speculation.boroughCapRate.toFixed(2)}%`,
                    })}
                  </Note>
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
      )}
    </Shell>
  )
}

const PRESETS = [30, 90, 180, 365]

export function WhatChangedSection({ record, since, onSinceChange }) {
  const t = useT()
  const [copied, setCopied] = useState(false)
  const effective = isValidSince(since) ? since : daysAgoIso(90)
  const diff = useMemo(() => whatChanged(record, effective), [record, effective])
  const today = new Date().toISOString().slice(0, 10)

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard blocked: the link is in the address bar to copy by hand.
    }
  }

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
      icon={History}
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
            <span className="text-meta font-bold uppercase tracking-widest text-ink/70">{t('changed.pick')}</span>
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
        <p className="font-display text-h3 font-extrabold">
          {diff.total > 0
            ? t('changed.summary', { count: diff.total, date: t.date(effective) })
            : t('changed.none', { date: t.date(effective) })}
        </p>
        {diff.groups.filter((g) => g.items.length > 0).map((g) => (
          <div key={g.id}>
            <h3 className="font-display text-h3 font-extrabold">
              {t(`changed.group.${g.id}`)} · {t.num(g.items.length)}
            </h3>
            <Note>
              {g.id === 'violations'
                ? t('changed.denominator.violations', { loaded: g.loaded, open: g.openTotal })
                : g.id === 'complaints311'
                  ? t('changed.denominator.complaints311', { loaded: g.loaded })
                  : t('changed.denominator.generic', { loaded: g.loaded })}
            </Note>
            <ul className="mt-1 divide-y-2 divide-dashed divide-ink/15">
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
        <div className="no-print flex flex-wrap items-center gap-2">
          <button type="button" onClick={copyLink} className="chip press">
            {copied ? <Check aria-hidden size={16} strokeWidth={3} /> : <Copy aria-hidden size={16} strokeWidth={2.5} />}
            {copied ? t('changed.copied') : t('changed.copy')}
          </button>
          <Note>{t('changed.bookmarkNote')}</Note>
        </div>
      </div>
    </Shell>
  )
}
