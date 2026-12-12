<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { api } from '@/api'
import type { SentWebmention, Webmention, WebmentionType } from '@/types'

const REFRESH_MS = 15_000 // doel 1: a test mention must show up within 1 minute

// ---- received (doel 3) ----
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
    receivedError.value = 'De ontvangen webmentions konden niet geladen worden.'
  } finally {
    receivedLoading.value = false
  }
}

let timer: ReturnType<typeof setInterval> | undefined

function onVisibilityChange() {
  // refresh right away when the tab becomes visible again
  if (document.visibilityState === 'visible') loadReceived()
}

onMounted(() => {
  loadReceived()
  timer = setInterval(() => {
    if (document.visibilityState === 'visible') loadReceived()
  }, REFRESH_MS)
  document.addEventListener('visibilitychange', onVisibilityChange)
})

onBeforeUnmount(() => {
  clearInterval(timer)
  document.removeEventListener('visibilitychange', onVisibilityChange)
})

// ---- sent (doel 4) ----
const sent = ref<SentWebmention[]>([])
const sentLoading = ref(true)
const sentError = ref<string | null>(null)
const showAll = ref(false)

async function loadSent() {
  sentLoading.value = true
  sentError.value = null
  try {
    const res = await api<{ data: SentWebmention[] }>(
      showAll.value ? '/webmentions/sent?status=all' : '/webmentions/sent',
    )
    sent.value = res.data
  } catch {
    sentError.value = 'De verzonden webmentions konden niet geladen worden.'
  } finally {
    sentLoading.value = false
  }
}

watch(showAll, loadSent, { immediate: true })

// ---- helpers ----
const typeLabels: Record<WebmentionType, string> = {
  like: 'Like',
  repost: 'Repost',
  reply: 'Reactie',
  mention: 'Vermelding',
}

const statusLabels: Record<string, string> = {
  sent: 'Verzonden',
  failed: 'Mislukt',
  pending: 'Bezig',
  no_endpoint: 'Geen endpoint',
}

function statusLabel(w: SentWebmention): string {
  const label = statusLabels[w.status] ?? w.status
  return w.http_status ? `${label} (HTTP ${w.http_status})` : label
}

function dateTime(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('nl-BE', { dateStyle: 'medium', timeStyle: 'short' })
}

function time(d: Date): string {
  return d.toLocaleTimeString('nl-BE')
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
      <h2 id="received-title">Ontvangen</h2>
      <p class="hint" aria-live="polite">
        Laatste 10, nieuwste eerst · ververst elke {{ REFRESH_MS / 1000 }} s
        <template v-if="lastUpdated"> · bijgewerkt om {{ time(lastUpdated) }}</template>
      </p>
    </div>

    <p v-if="receivedLoading" class="status">Laden…</p>
    <p v-else-if="receivedError && received.length === 0" class="status" role="alert">
      {{ receivedError }}
    </p>
    <p v-else-if="received.length === 0" class="status">Nog geen webmentions ontvangen.</p>

    <div v-else class="table-wrap">
      <p v-if="receivedError" class="status" role="alert">
        {{ receivedError }} (je ziet de vorige gegevens)
      </p>
      <table>
        <thead>
          <tr>
            <th scope="col">Datum</th>
            <th scope="col">Type</th>
            <th scope="col">Bron</th>
            <th scope="col">Over post</th>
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
              <span v-if="w.author.name" class="sub">door {{ w.author.name }}</span>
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

  <!-- SENT -->
  <section aria-labelledby="sent-title">
    <div class="section-head">
      <h2 id="sent-title">Verzonden</h2>
      <label class="toggle">
        <input v-model="showAll" type="checkbox" />
        Ook mislukte pogingen tonen
      </label>
    </div>

    <p v-if="sentLoading" class="status">Laden…</p>
    <p v-else-if="sentError" class="status" role="alert">{{ sentError }}</p>
    <p v-else-if="sent.length === 0" class="status">Nog geen webmentions verzonden.</p>

    <div v-else class="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">Datum</th>
            <th scope="col">Naar</th>
            <th scope="col">Vanuit post</th>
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
  font-size: 0.9rem;
  color: var(--c-muted);
  cursor: pointer;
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
