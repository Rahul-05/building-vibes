// Lazy story-map chunk: MapLibre GL JS + OpenFreeMap vector basemap +
// NYC Building Footprints. Loaded only on the visitor's tap (see
// StoryMap.jsx). Nothing here is in the main bundle.
//
// "Streets 3D" (Dec 29, 2026, spec: map-3d-research.md Phase 1): the
// OpenFreeMap positron style is fetched and mutated to the Hub clay /
// Windowlight palette (canvas ground, stone neighbors, exact building
// link blue, selected/floor ink, windowlight never on the map), streets /
// labels / water / parks kept, OSM render_height context extrusions
// citywide, and the authoritative NYC footprints (BIN/BBL identity) in a
// 400 m box on top, refetched as the visitor pans. No key, no signup, no
// Google tiles. If OpenFreeMap is unreachable (style fetch fails/times
// out, or tiles error before any tile loads) we fall back to the plain
// clay model — never a dead grey box. Privacy, stated in copy: opening
// the map sends the viewed area to OpenFreeMap + NYC Open Data; nothing
// is stored by us, no geolocation anywhere.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AttributionControl, FullscreenControl, Map as MapLibreMap, NavigationControl,
  ScaleControl, setWorkerCount, setWorkerUrl,
} from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { ArrowRight, ChevronDown, ChevronUp, List, LocateFixed, Map as MapIcon } from 'lucide-react'
import { buildingsToGeoJson, distanceM, fetchFootprints, floorBand } from '../data/footprints.js'
import { fetchPlaceByBbl } from '../data/pluto.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { useT } from '../i18n/index.jsx'

setWorkerUrl(workerUrl)
setWorkerCount(2) // cap worker memory on cheap phones

const BASEMAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron'
const STYLE_TIMEOUT_MS = 4000
const REFETCH_AFTER_M = 250 // pan this far from the last footprint fetch
const NYC_BOUNDS = [[-74.32, 40.44], [-73.64, 40.96]]

// Clay palette (Windowlight, map-only): canvas ground, warm stone
// neighbors, exact building link blue (exact token #0F639E), selected
// ink, floor band ink. Windowlight leaves the map — it is not an action
// there. No severity paint on homes, ever. Park/water tints are muted
// cartography in the canvas family, not severity hues.
const CLAY = {
  ground: '#f2f4ee', // canvas token
  groundDeep: '#e9ede2',
  park: '#dde8d2',
  wood: '#d3e0c8',
  water: '#b9d2e0',
  waterway: '#9dbfd2',
  waterLabel: '#35607e',
  road: '#ffffff',
  roadCasing: '#d8d2c2',
  roadSubtle: '#e3e0d4',
  rail: '#c9c4b4',
  boundary: 'rgba(23,38,63,0.35)',
  neighbor: ['interpolate', ['linear'], ['get', 'heightM'],
    0, '#efe9dc', 30, '#e3dac8', 100, '#cfc2a8', 300, '#b3a284'],
  contextNeighbor: ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 6],
    0, '#efe9dc', 30, '#e3dac8', 100, '#cfc2a8', 300, '#b3a284'],
  exact: '#0f639e',
  selected: '#17263f',
  outline: 'rgba(23,38,63,0.30)',
  halo: '#0f639e',
  floor: '#17263f',
  label: '#17263f',
  labelHalo: 'rgba(255,255,255,0.88)',
}

const SKY = {
  'sky-color': '#d7e6ee',
  'horizon-color': '#f2f4ee',
  'fog-color': '#e9ede2',
  'sky-horizon-blend': 0.6,
  'horizon-fog-blend': 0.5,
  'fog-ground-blend': 0.5,
  'atmosphere-blend': 0.4,
}

// Identity extrusions sit 0.4 m proud so a context (OSM) duplicate that
// straddles the identity box edge is swallowed instead of z-fighting.
// Visual only; heights in the sheet come from the record, not the mesh.
const IDENTITY_HEIGHT = ['+', ['get', 'heightM'], 0.4]
const CONTEXT_HEIGHT = ['interpolate', ['linear'], ['zoom'],
  14.5, 0, 15.5, ['coalesce', ['get', 'render_height'], 6]]

const ft = (m) => `${Math.round(m / 0.3048).toLocaleString('en-US')} ft`

// Identity box as a GeoJSON polygon, for the context layer's `within`
// filter (no double-draw where identity buildings stand). Slightly
// wider than the 400 m fetch box so straddlers are covered.
function boxPolygon([lng, lat], halfM = 230) {
  const dLat = halfM / 111320
  const dLng = halfM / (111320 * Math.cos((lat * Math.PI) / 180))
  return {
    type: 'Polygon',
    coordinates: [[
      [lng - dLng, lat - dLat], [lng + dLng, lat - dLat],
      [lng + dLng, lat + dLat], [lng - dLng, lat + dLat],
      [lng - dLng, lat - dLat],
    ]],
  }
}

function identitySources(data, placeName) {
  return {
    buildings: { type: 'geojson', data: buildingsToGeoJson(data.buildings), promoteId: 'fid' },
    halo: {
      type: 'geojson',
      data: data.exact
        ? { type: 'Feature', geometry: { type: 'Point', coordinates: data.exact.centroid }, properties: {} }
        : { type: 'FeatureCollection', features: [] },
    },
    floorBand: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    exactLabel: {
      type: 'geojson',
      data: data.exact
        ? { type: 'Feature', geometry: { type: 'Point', coordinates: data.exact.centroid }, properties: { name: placeName } }
        : { type: 'FeatureCollection', features: [] },
    },
  }
}

function identityLayers(flat) {
  return [
    {
      id: 'halo', type: 'circle', source: 'halo',
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 14, 26, 17, 90, 18.5, 160],
        'circle-color': CLAY.halo, 'circle-opacity': 0.35, 'circle-blur': 1,
      },
    },
    {
      // Flat footprints: the 2D view, the ground shadow in 3D, and the
      // tap target when extrusion height is 0.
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
        'fill-extrusion-height': flat ? 0 : IDENTITY_HEIGHT,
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
  ]
}

function contextLayer(flat, fetchCenter) {
  return {
    id: 'context-buildings',
    type: 'fill-extrusion',
    source: 'openmaptiles',
    'source-layer': 'building',
    minzoom: 14.5,
    filter: ['all',
      ['!=', ['get', 'hide_3d'], true],
      ['!', ['within', boxPolygon(fetchCenter)]],
    ],
    paint: {
      'fill-extrusion-color': CLAY.contextNeighbor,
      'fill-extrusion-height': flat ? 0 : CONTEXT_HEIGHT,
      'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
      'fill-extrusion-opacity': 1,
      'fill-extrusion-vertical-gradient': true,
    },
  }
}

// Plain clay fallback style: background + identity buildings only.
function clayStyle(data, placeName, flat) {
  return {
    version: 8,
    sources: identitySources(data, placeName),
    layers: [
      { id: 'ground', type: 'background', paint: { 'background-color': CLAY.groundDeep } },
      ...identityLayers(flat),
    ],
    sky: SKY,
  }
}

// Fetch-and-mutate the positron style defensively by layer type /
// source-layer (layer IDs verified at build time Dec 29, 2026, but never
// trusted blind — a renamed layer degrades to a recolor miss, not a
// crash). Throws on anything unexpected; caller falls back to clay.
function streetsStyle(raw, data, placeName, flat, fetchCenter) {
  const style = JSON.parse(raw)
  if (style.version !== 8 || !style.sources?.openmaptiles || !Array.isArray(style.layers)) {
    throw new Error('unexpected basemap style')
  }
  // Drop the natural-earth raster (payload + off-palette) and any layer
  // that used it; drop the style's own flat building fill (replaced by
  // context extrusions + identity footprints); hide POI / house-number
  // labels if a future style adds them (calm + cheap phones).
  delete style.sources.ne2_shaded
  const layers = []
  for (const layer of style.layers) {
    const sl = layer['source-layer'] || ''
    if (layer.source === 'ne2_shaded') continue
    if (sl === 'building' && layer.type === 'fill') continue
    if (layer.type === 'symbol' && (sl === 'poi' || sl === 'housenumber')) continue
    const paint = { ...(layer.paint || {}) }
    const layout = { ...(layer.layout || {}) }
    if (layer.type === 'background') {
      paint['background-color'] = CLAY.ground
    } else if (layer.type === 'fill') {
      if (sl === 'water') paint['fill-color'] = CLAY.water
      else if (sl === 'park') paint['fill-color'] = CLAY.park
      else if (sl === 'landcover') paint['fill-color'] = /wood/.test(layer.id) ? CLAY.wood : CLAY.ground
      else if (sl === 'landuse') paint['fill-color'] = '#eceee6'
      else if (sl === 'aeroway') paint['fill-color'] = CLAY.groundDeep
      else if (sl === 'transportation') paint['fill-color'] = CLAY.ground
    } else if (layer.type === 'line') {
      if (sl === 'waterway') paint['line-color'] = CLAY.waterway
      else if (sl === 'boundary') paint['line-color'] = CLAY.boundary
      else if (sl === 'transportation' || sl === 'aeroway') {
        if (/casing/.test(layer.id)) paint['line-color'] = CLAY.roadCasing
        else if (/subtle/.test(layer.id)) paint['line-color'] = CLAY.roadSubtle
        else if (/railway/.test(layer.id)) paint['line-color'] = /dash/.test(layer.id) ? CLAY.ground : CLAY.rail
        else if (/tunnel/.test(layer.id)) paint['line-color'] = '#e9e7dd'
        else paint['line-color'] = CLAY.road
      }
    } else if (layer.type === 'symbol') {
      const isWater = sl === 'water_name' || sl === 'waterway'
      if ('text-color' in paint || layout['text-field']) {
        paint['text-color'] = isWater ? CLAY.waterLabel : CLAY.label
        paint['text-halo-color'] = CLAY.labelHalo
        paint['text-halo-width'] = 1.2
      }
      // Labels stay readable tilted; collision still culls density.
      layout['text-pitch-alignment'] = 'viewport'
    }
    layers.push({ ...layer, paint, layout })
  }
  // Identity + context below the first symbol layer so street/place
  // labels draw over roofs; the exact-building label goes on top.
  const firstSymbol = layers.findIndex((l) => l.type === 'symbol')
  const insertAt = firstSymbol === -1 ? layers.length : firstSymbol
  layers.splice(insertAt, 0, contextLayer(flat, fetchCenter), ...identityLayers(flat))
  layers.push({
    id: 'exact-label', type: 'symbol', source: 'exactLabel', minzoom: 15.5,
    layout: {
      'text-field': ['get', 'name'],
      'text-font': ['Noto Sans Bold'],
      'text-size': 13,
      'text-max-width': 12,
      'text-offset': [0, -1.4],
      'text-anchor': 'bottom',
      'text-pitch-alignment': 'viewport',
      'text-allow-overlap': true,
      'text-ignore-placement': true,
    },
    paint: {
      'text-color': CLAY.exact,
      'text-halo-color': 'rgba(255,255,255,0.92)',
      'text-halo-width': 1.6,
    },
  })
  return {
    ...style,
    sources: { ...style.sources, ...identitySources(data, placeName) },
    layers,
    sky: SKY,
  }
}

// In-memory only cache of the raw style text (nothing stored).
let cachedStyleText = null
async function fetchBasemapStyleText() {
  if (cachedStyleText) return cachedStyleText
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), STYLE_TIMEOUT_MS)
  try {
    const res = await fetch(BASEMAP_STYLE_URL, { signal: controller.signal })
    if (!res.ok) throw new Error(`basemap style ${res.status}`)
    cachedStyleText = await res.text()
    return cachedStyleText
  } finally {
    clearTimeout(timer)
  }
}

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
  const [selectedPlace, setSelectedPlace] = useState(null)
  const [floor, setFloor] = useState(null) // in-memory only; never URL, never storage
  const [sheetOpen, setSheetOpen] = useState(true)
  // Streets basemap: on unless Data Saver (clay-first + explicit
  // "Load streets" tap). basemapNote = streets wanted but unavailable.
  const [streetsWanted, setStreetsWanted] = useState(!dataSaver)
  const [basemapNote, setBasemapNote] = useState(false)
  const [loadingHere, setLoadingHere] = useState(false)
  const [mapEpoch, setMapEpoch] = useState(0) // recreate map (streets on/off)
  const [styleReady, setStyleReady] = useState(0)
  const containerRef = useRef(null)
  const wrapRef = useRef(null)
  const mapRef = useRef(null)
  const identityCache = useRef(new Map())
  const selectedRef = useRef(null)
  const selectedFidRef = useRef(null)
  const byFidRef = useRef(new Map())
  const selectRef = useRef(() => {})
  const dataRef = useRef(null)
  const cameraRef = useRef(null) // preserved across streets on/off recreates
  const fetchCenterRef = useRef(center)
  const refetchRef = useRef({ controller: null, timer: null })
  const viewRef = useRef(view)
  const appliedViewRef = useRef(null)
  viewRef.current = view
  dataRef.current = data
  selectedFidRef.current = selectedFid

  const buildings = data?.buildings || []
  const byFid = useMemo(() => new Map(buildings.map((b) => [b.fid, b])), [buildings])
  const selected = selectedFid ? byFid.get(selectedFid) || null : null
  selectedRef.current = selected
  const selectedFloors = selected?.isExact ? exactFloors : selectedPlace?.numFloors ?? null

  // ---- initial data -------------------------------------------------------
  useEffect(() => {
    const controller = new AbortController()
    setStatus('loading')
    fetchCenterRef.current = center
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

  // ---- refetch-on-pan: identity follows the camera ------------------------
  const refetchHere = useCallback((mapCenter) => {
    const prev = dataRef.current
    if (!prev) return
    refetchRef.current.controller?.abort()
    const controller = new AbortController()
    refetchRef.current.controller = controller
    setLoadingHere(true)
    fetchFootprints(
      { center: mapCenter, exactBin: place.bin, exactFloors },
      { signal: controller.signal },
    )
      .then((result) => {
        if (controller.signal.aborted) return
        // The searched building and the current selection always stay,
        // even after panning across the city.
        const keep = [prev.exact, prev.buildings.find((b) => b.fid === selectedFidRef.current)]
          .filter(Boolean)
        const seen = new Set()
        const merged = []
        for (const b of [...keep, ...result.buildings]) {
          if (seen.has(b.fid)) continue
          seen.add(b.fid)
          merged.push(b)
        }
        fetchCenterRef.current = mapCenter
        setData({ ...result, buildings: merged, exact: prev.exact || result.exact })
        setLoadingHere(false)
      })
      .catch(() => {
        // Keep the buildings already shown; a failed pan refetch never
        // blanks the map or the sheet.
        if (!controller.signal.aborted) setLoadingHere(false)
      })
  }, [place.bin, exactFloors])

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
  }, [])

  // ---- map lifecycle ------------------------------------------------------
  const ready = status === 'ready'
  useEffect(() => {
    if (!ready || !containerRef.current || mapRef.current) return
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

    let cancelled = false
    let map = null
    let tileLoaded = false
    let tileErrors = 0
    let fellBack = false
    const flat = viewRef.current === '2d'
    const camera = cameraRef.current || {
      center, zoom: 16.6, pitch: flat ? 0 : 52, bearing: 0,
    }

    const build = async () => {
      let style
      let streets = false
      if (streetsWanted) {
        try {
          const raw = await fetchBasemapStyleText()
          style = streetsStyle(raw, dataRef.current, place.name, flat, fetchCenterRef.current)
          streets = true
        } catch {
          style = clayStyle(dataRef.current, place.name, flat)
          if (!cancelled) setBasemapNote(true)
        }
      } else {
        style = clayStyle(dataRef.current, place.name, flat)
      }
      if (cancelled || !containerRef.current) return
      const inBounds = center[0] > NYC_BOUNDS[0][0] && center[0] < NYC_BOUNDS[1][0]
        && center[1] > NYC_BOUNDS[0][1] && center[1] < NYC_BOUNDS[1][1]
      try {
        map = new MapLibreMap({
          container: containerRef.current,
          style,
          ...camera,
          maxPitch: 62,
          minZoom: 11,
          maxZoom: 18.5,
          ...(inBounds ? { maxBounds: NYC_BOUNDS } : {}),
          pitchWithRotate: true, // two-finger drag tilts, twist turns
          touchPitch: true,
          // Embedded in a scrolling page: one finger scrolls the page,
          // two fingers move/tilt the map. Tap still selects. In
          // fullscreen, FullscreenControl disables this automatically.
          cooperativeGestures: true,
          attributionControl: false, // our own, visible, below
          pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
          canvasContextAttributes: { antialias: false },
          fadeDuration: reduceMotion ? 0 : 300,
          reduceMotion,
          locale: {
            'CooperativeGesturesHandler.MobileHelpText': t('map.hint'),
            'CooperativeGesturesHandler.WindowsHelpText': t('map.hintDesktop'),
            'CooperativeGesturesHandler.MacHelpText': t('map.hintDesktop'),
            'NavigationControl.ZoomIn': t('map.zoomIn'),
            'NavigationControl.ZoomOut': t('map.zoomOut'),
            'NavigationControl.ResetBearing': t('map.resetBearing'),
            'FullscreenControl.Enter': t('map.fullscreen'),
            'FullscreenControl.Exit': t('map.exitFullscreen'),
          },
        })
      } catch {
        setWebglFail(true)
        setView('list')
        return
      }
      mapRef.current = map
      appliedViewRef.current = viewRef.current
      map.addControl(new NavigationControl({ visualizePitch: true }), 'top-right')
      // Fullscreen wraps the sheet too; cooperative gestures turn off
      // inside fullscreen (one finger pans), restored on exit.
      map.addControl(
        new FullscreenControl({ container: wrapRef.current || undefined }),
        'top-right',
      )
      // Attribution stays visible (not compact, not under the sheet):
      // OpenFreeMap/OpenMapTiles/OpenStreetMap come from the TileJSON,
      // merged with the NYC Open Data line.
      map.addControl(new AttributionControl({
        compact: false,
        customAttribution: 'NYC Open Data (Building Footprints) · MapLibre',
      }), 'top-left')
      map.addControl(new ScaleControl({ unit: 'imperial' }), 'top-left')

      map.on('load', () => {
        try {
          map.setSky(SKY)
          map.setLight({ anchor: 'viewport', intensity: 0.4 })
        } catch { /* sky/light are garnish; never break the map */ }
        setStyleReady((n) => n + 1)
      })
      if (streets) {
        map.on('sourcedata', (e) => {
          if (e.sourceId === 'openmaptiles' && e.tile) tileLoaded = true
        })
        map.on('error', (e) => {
          const fromTiles = e.sourceId === 'openmaptiles'
            || /openfreemap/i.test(e.error?.message || '')
          if (!fromTiles || tileLoaded || fellBack) return
          tileErrors += 1
          if (tileErrors >= 4) {
            // Basemap down before any tile arrived: clay model, same
            // buildings/sheet/list, honest note, retry only on tap.
            fellBack = true
            cachedStyleText = null
            cameraRef.current = {
              center: map.getCenter().toArray(), zoom: map.getZoom(),
              pitch: map.getPitch(), bearing: map.getBearing(),
            }
            setBasemapNote(true)
            setStreetsWanted(false)
            setMapEpoch((n) => n + 1)
          }
        })
      }
      map.on('click', (e) => {
        // 24 px tap tolerance; smallest footprint wins (a small building
        // in front of a tower is the one being tapped). Context (OSM)
        // buildings are never tappable — identity comes from NYC
        // footprints only.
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
      map.on('moveend', () => {
        const c = map.getCenter().toArray()
        cameraRef.current = {
          center: c, zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing(),
        }
        if (map.getZoom() < 13.5) return // city view: no identity fetch
        if (distanceM(c, fetchCenterRef.current) <= REFETCH_AFTER_M) return
        clearTimeout(refetchRef.current.timer)
        refetchRef.current.timer = setTimeout(() => refetchHere(c), 400)
      })
      const canvas = map.getCanvas()
      const onContextLost = (e) => {
        e.preventDefault()
        setWebglFail(true)
        setView('list')
      }
      canvas.addEventListener('webglcontextlost', onContextLost)
      map.__cleanup = () => canvas.removeEventListener('webglcontextlost', onContextLost)
    }
    build()
    return () => {
      cancelled = true
      clearTimeout(refetchRef.current.timer)
      refetchRef.current.controller?.abort()
      if (map) {
        map.__cleanup?.()
        map.remove() // free the GL context on leave / streets toggle
        if (mapRef.current === map) mapRef.current = null
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, mapEpoch])

  byFidRef.current = byFid
  selectRef.current = select

  // New footprint box (pan refetch): swap source data + move the context
  // layer's no-double-draw window. Old buildings stay until this runs.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !data || !styleReady) return
    const apply = () => {
      map.getSource('buildings')?.setData(buildingsToGeoJson(data.buildings))
      if (map.getLayer('context-buildings')) {
        map.setFilter('context-buildings', ['all',
          ['!=', ['get', 'hide_3d'], true],
          ['!', ['within', boxPolygon(fetchCenterRef.current)]],
        ])
      }
    }
    if (map.isStyleLoaded()) apply()
    else map.once('load', apply)
  }, [data, styleReady])

  // Feature-state highlight follows selection (in-place recolor; a
  // duplicate extrusion layer would z-fight).
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready || !styleReady) return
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
  }, [selectedFid, buildings, ready, styleReady])

  // 2D/3D toggle: pitch + extrusion heights (identity and context),
  // instant under reduced motion. Labels remain in 2D — a real street
  // map. Only ease when the view actually changed, so a streets on/off
  // recreate keeps the visitor's camera.
  useEffect(() => {
    const map = mapRef.current
    if (!map || view === 'list' || !styleReady) return
    const apply = () => {
      const flat = view === '2d'
      if (map.getLayer('buildings-3d')) {
        map.setPaintProperty('buildings-3d', 'fill-extrusion-height', flat ? 0 : IDENTITY_HEIGHT)
      }
      if (map.getLayer('context-buildings')) {
        map.setPaintProperty('context-buildings', 'fill-extrusion-height', flat ? 0 : CONTEXT_HEIGHT)
      }
      if (appliedViewRef.current !== view) {
        appliedViewRef.current = view
        map.easeTo({ pitch: flat ? 0 : 52, duration: prefersReducedMotion() ? 0 : 600 })
      }
      map.resize()
    }
    if (map.isStyleLoaded()) apply()
    else map.once('load', apply)
  }, [view, styleReady])

  // Floor band follows picker + selection.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready || !styleReady) return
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
  }, [floor, selected, selectedFloors, ready, styleReady])

  const resetView = () => {
    mapRef.current?.easeTo({
      center, zoom: 16.6, pitch: view === '2d' ? 0 : 52, bearing: 0,
      duration: prefersReducedMotion() ? 0 : 700,
    })
    if (data?.exact) select(data.exact)
  }

  const loadStreets = () => {
    const map = mapRef.current
    if (map) {
      cameraRef.current = {
        center: map.getCenter().toArray(), zoom: map.getZoom(),
        pitch: map.getPitch(), bearing: map.getBearing(),
      }
    }
    setBasemapNote(false)
    setStreetsWanted(true)
    setMapEpoch((n) => n + 1)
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
        {!streetsWanted && view !== 'list' && !webglFail && (
          <button type="button" onClick={loadStreets} className="chip press">
            <MapIcon aria-hidden size={16} strokeWidth={2.5} /> {t('map.loadStreets')}
          </button>
        )}
        <span className="text-meta font-bold text-ink/70">{t('map.nearbyCount', { count: t.num(data.total) })}</span>
        {loadingHere && (
          <span className="text-meta font-bold text-ink/70" role="status">{t('map.loadingHere')}</span>
        )}
      </div>

      {webglFail && (
        <p className="surface-flat mt-3 border-sev-amber p-4 font-semibold" role="alert">{t('map.webglFail')}</p>
      )}
      {basemapNote && !webglFail && (
        <p className="surface-flat mt-3 p-4 text-body-sm font-semibold" role="note">{t('map.streetsFail')}</p>
      )}
      {!data.exact && (
        <p className="surface-flat mt-3 p-4 text-body-sm font-semibold" role="note">{t('map.noShape')}</p>
      )}
      {dataSaver && !streetsWanted && view !== 'list' && !webglFail && (
        <p className="mt-2 text-meta text-ink/70">{t('map.dataSaver')}</p>
      )}
      {data.dropped > 0 && (
        <p className="mt-2 text-meta text-ink/70">
          {t('map.capped', { shown: t.num(buildings.length), total: t.num(data.total) })}
        </p>
      )}

      <div ref={wrapRef} className="story-map-wrap relative mt-3">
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
      {view !== 'list' && streetsWanted && !basemapNote && (
        <p className="mt-1 text-meta text-ink/70">{t('map.contextNote')}</p>
      )}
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
                className="mt-1 min-h-12 w-full rounded-2xl border-2 border-ink bg-paper px-3 font-display font-extrabold text-ink"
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
