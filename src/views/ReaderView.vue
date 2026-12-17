<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '@/api'
import { formatDate } from '@/utils/date'

interface ReaderSource {
  id: number
  title: string
  url: string
  site_url: string | null
  count: number
}

interface ReaderItem {
  title: string
  url: string
  published_at: string | null
  summary: string
  image: string | null
  source: string
  source_id: number
  source_url: string
}

interface ReaderResponse {
  sources: ReaderSource[]
  items: ReaderItem[]
  errors: { source: string; url: string }[]
  meta: {
    current_page: number
    last_page: number
    per_page: number
    total: number
    total_all: number
  }
}

const route = useRoute()
const router = useRouter()

const data = ref<ReaderResponse | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)

const brokenImages = ref(new Set<string>())

function queryNumber(...keys: string[]): number | null {
  for (const key of keys) {
    const value = route.query[key]
    const n = Number(Array.isArray(value) ? value[0] : value)
    if (Number.isInteger(n) && n > 0) return n
  }
  return null
}

const selected = computed(() => queryNumber('source', 'bron'))
const page = computed(() => queryNumber('page', 'pagina') ?? 1)

const selectedSource = computed(
  () => data.value?.sources.find((s) => s.id === selected.value) ?? null,
)

const moreLink = computed(() => {
  const source = selectedSource.value
  const meta = data.value?.meta
  if (!source || !meta || meta.current_page !== meta.last_page) return null

  const href = source.site_url ?? source.url
  return {
    href,
    text: isYoutube(href) ? `Watch more on ${source.title}` : `Read more on ${source.title}`,
  }
})

function isYoutube(url: string): boolean {
  try {
    return /(^|\.)(youtube\.com|youtu\.be)$/.test(new URL(url).hostname)
  } catch {
    return false
  }
}

let requestId = 0

async function load() {
  if (route.name !== 'reader') return

  const id = ++requestId
  loading.value = true
  error.value = null

  const params = new URLSearchParams()
  if (selected.value) params.set('source', String(selected.value))
  if (page.value > 1) params.set('page', String(page.value))
  const qs = params.toString()

  try {
    const result = await api<ReaderResponse>(qs ? `/reader?${qs}` : '/reader')
    if (id === requestId) data.value = result
  } catch {
    if (id === requestId) error.value = "The feeds couldn't be loaded. Please try again later."
  } finally {
    if (id === requestId) loading.value = false
  }
}

watch([selected, page], load, { immediate: true })

function go(source: number | null, newPage = 1) {
  router.push({
    query: {
      ...(source ? { source: String(source) } : {}),
      ...(newPage > 1 ? { page: String(newPage) } : {}),
    },
  })
}

function showImage(item: ReaderItem): boolean {
  return Boolean(item.image) && !brokenImages.value.has(item.image as string)
}

function onImageError(item: ReaderItem) {
  if (item.image) brokenImages.value.add(item.image)
}

function titleOf(item: ReaderItem): string {
  if (item.title) return item.title
  try {
    return new URL(item.url).hostname
  } catch {
    return '(untitled)'
  }
}
</script>

<template>
  <h1>Following</h1>
  <p class="intro">The newest posts on blogs I follow via RSS.</p>
  <p v-if="loading && !data" class="status" role="status">Loading the feeds…</p>

  <div v-else-if="error" class="status" role="alert">
    <p>{{ error }}</p>
    <button type="button" @click="load">Try again</button>
  </div>

  <template v-else-if="data">
    <div v-if="data.errors.length" class="warning" role="status">
      <p>These feeds couldn't be read:</p>
      <ul>
        <li v-for="e in data.errors" :key="e.url">
          {{ e.source }} (<a :href="e.url" rel="noopener">{{ e.url }}</a
          >)
        </li>
      </ul>
    </div>

    <div v-if="data.sources.length > 1" class="filters" role="group" aria-label="Filter by source">
      <button type="button" :aria-pressed="selected === null" @click="go(null)">
        All ({{ data.meta.total_all }})
      </button>
      <button
        v-for="s in data.sources"
        :key="s.id"
        type="button"
        :aria-pressed="selected === s.id"
        @click="go(s.id)"
      >
        {{ s.title }} ({{ s.count }})
      </button>
    </div>

    <p v-if="data.items.length === 0" class="status" role="status">No posts found.</p>

    <ol v-else class="items" :class="{ busy: loading }" :aria-busy="loading">
      <li
        v-for="item in data.items"
        :key="`${item.source_id}-${item.url}`"
        class="item"
        :class="{ 'has-image': showImage(item) }"
      >
        <a
          v-if="showImage(item)"
          :href="item.url"
          rel="noopener"
          class="thumb"
          tabindex="-1"
          aria-hidden="true"
          data-gesture-skip
        >
          <img
            :src="item.image ?? undefined"
            alt=""
            width="160"
            height="90"
            loading="lazy"
            decoding="async"
            referrerpolicy="no-referrer"
            @error="onImageError(item)"
          />
        </a>

        <div class="body">
          <h2>
            <a :href="item.url" rel="noopener">{{ titleOf(item) }}</a>
          </h2>
          <p class="meta">
            <a :href="item.source_url" rel="noopener">{{ item.source }}</a>
            <template v-if="item.published_at">
              ·
              <time :datetime="item.published_at">{{ formatDate(item.published_at) }}</time>
            </template>
          </p>
          <p v-if="item.summary" class="summary">{{ item.summary }}</p>
        </div>
      </li>
    </ol>

    <p v-if="moreLink" class="more">
      <a :href="moreLink.href" rel="noopener">{{ moreLink.text }}</a>
    </p>

    <nav v-if="data.meta.last_page > 1" class="pagination" aria-label="Pagination">
      <button
        type="button"
        :disabled="data.meta.current_page <= 1 || loading"
        @click="go(selected, data.meta.current_page - 1)"
      >
        ← Newer<span class="sr-only"> posts</span>
      </button>
      <span>Page {{ data.meta.current_page }} of {{ data.meta.last_page }}</span>
      <button
        type="button"
        :disabled="data.meta.current_page >= data.meta.last_page || loading"
        @click="go(selected, data.meta.current_page + 1)"
      >
        Older<span class="sr-only"> posts</span> →
      </button>
    </nav>

    <section v-if="data.sources.length" class="sources" aria-labelledby="sources-title">
      <h2 id="sources-title">Feeds I follow</h2>
      <ul>
        <li v-for="s in data.sources" :key="s.id">
          <a :href="s.site_url ?? s.url" rel="noopener">{{ s.title }}</a>
          ·
          <a :href="s.url" rel="noopener" class="feed-link">
            feed<span class="sr-only"> of {{ s.title }}</span>
          </a>
        </li>
      </ul>
    </section>
  </template>
</template>

<style scoped>
h1 {
  margin: 0;
}

.intro,
.status {
  color: var(--c-muted);
}

.warning {
  margin: var(--space) 0;
  padding: 0.75rem var(--space);
  border: 1px solid var(--c-border);
  border-radius: var(--radius);
  background: var(--c-surface);
  font-size: 0.9rem;
}

.warning p {
  margin: 0 0 0.25rem;
}

.warning ul {
  margin: 0;
  padding-left: 1.25rem;
}

.warning a {
  word-break: break-all;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: var(--space) 0;
}

button {
  min-height: 2rem;
  padding: 0.25rem 0.75rem;
  border: 1px solid var(--c-text);
  border-radius: var(--radius);
  background: var(--c-surface);
  color: var(--c-text);
  font: inherit;
  font-size: 0.9rem;
  cursor: pointer;
}

.filters button[aria-pressed='true'] {
  background: var(--c-text);
  color: var(--c-bg);
  border-color: var(--c-text);
}

.pagination button:disabled {
  opacity: 0.4;
  cursor: default;
}

.items {
  margin: 0;
  padding: 0;
  list-style: none;
  transition: opacity 0.15s;
}

.items.busy {
  opacity: 0.5;
}

.item {
  padding: var(--space) 0;
  border-bottom: 1px solid var(--c-border);
}

.item.has-image {
  display: grid;
  grid-template-columns: 160px 1fr;
  gap: var(--space);
  align-items: start;
}

.thumb {
  display: block;
}

.thumb img {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: var(--radius);
  background: var(--c-surface);
}

.body {
  min-width: 0;
}

.item h2 {
  margin: 0;
  font-size: 1.1rem;
}

.meta {
  margin: 0.25rem 0 0.5rem;
  color: var(--c-muted);
  font-size: 0.9rem;
}

.meta a {
  color: inherit;
}

.summary {
  margin: 0;
}

.more {
  margin: var(--space) 0;
  padding: var(--space);
  border: 1px dashed var(--c-border);
  border-radius: var(--radius);
  text-align: center;
}

.more a {
  font-weight: 600;
}

.pagination {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space);
  margin: var(--space) 0;
  font-size: 0.9rem;
  color: var(--c-muted);
}

.sources {
  margin-top: calc(var(--space) * 2);
  font-size: 0.9rem;
}

.sources h2 {
  font-size: 1rem;
}

.sources ul {
  padding-left: 1.25rem;
}

.feed-link {
  color: var(--c-muted);
}

@media (prefers-reduced-motion: reduce) {
  .items {
    transition: none;
  }
}

@media (max-width: 480px) {
  .item.has-image {
    grid-template-columns: 1fr;
  }
}
</style>
