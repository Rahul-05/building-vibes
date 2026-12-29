// Lazy story-map chunk (chunk 4): MapLibre GL JS + NYC Building Footprints.
// Loaded only on the visitor's tap (see StoryMap.jsx). Nothing here is in
// the main bundle.
//
// Basemap choice, documented: PLAIN clay ground, no street basemap.
// OpenFreeMap would be free and keyless, but it adds tile/glyph payload of
// unknown size on cheap phones, a no-SLA third party, and viewport requests
// to a tile server on a site whose promise is nothing-stored. The clay
// model carries the identity (your building lit, neighbors tappable) with
// one small Socrata request (measured 7–46 KB gzip for a 400 m box) and
// zero tile traffic. Streets/labels are the honest gap; see the post-chunk-4
// critique. Attribution below covers NYC Open Data + MapLibre; no OSM data
// is used, so no OSM attribution is owed.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AttributionControl, Map as MapLibreMap, NavigationControl, ScaleControl,
  setWorkerCount, setWorkerUrl,
} from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { ArrowRight, ChevronDown, ChevronUp, List, LocateFixed } from 'lucide-react'
import { buildingsToGeoJson, fetchFootprints, floorBand } from '../data/footprints.js'
import { fetchPlaceByBbl } from '../data/pluto.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'

setWorkerUrl(workerUrl)
setWorkerCount(2) // cap worker memory on cheap phones; one small GeoJSON source

// Clay palette (Windowlight, map-only): canvas-family ground, warm stone
// neighbors, exact building link blue, selected ink, floor band ink.
// Windowlight leaves the map — it is not an action there. No severity
// paint on homes, ever — risk lives in the record, not on the map.
const CLAY = {
  ground: '#e9ede2',
  neighbor: ['interpolate', ['linear'], ['get', 'heightM'],
    0, '#efe9dc', 30, '#e3dac8', 100, '#cfc2a8', 300, '#b3a284'],
  exact: '#0f639e',
  selected: '#17263f',
  outline: 'rgba(23,38,63,0.30)',
  halo: '#0f639e',
  floor: '#17263f',
}

const ft = (m) => `${Math.round(m / 0.3048).toLocaleString('en-US')} ft`

export default function StoryMapCanvas({ place, center, exactFloors, onOpenBuilding }) {
  const t = useT()
  const reduceMotion = useMemo(() => prefersReducedMotion(), [])
  const dataSaver = useMemo(
    () => typeof navigator !== 'undefined' && Boolean(navigator.connection?.saveData),
    [],
  )
  const startFlat = reduceMotion || dataSaver
  const [status, setStatus] = useState('loading') // loading | ready | dataFail
  const [attempt, setAttempt] = useState(0)
  const [data, setData] = useState(null)
  const [view, setView] = useState(startFlat ? '2d' : '3d') // 3d | 2d | list
  const [webglFail, setWebglFail] = useState(false)
  const [selectedFid, setSelectedFid] = useState(null)
  const [selectedPlace, setSelectedPlace] = useState(null) // PLUTO identity for a tapped neighbor; undefined = loading
  const [floor, setFloor] = useState(null) // in-memory only; never URL, never storage
  const [sheetOpen, setSheetOpen] = useState(true)
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const identityCache = useRef(new Map())
  const selectedRef = useRef(null)
  const byFidRef = useRef(new Map())
  const selectRef = useRef(() => {})

  const buildings = data?.buildings || []
  const byFid = useMemo(() => new Map(buildings.map((b) => [b.fid, b])), [buildings])
  const selected = selectedFid ? byFid.get(selectedFid) || null : null
  selectedRef.current = selected
  const selectedFloors = selected?.isExact ? exactFloors : selectedPlace?.numFloors ?? null

  // ---- data ---------------------------------------------------------------
  useEffect(() => {
    const controller = new AbortController()
    setStatus('loading')
    fetchFootprints(
      { center, exactBin: place.bin, exactFloors },
      { signal: controller.signal },
    )
      .then((result) => {
        if (controller.signal.aborted) return
        setData(result)
        setSelectedFid(result.exact?.fid ?? null)
        setStatus('ready')
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('dataFail')
      })
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt])

  // ---- selection ----------------------------------------------------------
  const select = useCallback((building, { fly = false } = {}) => {
    if (!building) return
    setSelectedFid(building.fid)
    setFloor(null)
    setSheetOpen(true)
    if (building.isExact) {
      setSelectedPlace(null)
    } else if (building.bbl) {
      const cached = identityCache.current.get(building.bbl)
      if (cached !== undefined) {
        setSelectedPlace(cached)
      } else {
        setSelectedPlace(undefined)
        fetchPlaceByBbl(building.bbl, building.bin)
          .then((p) => {
            identityCache.current.set(building.bbl, p)
            if (selectedRef.current?.fid === building.fid) setSelectedPlace(p)
          })
          .catch(() => identityCache.current.set(building.bbl, null))
      }
    } else {
      setSelectedPlace(null)
    }
    const map = mapRef.current
    if (fly && map) {
      map.easeTo({
        center: building.centroid,
        zoom: Math.max(map.getZoom(), 16.6),
        duration: prefersReducedMotion() ? 0 : 700,
        padding: { bottom: 150 },
      })
    }
  }, [reduceMotion])

  // ---- map lifecycle ------------------------------------------------------
  useEffect(() => {
    if (status !== 'ready' || !data || !containerRef.current || mapRef.current) return
    // Explicit WebGL probe first: constructor failure behavior varies, and
    // a silent grey canvas is the one outcome we must never ship.
    const probe = document.createElement('canvas')
    const gl = probe.getContext('webgl2') || probe.getContext('webgl')
    if (!gl) {
      setWebglFail(true)
      setView('list')
      return
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    let map
    try {
      map = new MapLibreMap({
        container: containerRef.current,
        // Plain clay ground (see header): background + our footprints only.
        style: {
          version: 8,
          sources: {
            buildings: { type: 'geojson', data: buildingsToGeoJson(data.buildings), promoteId: 'fid' },
            halo: {
              type: 'geojson',
              data: data.exact
                ? { type: 'Feature', geometry: { type: 'Point', coordinates: data.exact.centroid }, properties: {} }
                : { type: 'FeatureCollection', features: [] },
            },
            floorBand: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
          },
          layers: [
            { id: 'ground', type: 'background', paint: { 'background-color': CLAY.ground } },
            {
              id: 'halo', type: 'circle', source: 'halo',
              paint: {
                'circle-radius': ['interpolate', ['linear'], ['zoom'], 14, 26, 17, 90, 18.5, 160],
                'circle-color': CLAY.halo, 'circle-opacity': 0.4, 'circle-blur': 1,
              },
            },
            {
              // Flat footprints: the 2D view, the ground shadow in 3D, and
              // the tap target when extrusion height is 0.
              id: 'buildings-flat', type: 'fill', source: 'buildings',
              paint: {
                'fill-color': ['case',
                  ['boolean', ['feature-state', 'selected'], false], CLAY.selected,
                  ['==', ['get', 'exact'], 1], CLAY.exact,
                  CLAY.neighbor],
                'fill-opacity': 0.55,
              },
            },
            {
              id: 'buildings-3d', type: 'fill-extrusion', source: 'buildings',
              paint: {
                'fill-extrusion-color': ['case',
                  ['boolean', ['feature-state', 'selected'], false], CLAY.selected,
                  ['==', ['get', 'exact'], 1], CLAY.exact,
                  CLAY.neighbor],
                'fill-extrusion-height': startFlat ? 0 : ['get', 'heightM'],
                'fill-extrusion-base': 0,
                'fill-extrusion-opacity': 0.96,
                'fill-extrusion-vertical-gradient': true,
              },
            },
            {
              id: 'buildings-outline', type: 'line', source: 'buildings',
              paint: { 'line-color': CLAY.outline, 'line-width': 1 },
            },
            {
              // Schematic floor band: translucent, never a dot on a window.
              id: 'floor-band', type: 'fill-extrusion', source: 'floorBand',
              paint: {
                'fill-extrusion-color': CLAY.floor,
                'fill-extrusion-height': ['get', 'top'],
                'fill-extrusion-base': ['get', 'base'],
                'fill-extrusion-opacity': 0.55,
              },
            },
          ],
        },
        center,
        zoom: 16.6,
        pitch: startFlat ? 0 : 50,
        bearing: 0,
        maxPitch: 60,
        minZoom: 14,
        maxZoom: 18.5,
        pitchWithRotate: true, // two-finger drag tilts, twist turns
        touchPitch: true,
        // Embedded in a scrolling page: one finger scrolls the page, two
        // fingers move/tilt the map. Tap still selects.
        cooperativeGestures: true,
        attributionControl: false, // our own visible attribution line below
        pixelRatio: Math.min(window.devicePixelRatio || 1, 1.75),
        canvasContextAttributes: { antialias: false },
        fadeDuration: reduceMotion ? 0 : 300,
        reduceMotion,
        locale: { 'CooperativeGesturesHandler.MobileHelpText': t('map.hint') },
      })
    } catch {
      // No WebGL (old device, blocked context): the list has the same
      // buildings; never a dead grey box.
      setWebglFail(true)
      setView('list')
      return
    }
    mapRef.current = map
    map.addControl(new NavigationControl({ visualizePitch: true }), 'top-right')
    map.addControl(new ScaleControl({ unit: 'imperial' }), 'bottom-left')
    map.addControl(new AttributionControl({ compact: true, customAttribution: 'NYC Open Data · MapLibre' }), 'bottom-right')

    map.on('click', (e) => {
      // 24 px tap tolerance; smallest footprint wins (a small building in
      // front of a tower is the one being tapped).
      const box = [
        [e.point.x - 12, e.point.y - 12],
        [e.point.x + 12, e.point.y + 12],
      ]
      const hits = map.queryRenderedFeatures(box, { layers: ['buildings-3d', 'buildings-flat'] })
      const candidates = [...new Map(hits.map((h) => [h.properties.fid, h])).keys()]
        .map((fid) => byFidRef.current.get(fid))
        .filter(Boolean)
        .sort((a, b) => a.area - b.area)
      if (candidates[0]) selectRef.current(candidates[0])
    })
    map.on('mouseenter', 'buildings-3d', () => { map.getCanvas().style.cursor = 'pointer' })
    map.on('mouseleave', 'buildings-3d', () => { map.getCanvas().style.cursor = '' })
    const canvas = map.getCanvas()
    const onContextLost = (e) => {
      e.preventDefault()
      setWebglFail(true)
      setView('list')
    }
    canvas.addEventListener('webglcontextlost', onContextLost)
    return () => {
      canvas.removeEventListener('webglcontextlost', onContextLost)
      map.remove() // free the GL context on leave
      mapRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, data])

  byFidRef.current = byFid
  selectRef.current = select

  // Feature-state highlight follows selection (in-place recolor; a duplicate
  // extrusion layer would z-fight).
  useEffect(() => {
    const map = mapRef.current
    if (!map || status !== 'ready') return
    const apply = () => {
      for (const b of buildings) {
        map.setFeatureState(
          { source: 'buildings', id: b.fid },
          { selected: b.fid === selectedFid && !b.isExact },
        )
      }
    }
    if (map.isStyleLoaded()) apply()
    else map.once('load', apply)
  }, [selectedFid, buildings, status])

  // 2D/3D toggle: pitch + extrusion height, instant under reduced motion.
  useEffect(() => {
    const map = mapRef.current
    if (!map || view === 'list') return
    const apply = () => {
      map.setPaintProperty('buildings-3d', 'fill-extrusion-height', view === '2d' ? 0 : ['get', 'heightM'])
      map.easeTo({ pitch: view === '2d' ? 0 : 50, duration: prefersReducedMotion() ? 0 : 600 })
      map.resize()
    }
    if (map.isStyleLoaded()) apply()
    else map.once('load', apply)
  }, [view, reduceMotion, status])

  // Floor band follows picker + selection.
  useEffect(() => {
    const map = mapRef.current
    if (!map || status !== 'ready') return
    const apply = () => {
      const source = map.getSource('floorBand')
      if (!source) return
      const band = selected && floor ? floorBand(selected.heightM, selectedFloors, floor) : null
      source.setData(band
        ? {
            type: 'Feature',
            geometry: selected.geometry,
            properties: { base: band.base, top: band.top },
          }
        : { type: 'FeatureCollection', features: [] })
    }
    if (map.isStyleLoaded()) apply()
    else map.once('load', apply)
  }, [floor, selected, selectedFloors, status])

  const resetView = () => {
    mapRef.current?.easeTo({
      center, zoom: 16.6, pitch: view === '2d' ? 0 : 50, bearing: 0,
      duration: prefersReducedMotion() ? 0 : 700,
    })
    if (data?.exact) select(data.exact)
  }

  // ---- render -------------------------------------------------------------
  if (status === 'loading') {
    return (
      <div aria-busy="true" className="surface-flat overflow-hidden">
        <div className="flex h-80 items-end justify-center gap-2 bg-canvas p-6 sm:h-96" aria-hidden>
          {[38, 62, 100, 54, 78, 44].map((h, i) => (
            <div key={i} className={`w-10 animate-pulse rounded-t-[6px] border-2 border-ink/25 ${i === 2 ? 'bg-link/70' : 'bg-ink/10'}`} style={{ height: `${h}%` }} />
          ))}
        </div>
        <p className="p-4 text-body-sm font-bold" role="status">{t('map.loading')}</p>
      </div>
    )
  }
  if (status === 'dataFail') {
    return (
      <div className="surface-flat p-4" role="alert">
        <p className="font-semibold">{t('map.dataFail')}</p>
        <button type="button" onClick={() => setAttempt((n) => n + 1)} className="btn-secondary press mt-3">
          {t('app.tryAgain')}
        </button>
        <p className="mt-3 text-meta text-ink/70">{t('map.attribution')}</p>
      </div>
    )
  }

  const selectedName = selected?.isExact
    ? place.name
    : selectedPlace?.name || selected?.name || (selected?.bin ? `BIN ${selected.bin}` : t('map.noIdentity'))
  const viewButtons = [
    { id: '3d', label: t('map.view3d') },
    { id: '2d', label: t('map.view2d') },
    { id: 'list', label: t('map.viewList'), icon: List },
  ]

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label={t('map.heading')} className="flex rounded-full border-2 border-ink bg-paper p-1">
          {viewButtons.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              disabled={webglFail && id !== 'list'}
              onClick={() => setView(id)}
              className={`flex min-h-11 items-center gap-1.5 rounded-full px-4 font-display text-body-sm font-extrabold disabled:opacity-50 ${view === id ? 'bg-windowlight shadow-ledge' : ''}`}
            >
              {Icon && <Icon aria-hidden size={16} strokeWidth={2.5} />}
              {label}
            </button>
          ))}
        </div>
        {view !== 'list' && !webglFail && (
          <button type="button" onClick={resetView} className="chip press">
            <LocateFixed aria-hidden size={16} strokeWidth={2.5} /> {t('map.resetView')}
          </button>
        )}
        <span className="text-meta font-bold text-ink/70">{t('map.nearbyCount', { count: t.num(data.total) })}</span>
      </div>

      {webglFail && (
        <p className="surface-flat mt-3 border-sev-amber p-4 font-semibold" role="alert">{t('map.webglFail')}</p>
      )}
      {!data.exact && (
        <p className="surface-flat mt-3 p-4 text-body-sm font-semibold" role="note">{t('map.noShape')}</p>
      )}
      {dataSaver && view === '2d' && !webglFail && (
        <p className="mt-2 text-meta text-ink/70">{t('map.dataSaver')}</p>
      )}
      {data.dropped > 0 && (
        <p className="mt-2 text-meta text-ink/70">
          {t('map.capped', { shown: t.num(buildings.length), total: t.num(data.total) })}
        </p>
      )}

      <div className="relative mt-3">
        {/* Map stays mounted under the list so the GL context survives
            view switches; it is freed on unmount. */}
        <div
          ref={containerRef}
          role="region"
          aria-label={`${t('map.heading')} — ${place.name}. ${t('map.hint')}`}
          className={`story-map h-[26rem] w-full overflow-hidden rounded-2xl border-2 border-ink/15 sm:h-[30rem] ${view === 'list' ? 'hidden' : ''}`}
        />
        {view !== 'list' && selected && (
          <div className="surface-card absolute inset-x-3 bottom-3 max-h-[62%] overflow-y-auto bg-paper p-4">
            <button
              type="button"
              onClick={() => setSheetOpen((v) => !v)}
              aria-expanded={sheetOpen}
              aria-label={sheetOpen ? t('map.less') : t('map.more')}
              className="mx-auto flex min-h-11 w-full items-center justify-center"
            >
              <span aria-hidden className="h-1.5 w-12 rounded-full bg-ink/30" />
              {sheetOpen
                ? <ChevronDown aria-hidden size={18} strokeWidth={2.5} className="ms-2" />
                : <ChevronUp aria-hidden size={18} strokeWidth={2.5} className="ms-2" />}
            </button>
            <SheetBody
              t={t}
              place={place}
              selected={selected}
              selectedName={selectedName}
              selectedPlace={selectedPlace}
              selectedFloors={selectedFloors}
              floor={floor}
              setFloor={setFloor}
              expanded={sheetOpen}
              onOpenBuilding={onOpenBuilding}
            />
          </div>
        )}
      </div>

      {view === 'list' && (
        <div className="mt-3">
          <h3 className="text-h3 font-extrabold">{t('map.listHeading')}</h3>
          <p className="mt-1 text-body-sm text-ink/70">{t('map.listNote')}</p>
          {selected && (
            <div className="surface-flat mt-3 p-4">
              <SheetBody
                t={t}
                place={place}
                selected={selected}
                selectedName={selectedName}
                selectedPlace={selectedPlace}
                selectedFloors={selectedFloors}
                floor={floor}
                setFloor={setFloor}
                expanded
                onOpenBuilding={onOpenBuilding}
              />
            </div>
          )}
          {buildings.length > 100 && (
            <p className="mt-2 text-meta text-ink/70">
              {t('map.capped', { shown: t.num(100), total: t.num(buildings.length) })}
            </p>
          )}
          <ul className="mt-3 max-h-96 space-y-2 overflow-y-auto pe-1">
            {buildings.slice(0, 100).map((b) => (
              <li key={b.fid}>
                <button
                  type="button"
                  onClick={() => select(b)}
                  aria-pressed={b.fid === selectedFid}
                  className={`surface-flat press flex min-h-12 w-full items-center gap-3 p-3 text-start ${b.fid === selectedFid ? 'selected-choice' : ''}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-display font-extrabold wrap-anywhere">
                      {b.isExact ? place.name : b.name || (b.bin ? `BIN ${b.bin}` : t('map.noIdentity'))}
                    </span>
                    <span className="block text-meta text-ink/70">
                      {b.isExact ? t('map.yours') : t('map.away', { meters: t.num(Math.round(b.distanceM)) })}
                      {' · '}{t('map.height', { height: ft(b.heightM) })}
                    </span>
                  </span>
                  <ArrowRight aria-hidden size={18} strokeWidth={2.5} className="shrink-0 rtl:-scale-x-100" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p aria-live="polite" className="sr-only">
        {selected ? t('map.selected', { name: selectedName }) : ''}
      </p>
      {view !== 'list' && <p className="mt-2 text-meta text-ink/70">{t('map.hint')}</p>}
      <p className="mt-1 text-meta text-ink/70">{t('map.privacy')}</p>
      <p className="mt-1 text-meta text-ink/70">{t('map.attribution')}</p>
    </div>
  )
}

// Bottom-sheet summary: identity first, facts second, floor band honesty
// always attached to the picker. Also rendered above the list so the list
// fallback carries the same information (never map-only).
function SheetBody({ t, place, selected, selectedName, selectedPlace, selectedFloors, floor, setFloor, expanded, onOpenBuilding }) {
  const canOpen = !selected.isExact && selected.bbl && onOpenBuilding
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-0 font-display text-h3 font-extrabold leading-tight">{selectedName}</p>
        {selected.isExact && (
          <span className="rounded-full border-2 border-ink bg-link px-2.5 text-paper py-0.5 text-meta font-bold">{t('map.yours')}</span>
        )}
      </div>
      {selected.isExact && <p className="mt-1 text-body-sm text-ink/80">{t('map.thisIsYours')}</p>}
      {!selected.isExact && selectedPlace === undefined && (
        <p className="mt-1 text-body-sm text-ink/70" role="status">{t('map.loading')}</p>
      )}
      {!selected.isExact && selectedPlace === null && selected.bbl && !selected.name && (
        <p className="mt-1 text-body-sm text-ink/70">{t('map.noAddress')}</p>
      )}
      {!selected.bin && <p className="mt-1 text-body-sm text-ink/70">{t('map.noIdentity')}</p>}
      {(selected.bin || selected.bbl) && (
        <p className="mt-1 text-meta text-ink/70" dir="ltr">
          {t('map.binBbl', { bin: selected.bin || '—', bbl: selected.bbl || '—' })}
        </p>
      )}
      {expanded && (
        <>
          <p className="mt-2 text-body-sm">
            {t('map.height', { height: ft(selected.heightM) })}
            {selected.yearBuilt ? ` · ${t('facts.built', { year: t.num(selected.yearBuilt) })}` : ''}
            {selectedFloors ? ` · ${t('map.floors', { floors: t.num(selectedFloors) })}` : ''}
          </p>
          {selected.heightEstimated && (
            <p className="mt-1 text-meta text-ink/70">{t('map.heightEstimated')}</p>
          )}
          {selectedFloors ? (
            <div className="mt-3">
              <label htmlFor={`map-floor-${selected.fid}`} className="text-body-sm font-bold">
                {t('map.floorPicker')}
              </label>
              <select
                id={`map-floor-${selected.fid}`}
                value={floor ?? ''}
                onChange={(e) => setFloor(e.target.value ? Number(e.target.value) : null)}
                className="mt-1 min-h-12 w-full rounded-2xl border-2 border-ink bg-paper px-3 font-display font-extrabold"
              >
                <option value="">{t('map.floorNone')}</option>
                {Array.from({ length: selectedFloors }, (_, i) => i + 1).map((f) => (
                  <option key={f} value={f}>{t('map.floorOption', { floor: t.num(f) })}</option>
                ))}
              </select>
              {floor && (
                <p className="mt-2 text-body-sm font-semibold" role="note">
                  {t('map.floorBand', { floor: t.num(floor), floors: t.num(selectedFloors) })}
                </p>
              )}
            </div>
          ) : (
            <p className="mt-2 text-meta text-ink/70">{t('map.floorUnknown')}</p>
          )}
        </>
      )}
      {canOpen && (
        <button
          type="button"
          onClick={() => onOpenBuilding(selectedPlace?.bbl === selected.bbl ? selectedPlace : { bbl: selected.bbl, bin: selected.bin })}
          className="btn-primary press mt-3 w-full sm:w-auto"
        >
          {t('map.openStory')} <ArrowRight aria-hidden size={18} strokeWidth={2.5} className="rtl:-scale-x-100" />
        </button>
      )}
    </div>
  )
}
