import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { Box, Building2, MousePointerClick, Rotate3d } from 'lucide-react'
import { prefersReducedMotion } from '../lib/motion.js'
import { EmptyPicture, IconRow, InfoHead } from './VisualKit.jsx'
import { useT } from '../i18n/index.jsx'

// Story map shell. This file is in the main bundle and stays tiny: the
// tap target and honest copy. MapLibre + footprints code live in
// StoryMapCanvas, dynamically imported ONLY when the visitor taps
// "Show the 3D map" (or the hero's "See in 3D") — never on results
// load, never on scroll. Coordinates come from the searched building
// only; there is no geolocation prompt anywhere in this feature.
//
// The accordion row header is the title (no duplicated header here).
// Open, the map breaks out of the results column full-bleed and tall
// (.map-bleed / .story-map-box in index.css); the skeleton uses the
// identical box so nothing jumps. Closing (Close map pill, Esc, or
// collapsing the row) unmounts the canvas — GL context freed — and
// returns scroll + focus to the row.
const StoryMapCanvas = lazy(() => import('./StoryMapCanvas.jsx'))

function MapSkeleton({ label }) {
  return (
    <div aria-busy="true" className="map-bleed no-print">
      <div className="story-map-box relative flex items-end justify-center gap-2 overflow-hidden p-6" aria-hidden>
        {[38, 62, 100, 54, 78, 44].map((h, i) => (
          <div
            key={i}
            className={`w-10 animate-pulse rounded-t-[6px] border border-ink/25 ${i === 2 ? 'bg-link/70' : 'bg-ink/10'}`}
            style={{ height: `${h}%` }}
          />
        ))}
        <p className="absolute inset-x-0 top-16 mx-auto w-fit rounded-full border border-ink/15 bg-paper px-4 py-2 text-body-sm font-bold text-ink shadow-soft">
          {label}
        </p>
      </div>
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
  const sectionRef = useRef(null)
  const wasOpen = useRef(false)

  // Forgiving close: unmount the map, land back on the row with focus.
  const closeMap = useCallback(() => {
    setOpen(false)
    requestAnimationFrame(() => {
      const rowButton = document.querySelector('#map-heading button')
      rowButton?.focus({ preventScroll: true })
      document.getElementById('map')?.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'start',
      })
    })
  }, [setOpen])

  // Opening fills the screen: scroll the map's top to the viewport top
  // (once immediately, once after the accordion height animation).
  useEffect(() => {
    if (!isOpen || !hasCoords) {
      wasOpen.current = false
      return
    }
    if (wasOpen.current) return
    wasOpen.current = true
    const scroll = () => sectionRef.current
      ?.querySelector('.map-bleed')
      ?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
    const timers = [setTimeout(scroll, 60), setTimeout(scroll, 420)]
    return () => timers.forEach(clearTimeout)
  }, [isOpen, hasCoords])

  // Collapsing the accordion row closes the map too (frees the GL
  // context; no render work while hidden). Focus stays on the row
  // button the visitor just tapped, so no focus/scroll work here.
  // Only after the row has been seen expanded, so a hero/deep-link
  // open that lands before the row expands is not closed by mistake.
  useEffect(() => {
    if (!isOpen) return
    const rowButton = document.querySelector('#map-heading button')
    if (!rowButton || typeof MutationObserver === 'undefined') return
    let sawExpanded = rowButton.getAttribute('aria-expanded') === 'true'
    const observer = new MutationObserver(() => {
      const expanded = rowButton.getAttribute('aria-expanded') === 'true'
      if (expanded) sawExpanded = true
      else if (sawExpanded) setOpen(false)
    })
    observer.observe(rowButton, { attributes: true, attributeFilter: ['aria-expanded'] })
    return () => observer.disconnect()
  }, [isOpen, setOpen])

  // Publish the scrollbar-exact viewport width for the full-bleed box.
  useEffect(() => {
    if (!isOpen) return
    const publish = () => document.documentElement.style
      .setProperty('--vw', `${document.documentElement.clientWidth}px`)
    publish()
    window.addEventListener('resize', publish)
    return () => window.removeEventListener('resize', publish)
  }, [isOpen])

  if (!hasCoords) {
    return (
      <section ref={sectionRef} aria-label={t('map.heading')}>
        <EmptyPicture kind="unknown" label={t('info.exactNotFound')} caveat={t('map.noCoords')} icon={Rotate3d} />
      </section>
    )
  }

  if (!isOpen) {
    return (
      <section ref={sectionRef} aria-label={t('map.heading')} className="no-print">
        <InfoHead
          label={`${place.name}${place.borough ? ` · ${place.borough}` : ''}`}
          caveat={t('map.privacy')}
        >
          <IconRow
            items={[
              { icon: Building2, label: t('info.thisBuilding'), state: 'on', detail: place.name },
              { icon: Rotate3d, label: t('info.nearbyBuildings'), state: 'on' },
              { icon: MousePointerClick, label: t('info.tapBuilding'), state: 'on' },
            ]}
          />
        </InfoHead>
        <button type="button" onClick={() => setOpen(true)} className="btn-primary press mt-4 w-full sm:w-auto">
          <Box aria-hidden size={20} strokeWidth={2} /> {t('map.open')}
        </button>
        <p className="mt-3 text-body-sm text-ink/80">{t('map.body')}</p>
      </section>
    )
  }

  return (
    <section ref={sectionRef} aria-label={t('map.heading')}>
      <Suspense fallback={<MapSkeleton label={t('map.loadingStreets')} />}>
        <StoryMapCanvas
          place={place}
          center={[lng, lat]}
          exactFloors={building?.numFloors ?? place.numFloors ?? null}
          onOpenBuilding={onOpenBuilding}
          onClose={closeMap}
        />
      </Suspense>
    </section>
  )
}
