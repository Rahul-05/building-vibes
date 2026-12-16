// Brand mark (Skyline Civic, Dec 16 2026): three chunky rounded skyline
// buildings, no face ever — bubblegum side building, tall sky-deep center
// tower with sunny lit windows and an arched door, mint side building, one
// sunny sun disc behind, on a paper tile. Flat Duolingo-style shapes only,
// readable at 16px. Same geometry in favicon.svg and the OG image.
export default function BrandMark({ className = 'h-6 w-6' }) {
  return (
    <svg aria-hidden viewBox="0 0 64 64" className={`block shrink-0 ${className}`}>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="#ffffff" stroke="#26324b" strokeOpacity="0.14" strokeWidth="2" />
      <circle cx="47" cy="15" r="7" fill="#ffc800" />
      <path d="M8 56 V34 a6 6 0 0 1 6-6 h6 a6 6 0 0 1 6 6 v22 Z" fill="#ff86d0" />
      <path d="M38 56 V38 a6 6 0 0 1 6-6 h6 a6 6 0 0 1 6 6 v18 Z" fill="#8fdc5a" />
      <path d="M22 56 V18 a7 7 0 0 1 7-7 h6 a7 7 0 0 1 7 7 v38 Z" fill="#1479c9" />
      <rect x="27" y="17" width="4.5" height="4.5" rx="1.6" fill="#ffc800" />
      <rect x="33.5" y="17" width="4.5" height="4.5" rx="1.6" fill="#ffffff" />
      <rect x="27" y="25" width="4.5" height="4.5" rx="1.6" fill="#ffffff" />
      <rect x="33.5" y="25" width="4.5" height="4.5" rx="1.6" fill="#ffc800" />
      <rect x="12.5" y="36" width="4" height="4" rx="1.4" fill="#ffffff" />
      <rect x="45.5" y="40" width="4" height="4" rx="1.4" fill="#ffffff" />
      <path d="M28.5 56 V46 a3.5 3.5 0 0 1 7 0 v10 Z" fill="#eff6ec" />
    </svg>
  )
}
