<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import OlMap from 'ol/Map'
import View from 'ol/View'
import Overlay from 'ol/Overlay'
import Feature, { type FeatureLike } from 'ol/Feature'
import Point from 'ol/geom/Point'
import TileLayer from 'ol/layer/Tile'
import VectorLayer from 'ol/layer/Vector'
import OSM from 'ol/source/OSM'
import VectorSource from 'ol/source/Vector'
import { Circle as CircleStyle, Fill, Stroke, Style, Text } from 'ol/style'
import { fromLonLat } from 'ol/proj'
import { isEmpty } from 'ol/extent'
import 'ol/ol.css'
import { api, ApiError } from '@/api'
import type { Category, PlacePostProperties, PlacesGeoJson, SparqlResult } from '@/types'
import { formatDate } from '@/utils/date'

type MapPost = PlacePostProperties & { id: number; lonLat: [number, number] }

interface PlaceGroup {
  key: string
  place: string
  wikidataId: string | null
  lonLat: [number, number]
  posts: MapPost[]
}

interface SparqlPlace {
  uri: string
  name: string
  lonLat: [number, number]
  wikidata: string | null
}

const route = useRoute()
const router = useRouter()

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

const posts = ref<MapPost[]>([])
const categories = ref<Category[]>([])
const loading = ref(true)
const error = ref<string | null>(null)

async function load() {
  loading.value = true
  error.value = null
  try {
    const geo = await api<PlacesGeoJson>('/places.geojson')
    posts.value = geo.features.map((f) => ({
      ...f.properties,
      id: f.id,
      lonLat: f.geometry.coordinates,
    }))
  } catch {
    error.value = "The places couldn't be loaded."
  } finally {
    loading.value = false
  }
}

async function loadCategories() {
  try {
    categories.value = await api<Category[]>('/categories')
  } catch {
    categories.value = []
  }
}

function queryValue(...keys: string[]): string {
  for (const key of keys) {
    const value = route.query[key]
    if (typeof value === 'string' && value) return value
  }
  return ''
}

const selected = computed(() => queryValue('category', 'categorie'))

const showSparql = computed({
  get: () => route.query.sparql === '1',
  set: (on: boolean) => updateQuery({ sparql: on ? '1' : undefined }),
})

function updateQuery(changes: Record<string, string | undefined>) {
  const next: Record<string, string> = {}
  if (selected.value) next.category = selected.value
  if (showSparql.value) next.sparql = '1'
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined) delete next[key]
    else next[key] = value
  }
  router.replace({ query: next })
}

function selectCategory(slug: string) {
  updateQuery({ category: slug || undefined })
}

const countBySlug = computed(() => {
  const counts = new Map<string, number>()
  for (const p of posts.value) {
    if (p.category) counts.set(p.category, (counts.get(p.category) ?? 0) + 1)
  }
  return counts
})

const filterCategories = computed(() =>
  categories.value.filter((c) => countBySlug.value.has(c.slug)),
)

const visiblePosts = computed(() =>
  selected.value ? posts.value.filter((p) => p.category === selected.value) : posts.value,
)

const groups = computed(() => {
  const byKey = new Map<string, PlaceGroup>()
  for (const p of visiblePosts.value) {
    const key = p.lonLat.join(',')
    let group = byKey.get(key)
    if (!group) {
      group = { key, place: p.place, wikidataId: p.wikidata_id, lonLat: p.lonLat, posts: [] }
      byKey.set(key, group)
    }
    group.posts.push(p)
  }
  return byKey
})

const sortedGroups = computed(() =>
  [...groups.value.values()].sort((a, b) => a.place.localeCompare(b.place)),
)

const mapEl = ref<HTMLDivElement | null>(null)
const popupEl = ref<HTMLDivElement | null>(null)
const activeGroup = ref<PlaceGroup | null>(null)

let map: OlMap | null = null
let overlay: Overlay | null = null
let fitted = false

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

const markerSource = new VectorSource()
const markerLayer = new VectorLayer({
  source: markerSource,
  style: (feature: FeatureLike) => {
    const count = feature.get('count') as number
    return new Style({
      image: new CircleStyle({
        radius: count > 1 ? 11 : 8,
        fill: new Fill({ color: cssVar('--c-text') }),
        stroke: new Stroke({ color: cssVar('--c-bg'), width: 2 }),
      }),
      text:
        count > 1
          ? new Text({
              text: String(count),
              font: '600 11px system-ui, sans-serif',
              fill: new Fill({ color: cssVar('--c-bg') }),
            })
          : undefined,
    })
  },
})

function renderMarkers() {
  markerSource.clear()
  markerSource.addFeatures(
    [...groups.value.values()].map(
      (g) =>
        new Feature({
          geometry: new Point(fromLonLat(g.lonLat)),
          key: g.key,
          count: g.posts.length,
        }),
    ),
  )

  if (activeGroup.value && !groups.value.has(activeGroup.value.key)) closePopup()

  const extent = markerSource.getExtent()
  if (!fitted && map && extent && !isEmpty(extent)) {
    map.getView().fit(extent, { padding: [48, 48, 48, 48], maxZoom: 12 })
    fitted = true
  }
}

watch(groups, renderMarkers)

const SPARQL_QUERY = '13-places-with-coordinates'
const sparqlPlaces = ref<SparqlPlace[]>([])
const sparqlLoading = ref(false)
const sparqlError = ref<string | null>(null)
const activeSparql = ref<SparqlPlace | null>(null)

const sparqlSource = new VectorSource()
const sparqlLayer = new VectorLayer({
  source: sparqlSource,
  visible: false,
  style: () =>
    new Style({
      image: new CircleStyle({
        radius: 15,
        fill: new Fill({ color: 'rgba(255, 255, 255, 0.01)' }),
        stroke: new Stroke({ color: cssVar('--c-text'), width: 2, lineDash: [4, 3] }),
      }),
    }),
})

async function loadSparql() {
  sparqlLoading.value = true
  sparqlError.value = null
  try {
    const res = await api<SparqlResult>(`/sparql/queries/${SPARQL_QUERY}`)
    sparqlPlaces.value = res.rows.flatMap((row): SparqlPlace[] => {
      const lat = Number(row.lat)
      const lng = Number(row.long)
      if (!row.place || !row.name || !Number.isFinite(lat) || !Number.isFinite(lng)) return []
      return [
        { uri: row.place, name: row.name, lonLat: [lng, lat], wikidata: row.wikidata ?? null },
      ]
    })
    sparqlSource.clear()
    sparqlSource.addFeatures(
      sparqlPlaces.value.map(
        (p) => new Feature({ geometry: new Point(fromLonLat(p.lonLat)), uri: p.uri }),
      ),
    )
  } catch (e) {
    sparqlError.value =
      e instanceof ApiError && e.status === 503
        ? "The SPARQL endpoint isn't answering. Please try again later."
        : "The SPARQL query couldn't be run."
  } finally {
    sparqlLoading.value = false
  }
}

watch(
  showSparql,
  (on) => {
    sparqlLayer.setVisible(on)
    if (on && !sparqlPlaces.value.length) loadSparql()
    if (!on && activeSparql.value) closePopup()
  },
  { immediate: true },
)

const popupFocusTarget = ref<HTMLButtonElement | null>(null)

async function openPopup(group: PlaceGroup) {
  activeSparql.value = null
  activeGroup.value = group
  await nextTick()
  overlay?.setPosition(fromLonLat(group.lonLat))
}

async function openSparqlPopup(place: SparqlPlace) {
  activeGroup.value = null
  activeSparql.value = place
  await nextTick()
  overlay?.setPosition(fromLonLat(place.lonLat))
}

function closePopup() {
  activeGroup.value = null
  activeSparql.value = null
  overlay?.setPosition(undefined)
}

async function showOnMap(group: PlaceGroup) {
  map?.getView().animate({
    center: fromLonLat(group.lonLat),
    zoom: Math.max(map.getView().getZoom() ?? 10, 10),
    duration: reducedMotion ? 0 : 400,
  })
  await openPopup(group)
  mapEl.value?.scrollIntoView({ block: 'center', behavior: reducedMotion ? 'auto' : 'smooth' })
  popupFocusTarget.value?.focus({ preventScroll: true })
}

function onPopupKey(e: KeyboardEvent) {
  if (e.key === 'Escape') closePopup()
}

onMounted(() => {
  const popup = new Overlay({
    element: popupEl.value!,
    positioning: 'bottom-center',
    offset: [0, -16],
    autoPan: { animation: { duration: reducedMotion ? 0 : 250 } },
  })

  const olMap = new OlMap({
    target: mapEl.value!,
    layers: [new TileLayer({ source: new OSM() }), sparqlLayer, markerLayer],
    overlays: [popup],
    view: new View({ center: fromLonLat([3.709359, 51.056459]), zoom: 8 }),
  })

  olMap.on('singleclick', (e) => {
    const hit = olMap.forEachFeatureAtPixel(e.pixel, (feature, layer) => ({ feature, layer }), {
      hitTolerance: 4,
    })
    if (!hit) return closePopup()

    if (hit.layer === sparqlLayer) {
      const place = sparqlPlaces.value.find((p) => p.uri === hit.feature.get('uri'))
      if (place) openSparqlPopup(place)
      else closePopup()
      return
    }

    const group = groups.value.get(hit.feature.get('key'))
    if (group) openPopup(group)
    else closePopup()
  })

  olMap.on('pointermove', (e) => {
    const el = olMap.getTargetElement()
    if (el) el.style.cursor = olMap.hasFeatureAtPixel(e.pixel) ? 'pointer' : ''
  })

  map = olMap
  overlay = popup
  renderMarkers()
})

onBeforeUnmount(() => {
  map?.setTarget(undefined)
  map = null
  overlay = null
})

loadCategories()
load()
</script>

<template>
  <section aria-labelledby="map-title">
    <h1 id="map-title">Places I've been</h1>
    <p class="intro">All my posts with a location.</p>

    <div v-if="filterCategories.length" class="filter" role="group" aria-label="Filter by category">
      <button type="button" :aria-pressed="!selected" @click="selectCategory('')">
        All <span class="count">{{ posts.length }}<span class="sr-only"> posts</span></span>
      </button>
      <button
        v-for="c in filterCategories"
        :key="c.id"
        type="button"
        :aria-pressed="selected === c.slug"
        @click="selectCategory(c.slug)"
      >
        {{ c.name }}
        <span class="count">{{ countBySlug.get(c.slug) }}<span class="sr-only"> posts</span></span>
      </button>
    </div>

    <div class="sparql-toggle">
      <label>
        <input v-model="showSparql" type="checkbox" />
        Also show places from the triplestore (SPARQL)
      </label>
      <span v-if="sparqlLoading" class="status" role="status">Running query…</span>
      <span v-else-if="sparqlError" class="status" role="alert">
        {{ sparqlError }}
        <button type="button" @click="loadSparql">Try again</button>
      </span>
      <span v-else-if="showSparql" class="status" role="status">
        {{ sparqlPlaces.length }} places ·
        <RouterLink :to="{ name: 'sparql', query: { query: SPARQL_QUERY } }"
          >view the query</RouterLink
        >
      </span>
    </div>

    <p v-if="loading" class="status" role="status">Loading places…</p>
    <div v-else-if="error" class="status" role="alert">
      <p>{{ error }}</p>
      <button type="button" @click="load">Try again</button>
    </div>
    <p v-else class="status" role="status">
      {{ groups.size }} {{ groups.size === 1 ? 'place' : 'places' }} · {{ visiblePosts.length }}
      {{ visiblePosts.length === 1 ? 'post' : 'posts' }}
    </p>

    <figure class="map-figure">
      <div ref="mapEl" class="map" />
      <figcaption class="sr-only">
        Map with a marker for every place I wrote a post about. The same places are listed below the
        map.
      </figcaption>
    </figure>

    <div
      v-show="activeGroup || activeSparql"
      ref="popupEl"
      class="popup"
      role="dialog"
      aria-modal="false"
      aria-labelledby="popup-title"
      @keydown="onPopupKey"
    >
      <template v-if="activeGroup">
        <button
          ref="popupFocusTarget"
          type="button"
          class="close"
          aria-label="Close"
          @click="closePopup"
        >
          ×
        </button>
        <h2 id="popup-title">
          <a
            v-if="activeGroup.wikidataId"
            :href="`https://www.wikidata.org/wiki/${activeGroup.wikidataId}`"
            rel="noopener"
          >
            {{ activeGroup.place }}<span class="sr-only"> (on Wikidata)</span>
          </a>
          <template v-else>{{ activeGroup.place }}</template>
        </h2>
        <ul>
          <li v-for="p in activeGroup.posts" :key="p.id">
            <RouterLink :to="{ name: 'post', params: { slug: p.slug } }">{{ p.title }}</RouterLink>
            <time v-if="p.published_at" :datetime="p.published_at">
              {{ formatDate(p.published_at) }}
            </time>
          </li>
        </ul>
      </template>

      <template v-else-if="activeSparql">
        <button type="button" class="close" aria-label="Close" @click="closePopup">×</button>
        <h2 id="popup-title">{{ activeSparql.name }}</h2>
        <p class="source">Source: SPARQL (Fuseki)</p>
        <p class="coords">
          {{ activeSparql.lonLat[1].toFixed(4) }}, {{ activeSparql.lonLat[0].toFixed(4) }}
        </p>
        <a v-if="activeSparql.wikidata" :href="activeSparql.wikidata" rel="noopener">
          View {{ activeSparql.name }} on Wikidata
        </a>
      </template>
    </div>

    <section v-if="sortedGroups.length" class="place-list" aria-labelledby="place-list-title">
      <h2 id="place-list-title">All places as a list</h2>
      <ul>
        <li v-for="g in sortedGroups" :key="g.key">
          <h3>{{ g.place }}</h3>
          <ul>
            <li v-for="p in g.posts" :key="p.id">
              <RouterLink :to="{ name: 'post', params: { slug: p.slug } }">{{
                p.title
              }}</RouterLink>
              <time v-if="p.published_at" :datetime="p.published_at">
                {{ formatDate(p.published_at) }}
              </time>
            </li>
          </ul>
          <button type="button" class="show-on-map" @click="showOnMap(g)">
            Show on the map<span class="sr-only">: {{ g.place }}</span>
          </button>
        </li>
      </ul>
    </section>
  </section>
</template>

<style scoped>
h1 {
  margin: 0;
}

.intro,
.status {
  color: var(--c-muted);
}

.status {
  font-size: 0.9rem;
}

.filter {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: var(--space) 0 0;
}

button {
  min-height: 2rem;
  font: inherit;
  color: var(--c-text);
  background: var(--c-surface);
  border: 1px solid var(--c-text);
  border-radius: var(--radius);
  padding: 0.25rem 0.75rem;
  cursor: pointer;
}

button[aria-pressed='true'] {
  background: var(--c-text);
  color: var(--c-bg);
  border-color: var(--c-text);
}

.count {
  color: var(--c-muted);
  font-size: 0.85em;
}

button[aria-pressed='true'] .count {
  color: inherit;
}

.sparql-toggle {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem var(--space);
  margin: 0.75rem 0 0;
  font-size: 0.9rem;
}

.sparql-toggle label {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  min-height: 2rem;
  cursor: pointer;
}

.sparql-toggle input {
  width: 1.125rem;
  height: 1.125rem;
}

.map-figure {
  margin: 0;
}

.map {
  height: 70vh;
  border: 1px solid var(--c-border);
  border-radius: var(--radius);
  overflow: hidden;
}

.popup {
  position: relative;
  width: min(18rem, 70vw);
  padding: 0.75rem var(--space);
  background: var(--c-bg);
  color: var(--c-text);
  border: 1px solid var(--c-text);
  border-radius: var(--radius);
  box-shadow: 0 4px 16px rgb(0 0 0 / 0.2);
  font-size: 0.9rem;
}

.popup h2 {
  margin: 0 2rem 0.5rem 0;
  font-size: 1rem;
}

.popup ul {
  margin: 0;
  padding: 0;
  list-style: none;
  max-height: 12rem;
  overflow-y: auto;
}

.popup li + li {
  margin-top: 0.5rem;
}

.popup time,
.place-list time {
  display: block;
  color: var(--c-muted);
  font-size: 0.8rem;
}

.popup .source,
.popup .coords {
  margin: 0 0 0.25rem;
  color: var(--c-muted);
  font-size: 0.8rem;
}

.close {
  position: absolute;
  top: 0.25rem;
  right: 0.25rem;
  min-width: 2rem;
  min-height: 2rem;
  padding: 0;
  border: none;
  background: none;
  font-size: 1.25rem;
  line-height: 1;
}

.place-list {
  margin-top: calc(var(--space) * 2);
}

.place-list h2 {
  font-size: 1.15rem;
}

.place-list > ul {
  display: grid;
  gap: var(--space);
  margin: 0;
  padding: 0;
  list-style: none;
}

.place-list > ul > li {
  padding-bottom: var(--space);
  border-bottom: 1px solid var(--c-border);
}

.place-list h3 {
  margin: 0 0 0.25rem;
  font-size: 1rem;
}

.place-list ul ul {
  margin: 0 0 0.5rem;
  padding-left: 1.25rem;
}

.show-on-map {
  font-size: 0.85rem;
}
</style>
