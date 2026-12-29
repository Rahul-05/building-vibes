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
        <span className="mt-1 block text-body-sm font-semibold leading-snug">{label}</span>
        {caveat && <span className="mt-0.5 block text-body-sm leading-snug text-ink/70">{caveat}</span>}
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
            <li key={s.label} className="flex min-w-0 items-center gap-1.5 text-body-sm font-semibold">
              <span
                aria-hidden
                className={`h-3.5 w-3.5 shrink-0 rounded-full border-2 border-ink/70 ${TONES[s.tone] || TONES.ink}`}
                style={patternStyle(s.pattern)}
              />
              <span className="min-w-0 leading-tight wrap-anywhere">
                {s.label} · <span className="num font-display font-extrabold">{s.display ?? s.value}</span>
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
    <ul className={`min-w-0 space-y-3 ${className}`}>
      {rows.map((r) => (
        <li key={r.label} className="min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="min-w-0 text-body-sm font-semibold leading-snug wrap-anywhere">{r.label}</span>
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
          <p className="mt-0.5 min-w-0 font-semibold leading-snug wrap-anywhere">{e.label}</p>
          {e.detail && <p className="mt-0.5 min-w-0 text-body-sm leading-snug text-ink/70 wrap-anywhere">{e.detail}</p>}
        </li>
      ))}
    </ol>
  )
}
