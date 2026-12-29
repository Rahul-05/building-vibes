import Mascot from './Mascot.jsx'
import { moodLabel } from '../lib/scoring.js'
import { APP_NAME } from '../lib/brand.js'
import ShareLink from './ShareLink.jsx'
import { useT } from '../i18n/index.jsx'

// Contrasting backgrounds so the mascot (whose body color tracks mood) always pops.
const MOOD_BG = { happy: 'bg-mint/45', mixed: 'bg-tangerine/15', worried: 'bg-tomato/12' }

// Static share card (Phase 1). Phase 2: export to image / share link.
export default function VibeCard({ place, mood, counts }) {
  const t = useT()
  return (
    <section id="vibecard" aria-labelledby="vibecard-heading">
      <h2 id="vibecard-heading" className="mb-3 text-h2 font-extrabold">{t('vibecard.heading')}</h2>
      <div className={`surface-card relative mx-auto max-w-sm p-5 sm:p-6 ${MOOD_BG[mood]}`}>
        {/* decorative shapes, clipped to the card on their own layer so the mascot never is */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[25px]">
          <div className="absolute -end-10 -top-10 h-36 w-36 rounded-full border-2 border-ink/10 bg-paper/50" />
          <div className="absolute -bottom-8 -start-6 h-24 w-24 rotate-12 rounded-[30%] border-2 border-ink/10 bg-mint/60" />
        </div>

        <p className="relative font-display text-sm font-extrabold uppercase tracking-[0.2em]">{APP_NAME}</p>
        <div className="relative mt-2 flex items-center gap-3">
          <div className="shrink-0 overflow-visible py-1">
            <Mascot mood={mood} className="h-24 w-24 sm:h-28 sm:w-28" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-2xl font-extrabold leading-tight">{moodLabel(mood, t)}</p>
            <p className="mt-1 text-body-sm font-semibold">{place.name}</p>
            <p className="text-body-sm text-ink/80">{place.borough}</p>
          </div>
        </div>

        <div className="relative mt-4 grid grid-cols-3 gap-2 text-center">
          {[['red', 'bg-tomato/12'], ['yellow', 'bg-tangerine/15'], ['green', 'bg-mint/45']].map(([level, bg]) => (
            <div key={level} className={`rounded-2xl border-2 border-ink py-2 ${bg}`}>
              <p className="font-display text-2xl font-extrabold">{t.num(counts[level])}</p>
              <p className="text-meta font-bold uppercase">{t(`level.${level}`)}</p>
            </div>
          ))}
        </div>
        <p className="relative mt-4 text-center text-meta font-bold">{t('disclaimer')}</p>
      </div>
      <div className="mt-4 flex justify-center">
        <ShareLink place={place} withNote />
      </div>
    </section>
  )
}
