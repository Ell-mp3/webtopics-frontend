<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, ApiError } from '@/api'
import type { SparqlQuery, SparqlResult } from '@/types'

const route = useRoute()
const router = useRouter()

const queries = ref<SparqlQuery[]>([])
const listError = ref<string | null>(null)

const selected = computed<string | null>(() => {
  const q = route.query.query
  return typeof q === 'string' ? q : (queries.value[0]?.name ?? null)
})

function select(name: string) {
  router.replace({ query: { ...route.query, query: name } })
}

onMounted(async () => {
  try {
    const res = await api<{ data: SparqlQuery[] }>('/sparql/queries')
    queries.value = res.data
  } catch {
    listError.value = "The list of queries couldn't be loaded."
  }
})

const result = ref<SparqlResult | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const durationMs = ref<number | null>(null)
let requestId = 0

async function run(name: string) {
  const current = ++requestId
  loading.value = true
  error.value = null
  result.value = null
  durationMs.value = null
  const start = performance.now()

  try {
    const res = await api<SparqlResult>(`/sparql/queries/${encodeURIComponent(name)}`)
    if (current !== requestId) return
    result.value = res
    durationMs.value = Math.round(performance.now() - start)
  } catch (e) {
    if (current !== requestId) return
    error.value = errorMessage(e)
  } finally {
    if (current === requestId) loading.value = false
  }
}

function errorMessage(e: unknown): string {
  if (!(e instanceof ApiError)) {
    return "Couldn't reach the server. Check your internet connection."
  }
  switch (e.status) {
    case 503:
      return "The SPARQL endpoint isn't responding. Please try again in a few minutes."
    case 502:
      return 'The SPARQL endpoint ran into an error while running this query.'
    case 404:
      return "This query doesn't exist."
    default:
      return `Something went wrong (HTTP ${e.status}).`
  }
}

watch(
  selected,
  (name) => {
    if (name) run(name)
  },
  { immediate: true },
)

const prefixes: [string, string][] = [
  ['http://www.wikidata.org/entity/', 'wd:'],
  ['https://schema.org/', 'schema:'],
  ['http://schema.org/', 'schema:'],
  ['http://www.w3.org/2004/02/skos/core#', 'skos:'],
  ['http://xmlns.com/foaf/0.1/', 'foaf:'],
  ['http://www.w3.org/2001/XMLSchema#', 'xsd:'],
]

function isUri(value: string): boolean {
  return /^https?:\/\//.test(value)
}

function shorten(uri: string): string {
  for (const [ns, prefix] of prefixes) {
    if (uri.startsWith(ns)) return prefix + uri.slice(ns.length)
  }
  return uri
}
</script>

<template>
  <h1>SPARQL queries</h1>
  <p class="intro">
    My blog data as linked data (RDF), queried with SPARQL on my own Fuseki triplestore. Choose a
    query to run it live.
  </p>

  <p v-if="listError" class="status" role="alert">{{ listError }}</p>

  <div v-else-if="queries.length" class="picker">
    <label for="query-select">Query</label>
    <select
      id="query-select"
      :value="selected ?? ''"
      @change="select(($event.target as HTMLSelectElement).value)"
    >
      <option v-for="q in queries" :key="q.name" :value="q.name">{{ q.title }}</option>
    </select>
    <button type="button" :disabled="!selected || loading" @click="selected && run(selected)">
      Run again
    </button>
  </div>

  <p v-if="loading" class="status" role="status">Running the query…</p>

  <div v-else-if="error" class="error" role="alert">
    <p>{{ error }}</p>
    <button v-if="selected" type="button" @click="run(selected)">Try again</button>
  </div>

  <template v-else-if="result">
    <h2>{{ result.title }}</h2>

    <details class="query">
      <summary>Show the SPARQL query</summary>
      <pre><code>{{ result.query }}</code></pre>
    </details>

    <p class="status" role="status">
      {{ result.count }} {{ result.count === 1 ? 'result' : 'results' }}
      <template v-if="durationMs !== null"> · {{ durationMs }} ms</template>
    </p>

    <div v-if="result.count > 0" class="table-wrap" tabindex="0" aria-labelledby="results-caption">
      <table>
        <caption id="results-caption" class="sr-only">
          Results of the query:
          {{
            result.title
          }}
        </caption>
        <thead>
          <tr>
            <th scope="col" class="num">#</th>
            <th v-for="v in result.vars" :key="v" scope="col">?{{ v }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in result.rows" :key="i">
            <td class="num">{{ i + 1 }}</td>
            <td v-for="v in result.vars" :key="v">
              <template v-if="row[v] === undefined">
                <span class="unbound" aria-label="No value">—</span>
              </template>
              <a v-else-if="isUri(row[v])" :href="row[v]" :title="row[v]" rel="noopener">
                {{ shorten(row[v]) }}
              </a>
              <template v-else>{{ row[v] }}</template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </template>
</template>

<style scoped>
h1 {
  margin: 0;
}

h2 {
  margin: var(--space) 0 0.5rem;
  font-size: 1.15rem;
}

.intro,
.status {
  color: var(--c-muted);
}

.status {
  font-size: 0.9rem;
}

.picker {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin: var(--space) 0;
}

.picker label {
  font-weight: 600;
}

select,
button {
  min-height: 2.25rem;
  padding: 0.375rem 0.75rem;
  border: 1px solid var(--c-text);
  border-radius: var(--radius);
  background: var(--c-surface);
  color: var(--c-text);
  font: inherit;
  font-size: 0.9rem;
}

select {
  flex: 1;
  min-width: 14rem;
}

button {
  cursor: pointer;
}

button:disabled {
  cursor: default;
  opacity: 0.6;
}

.error {
  margin: var(--space) 0;
  padding: 0.75rem var(--space);
  border: 1px solid var(--c-text);
  border-radius: var(--radius);
}

.error p {
  margin: 0 0 0.5rem;
}

.query summary {
  cursor: pointer;
  color: var(--c-muted);
  font-size: 0.9rem;
}

.query pre {
  overflow-x: auto;
  margin: 0.5rem 0 0;
  padding: var(--space);
  background: var(--c-surface);
  border-radius: var(--radius);
  font-size: 0.8rem;
  line-height: 1.5;
}

.table-wrap {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9rem;
}

th,
td {
  padding: 0.4rem 0.75rem 0.4rem 0;
  border-bottom: 1px solid var(--c-border);
  text-align: left;
  vertical-align: top;
}

th {
  color: var(--c-muted);
  font-weight: 600;
  font-family: ui-monospace, monospace;
  font-size: 0.85rem;
}

td a {
  word-break: break-all;
}

.num {
  color: var(--c-muted);
  width: 2rem;
}

.unbound {
  color: var(--c-muted);
}
</style>
