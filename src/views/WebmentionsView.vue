<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '@/api'
import type { SentWebmention, Webmention, WebmentionType } from '@/types'

const REFRESH_MS = 15_000
const PAUSE_KEY = 'webtopics-webmentions-paused'

const route = useRoute()
const router = useRouter()

const received = ref<Webmention[]>([])
const receivedLoading = ref(true)
const receivedError = ref<string | null>(null)
const lastUpdated = ref<Date | null>(null)

async function loadReceived() {
  try {
    const res = await api<{ data: Webmention[] }>('/webmentions/received')
    received.value = res.data
    receivedError.value = null
    lastUpdated.value = new Date()
  } catch {
    receivedError.value = "The received webmentions couldn't be loaded."
  } finally {
    receivedLoading.value = false
  }
}

function loadPaused(): boolean {
  try {
    return localStorage.getItem(PAUSE_KEY) === '1'
  } catch {
    return false
  }
}

const paused = ref(loadPaused())

watch(paused, (on) => {
  try {
    localStorage.setItem(PAUSE_KEY, on ? '1' : '0')
  } catch {}
  if (!on) loadReceived()
})

let timer: ReturnType<typeof setInterval> | undefined

function onVisibilityChange() {
  if (document.visibilityState === 'visible' && !paused.value) loadReceived()
}

onMounted(() => {
  loadReceived()
  timer = setInterval(() => {
    if (document.visibilityState === 'visible' && !paused.value) loadReceived()
  }, REFRESH_MS)
  document.addEventListener('visibilitychange', onVisibilityChange)
})

onBeforeUnmount(() => {
  clearInterval(timer)
  document.removeEventListener('visibilitychange', onVisibilityChange)
})

const sent = ref<SentWebmention[]>([])
const sentLoading = ref(true)
const sentError = ref<string | null>(null)

const showAll = computed({
  get: () => route.query.all === '1',
  set: (on: boolean) => router.replace({ query: on ? { all: '1' } : {} }),
})

async function loadSent() {
  sentLoading.value = true
  sentError.value = null
  try {
    const res = await api<{ data: SentWebmention[] }>(
      showAll.value ? '/webmentions/sent?status=all' : '/webmentions/sent',
    )
    sent.value = res.data
  } catch {
    sentError.value = "The sent webmentions couldn't be loaded."
  } finally {
    sentLoading.value = false
  }
}

watch(showAll, loadSent, { immediate: true })

const typeLabels: Record<WebmentionType, string> = {
  like: 'Like',
  repost: 'Repost',
  reply: 'Reply',
  mention: 'Mention',
}

const statusLabels: Record<string, string> = {
  sent: 'Sent',
  failed: 'Failed',
  pending: 'Pending',
  no_endpoint: 'No endpoint',
}

function statusLabel(w: SentWebmention): string {
  const label = statusLabels[w.status] ?? w.status
  return w.http_status ? `${label} (HTTP ${w.http_status})` : label
}

function dateTime(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
}

function time(d: Date): string {
  return d.toLocaleTimeString('en-GB')
}

function host(url: string): string {
  try {
    return new URL(url).hostname
  } catch {
    return url
  }
}
</script>

<template>
  <h1>Webmentions</h1>

  <!-- RECEIVED -->
  <section aria-labelledby="received-title">
    <div class="section-head">
      <h2 id="received-title">Received</h2>
      <p class="hint">
        Last 10, newest first ·
        <template v-if="paused">auto-refresh paused</template>
        <template v-else>refreshes every {{ REFRESH_MS / 1000 }} s</template>
        <template v-if="lastUpdated"> · updated at {{ time(lastUpdated) }}</template>
      </p>
      <label class="toggle">
        <input v-model="paused" type="checkbox" />
        Pause auto-refresh
      </label>
    </div>

    <p v-if="receivedLoading" class="status" role="status">Loading…</p>
    <p v-else-if="receivedError && received.length === 0" class="status" role="alert">
      {{ receivedError }}
    </p>
    <p v-else-if="received.length === 0" class="status">No webmentions received yet.</p>

    <div v-else class="table-wrap">
      <p v-if="receivedError" class="status" role="alert">
        {{ receivedError }} (showing the previous data)
      </p>
      <table>
        <caption class="sr-only">
          Received webmentions, newest first
        </caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Type</th>
            <th scope="col">Source</th>
            <th scope="col">About post</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="w in received" :key="w.id">
            <td class="nowrap">
              <time :datetime="w.received_at">{{ dateTime(w.received_at) }}</time>
            </td>
            <td>
              <span class="badge">{{ typeLabels[w.type] ?? w.type }}</span>
            </td>
            <td class="url">
              <a :href="w.source" rel="nofollow ugc noopener">{{ w.source }}</a>
              <span v-if="w.author.name" class="sub">by {{ w.author.name }}</span>
            </td>
            <td>
              <RouterLink v-if="w.post" :to="{ name: 'post', params: { slug: w.post.slug } }">
                {{ w.post.title }}
              </RouterLink>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>

  <section aria-labelledby="sent-title">
    <div class="section-head">
      <h2 id="sent-title">Sent</h2>
      <label class="toggle">
        <input v-model="showAll" type="checkbox" />
        Also show failed attempts
      </label>
    </div>

    <p v-if="sentLoading" class="status" role="status">Loading…</p>
    <p v-else-if="sentError" class="status" role="alert">{{ sentError }}</p>
    <p v-else-if="sent.length === 0" class="status">No webmentions sent yet.</p>

    <div v-else class="table-wrap">
      <table>
        <caption class="sr-only">
          Sent webmentions
        </caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">To</th>
            <th scope="col">From post</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in sent" :key="s.id">
            <td class="nowrap">
              <time v-if="s.sent_at" :datetime="s.sent_at">{{ dateTime(s.sent_at) }}</time>
              <template v-else>—</template>
            </td>
            <td class="url">
              <a :href="s.target" rel="noopener">{{ s.target }}</a>
              <span v-if="s.endpoint" class="sub">endpoint: {{ host(s.endpoint) }}</span>
            </td>
            <td>
              <RouterLink v-if="s.post" :to="{ name: 'post', params: { slug: s.post.slug } }">
                {{ s.post.title }}
              </RouterLink>
            </td>
            <td>
              <span class="badge" :class="{ ok: s.status === 'sent' }">{{ statusLabel(s) }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
h1 {
  margin: 0 0 var(--space);
}

section + section {
  margin-top: calc(var(--space) * 2.5);
}

.section-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: baseline;
  gap: 0.25rem var(--space);
  margin-bottom: 0.5rem;
}

h2 {
  margin: 0;
  font-size: 1.25rem;
}

.hint,
.status {
  margin: 0;
  color: var(--c-muted);
  font-size: 0.9rem;
}

.toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  min-height: 2rem;
  font-size: 0.9rem;
  cursor: pointer;
}

.toggle input {
  width: 1.125rem;
  height: 1.125rem;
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
  padding: 0.5rem 0.5rem 0.5rem 0;
  border-bottom: 1px solid var(--c-border);
  text-align: left;
  vertical-align: top;
}

th {
  color: var(--c-muted);
  font-weight: 600;
}

.nowrap {
  white-space: nowrap;
}

.url {
  word-break: break-all;
  min-width: 12rem;
}

.sub {
  display: block;
  color: var(--c-muted);
  font-size: 0.85rem;
  word-break: normal;
}

.badge {
  display: inline-block;
  padding: 0.125rem 0.5rem;
  border: 1px solid var(--c-border);
  border-radius: var(--radius);
  background: var(--c-surface);
  white-space: nowrap;
}

.badge.ok {
  border-color: var(--c-text);
}
</style>
