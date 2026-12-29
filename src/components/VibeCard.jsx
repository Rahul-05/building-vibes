import BrandMark from './BrandMark.jsx'
import { FlagDot } from './FlagSummary.jsx'
import { moodLabel } from '../lib/scoring.js'
import { APP_NAME } from '../lib/brand.js'
import ShareLink from './ShareLink.jsx'
import { useT } from '../i18n/index.jsx'

// Share card (Casual Windowlight): Stoop mark + wordmark, paper surface,
// severity dot+word+count tiles, disclaimer attached. No tint slab.
export default function VibeCard({ place, mood, counts }) {
  const t = useT()
  return (
    <section id="vibecard" aria-labelledby="vibecard-heading">
      <h2 id="vibecard-heading" className="mb-3 text-h2 font-bold">{t('vibecard.heading')}</h2>
      <div className="surface-card mx-auto max-w-sm bg-paper p-6">
        <p className="flex items-center gap-2 text-h3 font-bold tracking-[-0.02em]">
          <BrandMark className="h-7 w-7" /> {APP_NAME}
        </p>
        <div className="mt-4 min-w-0">
          <p className="text-h2 font-bold leading-tight">{moodLabel(mood, t)}</p>
          <p className="mt-1 font-semibold">{place.name}</p>
          <p className="text-body-sm text-ink/80">{place.borough}</p>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          {['red', 'yellow', 'green'].map((level) => (
            <div key={level} className="rounded-[20px] bg-canvas py-2">
              <p className="num font-display text-h2 font-extrabold">{t.num(counts[level])}</p>
              <p className="flex items-center justify-center gap-1 text-meta font-bold uppercase">
                <FlagDot level={level} size="h-2.5 w-2.5" /> {t(`level.${level}`)}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-center text-meta font-bold">{t('disclaimer')}</p>
      </div>
      <div className="mt-4 flex justify-center">
        <ShareLink place={place} withNote />
      </div>
    </section>
  )
}
