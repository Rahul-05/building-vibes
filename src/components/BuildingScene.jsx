// BuildingScene — the building is the chart (visual-first addendum,
// DESIGN.md). Parametric flat SVG from the Stoop mark's geometry: facade,
// window grid, arch door, stoop steps. Variants: brownstone / walkup /
// tower / house, or `auto` from PLUTO facts (floors/units/buildingClass).
//
// Tier A strict palette (binding): ink / canvas / canvas-deep / paper +
// windowlight + severity hues only. The facade tints proposed in the
// illustration spec are NOT adopted — no new facade tint without Rahul's
// sign-off. Hexes below mirror the index.css tokens (documented
// SVG-geometry constants, same exception class as BrandMark/Mascot).
//
// Rules enforced here, not left to callers:
// - No face, ever: decorative lit windows are capped at 3 (and ≤20% of the
//   grid), top row at most 1 lit, so windows + arch never read as eyes+nose.
// - No verdict posture: the building never tilts, leans, cracks, or droops
//   with severity. Only data windows light. (Mascot posture is separate
//   and quarantined to empty/help states.)
// - Deterministic: lit windows are seeded (BIN or scene id), never
//   Math.random, so re-renders, language switches, and print agree.
// - Data windows (`data={{ count, level }}`) light bottom-up, one severity
//   hue per figure, capped at the usable grid. The caller MUST pass a
//   visible `caption` stating count + unit (e.g. "8 open Class B
//   violations — each lit window is 1"); `usableWindows(variant)` lets the
//   caller word any "+n more" overflow in the visitor's language. Green is
//   not a data-window level: no all-clear celebration pictograms.
// - Static: no animation inside, so reduced-motion needs nothing here;
//   motion, if any, wraps the scene and explains a state change.
// - RTL: the SVG mirrors (stoop is symmetric; lit-window offset and door
//   bay flip with the page). Caption/label text lives outside the SVG and
//   never mirrors.

const INK = '#17263f'
const INK_SOFT = '#24344e' // illustration fills only, never body text
const CANVAS = '#faf6ec'
const CANVAS_DEEP = '#efe7d3'
const PAPER = '#fffdf7'
const WINDOWLIGHT = '#ffce1f'
const SEV = { red: '#e5483f', yellow: '#e8890c' }

// Facade geometry per variant in the 240×200 scene. Floors shown are capped
// (a tower draws 5 rows whether it has 7 or 40 floors): a pictogram of
// type, not a scale model — the exact floor count is text beside it.
const VARIANTS = {
  brownstone: { x: 60, y: 32, w: 120, h: 132, cols: 3, rows: 3, winW: 20, winH: 26, gapX: 18, gapY: 10, top: 48, doorW: 34, doorH: 52, cornice: true, stoop: 2 },
  walkup: { x: 48, y: 28, w: 144, h: 136, cols: 4, rows: 3, winW: 20, winH: 26, gapX: 14, gapY: 10, top: 44, doorW: 30, doorH: 48, cornice: true, stoop: 2, fireEscape: true },
  tower: { x: 68, y: 36, w: 104, h: 128, cols: 3, rows: 5, winW: 16, winH: 18, gapX: 16, gapY: 6, top: 46, doorW: 28, doorH: 36, cornice: false, stoop: 1, waterTower: true, canopy: true },
  house: { x: 56, y: 84, w: 128, h: 80, cols: 2, rows: 1, winW: 22, winH: 28, gapX: 44, gapY: 0, top: 100, doorW: 32, doorH: 52, cornice: false, stoop: 0, pitched: true },
}

export function variantFor({ floors, units, buildingClass } = {}) {
  if (buildingClass && /^A[1-5]/.test(String(buildingClass))) return 'house'
  if (floors != null && floors >= 7) return 'tower'
  if (floors != null && floors <= 2) return 'house'
  if (floors != null && floors >= 4 && units != null && units >= 8) return 'walkup'
  return 'brownstone' // unknown building = the logo's building
}

function layout(variant) {
  const v = VARIANTS[variant] || VARIANTS.brownstone
  const gridW = v.cols * v.winW + (v.cols - 1) * v.gapX
  const startX = v.x + (v.w - gridW) / 2
  const doorX = 120 - v.doorW / 2
  const doorY = v.y + v.h - v.doorH
  const windows = []
  for (let row = 0; row < v.rows; row += 1) {
    for (let col = 0; col < v.cols; col += 1) {
      const x = startX + col * (v.winW + v.gapX)
      const y = v.top + row * (v.winH + v.gapY)
      // No window behind the arch door.
      const behindDoor = x < doorX + v.doorW && x + v.winW > doorX && y < v.y + v.h && y + v.winH > doorY
      if (!behindDoor) windows.push({ row, col, x, y })
    }
  }
  return { v, windows, doorX, doorY }
}

// How many windows a data figure can light for this variant (caption math).
export function usableWindows(variant = 'brownstone', facts) {
  return layout(variant === 'auto' ? variantFor(facts) : variant).windows.length
}

// FNV-1a hash + mulberry32: small, stable across renders and languages.
function seededOrder(seed, n) {
  let h = 0x811c9dc5
  const s = String(seed ?? 'stoop')
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  let a = h >>> 0
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const order = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}

// Casual softening: fill-only facades (no ink outline), cornice/stoop
// bars at ink/25, dark windows ink/10. Building art lives only in hero /
// results hero / checker intro-or-outcome / empty states — never tiles.
const TONES = {
  ink: { facade: INK_SOFT, dark: CANVAS, darkOpacity: 0.25, door: CANVAS, trim: INK_SOFT, trimOpacity: 1, detail: CANVAS, detailOpacity: 0.4 },
  canvas: { facade: CANVAS_DEEP, dark: INK, darkOpacity: 0.1, door: PAPER, trim: INK, trimOpacity: 0.25, detail: INK, detailOpacity: 0.35 },
  paper: { facade: PAPER, dark: INK, darkOpacity: 0.1, door: CANVAS, trim: INK, trimOpacity: 0.25, detail: INK, detailOpacity: 0.35 },
}

// Props: variant ('auto' uses floors/units/buildingClass), tone
// ('ink'|'canvas'|'paper'), seed (BIN/scene id), lit (decorative count,
// clamped 0–3), data ({count, level:'red'|'yellow'} — mutually exclusive
// with lit), caption (visible text under the scene; required with data,
// stating count + unit), label (aria-label; omit when adjacent text
// carries the meaning and the scene is decorative), className (width).
export default function BuildingScene({
  variant = 'brownstone',
  floors,
  units,
  buildingClass,
  tone = 'ink',
  seed,
  lit = 1,
  data,
  caption,
  label,
  className = 'w-40',
}) {
  const resolved = variant === 'auto' ? variantFor({ floors, units, buildingClass }) : (VARIANTS[variant] ? variant : 'brownstone')
  const { v, windows, doorX, doorY } = layout(resolved)
  const c = TONES[tone] || TONES.ink
  const bottom = v.y + v.h

  // Which window indexes light, and in what fill.
  let litSet
  let litFill = WINDOWLIGHT
  if (data && data.count > 0) {
    litFill = SEV[data.level] || SEV.red
    // Bottom-up, inline-start first (the RTL mirror flips it with the page).
    const bottomUp = windows
      .map((w, i) => ({ ...w, i }))
      .sort((a, b) => b.row - a.row || a.col - b.col)
    litSet = new Set(bottomUp.slice(0, Math.min(data.count, windows.length)).map((w) => w.i))
  } else if (data) {
    litSet = new Set() // data count 0 lights nothing; no decorative fallback
  } else {
    const cap = Math.min(3, Math.floor(windows.length * 0.2) || 1, Math.max(0, lit))
    litSet = new Set()
    let topLit = 0
    for (const i of seededOrder(seed ?? resolved, windows.length)) {
      if (litSet.size >= cap) break
      if (windows[i].row === 0 && topLit >= 1) continue // face check
      if (windows[i].row === 0) topLit += 1
      litSet.add(i)
    }
  }

  const archR = v.doorW / 2
  const scene = (
    <svg
      viewBox="0 0 240 200"
      className="block h-auto w-full rtl:-scale-x-100"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {v.waterTower && (
        <g fill={INK_SOFT}>
          <path d="M146 16 L160 4 L174 16 Z" />
          <rect x="148" y="16" width="24" height="14" rx="3" />
          <rect x="152" y="30" width="4" height="8" />
          <rect x="164" y="30" width="4" height="8" />
        </g>
      )}
      {v.pitched && <path d={`M48 ${v.y} L120 ${v.y - 28} L192 ${v.y} Z`} fill={c.trim} opacity={c.trimOpacity} />}
      {v.cornice && <rect x={v.x - 8} y={v.y - 8} width={v.w + 16} height="10" rx="5" fill={c.trim} opacity={c.trimOpacity} />}
      <path
        d={`M${v.x} ${bottom} V${v.y + 12} a12 12 0 0 1 12-12 h${v.w - 24} a12 12 0 0 1 12 12 V${bottom} Z`}
        fill={c.facade}
      />
      {windows.map((w, i) => (
        <rect
          key={`${w.row}-${w.col}`}
          x={w.x}
          y={w.y}
          width={v.winW}
          height={v.winH}
          rx="5"
          fill={litSet.has(i) ? litFill : c.dark}
          opacity={litSet.has(i) ? 1 : c.darkOpacity}
        />
      ))}
      {v.fireEscape && (
        <g stroke={c.detail} strokeWidth="4" strokeLinecap="round" opacity={c.detailOpacity}>
          <line x1={v.x + 8} y1={v.top + v.winH + 8} x2={v.x + 78} y2={v.top + v.winH + 8} />
          <line x1={v.x + 8} y1={v.top + 2 * v.winH + 18} x2={v.x + 78} y2={v.top + 2 * v.winH + 18} />
          <line x1={v.x + 14} y1={v.top + 2 * v.winH + 18} x2={v.x + 44} y2={v.top + v.winH + 8} />
        </g>
      )}
      {v.canopy && <rect x={doorX - 8} y={doorY - 10} width={v.doorW + 16} height="8" rx="4" fill={c.trim} opacity={c.trimOpacity} />}
      <path
        d={`M${doorX} ${bottom} V${doorY + archR} a${archR} ${archR} 0 0 1 ${v.doorW} 0 V${bottom} Z`}
        fill={c.door}
      />
      {v.stoop >= 1 && <rect x={120 - (v.w / 2 + 12)} y={bottom + 2} width={v.w + 24} height="9" rx="4.5" fill={c.trim} opacity={c.trimOpacity} />}
      {v.stoop >= 2 && <rect x={120 - (v.w / 2 + 22)} y={bottom + 14} width={v.w + 44} height="9" rx="4.5" fill={c.trim} opacity={c.trimOpacity} />}
      {v.stoop === 0 && <rect x="88" y={bottom + 4} width="64" height="8" rx="4" fill={CANVAS_DEEP} />}
    </svg>
  )

  if (!caption) return <div className={`shrink-0 ${className}`}>{scene}</div>
  return (
    <figure className={`shrink-0 ${className}`}>
      {scene}
      <figcaption className="mt-2 text-body-sm font-semibold leading-snug">{caption}</figcaption>
    </figure>
  )
}
