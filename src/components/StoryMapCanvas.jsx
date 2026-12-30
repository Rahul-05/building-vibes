// Lazy story-map chunk: MapLibre GL JS + OpenFreeMap vector basemap +
// NYC Building Footprints. Loaded only on the visitor's tap (see
// StoryMap.jsx). Nothing here is in the main bundle.
//
// "Streets 3D" (Dec 29, 2026) + experience fix (same day, diagnosis:
// ui-visual-map-diagnosis.md): full-bleed tall map, light clay (low
// extrusion light, no vertical gradient, compressed stone ramp,
// selected = link tint + ink outline, translucent floor band), calm
// labels (no black shield/sprite icons), sheet-aware camera at pitch
// 45 with zoom by building height, exactly four large plain-word
// controls (Close map · Full screen · 3D·2D·List · +/−/My building),
// and a bottom sheet that peeks with one answer first — name, three
// glanceable stats, one next tap — with the rest behind More.
// OpenFreeMap positron is fetched and mutated to the Hub palette (free,
// no key); authoritative NYC footprints (BIN/BBL) are the tappable
// identity layer in a 400 m box that refetches on pan; OSM context
// extrusions are never tappable. Clay fallback when OpenFreeMap is
// down / Data Saver; 2D, List, reduced-motion and WebGL fallbacks keep
// the same answers. Privacy, stated in copy: opening the map sends the
// viewed area to OpenFreeMap + NYC Open Data; nothing is stored by us,
// no geolocation anywhere.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  FullscreenControl, Map as MapLibreMap, ScaleControl, setWorkerCount, setWorkerUrl,
} from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { ArrowRight, Calendar, ChevronDown, Layers, List, LocateFixed, Map as MapIcon, Maximize, Minimize, Navigation, Ruler, X } from 'lucide-react'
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
const PITCH_3D = 45 // more roofs + streets + labels, fewer shaded walls

// Clay palette (Windowlight, map-only, light by construction): canvas
// ground, compressed warm-stone neighbors, exact building link blue
// (exact token #0F639E), selected link tint + ink outline (never an
// ink fill — that reads as a black building), floor band translucent
// ink. With light intensity 0.12 and no vertical gradient, the darkest
// possible wall is ~0.88 × paint: warm stone, never near-black.
// Windowlight is not paint on the map; its one appearance in the map
// region is the Full screen pill (the one clear next tap). Park/water
// tints are muted cartography in the canvas family, not severity hues.
const CLAY = {
  ground: '#faf6ec', // canvas token (warm paper)
  groundDeep: '#efe7d3',
  park: '#dde8d2',
  wood: '#d3e0c8',
  water: '#c3d9e6',
  waterway: '#9dbfd2',
  waterLabel: '#35607e',
  road: '#ffffff',
  roadCasing: '#ddd6c4',
  roadSubtle: '#e3e0d4',
  rail: '#c9c4b4',
  boundary: 'rgba(23,38,63,0.35)',
  neighbor: ['interpolate', ['linear'], ['get', 'heightM'],
    0, '#f6f1e4', 30, '#eee5d2', 100, '#e3d6bc', 300, '#d6c5a4'],
  // Context one step paler so tappable identity buildings read first.
  contextNeighbor: ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 6],
    0, '#f8f3e8', 30, '#f2ead9', 100, '#e9dec9', 300, '#ded0b4'],
  exact: '#0f639e',
  selectedTint: '#8fc0dc',
  ink: '#17263f',
  outline: 'rgba(23,38,63,0.18)',
  halo: '#0f639e',
  label: '#33475f',
  labelHalo: 'rgba(255,255,255,0.92)',
}

const SKY = {
  'sky-color': '#dcebf2',
  'horizon-color': '#faf6ec',
  'fog-color': '#f7f1e2',
  'sky-horizon-blend': 0.6,
  'horizon-fog-blend': 0.5,
  'fog-ground-blend': 0.3,
  'atmosphere-blend': 0.25,
}

// Identity extrusions sit 0.4 m proud so a context (OSM) duplicate that
// straddles the identity box edge is swallowed instead of z-fighting.
// Visual only; heights in the sheet come from the record, not the mesh.
const IDENTITY_HEIGHT = ['+', ['get', 'heightM'], 0.4]
// Context ramps in late so mid-zoom stays a calm street map.
const CONTEXT_HEIGHT = ['interpolate', ['linear'], ['zoom'],
  15, 0, 15.8, ['coalesce', ['get', 'render_height'], 6]]

const ft = (m) => `${Math.round(m / 0.3048).toLocaleString('en-US')} ft`
const isWide = () => typeof window !== 'undefined' && window.innerWidth >= 640

// Zoom by building height: whole building + its street + cross streets
// in frame, neighbors filling the rest. Wide screens see more, +0.3.
function framingZoom(heightM) {
  const base = heightM > 120 ? 15.4 : heightM > 60 ? 15.9 : heightM > 25 ? 16.4 : 16.9
  return base + (isWide() ? 0.3 : 0)
}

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

const SELECTED = ['boolean', ['feature-state', 'selected'], false]
const IS_EXACT = ['==', ['get', 'exact'], 1]

function identityLayers(flat) {
  return [
    {
      id: 'halo', type: 'circle', source: 'halo',
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 14, 26, 17, 90, 18.5, 160],
        'circle-color': CLAY.halo, 'circle-opacity': 0.25, 'circle-blur': 1,
      },
    },
    {
      // Flat footprints: the 2D view, the ground shadow in 3D, and the
      // tap target when extrusion height is 0.
      id: 'buildings-flat', type: 'fill', source: 'buildings',
      paint: {
        'fill-color': ['case', SELECTED, CLAY.selectedTint, IS_EXACT, CLAY.exact, CLAY.neighbor],
        'fill-opacity': ['case', SELECTED, 0.85, IS_EXACT, 0.9, 0.35],
      },
    },
    {
      id: 'buildings-3d', type: 'fill-extrusion', source: 'buildings',
      paint: {
        'fill-extrusion-color': ['case', SELECTED, CLAY.selectedTint, IS_EXACT, CLAY.exact, CLAY.neighbor],
        'fill-extrusion-height': flat ? 0 : IDENTITY_HEIGHT,
        'fill-extrusion-base': 0,
        'fill-extrusion-opacity': 0.96,
        'fill-extrusion-vertical-gradient': false,
      },
    },
    {
      // Paper-white underlay so exact (link outline) and selected (ink
      // outline) pop from stone at any zoom.
      id: 'buildings-outline-halo', type: 'line', source: 'buildings',
      paint: {
        'line-color': '#ffffff',
        'line-opacity': 0.9,
        'line-width': ['case', SELECTED, 5.5, IS_EXACT, 2.5, 0],
      },
    },
    {
      id: 'buildings-outline', type: 'line', source: 'buildings',
      paint: {
        'line-color': ['case', SELECTED, CLAY.ink, IS_EXACT, CLAY.exact, CLAY.outline],
        'line-width': ['case', SELECTED, 3, IS_EXACT, 1.25, 0.75],
      },
    },
    {
      // Schematic floor band: translucent, never a solid slab, never a
      // dot on a window.
      id: 'floor-band', type: 'fill-extrusion', source: 'floorBand',
      paint: {
        'fill-extrusion-color': CLAY.ink,
        'fill-extrusion-height': ['get', 'top'],
        'fill-extrusion-base': ['get', 'base'],
        'fill-extrusion-opacity': 0.38,
        'fill-extrusion-vertical-gradient': false,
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
    minzoom: 15,
    filter: ['all',
      ['!=', ['get', 'hide_3d'], true],
      ['!', ['within', boxPolygon(fetchCenter)]],
    ],
    paint: {
      'fill-extrusion-color': CLAY.contextNeighbor,
      'fill-extrusion-height': flat ? 0 : CONTEXT_HEIGHT,
      'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
      'fill-extrusion-opacity': 0.94,
      'fill-extrusion-vertical-gradient': false,
    },
  }
}

// Plain clay fallback style: background + identity buildings only.
function clayStyle(data, placeName, flat) {
  return {
    version: 8,
    sources: identitySources(data, placeName),
    layers: [
      { id: 'ground', type: 'background', paint: { 'background-color': CLAY.ground } },
      ...identityLayers(flat),
    ],
    sky: SKY,
  }
}

// Street names one step larger so they survive at building scale.
function bumpTextSize(size) {
  if (typeof size === 'number') return size + 1
  if (Array.isArray(size) && size[0] === 'interpolate') {
    return size.map((v, i) => (i >= 4 && i % 2 === 0 && typeof v === 'number' ? v + 1 : v))
  }
  return size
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
    if (layer.type === 'symbol') {
      // Calm labels: no black shield/airport/place sprite glyphs. Pure
      // icon layers go entirely; icon+text layers keep their words.
      if (sl === 'aerodrome_label') continue
      if (layout['icon-image']) {
        if (!layout['text-field']) continue
        delete layout['icon-image']
      }
    }
    const out = { ...layer, paint, layout }
    // Building scale doesn't need boundaries or rail lines.
    if (sl === 'boundary' || /rail/.test(layer.id)) {
      out.maxzoom = Math.min(layer.maxzoom ?? 15, 15)
    }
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
        paint['text-halo-width'] = 1.4
      }
      if (sl === 'transportation_name' && layout['text-size'] != null) {
        layout['text-size'] = bumpTextSize(layout['text-size'])
      }
      // Labels stay readable tilted; collision still culls density.
      layout['text-pitch-alignment'] = 'viewport'
    }
    layers.push(out)
  }
  // Identity + context below the first symbol layer so street/place
  // labels draw over roofs; the exact-building label goes on top.
  const firstSymbol = layers.findIndex((l) => l.type === 'symbol')
  const insertAt = firstSymbol === -1 ? layers.length : firstSymbol
  layers.splice(insertAt, 0, contextLayer(flat, fetchCenter), ...identityLayers(flat))
  layers.push({
    id: 'exact-label', type: 'symbol', source: 'exactLabel', minzoom: 15,
    layout: {
      'text-field': ['get', 'name'],
      'text-font': ['Noto Sans Bold'],
      'text-size': 14,
      'text-max-width': 12,
      'text-offset': [0, -1.4],
      'text-anchor': 'bottom',
      'text-pitch-alignment': 'viewport',
      'text-allow-overlap': true,
      'text-ignore-placement': true,
    },
    paint: {
      'text-color': CLAY.exact,
      'text-halo-color': CLAY.labelHalo,
      'text-halo-width': 2,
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

const pillClass = 'press inline-flex min-h-12 items-center justify-center gap-2 rounded-full border px-4 py-1.5 text-center text-body-sm font-semibold leading-tight text-ink'
const paperPill = `${pillClass} border-ink/10 bg-paper/95 shadow-soft`

export default function StoryMapCanvas({ place, center, exactFloors, onOpenBuilding, onClose }) {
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
  const [snap, setSnap] = useState('peek') // peek | half | full
  const [dragDy, setDragDy] = useState(null) // sheet drag-follow offset, transform-only
  const [listExpanded, setListExpanded] = useState(false)
  // Streets basemap: on unless Data Saver (clay-first + explicit
  // "Load street names" tap). basemapNote = streets wanted but unavailable.
  const [streetsWanted, setStreetsWanted] = useState(!dataSaver)
  const [basemapNote, setBasemapNote] = useState(false)
  const [noShapeDismissed, setNoShapeDismissed] = useState(false)
  const [loadingHere, setLoadingHere] = useState(false)
  const [mapEpoch, setMapEpoch] = useState(0) // recreate map (streets on/off)
  const [styleReady, setStyleReady] = useState(0)
  const [tilesReady, setTilesReady] = useState(false)
  const [hintSeen, setHintSeen] = useState(false)
  const [movedAway, setMovedAway] = useState(false)
  const [rotated, setRotated] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [attributionOpen, setAttributionOpen] = useState(false)
  const containerRef = useRef(null)
  const wrapRef = useRef(null)
  const sheetRef = useRef(null)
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
  const sheetHRef = useRef(196)
  const snapRef = useRef(snap)
  const dragRef = useRef(null)
  viewRef.current = view
  dataRef.current = data
  selectedFidRef.current = selectedFid
  snapRef.current = snap

  const buildings = data?.buildings || []
  const byFid = useMemo(() => new Map(buildings.map((b) => [b.fid, b])), [buildings])
  const selected = selectedFid ? byFid.get(selectedFid) || null : null
  selectedRef.current = selected
  const selectedFloors = selected?.isExact ? exactFloors : selectedPlace?.numFloors ?? null
  const canOpenSelected = Boolean(selected && !selected.isExact && selected.bbl && onOpenBuilding)

  // Sheet-aware camera padding: the building sits in the visible area
  // above the sheet (phone) or right of the sheet card (wide desktop),
  // never behind the sheet or the control pills.
  const cameraPadding = useCallback(() => {
    const w = containerRef.current?.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 390)
    const h = containerRef.current?.clientHeight || 640
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      return { top: 76, bottom: 24, left: Math.min(424, w * 0.45), right: 24 }
    }
    // Cap so a full-height sheet never asks for more padding than the
    // canvas has (MapLibre would clamp the center somewhere odd).
    return { top: 76, bottom: Math.min(sheetHRef.current + 24, h * 0.55), left: 24, right: 24 }
  }, [])

  const moveDuration = () => (prefersReducedMotion() ? 0 : 700)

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
    setSnap('peek') // one answer first, every time
    setListExpanded(false)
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
        zoom: Math.max(map.getZoom(), framingZoom(building.heightM)),
        duration: prefersReducedMotion() ? 0 : 700,
        padding: cameraPadding(),
      })
    }
  }, [cameraPadding])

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
    const exactHeight = dataRef.current?.exact?.heightM ?? 30
    const camera = cameraRef.current || {
      center, zoom: framingZoom(exactHeight), pitch: flat ? 0 : PITCH_3D, bearing: 0,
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
          maxPitch: 55,
          minZoom: 11,
          maxZoom: 18.5,
          ...(inBounds ? { maxBounds: NYC_BOUNDS } : {}),
          pitchWithRotate: true, // two-finger drag tilts, twist turns
          touchPitch: true,
          // Embedded in a scrolling page: one finger scrolls the page,
          // two fingers move/tilt the map. Tap still selects. In
          // fullscreen, FullscreenControl disables this automatically.
          cooperativeGestures: true,
          attributionControl: false, // our own always-visible pill
          pixelRatio: Math.min(window.devicePixelRatio || 1, isWide() ? 2 : 1.5),
          canvasContextAttributes: { antialias: isWide() },
          fadeDuration: reduceMotion ? 0 : 300,
          reduceMotion,
          locale: {
            'CooperativeGesturesHandler.MobileHelpText': t('map.hint'),
            'CooperativeGesturesHandler.WindowsHelpText': t('map.hintDesktop'),
            'CooperativeGesturesHandler.MacHelpText': t('map.hintDesktop'),
          },
        })
      } catch {
        setWebglFail(true)
        setView('list')
        return
      }
      mapRef.current = map
      appliedViewRef.current = viewRef.current
      // Fullscreen wraps sheet + controls too; cooperative gestures turn
      // off inside fullscreen (one finger pans), restored on exit. The
      // stock icon button is hidden in CSS — our labeled "Full screen"
      // pill clicks it, keeping MapLibre's machinery (incl. the iOS
      // pseudo-fullscreen fallback).
      map.addControl(
        new FullscreenControl({ container: wrapRef.current || undefined }),
        'top-right',
      )
      if (isWide()) map.addControl(new ScaleControl({ unit: 'imperial' }), 'bottom-right')
      // Sheet-aware framing from the first frame.
      map.jumpTo({ ...camera, padding: cameraPadding() })

      map.on('load', () => {
        try {
          map.setSky(SKY)
          // Light touch only: darkest wall ≈ 0.88 × paint, never black.
          map.setLight({ anchor: 'viewport', intensity: 0.12 })
        } catch { /* sky/light are garnish; never break the map */ }
        setStyleReady((n) => n + 1)
        if (!streets) setTilesReady(true)
      })
      map.once('idle', () => setTilesReady(true))
      if (streets) {
        map.on('sourcedata', (e) => {
          if (e.sourceId === 'openmaptiles' && e.tile) {
            tileLoaded = true
            setTilesReady(true)
          }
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
            setTilesReady(false)
            setBasemapNote(true)
            setStreetsWanted(false)
            setMapEpoch((n) => n + 1)
          }
        })
      }
      map.on('click', (e) => {
        // 32 px tap target; smallest footprint wins (a small building
        // in front of a tower is the one being tapped). Context (OSM)
        // buildings are never tappable — identity comes from NYC
        // footprints only. Empty tap collapses the sheet to peek,
        // never deselects into a dead end.
        const box = [
          [e.point.x - 16, e.point.y - 16],
          [e.point.x + 16, e.point.y + 16],
        ]
        const hits = map.queryRenderedFeatures(box, { layers: ['buildings-3d', 'buildings-flat'] })
        const candidates = [...new Map(hits.map((h) => [h.properties.fid, h])).keys()]
          .map((fid) => byFidRef.current.get(fid))
          .filter(Boolean)
          .sort((a, b) => a.area - b.area)
        if (candidates[0]) selectRef.current(candidates[0])
        else setSnap('peek')
      })
      for (const layerId of ['buildings-3d', 'buildings-flat']) {
        map.on('mouseenter', layerId, () => { map.getCanvas().style.cursor = 'pointer' })
        map.on('mouseleave', layerId, () => { map.getCanvas().style.cursor = '' })
      }
      map.on('movestart', (e) => {
        if (e.originalEvent) setHintSeen(true)
      })
      map.on('moveend', () => {
        const c = map.getCenter().toArray()
        cameraRef.current = {
          center: c, zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing(),
        }
        const homeZoom = framingZoom(dataRef.current?.exact?.heightM ?? 30)
        const homePitch = viewRef.current === '2d' ? 0 : PITCH_3D
        setRotated(Math.abs(map.getBearing()) > 5)
        setMovedAway(
          distanceM(c, center) > 150
          || Math.abs(map.getZoom() - homeZoom) > 0.45
          || Math.abs(map.getPitch() - homePitch) > 10
          || Math.abs(map.getBearing()) > 5,
        )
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
        map.easeTo({
          pitch: flat ? 0 : PITCH_3D,
          duration: prefersReducedMotion() ? 0 : 600,
          padding: cameraPadding(),
        })
      }
      map.resize()
    }
    if (map.isStyleLoaded()) apply()
    else map.once('load', apply)
  }, [view, styleReady, cameraPadding])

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

  // Publish the measured sheet height so on-map pills clear it, and
  // keep camera padding honest.
  useEffect(() => {
    const sheet = sheetRef.current
    const wrap = wrapRef.current
    if (!sheet || !wrap || view === 'list') return
    const publish = () => {
      const h = sheet.offsetHeight || 196
      sheetHRef.current = h
      wrap.style.setProperty('--sheet-h', `${h}px`)
    }
    publish()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(publish)
    observer.observe(sheet)
    return () => observer.disconnect()
  }, [view, selectedFid, snap, status])

  // Sheet expands: re-frame so the selected building is not covered.
  const prevSnap = useRef('peek')
  useEffect(() => {
    const was = prevSnap.current
    prevSnap.current = snap
    const map = mapRef.current
    if (!map || view === 'list' || snap === 'peek' || was === snap) return
    const order = { peek: 0, half: 1, full: 2 }
    if (order[snap] < order[was]) return
    const target = selectedRef.current
    if (!target) return
    // Wait a frame so the sheet height (and padding) is the new one.
    const id = requestAnimationFrame(() => {
      map.easeTo({
        center: target.centroid,
        duration: prefersReducedMotion() ? 0 : 500,
        padding: cameraPadding(),
      })
    })
    return () => cancelAnimationFrame(id)
  }, [snap, view, cameraPadding])

  // Esc closes the map (focus returns via onClose). In fullscreen, Esc
  // exits fullscreen first — the browser owns that press.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      if (document.fullscreenElement) return
      if (wrapRef.current?.classList.contains('maplibregl-pseudo-fullscreen')) return
      onClose?.()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  // Fullscreen state + resize + sharper pixels inside fullscreen.
  useEffect(() => {
    const sync = () => {
      const fs = Boolean(document.fullscreenElement)
        || Boolean(wrapRef.current?.classList.contains('maplibregl-pseudo-fullscreen'))
      setIsFullscreen(fs)
      const map = mapRef.current
      if (map) {
        try {
          map.setPixelRatio(Math.min(window.devicePixelRatio || 1, fs || isWide() ? 2 : 1.5))
        } catch { /* pixel ratio is garnish */ }
        requestAnimationFrame(() => map.resize())
      }
    }
    document.addEventListener('fullscreenchange', sync)
    const onViewport = () => mapRef.current?.resize()
    window.visualViewport?.addEventListener('resize', onViewport)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      window.visualViewport?.removeEventListener('resize', onViewport)
    }
  }, [])

  const goHome = () => {
    setSnap('peek')
    if (data?.exact) select(data.exact)
    mapRef.current?.easeTo({
      center,
      zoom: framingZoom(data?.exact?.heightM ?? 30),
      pitch: view === '2d' ? 0 : PITCH_3D,
      bearing: 0,
      duration: moveDuration(),
      padding: cameraPadding(),
    })
  }

  const loadStreets = () => {
    const map = mapRef.current
    if (map) {
      cameraRef.current = {
        center: map.getCenter().toArray(), zoom: map.getZoom(),
        pitch: map.getPitch(), bearing: map.getBearing(),
      }
    }
    setTilesReady(false)
    setBasemapNote(false)
    setStreetsWanted(true)
    setMapEpoch((n) => n + 1)
  }

  const toggleFullscreen = () => {
    // Drive MapLibre's hidden stock button: same machinery, plain words.
    wrapRef.current?.querySelector('.maplibregl-ctrl-fullscreen button')?.click()
    requestAnimationFrame(() => {
      const fs = Boolean(document.fullscreenElement)
        || Boolean(wrapRef.current?.classList.contains('maplibregl-pseudo-fullscreen'))
      setIsFullscreen(fs)
      mapRef.current?.resize()
    })
  }

  // Sheet drag: the sheet follows the finger (transform only — no sheet
  // reflow, no --sheet-h churn per frame), then snaps on release.
  // Down goes to peek, never away; up opens further.
  const onSheetPointerDown = (e) => {
    dragRef.current = { y: e.clientY, snap: snapRef.current, moved: false }
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* mouse */ }
  }
  const onSheetPointerMove = (e) => {
    const drag = dragRef.current
    if (!drag || drag.suppressClick) return
    const dy = e.clientY - drag.y
    if (Math.abs(dy) > 8) drag.moved = true
    if (!drag.moved) return
    const [lo, hi] = drag.snap === 'peek' ? [-140, 48] : drag.snap === 'full' ? [-48, 180] : [-140, 140]
    setDragDy(Math.max(lo, Math.min(hi, dy)))
  }
  const onSheetPointerUp = (e) => {
    const drag = dragRef.current
    dragRef.current = null
    setDragDy(null)
    if (!drag || !drag.moved) return
    const dy = e.clientY - drag.y
    const order = ['peek', 'half', 'full']
    const i = order.indexOf(drag.snap)
    if (dy < -56) setSnap(order[Math.min(i + 1, 2)])
    else if (dy > 56) setSnap(order[Math.max(i - 1, 0)])
    // Swallow the click that follows a real drag.
    dragRef.current = { suppressClick: true }
    setTimeout(() => { dragRef.current = null }, 50)
  }
  const onSheetPointerCancel = () => {
    dragRef.current = null
    setDragDy(null)
  }
  const sheetClickGuard = () => {
    if (dragRef.current?.suppressClick) {
      dragRef.current = null
      return true
    }
    return false
  }

  // ---- render -------------------------------------------------------------
  const closePill = (
    <button type="button" onClick={() => onClose?.()} className={`${paperPill} absolute start-3 top-3 z-20`}>
      <X aria-hidden size={20} strokeWidth={2} /> {t('map.closeMap')}
    </button>
  )

  if (status === 'loading') {
    return (
      <div aria-busy="true" className="map-bleed no-print relative">
        {closePill}
        <div className="story-map-box relative flex items-end justify-center gap-2 overflow-hidden p-6" aria-hidden>
          {[38, 62, 100, 54, 78, 44].map((h, i) => (
            <div key={i} className={`w-10 animate-pulse rounded-t-[6px] border border-ink/25 ${i === 2 ? 'bg-link/70' : 'bg-ink/10'}`} style={{ height: `${h}%` }} />
          ))}
          <p className="absolute inset-x-0 top-16 mx-auto w-fit rounded-full border border-ink/15 bg-paper px-4 py-2 text-body-sm font-bold text-ink shadow-soft" role="status">
            {t('map.loadingStreets')}
          </p>
        </div>
      </div>
    )
  }
  if (status === 'dataFail') {
    return (
      <div className="map-bleed no-print relative">
        {closePill}
        <div className="story-map-box flex items-center justify-center p-4 pt-20">
          <div className="surface-card max-w-md p-5" role="alert">
            <p className="font-semibold">{t('map.dataFail')}</p>
            <button type="button" onClick={() => setAttempt((n) => n + 1)} className="btn-secondary press mt-3">
              {t('app.tryAgain')}
            </button>
            <p className="mt-3 text-meta text-ink/70">{t('map.attribution')}</p>
          </div>
        </div>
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
  // One windowlight thing in the map region: Full screen, until a
  // neighbor's "Open this building" becomes the one next tap.
  const fullscreenYellow = !isFullscreen && !canOpenSelected

  const sheetProps = {
    t, place, selected, selectedName, selectedPlace, selectedFloors,
    floor, setFloor, onOpenBuilding,
    data, buildingsCount: buildings.length,
    streetsWanted, basemapNote,
    onSeeMyFloor: () => (view === 'list' ? setListExpanded(true) : setSnap('half')),
  }

  return (
    <div>
      <div ref={wrapRef} className="story-map-wrap map-bleed relative no-print">
        {/* Map stays mounted under the list so the GL context survives
            view switches; it is freed on unmount. */}
        <div
          ref={containerRef}
          role="region"
          aria-label={`${t('map.heading')} — ${place.name}. ${t('map.hint')}`}
          className={`story-map story-map-box w-full overflow-hidden ${view === 'list' ? 'hidden' : ''}`}
        />

        {view === 'list' && (
          <div className="story-map-box overflow-y-auto">
            <div className="mx-auto w-full max-w-3xl px-4 pb-6 pt-36 sm:pt-20">
              <h3 className="text-h3 font-bold">{t('map.listHeading')}</h3>
              <p className="mt-1 text-body-sm text-ink/70">{t('map.listNote')}</p>
              {webglFail && (
                <p className="surface-flat mt-3 bg-sev-amber-tint p-4 font-semibold" role="alert">{t('map.webglFail')}</p>
              )}
              {selected && (
                <div key={selectedFid} className="fade-in surface-card mt-3 p-4">
                  <SheetBody {...sheetProps} expanded={listExpanded} />
                  <button
                    type="button"
                    onClick={() => setListExpanded((v) => !v)}
                    aria-expanded={listExpanded}
                    className="mt-2 inline-flex min-h-12 items-center gap-1 px-2 font-bold text-link"
                  >
                    {listExpanded ? t('map.less') : t('map.more')}
                    <ChevronDown aria-hidden size={18} strokeWidth={2} className={`transition-transform duration-200 ${listExpanded ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              )}
              {buildings.length > 100 && (
                <p className="mt-2 text-meta text-ink/70">
                  {t('map.capped', { shown: t.num(100), total: t.num(buildings.length) })}
                </p>
              )}
              <ul className="mt-3 space-y-2">
                {buildings.slice(0, 100).map((b) => (
                  <li key={b.fid}>
                    <button
                      type="button"
                      onClick={() => select(b)}
                      aria-pressed={b.fid === selectedFid}
                      className={`surface-flat press flex min-h-12 w-full items-center gap-3 p-3 text-start ${b.fid === selectedFid ? 'selected-choice' : ''}`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold wrap-anywhere">
                          {b.isExact ? place.name : b.name || (b.bin ? `BIN ${b.bin}` : t('map.noIdentity'))}
                        </span>
                        <span className="block text-meta text-ink/70">
                          {b.isExact ? t('map.yours') : t('map.away', { meters: t.num(Math.round(b.distanceM)) })}
                          {' · '}{t('map.height', { height: ft(b.heightM) })}
                        </span>
                      </span>
                      <ArrowRight aria-hidden size={18} strokeWidth={2} className="shrink-0 rtl:-scale-x-100" />
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-meta text-ink/70">{t('map.attribution')}</p>
            </div>
          </div>
        )}

        {/* The four controls. Nothing else competes. */}
        {closePill}
        <div
          role="group"
          aria-label={t('map.heading')}
          className="absolute start-3 top-[4.25rem] z-20 flex rounded-full border border-ink/10 bg-paper/95 p-1 shadow-soft sm:start-1/2 sm:top-3 sm:-translate-x-1/2"
        >
          {viewButtons.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              disabled={webglFail && id !== 'list'}
              onClick={() => setView(id)}
              className={`press-soft flex min-h-12 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-body-sm font-bold transition-colors duration-150 disabled:opacity-50 sm:px-4 ${view === id ? 'bg-canvas-deep font-bold text-ink' : 'text-ink'}`}
            >
              {Icon && <Icon aria-hidden size={16} strokeWidth={2} />}
              {label}
            </button>
          ))}
        </div>
        {view !== 'list' && !webglFail && (
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-pressed={isFullscreen}
            className={`absolute end-3 top-3 z-20 ${fullscreenYellow
              ? 'btn-primary rounded-full px-4 py-1.5 text-body-sm'
              : paperPill}`}
          >
            {isFullscreen
              ? <Minimize aria-hidden size={20} strokeWidth={2} />
              : <Maximize aria-hidden size={20} strokeWidth={2} />}
            {isFullscreen ? t('map.exitFullscreen') : t('map.fullscreen')}
          </button>
        )}

        {view !== 'list' && !webglFail && (
          <>
            {/* Notes + street-names pill, plain words, dismissible. */}
            <div className="absolute start-3 top-[8.25rem] z-20 flex max-w-[min(92vw,26rem)] flex-col items-start gap-2 sm:top-[4.5rem]">
              {!streetsWanted && (
                <button type="button" onClick={loadStreets} className={`popover-in ${paperPill}`}>
                  <MapIcon aria-hidden size={18} strokeWidth={2} /> {t('map.loadStreets')}
                </button>
              )}
              {basemapNote && (
                <p className="popover-in flex items-start gap-2 rounded-[20px] border border-ink/15 bg-paper p-3 text-body-sm font-semibold shadow-soft" role="note">
                  <span className="min-w-0">{t('map.streetsFail')}</span>
                  <button
                    type="button"
                    onClick={() => setBasemapNote(false)}
                    aria-label={t('map.dismiss')}
                    className="press-soft grid h-12 w-12 shrink-0 place-items-center rounded-full hover:bg-canvas"
                  >
                    <X aria-hidden size={18} strokeWidth={2} />
                  </button>
                </p>
              )}
              {!data.exact && !noShapeDismissed && (
                <p className="popover-in flex items-start gap-2 rounded-[20px] border border-ink/15 bg-paper p-3 text-body-sm font-semibold shadow-soft" role="note">
                  <span className="min-w-0">{t('map.noShape')}</span>
                  <button
                    type="button"
                    onClick={() => setNoShapeDismissed(true)}
                    aria-label={t('map.dismiss')}
                    className="press-soft grid h-12 w-12 shrink-0 place-items-center rounded-full hover:bg-canvas"
                  >
                    <X aria-hidden size={18} strokeWidth={2} />
                  </button>
                </p>
              )}
              {loadingHere && (
                <span className="popover-in rounded-full border border-ink/15 bg-paper px-3 py-1.5 text-meta font-bold shadow-soft" role="status">
                  {t('map.loadingHere')}
                </span>
              )}
            </div>

            {!tilesReady && (
              <p
                className="popover-in absolute inset-x-0 top-36 z-[15] mx-auto w-fit max-w-[86vw] rounded-full border border-ink/15 bg-paper px-4 py-2 text-center text-body-sm font-bold shadow-soft sm:top-20"
                role="status"
              >
                {t('map.loadingStreets')}
              </p>
            )}
            {tilesReady && !hintSeen && !isFullscreen && (
              <p className="popover-in absolute inset-x-0 top-36 z-[15] mx-auto w-fit max-w-[86vw] rounded-full border border-ink/15 bg-paper/95 px-4 py-2 text-center text-body-sm font-bold shadow-soft sm:top-20">
                {typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
                  ? t('map.hintShort')
                  : t('map.hintDesktop')}
              </p>
            )}

            {/* Zoom cluster + way home, above the sheet. */}
            <div className="map-above-sheet map-cluster absolute end-3 z-20 flex flex-col items-end gap-2">
              {movedAway && (
                <button type="button" onClick={goHome} className={`popover-in ${paperPill}`}>
                  <LocateFixed aria-hidden size={18} strokeWidth={2} /> {t('map.myBuilding')}
                </button>
              )}
              {rotated && (
                <button
                  type="button"
                  onClick={() => mapRef.current?.easeTo({
                    bearing: 0, pitch: view === '2d' ? 0 : PITCH_3D,
                    duration: moveDuration(), padding: cameraPadding(),
                  })}
                  className={`popover-in ${paperPill}`}
                >
                  <Navigation aria-hidden size={18} strokeWidth={2} /> {t('map.north')}
                </button>
              )}
              <div className="overflow-hidden rounded-[20px] border border-ink/10 bg-paper/95 shadow-soft">
                <button
                  type="button"
                  aria-label={t('map.zoomIn')}
                  onClick={() => mapRef.current?.zoomIn({ duration: prefersReducedMotion() ? 0 : 300 })}
                  className="press-soft grid h-12 w-12 place-items-center text-h2 font-bold leading-none active:bg-canvas"
                >
                  +
                </button>
                <button
                  type="button"
                  aria-label={t('map.zoomOut')}
                  onClick={() => mapRef.current?.zoomOut({ duration: prefersReducedMotion() ? 0 : 300 })}
                  className="press-soft grid h-12 w-12 place-items-center border-t border-ink/15 text-h2 font-bold leading-none active:bg-canvas"
                >
                  −
                </button>
              </div>
            </div>

            {/* Attribution: always visible, expands on tap. */}
            <div className="map-above-sheet absolute start-3 z-20">
              {attributionOpen && (
                <div className="popover-in-up mb-2 max-h-[40dvh] w-[min(86vw,24rem)] overflow-y-auto rounded-[20px] border border-ink/15 bg-paper p-3 text-meta leading-relaxed shadow-soft">
                  <p>{t('map.attribution')}</p>
                  <p className="mt-1">{t('map.privacy')}</p>
                  {streetsWanted && !basemapNote && <p className="mt-1">{t('map.contextNote')}</p>}
                  <p className="mt-1 font-bold">{t('map.nearbyCount', { count: t.num(data.total) })}</p>
                </div>
              )}
              <button
                type="button"
                onClick={() => setAttributionOpen((v) => !v)}
                aria-expanded={attributionOpen}
                className="press inline-flex min-h-12 max-w-[72vw] items-center rounded-full border border-ink/15 bg-paper/95 px-3 py-1 text-start text-micro font-semibold leading-tight text-ink shadow-soft"
              >
                © OpenFreeMap © OpenMapTiles © OpenStreetMap · NYC Open Data
              </button>
            </div>

            {/* Bottom sheet: peek = one answer first. */}
            {selected && (
              <div
                ref={sheetRef}
                style={dragDy != null ? { transform: `translateY(${dragDy}px)` } : undefined}
                className={`sheet-snap absolute inset-x-0 bottom-0 z-30 overflow-y-auto rounded-t-3xl border-t border-ink/15 bg-paper pb-[env(safe-area-inset-bottom)] text-ink sm:inset-x-auto sm:bottom-4 sm:start-4 sm:w-96 sm:rounded-3xl sm:border ${
                  dragDy != null ? 'sheet-dragging' : ''
                } ${
                  snap === 'half' ? 'h-[45dvh]' : snap === 'full' ? 'h-[72dvh]' : 'max-h-[56dvh]'
                }`}
              >
                <div
                  className="flex touch-none items-center px-2"
                  onPointerDown={onSheetPointerDown}
                  onPointerMove={onSheetPointerMove}
                  onPointerUp={onSheetPointerUp}
                  onPointerCancel={onSheetPointerCancel}
                >
                  <button
                    type="button"
                    aria-expanded={snap !== 'peek'}
                    aria-label={snap === 'peek' ? t('map.more') : t('map.less')}
                    onClick={() => {
                      if (sheetClickGuard()) return
                      setSnap((s) => (s === 'peek' ? 'half' : s === 'full' ? 'half' : 'peek'))
                    }}
                    className="flex min-h-12 flex-1 items-center justify-center gap-2"
                  >
                    <span
                      aria-hidden
                      className={`h-1.5 w-12 rounded-full transition-[transform,background-color] duration-150 ${dragDy != null ? 'scale-x-125 bg-ink/60' : 'bg-ink/30'}`}
                    />
                    <ChevronDown
                      aria-hidden
                      size={18}
                      strokeWidth={2}
                      className={`transition-transform duration-200 ${snap === 'peek' ? 'rotate-180' : ''}`}
                    />
                  </button>
                  <button
                    type="button"
                    aria-expanded={snap !== 'peek'}
                    onClick={() => {
                      if (sheetClickGuard()) return
                      setSnap((s) => (s === 'peek' ? 'half' : 'peek'))
                    }}
                    className="inline-flex min-h-12 items-center px-3 font-bold text-link"
                  >
                    {snap === 'peek' ? t('map.more') : t('map.less')}
                  </button>
                </div>
                <div key={selectedFid} className="fade-in px-4 pb-4 sm:px-5">
                  <SheetBody {...sheetProps} expanded={snap !== 'peek'} />
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <p aria-live="polite" className="sr-only">
        {selected ? t('map.selected', { name: selectedName }) : ''}
      </p>
      {/* One line under the map: privacy (attribution lives on the map). */}
      <p className="mt-2 text-meta text-ink/70">
        {t('map.privacy')}
        {dataSaver && !streetsWanted && view !== 'list' && !webglFail ? ` ${t('map.dataSaver')}` : ''}
      </p>
    </div>
  )
}

// Sheet content: peek = name + three glanceable stats (big number +
// icon + short label) + one next tap. Expanded = everything else that
// used to cover the map on first open. Also rendered above the list so
// the fallback carries the same answers, in the same order.
function SheetBody({
  t, place, selected, selectedName, selectedPlace, selectedFloors,
  floor, setFloor, expanded, onOpenBuilding, onSeeMyFloor,
  data, buildingsCount, streetsWanted, basemapNote,
}) {
  const canOpen = !selected.isExact && selected.bbl && onOpenBuilding
  const stats = [
    {
      icon: Layers,
      value: selectedFloors ? t.num(selectedFloors) : '—',
      label: t('map.statFloors'),
    },
    { icon: Ruler, value: ft(selected.heightM), label: t('map.statTall') },
    selected.yearBuilt
      ? { icon: Calendar, value: t.num(selected.yearBuilt), label: t('map.statBuilt') }
      : !selected.isExact
        ? {
            icon: Navigation,
            value: `${t.num(Math.round(selected.distanceM))} m`,
            label: t('map.statAway'),
          }
        : { icon: Calendar, value: '—', label: t('map.statBuilt') },
  ]
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="min-w-0 text-h3 font-bold leading-tight wrap-anywhere">
          {selectedName}
        </h3>
        {selected.isExact && (
          <span className="rounded-full bg-link px-2.5 py-0.5 text-meta font-bold text-paper">
            {t('map.yours')}
          </span>
        )}
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {stats.map(({ icon: Icon, value, label }) => (
          <div key={label} className="min-w-0">
            <span className="num block font-display text-h2 font-extrabold leading-none wrap-anywhere">
              {value}
            </span>
            <span className="mt-1 flex items-center gap-1 text-meta font-bold text-ink/70">
              <Icon aria-hidden size={16} strokeWidth={2} className="shrink-0" />
              <span className="min-w-0">{label}</span>
            </span>
          </div>
        ))}
      </div>

      {canOpen ? (
        <button
          type="button"
          onClick={() => onOpenBuilding(selectedPlace?.bbl === selected.bbl ? selectedPlace : { bbl: selected.bbl, bin: selected.bin })}
          className="btn-primary press mt-3 w-full"
        >
          {t('map.openThis')} <ArrowRight aria-hidden size={18} strokeWidth={2} className="rtl:-scale-x-100" />
        </button>
      ) : selected.isExact ? (
        <button type="button" onClick={onSeeMyFloor} className="btn-secondary press mt-3 w-full sm:w-auto">
          <Layers aria-hidden size={18} strokeWidth={2} /> {t('map.seeMyFloor')}
        </button>
      ) : null}

      {expanded && (
        <div className="mt-3 border-t border-ink/12 pt-3">
          {selected.isExact && <p className="text-body-sm text-ink/80">{t('map.thisIsYours')}</p>}
          {!selected.isExact && selectedPlace === undefined && (
            <p className="text-body-sm text-ink/70" role="status">{t('map.loading')}</p>
          )}
          {!selected.isExact && selectedPlace === null && selected.bbl && !selected.name && (
            <p className="text-body-sm text-ink/70">{t('map.noAddress')}</p>
          )}
          {!selected.bin && <p className="text-body-sm text-ink/70">{t('map.noIdentity')}</p>}
          {(selected.bin || selected.bbl) && (
            <p className="mt-1 text-meta text-ink/70" dir="ltr">
              {t('map.binBbl', { bin: selected.bin || '—', bbl: selected.bbl || '—' })}
            </p>
          )}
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
                className="mt-1 min-h-12 w-full rounded-[18px] border border-ink/15 bg-paper px-3 font-bold text-ink"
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
          <p className="mt-3 text-meta text-ink/70">
            {t('map.nearbyCount', { count: t.num(data.total) })}
            {data.dropped > 0
              ? ` · ${t('map.capped', { shown: t.num(buildingsCount), total: t.num(data.total) })}`
              : ''}
          </p>
          {streetsWanted && !basemapNote && (
            <p className="mt-1 text-meta text-ink/70">{t('map.contextNote')}</p>
          )}
          <p className="mt-1 text-meta text-ink/70">{t('map.privacy')}</p>
          <p className="mt-1 text-meta text-ink/70">{t('map.attribution')}</p>
        </div>
      )}
    </div>
  )
}
