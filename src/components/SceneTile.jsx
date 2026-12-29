import BuildingScene from './BuildingScene.jsx'

// ToolScene — the atlas/row identity (visual chunks 3–4, DESIGN.md
// visual-first addendum): one flat building + one prop icon in a paper
// badge at the stoop corner. Identity is scene + words, never hue, and
// tiles carry NO yellow at all — no lit window here (lit=0), so 28 tiles
// never compete with the region's one windowlight action. Crisis tiles
// use the same calm scene; severity hues never appear in a tile.
// Decorative: the title/body beside it carry the meaning for screen
// readers and second-language readers alike (icon-only is banned).
// RTL: the scene mirrors inside BuildingScene; the badge sits at the
// logical end corner. Static — reduced-motion satisfied by construction.
export function ToolScene({ icon: Icon, variant = 'brownstone', tone = 'canvas', seed, className = 'w-24', badgeClassName = 'h-8 w-8', iconSize = 16 }) {
  return (
    <span aria-hidden className={`relative inline-block shrink-0 ${className}`}>
      <BuildingScene variant={variant} tone={tone} seed={seed} lit={0} className="w-full" />
      {Icon && (
        <span className={`absolute -bottom-1 -end-1 grid place-items-center rounded-full border-2 border-ink bg-paper text-ink ${badgeClassName}`}>
          <Icon size={iconSize} strokeWidth={2.5} />
        </span>
      )}
    </span>
  )
}

// Deterministic variant for record rows, keyed by section id so the same
// row always draws the same building (recognition, not decoration).
const ROW_VARIANTS = ['brownstone', 'walkup', 'tower', 'brownstone', 'walkup', 'house']
export function rowVariant(id = '') {
  let h = 0
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return ROW_VARIANTS[h % ROW_VARIANTS.length]
}
