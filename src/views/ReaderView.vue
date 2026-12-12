<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { api } from '@/api'
import type { ReaderResponse, ReaderItem } from '@/types'
import { formatDate } from '@/utils/date'

const data = ref<ReaderResponse | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const selected = ref<string | null>(null)

async function load() {
  loading.value = true
  error.value = null

  try {
    data.value = await api<ReaderResponse>('/reader')
  } catch {
    error.value = 'De feeds konden niet geladen worden. Probeer het later opnieuw.'
  } finally {
    loading.value = false
  }
}

onMounted(load)

const items = computed(() => {
  const all = data.value?.items ?? []
  return selected.value ? all.filter((i) => i.source === selected.value) : all
})

function countFor(source: string): number {
  return data.value?.items.filter((i) => i.source === source).length ?? 0
}

function titleOf(item: ReaderItem): string {
  if (item.title) return item.title
  try {
    return new URL(item.url).hostname
  } catch {
    return '(zonder titel)'
  }
}
</script>

<template>
  <h1>Lezer</h1>
  <p class="intro">
    De nieuwste berichten van blogs die ik volg, opgehaald via hun RSS- of Atom-feed.
  </p>

  <p v-if="loading" class="status">Feeds ophalen…</p>

  <div v-else-if="error" class="status" role="alert">
    <p>{{ error }}</p>
    <button type="button" @click="load">Opnieuw proberen</button>
  </div>

  <template v-else-if="data">
    <div v-if="data.errors.length" class="warning" role="status">
      <p>Deze feeds konden nu niet gelezen worden:</p>
      <ul>
        <li v-for="e in data.errors" :key="e.url">
          {{ e.source }} (<a :href="e.url" rel="noopener">{{ e.url }}</a
          >)
        </li>
      </ul>
    </div>

    <div v-if="data.sources.length > 1" class="filters" role="group" aria-label="Filter op bron">
      <button type="button" :aria-pressed="selected === null" @click="selected = null">
        Alles ({{ data.items.length }})
      </button>
      <button
        v-for="s in data.sources"
        :key="s.id"
        type="button"
        :aria-pressed="selected === s.title"
        @click="selected = s.title"
      >
        {{ s.title }} ({{ countFor(s.title) }})
      </button>
    </div>

    <p v-if="items.length === 0" class="status">Geen berichten gevonden.</p>

    <ol v-else class="items">
      <li v-for="(item, i) in items" :key="`${i}-${item.url}`" class="item">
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
      </li>
    </ol>

    <section v-if="data.sources.length" class="sources">
      <h2>Gevolgde feeds</h2>
      <ul>
        <li v-for="s in data.sources" :key="s.id">
          <a :href="s.site_url ?? s.url" rel="noopener">{{ s.title }}</a>
          · <a :href="s.url" rel="noopener" class="feed-link">feed</a>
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

.filters button {
  padding: 0.25rem 0.75rem;
  border: 1px solid var(--c-border);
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

.items {
  margin: 0;
  padding: 0;
  list-style: none;
}

.item {
  padding: var(--space) 0;
  border-bottom: 1px solid var(--c-border);
}

.item h2 {
  margin: 0;
  font-size: 1.1rem;
}

.item h2 a {
  text-decoration: none;
}

.item h2 a:hover {
  text-decoration: underline;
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
</style>
