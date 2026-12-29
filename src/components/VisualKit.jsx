// Visual kit — glanceable stats and small data-viz (visual-first addendum,
// DESIGN.md). One visual idea per section; every visual ships with visible
// words/numbers, so pictures speed up reading and never replace the
// receipt. No chart library, no canvas, no counting numbers, no hexes
// outside the index.css tokens (tones are token classes only).
//
// Accessibility contract: bars/pictograms/timeline rails are decorative
// (aria-hidden) because the exact label + value are real visible text
// beside them — a screen reader gets the sentence, not "image". The one
// exception is StackBar with legend={false}, which then takes role="img"
// and an aria-label built from its segments. Severity is never color-only:
// StackBar segments carry pattern fills and a dot+word+count legend;
// SeverityStack (FlagSummary.jsx) is the severity dialect form.
//
import { useState } from 'react'
import { ArrowRight, Check, ChevronDown } from 'lucide-react'

// Motion: none inside the kit. Widths are final on first paint, so
// reduced-motion is satisfied by construction; callers may fade a whole
// card in per the DESIGN.md motion table, never animate the numbers.
// RTL: bars grow from inline-start (logical positioning), the timeline is
// vertical (RTL-safe by construction), labels follow page direction.
// Zero truncated text: labels wrap, values wrap, grids grow taller.

// Segment/bar tones — token classes only. Windowlight is a data accent for
// at most one highlighted series per chart ("you / this building"), never
// decoration; severity tones only where they encode severity.
const TONES = {
  ink: 'bg-ink',
  ink70: 'bg-ink/70',
  ink35: 'bg-ink/35',
  canvasDeep: 'bg-canvas-deep',
  windowlight: 'bg-windowlight',
  link: 'bg-link',
  sevRed: 'bg-sev-red',
  sevAmber: 'bg-sev-amber',
  sevGreen: 'bg-sev-green',
}

// Pattern fills so segments differ without color (print, color vision).
// Ink-alpha overlays on the tone fill; never behind text.
const PATTERNS = {
  solid: undefined,
  hatch: 'repeating-linear-gradient(45deg, transparent 0 5px, rgb(23 38 63 / 0.28) 5px 8px)',
  dots: 'radial-gradient(rgb(23 38 63 / 0.35) 1.6px, transparent 1.7px)',
}
const patternStyle = (pattern) =>
  pattern === 'dots'
    ? { backgroundImage: PATTERNS.dots, backgroundSize: '9px 9px' }
    : pattern === 'hatch'
      ? { backgroundImage: PATTERNS.hatch }
      : undefined

// The glanceable stat formula, everywhere: big Archivo number (tabular) +
// one visual (pictogram | bar | caller scene/icon) + one short plain label
// (≤6 words, sentence case, unit in the label) + optional one-line caveat.
// At most 3 per screen region; a 4th stat is a receipt list, not a column.
// `value` is pre-formatted by the caller (locale digits via t.num/t.pct);
// the exact number is always present — visuals never carry it alone.
export function GlanceStat({ value, label, caveat, visual, pictogram, bar, size = 'card', className = '' }) {
  return (
    <div className={`flex min-w-0 items-start gap-3 ${className}`}>
      {visual ? (
        <div aria-hidden className="shrink-0">{visual}</div>
      ) : pictogram ? (
        <Pictogram {...pictogram} />
      ) : bar ? (
        <div aria-hidden className="w-20 shrink-0 pt-2 sm:w-24">
          <BarTrack value={bar.value} max={bar.max} tone={bar.tone} />
        </div>
      ) : null}
      <div className="min-w-0">
        <span className={`num block font-display font-extrabold leading-none ${size === 'hero' ? 'text-display' : 'text-h1'}`} dir="auto">
          {value}
        </span>
        <span className="mt-1.5 block text-body-sm font-semibold leading-snug text-ink/80">{label}</span>
        {caveat && <span className="mt-0.5 block text-meta leading-snug text-ink/70">{caveat}</span>}
      </div>
    </div>
  )
}

// Unit pictogram: denominator 10 by default ("3 of 10 homes"), 20 only
// when the source proportion needs it. Filled = counted group (ink, or a
// severity tone for severity data); one windowlight square max, only to
// mark "you / this building" and labeled as such in the stat label.
// Rounding honesty is the caller's contract: pictogram only when the
// rounded filled count is 1–9 of 10, exact %/count in the label, and
// never an invented rate. Decorative here — the label carries the words.
export function Pictogram({ filled, total = 10, tone = 'ink', highlightIndex }) {
  const cells = Array.from({ length: total }, (_, i) => i)
  return (
    <div aria-hidden className="grid shrink-0 grid-cols-5 gap-1 pt-1">
      {cells.map((i) => (
        <span
          key={i}
          className={`h-5 w-5 rounded-md border-2 ${
            i === highlightIndex
              ? 'border-ink bg-windowlight'
              : i < filled
                ? `border-ink ${TONES[tone] || TONES.ink}`
                : 'border-ink/25 bg-canvas-deep'
          }`}
        />
      ))}
    </div>
  )
}

function BarTrack({ value, max, tone = 'ink' }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0
  return (
    <div aria-hidden className="relative h-5 overflow-hidden rounded-full bg-canvas-deep">
      {value > 0 && (
        <div
          className={`absolute inset-y-0 start-0 rounded-full ${TONES[tone] || TONES.ink}`}
          style={{ width: `${pct}%`, minWidth: '0.75rem' }}
        />
      )}
    </div>
  )
}

// Proportional stacked bar with pattern fills + legend. Segments:
// { value, label, display?, tone, pattern? } — label/display are visible
// legend text (word + exact count), so proportion distortion from the
// 12px segment minimum is disclosed by the numbers. Zero-count segments
// are omitted, never slivers; an all-zero stack is a quiet canvas-deep
// track with its legend, not an empty bar pretending.
export function StackBar({ segments, legend = true, ariaLabel, className = '' }) {
  const shown = segments.filter((s) => s.value > 0)
  const total = shown.reduce((sum, s) => sum + s.value, 0)
  const label = ariaLabel || segments.map((s) => `${s.label} ${s.display ?? s.value}`).join(', ')
  return (
    <div className={`min-w-0 ${className}`}>
      <div
        {...(legend ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label })}
        className="flex h-5 gap-0.5 overflow-hidden rounded-full bg-canvas-deep"
      >
        {shown.map((s) => (
          <div
            key={s.label}
            className={`${TONES[s.tone] || TONES.ink} first:rounded-s-full last:rounded-e-full`}
            style={{ flexGrow: s.value, flexBasis: 0, minWidth: '0.75rem', ...patternStyle(s.pattern) }}
          />
        ))}
      </div>
      {legend && (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {segments.map((s) => (
            <li key={s.label} className="flex min-w-0 items-center gap-1.5 text-body-sm font-semibold text-ink/80">
              <span
                aria-hidden
                className={`h-3.5 w-3.5 shrink-0 rounded-full border-2 border-ink/70 ${TONES[s.tone] || TONES.ink}`}
                style={patternStyle(s.pattern)}
              />
              <span className="min-w-0 leading-tight wrap-anywhere">
                {s.label} · <span className="num font-display font-extrabold text-ink">{s.display ?? s.value}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {total === 0 && !legend && <span className="sr-only">{label}</span>}
    </div>
  )
}

// Visual comparison: 2–5 horizontal bars, same scale, zero baseline,
// labels above bars and exact values at the end — never "X compared with
// Y" prose, never dual-axis, never a truncated baseline. Rows:
// { label, value, display, tone? } with display pre-formatted by the
// caller. The highlighted "you / this building" row may take the
// windowlight tone (one per chart); reference/median rows take ink35.
// If values differ >20×, bars lie by invisibility — use big numbers side
// by side with a difference label instead (caller's call, DESIGN.md).
export function BarCompare({ rows, max, className = '' }) {
  const scale = (max ?? Math.max(0, ...rows.map((r) => r.value))) * 1.05
  return (
    <ul className={`min-w-0 space-y-4 ${className}`}>
      {rows.map((r) => (
        <li key={r.label} className="min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="min-w-0 text-body-sm font-semibold leading-snug text-ink/80 wrap-anywhere">{r.label}</span>
            <span className="num shrink-0 font-display text-h3 font-extrabold leading-tight" dir="auto">{r.display}</span>
          </div>
          <div className="mt-1">
            <BarTrack value={r.value} max={scale} tone={r.tone} />
          </div>
        </li>
      ))}
    </ul>
  )
}

// Vertical timeline (phones and RTL by construction): dated dots, big
// date, short plain label, optional detail. Events: { date, label,
// detail?, tone?, today? } — date/label pre-formatted by the caller.
// Spacing is equal, not to scale; dates carry the truth, and the caller
// says "not to scale" in a caveat when clustering could mislead. A
// severity-toned dot always pairs with its word in the label. The today
// marker is the one windowlight accent, ringed in ink, worded by caller.
export function Timeline({ events, className = '' }) {
  return (
    <ol className={`min-w-0 ${className}`}>
      {events.map((e, i) => (
        <li key={`${e.date}-${e.label}`} className="relative min-w-0 pb-5 ps-7 last:pb-0">
          {i < events.length - 1 && (
            <span aria-hidden className="absolute bottom-0 start-[5px] top-4 w-0.5 bg-ink/15" />
          )}
          <span
            aria-hidden
            className={`absolute start-0 top-1.5 h-3 w-3 rounded-full border-2 border-ink ${
              e.today ? 'bg-windowlight' : TONES[e.tone] || 'bg-ink'
            }`}
          />
          <p className="font-display text-h3 font-extrabold leading-tight" dir="auto">{e.date}</p>
          <p className="mt-0.5 min-w-0 font-semibold leading-snug text-ink/80 wrap-anywhere">{e.label}</p>
          {e.detail && <p className="mt-0.5 min-w-0 text-meta leading-snug text-ink/70 wrap-anywhere">{e.detail}</p>}
        </li>
      ))}
    </ol>
  )
}

// Detail below the visual summary, collapsed: the opened section leads
// with the picture + big numbers; evidence/caveat text waits behind a
// Show/Hide word (never a chevron alone). Print expands it
// (.accordion-body[hidden] in index.css), so paper keeps the full record.
// Letters/scripts never go inside this — they stay fully visible.
export function MoreDetail({ showLabel, hideLabel, children, defaultOpen = false, className = '' }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex min-h-11 items-center gap-1 text-body-sm font-bold text-ink/80 underline decoration-2 underline-offset-4"
      >
        {open ? hideLabel : showLabel}
        <ChevronDown aria-hidden size={16} strokeWidth={2.75} className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <div hidden={!open} className="accordion-body mt-3 text-body-sm text-ink/80">{children}</div>
    </div>
  )
}

// Marker on a scale with labelled threshold ticks (renewal 0% / 8.38%,
// climate 1–5, benchmark position). The track is a chart axis, so it
// stays LTR in every language (sparkline precedent); tick/value labels
// are real wrapping text, never colour-only. Value may sit past the
// last tick — the scale stretches to include it, zero/threshold
// positions stay honest.
export function ScaleMarker({ value, min = 0, max, ticks = [], valueLabel, tone = 'ink', className = '' }) {
  const hi = Math.max(max ?? value, value, ...ticks.map((t) => t.value))
  const lo = Math.min(min, value, ...ticks.map((t) => t.value))
  const span = hi - lo || 1
  const pos = (v) => `${(((v - lo) / span) * 100).toFixed(2)}%`
  return (
    <div className={`min-w-0 ${className}`} dir="ltr">
      <div className="relative h-12">
        <div aria-hidden className="absolute inset-x-0 top-6 h-3 -translate-y-1/2 rounded-full bg-canvas-deep" />
        {ticks.map((t) => (
          <span key={t.label} aria-hidden className="absolute top-6 h-5 w-0.5 -translate-x-1/2 -translate-y-1/2 bg-ink/60" style={{ left: pos(t.value) }} />
        ))}
        <span
          aria-hidden
          className={`absolute top-6 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[4px] border-2 border-ink ${TONES[tone] || TONES.ink}`}
          style={{ left: pos(value) }}
        />
        {valueLabel && (
          <span
            className="num absolute top-0 max-w-28 -translate-x-1/2 text-center font-display text-h3 font-extrabold leading-none wrap-anywhere"
            style={{ left: `clamp(3.5rem, ${pos(value)}, calc(100% - 3.5rem))` }}
          >
            {valueLabel}
          </span>
        )}
      </div>
      {ticks.length > 0 && (
        <div className="relative h-9 text-meta font-bold text-ink/70">
          {ticks.map((t) => (
            <span
              key={t.label}
              className="absolute max-w-28 -translate-x-1/2 text-center leading-tight wrap-anywhere"
              style={{ left: `clamp(3.5rem, ${pos(t.value)}, calc(100% - 3.5rem))` }}
            >
              {t.label}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

// Year/category columns (evictions by year): count on top, column,
// label below. Zero years keep a stub + "0" so gaps read as gaps.
export function ColumnBars({ rows, className = '' }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className={`flex min-w-0 items-end gap-2 ${className}`} dir="ltr">
      {rows.map((r) => (
        <li key={r.label} className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <span className="num font-display text-h3 font-extrabold leading-none">{r.display ?? r.value}</span>
          <span aria-hidden className="flex h-20 w-full max-w-14 items-end overflow-hidden rounded-t-xl bg-canvas-deep">
            <span
              className={`w-full rounded-t-xl ${TONES[r.tone] || TONES.ink}`}
              style={{ height: r.value > 0 ? `${Math.max(8, (r.value / max) * 100)}%` : '0%' }}
            />
          </span>
          <span className="text-center text-meta font-bold leading-tight text-ink/70">{r.label}</span>
        </li>
      ))}
    </ul>
  )
}

// One day as a sunrise→sunset track with direct-sun windows filled
// (sunlight section). Times are minutes after midnight; the exact
// clock words sit beside it as text, so the bar is decorative.
// A breakfast tick (8am) is drawn only when inside the day span.
export function DayArc({ sunrise, sunset, windows = [], className = '' }) {
  if (sunrise == null || sunset == null || sunset <= sunrise) return null
  const pos = (m) => Math.min(100, Math.max(0, ((m - sunrise) / (sunset - sunrise)) * 100))
  return (
    <div aria-hidden className={`relative h-5 overflow-hidden rounded-full bg-canvas-deep ${className}`} dir="ltr">
      {windows.map((w, i) => (
        <span
          key={i}
          className="absolute inset-y-0 bg-ink"
          style={{ left: `${pos(w.start)}%`, width: `${Math.max(1.5, pos(w.end) - pos(w.start))}%` }}
        />
      ))}
      {480 > sunrise && 480 < sunset && (
        <span className="absolute inset-y-0 w-0.5 bg-windowlight ring-1 ring-ink" style={{ left: `${pos(480)}%` }} />
      )}
    </div>
  )
}

// Who-pays / hand-off flow: node tiles joined by arrows, the payer (or
// current holder) ringed in ink with a check + word. Wraps on phones;
// arrows flip in RTL. Labels are the caller's plain words.
export function FlowDiagram({ nodes, className = '' }) {
  return (
    <ol className={`flex min-w-0 flex-wrap items-stretch gap-2 ${className}`}>
      {nodes.map((n, i) => (
        <li key={n.label} className="flex min-w-0 items-center gap-2">
          {i > 0 && (
            <span className="flex shrink-0 flex-col items-center text-ink/70">
              <ArrowRight aria-hidden size={20} strokeWidth={2.5} className="rtl:-scale-x-100" />
              {n.arrowLabel && <span className="max-w-20 text-center text-meta font-bold leading-tight">{n.arrowLabel}</span>}
            </span>
          )}
          <span
            className={`flex min-w-0 flex-col items-center gap-1 rounded-2xl px-3 py-2.5 text-center ${
              n.active ? 'border-2 border-ink bg-canvas' : 'border border-ink/15 bg-paper'
            }`}
          >
            {n.icon && <n.icon aria-hidden size={22} strokeWidth={2.5} className="shrink-0" />}
            <span className="font-display font-extrabold leading-tight wrap-anywhere">{n.label}</span>
            {n.detail && <span className="text-body-sm font-semibold leading-tight text-ink/80 wrap-anywhere">{n.detail}</span>}
            {n.active && n.activeLabel && (
              <span className="inline-flex items-center gap-1 text-body-sm font-extrabold">
                <Check aria-hidden size={16} strokeWidth={3} /> {n.activeLabel}
              </span>
            )}
          </span>
        </li>
      ))}
    </ol>
  )
}

// Two protection paths side by side (protected checker): each path is
// a tile with icon, name, pattern word; the matching path gets the ink
// border + check + status word — never colour alone.
export function TwoPath({ paths, className = '' }) {
  return (
    <ul className={`grid min-w-0 gap-3 sm:grid-cols-2 ${className}`}>
      {paths.map((p) => (
        <li
          key={p.title}
          className={`rounded-2xl p-4 ${p.active ? 'border-2 border-ink bg-canvas' : 'border border-dashed border-ink/30 bg-paper'}`}
        >
          <p className="flex items-center gap-2 font-display text-h3 font-extrabold leading-tight">
            {p.icon && <p.icon aria-hidden size={22} strokeWidth={2.5} className="shrink-0" />}
            <span className="min-w-0 wrap-anywhere">{p.title}</span>
          </p>
          <p className="mt-1.5 font-semibold leading-snug wrap-anywhere">{p.pattern}</p>
          {p.statusLabel && (
            <p className="mt-2 inline-flex items-center gap-1 text-body-sm font-extrabold">
              {p.active && <Check aria-hidden size={16} strokeWidth={3} className="shrink-0" />}
              {p.statusLabel}
            </p>
          )}
        </li>
      ))}
    </ul>
  )
}

// Frozen-vs-rising rent lines (freeze checker): your rent flat, the
// unfrozen rent climbing, city covers the gap. Schematic — no axis
// numbers, labels carry the meaning; exact dollars are text beside it.
export function RentLines({ flatLabel, risingLabel, gapLabel, className = '' }) {
  return (
    <figure className={`min-w-0 ${className}`}>
      <svg viewBox="0 0 320 120" className="w-full" role="img" aria-label={`${flatLabel}. ${risingLabel}. ${gapLabel}`}>
        <line x1="8" x2="312" y1="104" y2="104" stroke="#17263f" strokeOpacity="0.2" strokeWidth="2" />
        <polyline points="8,84 312,84" fill="none" stroke="#17263f" strokeWidth="4" strokeLinecap="round" />
        <polyline points="8,84 110,70 210,48 312,22" fill="none" stroke="#17263f" strokeOpacity="0.45" strokeWidth="4" strokeDasharray="2 7" strokeLinecap="round" />
        <line x1="296" x2="296" y1="28" y2="78" stroke="#17263f" strokeWidth="2" />
        <circle cx="312" cy="84" r="6" fill="#ffce1f" stroke="#17263f" strokeWidth="2.5" />
        <circle cx="312" cy="22" r="5" fill="#ffffff" stroke="#17263f" strokeWidth="2.5" />
      </svg>
      <figcaption className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-body-sm font-semibold">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="h-1.5 w-6 rounded-full bg-ink" /> {flatLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="h-1.5 w-6 rounded-full bg-ink/40" /> {risingLabel}
        </span>
        <span>{gapLabel}</span>
      </figcaption>
    </figure>
  )
}

// Rent-vs-guideline step chart (history checker): your legal rent as
// steps, the guideline path (compounded max candidate) dashed beneath,
// flagged years ringed with their % label. Chart time stays LTR; the
// exact table below remains the receipt. Points: {label, rent,
// guideline, flagLabel?, level?} — guideline may be null (path breaks).
export function StepChart({ points, rentLabel, guidelineLabel, ariaLabel, className = '' }) {
  if (!points?.length) return null
  const W = 340
  const H = 150
  const padX = 14
  const padTop = 26
  const padBottom = 24
  const values = points.flatMap((p) => [p.rent, p.guideline]).filter((v) => v != null)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const x = (i) => padX + (points.length === 1 ? (W - padX * 2) / 2 : (i * (W - padX * 2)) / (points.length - 1))
  const y = (v) => padTop + (1 - (v - min) / span) * (H - padTop - padBottom)
  const stepPath = (get) => {
    let d = ''
    points.forEach((p, i) => {
      const v = get(p)
      if (v == null) return
      if (!d) d = `M ${x(i)} ${y(v)}`
      else d += ` L ${x(i)} ${y(get(points[i - 1]) ?? v)} L ${x(i)} ${y(v)}`
    })
    return d
  }
  const dotFill = { red: '#e5483f', yellow: '#e8890c', green: '#3e8e2f' }
  return (
    <figure className={`min-w-0 ${className}`} dir="ltr">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={ariaLabel}>
        <line x1={padX} x2={W - padX} y1={H - padBottom} y2={H - padBottom} stroke="#17263f" strokeOpacity="0.2" strokeWidth="1.5" />
        <path d={stepPath((p) => p.guideline)} fill="none" stroke="#17263f" strokeOpacity="0.45" strokeWidth="2.5" strokeDasharray="5 4" strokeLinejoin="round" />
        <path d={stepPath((p) => p.rent)} fill="none" stroke="#17263f" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <g key={p.label}>
            <circle cx={x(i)} cy={y(p.rent)} r="5" fill={dotFill[p.level] || '#ffffff'} stroke="#17263f" strokeWidth="2" />
            {p.flagLabel && (
              <text x={x(i)} y={Math.max(12, y(p.rent) - 10)} textAnchor="middle" fontSize="12" fontWeight="800" fill="#17263f">
                {p.flagLabel}
              </text>
            )}
            <text x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fontWeight="700" fill="#17263f" fillOpacity="0.7">
              {p.label}
            </text>
          </g>
        ))}
      </svg>
      <figcaption className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-body-sm font-semibold">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="h-1.5 w-6 rounded-full bg-ink" /> {rentLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="h-1.5 w-6 rounded-full bg-ink/40" /> {guidelineLabel}
        </span>
      </figcaption>
    </figure>
  )
}
