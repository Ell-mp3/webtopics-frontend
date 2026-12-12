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

const POLL_MS = 5_000 // doel 4: new post visible within 10 s
const HIGHLIGHT_MS = 30_000
const BANNER_MS = 10_000

interface Group {
  lonLat: [number, number]
  place: string
  count: number
  isNew: boolean
}

const mapEl = ref<HTMLDivElement | null>(null)
const lastUpdated = ref<Date | null>(null)
const failed = ref(false)
const latest = ref<{ title: string; place: string } | null>(null)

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

async function poll() {
  try {
    const geo = await api<PlacesGeoJson>('/places.geojson')

    // detect posts that weren't there on the previous poll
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

    // one marker per location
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
    if (!stopped) pollTimer = setTimeout(poll, POLL_MS)
  }
}

function onKey(e: KeyboardEvent) {
  if (e.key.toLowerCase() !== 'f') return
  if (document.fullscreenElement) document.exitFullscreen()
  else document.documentElement.requestFullscreen()
}

onMounted(() => {
  map = new OlMap({
    target: mapEl.value!,
    layers: [new TileLayer({ source: new OSM() }), new VectorLayer({ source, style: markerStyle })],
    controls: defaultControls({ zoom: false, rotate: false }), // keeps the OSM attribution
    view: new View({ center: fromLonLat([4.35, 51.0]), zoom: 8 }),
  })
  window.addEventListener('keydown', onKey)
  poll()
})

onBeforeUnmount(() => {
  stopped = true
  clearTimeout(pollTimer)
  clearTimeout(bannerTimer)
  window.removeEventListener('keydown', onKey)
  map?.setTarget(undefined)
  map = null
})
</script>

<template>
  <ProjectionStage>
    <div ref="mapEl" class="map" />

    <Transition name="fade">
      <div v-if="latest" class="banner" role="status">
        <span class="label">Nieuwe post</span>
        <strong>{{ latest.title }}</strong>
        <span>{{ latest.place }}</span>
      </div>
    </Transition>

    <p class="corner">
      <template v-if="failed">Verbinding verloren, opnieuw proberen…</template>
      <template v-else-if="lastUpdated">
        bijgewerkt {{ lastUpdated.toLocaleTimeString('nl-BE') }}
      </template>
    </p>
  </ProjectionStage>
</template>

<style scoped>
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
  opacity: 0.7;
}

.corner {
  position: absolute;
  left: 0.75rem;
  bottom: 0.5rem;
  margin: 0;
  padding: 0.125rem 0.5rem;
  background: rgb(0 0 0 / 0.6);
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
</style>
