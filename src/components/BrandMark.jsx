// Brand mark "the Stoop" (Windowlight, refined Dec 29 2026): one
// building, one lit window, one arch, two steps — four shapes, no face
// ever. The facade fills the tile (36×38 of 64, near-square brownstone
// proportions) so the yellow reads as a lit frame, not a giant field
// the building floats in; the window is a vertical 9×11 rect (a window,
// not a dot) offset to the end side, the arch is taller, and the steps
// step out 3px a side instead of skirting wider than the facade.
// Geometry per DESIGN.md; identical in favicon.svg, OG image, and PWA
// icons (scripts/make-og.py). Hexes mirror the index.css tokens.
// 16px: facade ≈9px block, window ≈2×3px light, arch ≈3px notch,
// steps merge into one base bar.
export default function BrandMark({ className = 'h-6 w-6' }) {
  return (
    <svg aria-hidden viewBox="0 0 64 64" className={`block shrink-0 ${className}`}>
      <rect width="64" height="64" rx="12" fill="#ffce1f" />
      <path d="M14 46 V13 a5 5 0 0 1 5-5 h26 a5 5 0 0 1 5 5 v33 Z" fill="#17263f" />
      <rect x="36" y="15" width="9" height="11" rx="2.5" fill="#ffce1f" />
      <path d="M26 46 V37 a6 6 0 0 1 12 0 v9 Z" fill="#f2f4ee" />
      <rect x="11" y="46" width="42" height="4" rx="2" fill="#17263f" />
      <rect x="8" y="52" width="48" height="4" rx="2" fill="#17263f" />
    </svg>
  )
}
