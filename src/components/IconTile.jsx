// IconTile — restored tool identity (casual audit §2.1). The meaningful
// Lucide icon is first-class again: 48px warm-sand tile, 24px stroke-2
// ink icon, no border, no building illustration, no yellow. Crisis rows
// 52/26, accordion rows 44/22, featured 56/28. Decorative: the title and
// body beside it carry the meaning (icon-only is banned).
const SIZES = {
  standard: { tile: 'h-12 w-12 rounded-[18px]', icon: 24 },
  crisis: { tile: 'h-[52px] w-[52px] rounded-[18px]', icon: 26 },
  row: { tile: 'h-11 w-11 rounded-[20px]', icon: 22 },
  featured: { tile: 'h-14 w-14 rounded-[20px]', icon: 28 },
}

export default function IconTile({ icon: Icon, size = 'standard', className = '' }) {
  if (!Icon) return null
  const s = SIZES[size] || SIZES.standard
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center bg-canvas-deep text-ink ${s.tile} ${className}`}>
      <Icon size={s.icon} strokeWidth={2} />
    </span>
  )
}
