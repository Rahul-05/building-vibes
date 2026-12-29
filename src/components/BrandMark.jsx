// Brand mark "the Stoop" (Windowlight, Dec 29 2026): one building, one
// lit window, one arch, two steps — four shapes, no face ever. Geometry
// per DESIGN.md; identical in favicon.svg, OG image, and PWA icons
// (scripts/make-og.py). Hexes mirror the index.css tokens.
export default function BrandMark({ className = 'h-6 w-6' }) {
  return (
    <svg aria-hidden viewBox="0 0 64 64" className={`block shrink-0 ${className}`}>
      <rect width="64" height="64" rx="14" fill="#ffce1f" />
      <path d="M18 48 V16 a6 6 0 0 1 6-6 h16 a6 6 0 0 1 6 6 v32 Z" fill="#17263f" />
      <rect x="34" y="18" width="8" height="8" rx="2" fill="#ffce1f" />
      <path d="M26 48 V38 a6 6 0 0 1 12 0 v10 Z" fill="#f2f4ee" />
      <rect x="14" y="48" width="36" height="4" rx="2" fill="#17263f" />
      <rect x="10" y="54" width="44" height="4" rx="2" fill="#17263f" />
    </svg>
  )
}
