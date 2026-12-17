<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import OlMap from 'ol/Map'
import View from 'ol/View'
import Feature, { type FeatureLike } from 'ol/Feature'
import Point from 'ol/geom/Point'
import TileLayer from 'ol/layer/Tile'
import VectorLayer from 'ol/layer/Vector'
import OSM from 'ol/source/OSM'
import VectorSource from 'ol/source/Vector'
import { defaults as defaultControls } from 'ol/control'
import { Circle as CircleStyle, Fill, Stroke, Style, Text } from 'ol/style'
import { fromLonLat } from 'ol/proj'
import { isEmpty } from 'ol/extent'
import 'ol/ol.css'
import { api } from '@/api'
import type { PlacesGeoJson } from '@/types'
import ProjectionStage from '@/components/ProjectionStage.vue'
import { useControls } from '@/composables/useControls'

const POLL_MS = 5_000
const HIGHLIGHT_MS = 30_000
const BANNER_MS = 10_000

interface Group {
  lonLat: [number, number]
  place: string
  count: number
  isNew: boolean
}

const { shortcutAllowed } = useControls()

const mapEl = ref<HTMLDivElement | null>(null)
const lastUpdated = ref<Date | null>(null)
const failed = ref(false)
const latest = ref<{ title: string; place: string } | null>(null)
const paused = ref(false)
const fullscreen = ref(Boolean(document.fullscreenElement))

const source = new VectorSource()
const newIds = new Set<number>()
let knownIds: Set<number> | null = null
let map: OlMap | null = null
let pollTimer: ReturnType<typeof setTimeout> | undefined
let bannerTimer: ReturnType<typeof setTimeout> | undefined
let stopped = false
let fitted = false

function markerStyle(feature: FeatureLike): Style {
  const count = feature.get('count') as number
  const isNew = feature.get('isNew') as boolean
  const place = feature.get('place') as string
  return new Style({
    image: new CircleStyle({
      radius: isNew ? 18 : count > 1 ? 13 : 10,
      fill: new Fill({ color: '#111' }),
      stroke: new Stroke({ color: '#fff', width: isNew ? 5 : 3 }),
    }),
    text: new Text({
      text: count > 1 ? `${place} (${count})` : place,
      offsetY: isNew ? 32 : 24,
      font: '600 16px system-ui, sans-serif',
      fill: new Fill({ color: '#111' }),
      stroke: new Stroke({ color: '#fff', width: 4 }),
    }),
  })
}

function scheduleNext() {
  clearTimeout(pollTimer)
  if (!stopped && !paused.value) pollTimer = setTimeout(poll, POLL_MS)
}

async function poll() {
  try {
    const geo = await api<PlacesGeoJson>('/places.geojson')

    if (knownIds) {
      for (const f of geo.features) {
        if (knownIds.has(f.id)) continue
        newIds.add(f.id)
        setTimeout(() => newIds.delete(f.id), HIGHLIGHT_MS)
        latest.value = { title: f.properties.title, place: f.properties.place }
        clearTimeout(bannerTimer)
        bannerTimer = setTimeout(() => (latest.value = null), BANNER_MS)
      }
    }
    knownIds = new Set(geo.features.map((f) => f.id))

    const groups = new Map<string, Group>()
    for (const f of geo.features) {
      const key = f.geometry.coordinates.join(',')
      const g: Group = groups.get(key) ?? {
        lonLat: f.geometry.coordinates,
        place: f.properties.place,
        count: 0,
        isNew: false,
      }
      g.count++
      g.isNew ||= newIds.has(f.id)
      groups.set(key, g)
    }

    source.clear()
    source.addFeatures(
      [...groups.values()].map(
        (g) =>
          new Feature({
            geometry: new Point(fromLonLat(g.lonLat)),
            place: g.place,
            count: g.count,
            isNew: g.isNew,
          }),
      ),
    )

    const extent = source.getExtent()
    if (!fitted && map && extent && !isEmpty(extent)) {
      map.getView().fit(extent, { padding: [80, 80, 80, 80], maxZoom: 11 })
      fitted = true
    }

    lastUpdated.value = new Date()
    failed.value = false
  } catch {
    failed.value = true
  } finally {
    scheduleNext()
  }
}

function togglePause() {
  paused.value = !paused.value
  if (paused.value) clearTimeout(pollTimer)
  else poll()
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen()
  else document.documentElement.requestFullscreen()
}

function onFullscreenChange() {
  fullscreen.value = Boolean(document.fullscreenElement)
}

function onKey(e: KeyboardEvent) {
  if (!shortcutAllowed(e)) return
  if (e.key.toLowerCase() === 'f') toggleFullscreen()
}

onMounted(() => {
  map = new OlMap({
    target: mapEl.value!,
    layers: [new TileLayer({ source: new OSM() }), new VectorLayer({ source, style: markerStyle })],
    controls: defaultControls({ zoom: false, rotate: false }), // keeps the OSM attribution
    view: new View({ center: fromLonLat([4.35, 51.0]), zoom: 8 }),
  })
  window.addEventListener('keydown', onKey)
  document.addEventListener('fullscreenchange', onFullscreenChange)
  poll()
})

onBeforeUnmount(() => {
  stopped = true
  clearTimeout(pollTimer)
  clearTimeout(bannerTimer)
  window.removeEventListener('keydown', onKey)
  document.removeEventListener('fullscreenchange', onFullscreenChange)
  map?.setTarget(undefined)
  map = null
})
</script>

<template>
  <ProjectionStage>
    <h1 class="sr-only">Live projection map</h1>

    <figure class="map-figure">
      <div ref="mapEl" class="map" />
      <figcaption class="sr-only">
        Map of the places I wrote about. It updates by itself every few seconds; new posts are
        announced.
      </figcaption>
    </figure>

    <Transition name="fade">
      <div v-if="latest" class="banner" role="status">
        <span class="label">New post</span>
        <strong>{{ latest.title }}</strong>
        <span>{{ latest.place }}</span>
      </div>
    </Transition>

    <div class="controls" data-gesture-skip>
      <button type="button" :aria-pressed="paused" @click="togglePause">
        {{ paused ? 'Resume updates' : 'Pause updates' }}
      </button>
      <button type="button" :aria-pressed="fullscreen" @click="toggleFullscreen">
        Full screen (F)
      </button>
    </div>

    <p class="corner">
      <template v-if="paused">Updates paused</template>
      <template v-else-if="failed">Connection lost, trying again…</template>
      <template v-else-if="lastUpdated">
        Updated {{ lastUpdated.toLocaleTimeString('en-GB') }}
      </template>
    </p>
  </ProjectionStage>
</template>

<style scoped>
.map-figure {
  position: absolute;
  inset: 0;
  margin: 0;
}

.map {
  position: absolute;
  inset: 0;
}

.banner {
  position: absolute;
  top: 2rem;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  max-width: 80%;
  padding: 1rem 2rem;
  background: #111;
  color: #fff;
  border-radius: 8px;
  font-size: 1.5rem;
  text-align: center;
}

.banner .label {
  font-size: 0.9rem;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

.controls {
  position: absolute;
  top: 0.5rem;
  right: 0.5rem;
  display: flex;
  gap: 0.5rem;
  opacity: 0;
  transition: opacity 0.2s;
}

.controls:hover,
.controls:focus-within {
  opacity: 1;
}

.controls button {
  min-height: 2.25rem;
  padding: 0.375rem 0.75rem;
  font: inherit;
  font-size: 0.9rem;
  color: #fff;
  background: #000;
  border: 1px solid #fff;
  border-radius: 4px;
  cursor: pointer;
}

.controls button:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}

.corner {
  position: absolute;
  left: 0.75rem;
  bottom: 0.5rem;
  margin: 0;
  padding: 0.125rem 0.5rem;
  background: rgb(0 0 0 / 0.75);
  color: #fff;
  font-size: 0.8rem;
  border-radius: 4px;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.4s;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .fade-enter-active,
  .fade-leave-active,
  .controls {
    transition: none;
  }
}
</style>
