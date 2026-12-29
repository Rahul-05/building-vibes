import { useT } from '../i18n/index.jsx'

// Vibe the mascot, quarantined (Windowlight, Dec 29 2026): ink facade,
// one lit window, arch door, step base — the logo geometry at character
// scale. Mood is posture/tilt only, never hue, never a face. Empty/help
// states only; never masthead, search, crisis, or severity surfaces.
// Static except a 200ms fade/slide in (CSS, reduced-motion safe); no GSAP,
// so the landing bundle does not carry it.
const POSTURE = {
  happy: 'rotate(-2 100 205)',
  mixed: 'rotate(1.5 100 205) translate(0 3)',
  worried: 'rotate(3 100 205) translate(0 6)',
  searching: 'rotate(-1 100 205)',
}

export default function Mascot({ mood = 'happy', className = '', title }) {
  const t = useT()
  return (
    <div className={`mascot-in shrink-0 ${className}`}>
      <svg viewBox="0 0 200 240" className="block h-full w-full" role="img" aria-label={title || t('mascot.vibe')}>
        <ellipse cx="100" cy="222" rx="56" ry="6" fill="#17263f" opacity="0.12" />
        <g transform={POSTURE[mood] || POSTURE.happy}>
          <path d="M55 175 V48 a18 18 0 0 1 18-18 h54 a18 18 0 0 1 18 18 v127 Z" fill="#17263f" />
          <rect x="112" y="55" width="26" height="26" rx="6" fill="#ffce1f" />
          <rect x="68" y="55" width="26" height="26" rx="6" fill="#f2f4ee" opacity="0.25" />
          <path d="M82 175 V136 a18 18 0 0 1 36 0 v39 Z" fill="#f2f4ee" />
          <rect x="40" y="175" width="120" height="12" rx="6" fill="#17263f" />
          <rect x="28" y="193" width="144" height="12" rx="6" fill="#17263f" />
        </g>
      </svg>
    </div>
  )
}
