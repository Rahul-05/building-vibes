// Brand mark (Stoop Sheet, Dec 29 2026): three chunky rounded skyline
// buildings standing on two stoop steps, no face ever — bubblegum side
// building, tall sky-deep center tower with sunny lit windows and an arched
// door, leaf side building, one sunny sun disc behind, on a paper tile.
// Flat Duolingo-style shapes, readable at 16px. Same geometry in
// favicon.svg and the OG image (scripts/make-og.py).
export default function BrandMark({ className = 'h-6 w-6' }) {
  return (
    <svg aria-hidden viewBox="0 0 64 64" className={`block shrink-0 ${className}`}>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="#ffffff" stroke="#26324b" strokeOpacity="0.14" strokeWidth="2" />
      <circle cx="48" cy="14" r="6.5" fill="#ffc800" />
      <path d="M9 50 V32 a6 6 0 0 1 6-6 h5 a6 6 0 0 1 6 6 v18 Z" fill="#ff86d0" />
      <path d="M38 50 V36 a6 6 0 0 1 6-6 h5 a6 6 0 0 1 6 6 v14 Z" fill="#8fdc5a" />
      <path d="M22 50 V16 a7 7 0 0 1 7-7 h6 a7 7 0 0 1 7 7 v34 Z" fill="#1479c9" />
      <rect x="27" y="15" width="4.5" height="4.5" rx="1.6" fill="#ffc800" />
      <rect x="33.5" y="15" width="4.5" height="4.5" rx="1.6" fill="#ffffff" />
      <rect x="27" y="23" width="4.5" height="4.5" rx="1.6" fill="#ffffff" />
      <rect x="33.5" y="23" width="4.5" height="4.5" rx="1.6" fill="#ffc800" />
      <rect x="13" y="34" width="4" height="4" rx="1.4" fill="#ffffff" />
      <rect x="46" y="38" width="4" height="4" rx="1.4" fill="#ffffff" />
      <path d="M28.5 50 V41 a3.5 3.5 0 0 1 7 0 v9 Z" fill="#eff6ec" />
      {/* stoop steps */}
      <rect x="14" y="50" width="36" height="3.5" rx="1.75" fill="#26324b" fillOpacity="0.75" />
      <rect x="10" y="54.5" width="44" height="3.5" rx="1.75" fill="#26324b" fillOpacity="0.45" />
    </svg>
  )
}
