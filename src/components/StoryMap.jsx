import { Suspense, lazy, useState } from 'react'
import { Box, X } from 'lucide-react'
import { useT } from '../i18n/index.jsx'

// Story map shell (chunk 4). This file is in the main bundle and stays tiny:
// heading, honest copy, and the tap target. MapLibre + footprints code live
// in StoryMapCanvas, dynamically imported ONLY when the visitor taps
// "Show the 3D map" (or the hero's "See in 3D") — never on results load,
// never on scroll. Coordinates come from the searched building only; there
// is no geolocation prompt anywhere in this feature.
const StoryMapCanvas = lazy(() => import('./StoryMapCanvas.jsx'))

function MapSkeleton({ label }) {
  return (
    <div aria-busy="true" className="surface-flat overflow-hidden">
      <div className="flex h-80 items-end justify-center gap-2 bg-cream p-6 sm:h-96" aria-hidden>
        {[38, 62, 100, 54, 78, 44].map((h, i) => (
          <div
            key={i}
            className={`w-10 animate-pulse rounded-t-[6px] border-2 border-ink/25 ${i === 2 ? 'bg-sunny/70' : 'bg-ink/10'}`}
            style={{ height: `${h}%` }}
          />
        ))}
      </div>
      <p className="p-4 text-body-sm font-bold" role="status">{label}</p>
    </div>
  )
}

// place: searched building (may carry lng/lat from GeoSearch or PLUTO).
// building: record.building (PLUTO facts: numFloors, lat/lng fallback).
// open/onOpenChange: lifted so the results hero button can open the map.
// onOpenBuilding({ bbl, bin }): open a tapped neighbor's record (App).
export default function StoryMap({ place, building, open, onOpenChange, onOpenBuilding }) {
  const t = useT()
  const [internalOpen, setInternalOpen] = useState(false)
  const isOpen = open ?? internalOpen
  const setOpen = onOpenChange ?? setInternalOpen
  const lng = place.lng ?? building?.lng
  const lat = place.lat ?? building?.lat
  const hasCoords = Number.isFinite(lng) && Number.isFinite(lat)

  return (
    <section id="map" aria-labelledby="map-heading" className="surface-card bg-paper p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] border-2 border-ink bg-bubblegum">
          <Box size={22} strokeWidth={2.5} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="map-heading" className="text-h2 font-extrabold">{t('map.heading')}</h2>
          <p className="mt-1 text-body-sm text-ink/80">{t('map.body')}</p>
          {/* Text equivalent: the map is never the only way to know this. */}
          <p className="mt-1 text-body-sm font-bold">{place.name}{place.borough ? ` · ${place.borough}` : ''}</p>
        </div>
        {isOpen && hasCoords && (
          <button type="button" onClick={() => setOpen(false)} className="btn-secondary press no-print shrink-0 px-3">
            <X aria-hidden size={18} strokeWidth={2.5} /> {t('map.close')}
          </button>
        )}
      </div>

      {!hasCoords ? (
        <p className="surface-flat mt-4 p-4 text-body-sm font-medium" role="note">{t('map.noCoords')}</p>
      ) : !isOpen ? (
        <div className="no-print mt-4">
          <button type="button" onClick={() => setOpen(true)} className="btn-primary press w-full sm:w-auto">
            <Box aria-hidden size={20} strokeWidth={2.5} /> {t('map.open')}
          </button>
          <p className="mt-2 text-meta text-ink/70">{t('map.privacy')}</p>
        </div>
      ) : (
        <div className="no-print mt-4">
          <Suspense fallback={<MapSkeleton label={t('map.loading')} />}>
            <StoryMapCanvas
              place={place}
              center={[lng, lat]}
              exactFloors={building?.numFloors ?? place.numFloors ?? null}
              onOpenBuilding={onOpenBuilding}
            />
          </Suspense>
        </div>
      )}
    </section>
  )
}
