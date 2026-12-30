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
import { useEffect, useRef, useState } from 'react'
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
          className={`h-5 w-5 rounded-md ${
            i === highlightIndex
              ? 'bg-windowlight ring-1 ring-ink/25'
              : i < filled
                ? TONES[tone] || TONES.ink
                : 'bg-canvas-deep ring-1 ring-ink/15'
          }`}
        />
      ))}
    </div>
  )
}

function BarTrack({ value, max, tone = 'ink' }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0
  return (
    <div aria-hidden className="relative h-6 overflow-hidden rounded-full bg-canvas-deep">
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
        className="flex h-6 gap-0.5 overflow-hidden rounded-full bg-canvas-deep"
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
                className={`h-3.5 w-3.5 shrink-0 rounded-full ring-1 ring-ink/25 ${TONES[s.tone] || TONES.ink}`}
                style={patternStyle(s.pattern)}
              />
              <span className="min-w-0 leading-tight wrap-anywhere">
                {s.label} · <span className="num font-bold text-ink">{s.display ?? s.value}</span>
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
            className={`absolute start-[1px] top-2 h-2.5 w-2.5 rounded-full ${
              e.today ? 'bg-windowlight ring-1 ring-ink/25' : TONES[e.tone] || 'bg-ink'
            }`}
          />
          <p className="text-h3 font-bold leading-tight" dir="auto">{e.date}</p>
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
  // Rendered-but-collapsed only while animating: hidden returns after the
  // close finishes, so find-in-page and print keep their old behaviour.
  const [rendered, setRendered] = useState(defaultOpen)
  const timer = useRef(null)
  const wantOpen = useRef(defaultOpen)
  useEffect(() => () => clearTimeout(timer.current), [])
  const toggle = () => {
    clearTimeout(timer.current)
    wantOpen.current = !open
    if (open) {
      setOpen(false)
      timer.current = setTimeout(() => { if (!wantOpen.current) setRendered(false) }, 220)
    } else {
      setRendered(true)
      // Next frame, so the grid-rows transition has a start value.
      requestAnimationFrame(() => requestAnimationFrame(() => { if (wantOpen.current) setOpen(true) }))
    }
  }
  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        onClick={toggle}
        className="press-soft inline-flex min-h-11 items-center gap-1 text-body-sm font-bold text-ink/80 underline decoration-1 underline-offset-4"
      >
        {open ? hideLabel : showLabel}
        <ChevronDown aria-hidden size={16} strokeWidth={2} className={`shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      <div hidden={!rendered} className={`more-detail ${open ? 'more-detail-open' : ''}`}>
        <div className="pt-3 text-body-sm text-ink/80">{children}</div>
      </div>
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
          className={`absolute top-6 h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-paper ${TONES[tone] || TONES.ink}`}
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
              style={{ height: r.value > 0 ? `${Math.max(8, (r.value / max) * 100)}%` : '0%', ...patternStyle(r.pattern) }}
            />
          </span>
          <span className="text-center text-meta font-bold leading-tight text-ink/70 wrap-anywhere">{r.label}</span>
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
    <div aria-hidden className={`relative h-6 overflow-hidden rounded-full bg-canvas-deep ${className}`} dir="ltr">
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
              <ArrowRight aria-hidden size={20} strokeWidth={2} className="rtl:-scale-x-100" />
              {n.arrowLabel && <span className="max-w-20 text-center text-meta font-bold leading-tight">{n.arrowLabel}</span>}
            </span>
          )}
          <span
            className={`flex min-w-0 flex-col items-center gap-1 rounded-[20px] px-3 py-2.5 text-center ${
              n.active ? 'border-2 border-ink bg-canvas' : 'bg-canvas-deep/50'
            }`}
          >
            {n.icon && <n.icon aria-hidden size={22} strokeWidth={2} className="shrink-0" />}
            <span className="font-bold leading-tight wrap-anywhere">{n.label}</span>
            {n.detail && <span className="text-body-sm font-semibold leading-tight text-ink/80 wrap-anywhere">{n.detail}</span>}
            {n.active && n.activeLabel && (
              <span className="inline-flex items-center gap-1 text-body-sm font-bold">
                <Check aria-hidden size={16} strokeWidth={2} /> {n.activeLabel}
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
          className={`rounded-[20px] p-4 ${p.active ? 'border-2 border-ink bg-canvas' : 'border border-ink/10 bg-paper'}`}
        >
          <p className="flex items-center gap-2 text-h3 font-bold leading-tight">
            {p.icon && <p.icon aria-hidden size={22} strokeWidth={2} className="shrink-0" />}
            <span className="min-w-0 wrap-anywhere">{p.title}</span>
          </p>
          <p className="mt-1.5 font-semibold leading-snug wrap-anywhere">{p.pattern}</p>
          {p.statusLabel && (
            <p className="mt-2 inline-flex items-center gap-1 text-body-sm font-bold">
              {p.active && <Check aria-hidden size={16} strokeWidth={2} className="shrink-0" />}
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
        <circle cx="312" cy="22" r="5" fill="#fffdf7" stroke="#17263f" strokeWidth="2.5" />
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

// ---------------------------------------------------------------------------
// Casual infographic kit (chunk 2, ui-casual-infographics-spec §2). Every
// opened dropdown / result leads with one of these pictures: big number +
// ≤7-word meaning, labels ≤4 words, exact numbers beside the picture, one
// windowlight accent per picture, severity only as dot + word + count.
// Zero is a calm picture (EmptyPicture 'none'); unknown/error is a dashed
// "?" picture — never dressed as zero. All display strings arrive
// pre-formatted (locale digits via t.num/t.pct); labels wrap, never truncate.
// ---------------------------------------------------------------------------

const SEV_TONES = { red: 'bg-sev-red', yellow: 'bg-sev-amber', green: 'bg-sev-green' }
const SEV_TINTS = { red: 'bg-sev-red-tint', yellow: 'bg-sev-amber-tint', green: 'bg-sev-green-tint' }

// Severity as dot + word (+ count), the only severity-color dialect.
// `word` is the caller's plain word ("Serious" / "Worth asking" /
// "Looks fine"); count is a pre-formatted display string.
export function SeverityWord({ level, word, count, className = '' }) {
  if (!level || !word) return null
  return (
    <span className={`inline-flex items-center gap-1.5 text-body-sm font-bold ${className}`}>
      <span aria-hidden className={`h-3 w-3 shrink-0 rounded-full ring-1 ring-ink/25 ${SEV_TONES[level] || 'bg-ink'}`} />
      <span className="min-w-0 leading-tight wrap-anywhere">
        {word}
        {count != null && <> · <span className="num">{count}</span></>}
      </span>
    </span>
  )
}

// Standard top of every opened section: big number + ≤7-word meaning +
// severity dot+word, then the picture (children), then exactly one honest
// caveat line. The rhythm is identical everywhere so a second-language
// reader learns it once. `value` may be omitted for picture-only heads
// (map, questions); `label` then carries the ≤12-word sentence.
export function InfoHead({ value, label, caveat, severity, icon: Icon, children, className = '' }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <div className="flex min-w-0 items-start gap-3">
        {Icon && (
          <span aria-hidden className="icon-tile h-12 w-12 shrink-0 rounded-[18px]">
            <Icon size={24} strokeWidth={2} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          {value != null && value !== '' && (
            <span className="num block font-display text-display font-extrabold leading-none" dir="auto">{value}</span>
          )}
          {label && (
            <span className={`block font-semibold leading-snug text-ink/85 wrap-anywhere ${value != null && value !== '' ? 'mt-1.5 text-body' : 'text-h3 font-bold text-ink'}`}>
              {label}
            </span>
          )}
          {severity && <SeverityWord {...severity} className="mt-1.5" />}
        </div>
      </div>
      {children && <div className="mt-4 min-w-0">{children}</div>}
      {caveat && <p className="mt-3 text-body-sm leading-snug text-ink/70">{caveat}</p>}
    </div>
  )
}

// Pictogram row of named things (distress flags, essentials, evidence,
// program doors): 2–8 icon tiles. State is always worded under the icon
// (`detail`): on = present (soft filled tile), off = checked, absent
// (quiet tile), unknown = dashed tile + "?" (never read as absent),
// bad = severity tint + red dot, and `detail` must carry the severity
// word so color is never alone. `value` is the exact count beside it.
export function IconRow({ items, className = '' }) {
  if (!items?.length) return null
  return (
    <ul className={`grid min-w-0 grid-cols-2 gap-2 min-[420px]:grid-cols-3 sm:grid-cols-4 ${className}`}>
      {items.map((item) => {
        const Icon = item.icon
        const state = item.state || 'on'
        return (
          <li
            key={item.label}
            className={`relative min-w-0 rounded-[20px] p-3 ${
              state === 'bad'
                ? SEV_TINTS[item.level] || SEV_TINTS.red
                : state === 'unknown'
                  ? 'border border-dashed border-ink/35 bg-paper'
                  : state === 'off'
                    ? 'border border-ink/10 bg-paper'
                    : 'bg-canvas-deep/60'
            }`}
          >
            <span className="flex items-start justify-between gap-2">
              {Icon && (
                <Icon
                  aria-hidden
                  size={24}
                  strokeWidth={2}
                  className={`shrink-0 ${state === 'off' || state === 'unknown' ? 'text-ink/45' : ''}`}
                />
              )}
              {state === 'unknown' && (
                <span aria-hidden className="num font-display text-h2 font-extrabold leading-none text-ink/60">?</span>
              )}
              {state === 'bad' && (
                <span aria-hidden className={`mt-1 h-3 w-3 shrink-0 rounded-full ring-1 ring-ink/25 ${SEV_TONES[item.level] || SEV_TONES.red}`} />
              )}
            </span>
            {item.value != null && item.value !== '' && (
              <span className="num mt-2 block font-display text-h1 font-extrabold leading-none" dir="auto">{item.value}</span>
            )}
            <span className="mt-1 block text-body-sm font-bold leading-tight wrap-anywhere">{item.label}</span>
            {item.detail && (
              <span className="mt-0.5 block text-meta font-semibold leading-tight text-ink/70 wrap-anywhere">{item.detail}</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

// Vertical stack of money blocks sized by dollars, total on top
// (rent + extras, offer vs cost, deposit split). Soft fills only, ink
// text always readable; a minimum block height keeps small dollars
// visible and the exact $ is printed on every block. A $0 part stays as
// a dashed block — shown, never hidden. One windowlight block max.
const MONEY_TONES = {
  ink: 'bg-canvas-deep',
  ink70: 'bg-ink/15',
  ink35: 'bg-ink/10',
  canvasDeep: 'bg-canvas-deep',
  windowlight: 'bg-windowlight',
  link: 'bg-link/15',
  sevRed: 'bg-sev-red-tint',
  sevAmber: 'bg-sev-amber-tint',
  sevGreen: 'bg-sev-green-tint',
}
export function MoneyStack({ parts, totalLabel, totalDisplay, className = '' }) {
  const total = parts.reduce((sum, p) => sum + Math.max(0, p.amount || 0), 0)
  return (
    <div className={`min-w-0 ${className}`}>
      {(totalLabel || totalDisplay) && (
        <p className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="min-w-0 text-body-sm font-bold leading-tight wrap-anywhere">{totalLabel}</span>
          <span className="num shrink-0 font-display text-h1 font-extrabold leading-none" dir="auto">{totalDisplay}</span>
        </p>
      )}
      <ul className="mt-2 space-y-1">
        {parts.map((p) => {
          const share = total > 0 ? Math.max(0, p.amount || 0) / total : 0
          const height = total > 0 && p.amount > 0 ? Math.round(40 + share * 120) : 40
          return (
            <li
              key={p.label}
              className={`flex items-center justify-between gap-3 rounded-[16px] px-3 py-2 ${
                p.amount > 0 ? MONEY_TONES[p.tone] || MONEY_TONES.ink : 'border border-dashed border-ink/30 bg-paper'
              }`}
              style={{ minHeight: `${height}px`, ...(p.amount > 0 ? patternStyle(p.pattern) : undefined) }}
            >
              <span className="min-w-0 text-body-sm font-bold leading-tight wrap-anywhere">{p.label}</span>
              <span className="num shrink-0 font-display text-h3 font-extrabold leading-tight" dir="auto">{p.display}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

// One row of day cells for short windows (14-day deposit clock, 30-day
// sublet reply, notice countdown). Past days soft, today is the one
// windowlight cell, a deadline day is ink-ringed; marks are worded in
// the legend under the strip with their day numbers, so the cells are
// decorative. Time axis stays LTR in every language. >45 days: Timeline.
export function CalendarStrip({ days, marks = [], todayIndex, caption, className = '' }) {
  const cells = Array.from({ length: days }, (_, i) => i + 1)
  const markFor = (day) => marks.find((m) => m.day === day)
  return (
    <figure className={`min-w-0 ${className}`}>
      <div aria-hidden dir="ltr" className="flex flex-wrap gap-1">
        {cells.map((day) => {
          const mark = markFor(day)
          const isToday = todayIndex === day
          const past = todayIndex != null && day < todayIndex
          return (
            <span
              key={day}
              className={`num grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-meta font-bold ${
                isToday
                  ? 'bg-windowlight ring-1 ring-ink/40'
                  : mark?.state === 'bad'
                    ? 'bg-sev-red-tint ring-1 ring-ink/25'
                    : mark
                      ? 'bg-paper ring-2 ring-ink'
                      : past
                        ? 'bg-canvas-deep/60 text-ink/60'
                        : 'bg-canvas-deep'
              }`}
            >
              {day}
            </span>
          )
        })}
      </div>
      {marks.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-body-sm font-semibold">
          {marks.map((m) => (
            <li key={`${m.day}-${m.label}`} className="flex min-w-0 items-center gap-1.5">
              {m.state === 'bad' && <span aria-hidden className="h-3 w-3 shrink-0 rounded-full bg-sev-red ring-1 ring-ink/25" />}
              <span className="min-w-0 leading-tight wrap-anywhere">
                <span className="num font-bold">{m.day}</span> · {m.label}
              </span>
            </li>
          ))}
        </ul>
      )}
      {caption && <figcaption className="mt-1.5 text-meta leading-snug text-ink/70">{caption}</figcaption>}
    </figure>
  )
}

// Simple friendly building: stacked floor bands + window grid, with the
// floors/units that carry open problems highlighted. Schematic — the
// caller captions exact floors/units and "not to scale" when unknown,
// and never invents a floor for a violation that has none. Highlight
// labels are real text beside the picture; the drawing itself is
// role="img" with the caption as its name. Display bands cap at 8;
// exact counts live in the caption/labels, not the drawing.
export function BuildingDiagram({ floors, units, highlights = [], caption, className = '' }) {
  const shownFloors = Math.min(8, Math.max(1, floors || 4))
  const cols = units && floors ? Math.min(6, Math.max(2, Math.round(units / floors))) : 4
  const floorState = (floor) => highlights.find((h) => h.floor === floor)?.state
  const bandTone = (state) =>
    state === 'bad' ? 'bg-sev-red-tint' : state === 'warn' ? 'bg-sev-amber-tint' : 'bg-paper'
  const windowTone = (state) =>
    state === 'bad' ? 'bg-sev-red' : state === 'warn' ? 'bg-sev-amber' : state === 'you' ? 'bg-windowlight ring-1 ring-ink/40' : 'bg-canvas-deep'
  // Bands render top floor first; highlight floors are real floor numbers
  // mapped onto the shown bands only when the building fits uncapped —
  // a capped tower highlights its top band instead of lying about a floor.
  const capped = floors != null && floors > shownFloors
  const bandFloor = (band) => shownFloors - band
  const bandState = (band) => {
    if (!capped) return floorState(bandFloor(band))
    return band === 0 ? highlights.find((h) => h.floor != null)?.state : undefined
  }
  return (
    <figure className={`flex min-w-0 items-start gap-4 ${className}`}>
      <div role="img" aria-label={caption} className="w-32 shrink-0 sm:w-40">
        <div aria-hidden className="mx-auto h-3 w-3/4 rounded-t-[14px] bg-canvas-deep" />
        <div aria-hidden className="overflow-hidden rounded-[16px] border border-ink/12">
          {Array.from({ length: shownFloors }, (_, band) => {
            const state = bandState(band)
            return (
              <div key={band} className={`flex items-center justify-center gap-1.5 px-2 py-1.5 ${bandTone(state)} ${band > 0 ? 'border-t border-ink/8' : ''}`}>
                {Array.from({ length: cols }, (_, col) => (
                  <span key={col} className={`h-4 w-4 rounded-[5px] ${windowTone(state)}`} />
                ))}
              </div>
            )
          })}
          <div aria-hidden className="flex justify-center bg-canvas-deep/60 pb-0 pt-1.5">
            <span className="h-7 w-6 rounded-t-full bg-ink/70" />
          </div>
        </div>
        <div aria-hidden className="mx-auto mt-1 h-1.5 w-5/6 rounded-full bg-ink/15" />
      </div>
      <figcaption className="min-w-0 flex-1">
        {highlights.length > 0 && (
          <ul className="space-y-1.5 text-body-sm font-semibold">
            {highlights.map((h, i) => (
              <li key={`${h.label}-${i}`} className="flex min-w-0 items-center gap-1.5">
                {(h.state === 'bad' || h.state === 'warn') && (
                  <span aria-hidden className={`h-3 w-3 shrink-0 rounded-full ring-1 ring-ink/25 ${h.state === 'bad' ? 'bg-sev-red' : 'bg-sev-amber'}`} />
                )}
                <span className="min-w-0 leading-tight wrap-anywhere">{h.label}</span>
              </li>
            ))}
          </ul>
        )}
        {caption && <p className="mt-1.5 text-meta leading-snug text-ink/70">{caption}</p>}
      </figcaption>
    </figure>
  )
}

// "3 of 8 done": segmented pill (one segment per item, filled = done)
// + big fraction. With `segments` ({label, value, state}) the pill is
// proportional and each segment is worded in the legend — state 'bad'
// segments take the severity tint and their label carries the word.
export function ChecklistMeter({ done, total, label, display, segments, className = '' }) {
  const doneN = Number(done) || 0
  const totalN = Number(total) || 0
  const cells = segments?.length
    ? null
    : Array.from({ length: Math.min(48, Math.max(0, totalN)) }, (_, i) => i)
  return (
    <div className={`min-w-0 ${className}`}>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="num font-display text-h1 font-extrabold leading-none" dir="auto">
          {display ?? `${done}/${total}`}
        </span>
        {label && <span className="min-w-0 text-body-sm font-bold leading-tight wrap-anywhere">{label}</span>}
      </p>
      {segments?.length ? (
        <StackBar className="mt-3" segments={segments.map((s) => ({
          value: s.value,
          label: s.label,
          display: s.display ?? s.value,
          tone: s.tone || (s.state === 'bad' ? 'sevRed' : s.state === 'warn' ? 'sevAmber' : s.state === 'off' ? 'canvasDeep' : 'ink'),
          pattern: s.pattern || (s.state === 'warn' ? 'hatch' : s.state === 'off' ? 'dots' : 'solid'),
        }))} />
      ) : (
        <div aria-hidden className="mt-3 flex gap-1">
          {cells.map((i) => (
            <span key={i} className={`h-6 min-w-1 flex-1 rounded-full ${i < doneN ? 'bg-ink' : 'bg-canvas-deep ring-1 ring-ink/10'}`} />
          ))}
          {totalN === 0 && <span className="h-6 flex-1 rounded-full bg-canvas-deep" />}
        </div>
      )}
    </div>
  )
}

// Honest range: soft band low→high on a zero-baseline track, marker for
// "you" (the one windowlight). Never a fake point estimate: low/high
// labels are exact and printed at the band ends. Axis stays LTR.
export function RangeBar({ low, high, value, lowLabel, highLabel, valueLabel, className = '' }) {
  const lo = Math.min(low, value ?? low)
  const hi = Math.max(high, value ?? high)
  const scaleMax = hi > 0 ? hi * 1.08 : 1
  const pos = (v) => `${Math.min(100, Math.max(0, (v / scaleMax) * 100)).toFixed(2)}%`
  const clampLabel = (v) => `clamp(3rem, ${pos(v)}, calc(100% - 3rem))`
  return (
    <div className={`min-w-0 ${className}`} dir="ltr">
      <div className="relative h-14">
        {value != null && valueLabel && (
          <span
            className="num absolute top-0 max-w-32 -translate-x-1/2 text-center font-display text-h3 font-extrabold leading-tight wrap-anywhere"
            style={{ left: clampLabel(value) }}
          >
            {valueLabel}
          </span>
        )}
        <div aria-hidden className="absolute inset-x-0 top-9 h-6 -translate-y-1/2 rounded-full bg-canvas-deep" />
        <div
          aria-hidden
          className="absolute top-9 h-6 -translate-y-1/2 rounded-full bg-ink/70"
          style={{ left: pos(lo === low ? low : lo), width: `max(1.5rem, calc(${pos(high)} - ${pos(low)}))` }}
        />
        {value != null && (
          <span
            aria-hidden
            className="absolute top-9 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full bg-windowlight ring-2 ring-ink"
            style={{ left: pos(value) }}
          />
        )}
      </div>
      <div className="relative h-10 text-body-sm font-bold text-ink/80">
        <span className="absolute max-w-32 -translate-x-1/2 text-center leading-tight wrap-anywhere" style={{ left: clampLabel(low) }}>
          {lowLabel}
        </span>
        <span className="absolute max-w-32 -translate-x-1/2 text-center leading-tight wrap-anywhere" style={{ left: clampLabel(high) }}>
          {highLabel}
        </span>
      </div>
    </div>
  )
}

// The zero / unknown / error picture, same shape everywhere so
// "nothing" reads in one second. kind 'none': big 0 + empty pill track
// + calm label (zero is a result, not a blank). kind 'unknown'/'error':
// dashed tile + big "?" — absence of data is never dressed as zero.
// `value` overrides the big glyph (e.g. a localized 0).
export function EmptyPicture({ kind = 'none', label, caveat, icon: Icon, value, className = '' }) {
  const unknown = kind !== 'none'
  return (
    <div className={`min-w-0 ${className}`}>
      <div className="flex min-w-0 items-start gap-3">
        {Icon && (
          <span
            aria-hidden
            className={`icon-tile h-12 w-12 shrink-0 rounded-[18px] ${unknown ? 'border border-dashed border-ink/35 bg-paper text-ink/50' : ''}`}
          >
            <Icon size={24} strokeWidth={2} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <span className="num block font-display text-display font-extrabold leading-none" dir="auto">
            {value ?? (unknown ? '?' : '0')}
          </span>
          {label && <span className="mt-1.5 block text-body font-semibold leading-snug text-ink/85 wrap-anywhere">{label}</span>}
        </div>
      </div>
      <div
        aria-hidden
        className={`mt-4 h-6 rounded-full ${unknown ? 'border border-dashed border-ink/35 bg-paper' : 'bg-canvas-deep'}`}
      />
      {caveat && <p className="mt-3 text-body-sm leading-snug text-ink/70">{caveat}</p>}
    </div>
  )
}
