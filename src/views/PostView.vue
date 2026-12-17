<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { api, ApiError } from '@/api'
import type { PostDetail } from '@/types'
import { formatDate } from '@/utils/date'
import WebmentionList from '@/components/WebmentionList.vue'

const SITE_TITLE = 'Web Topics'
const RESERVED_IDS = new Set(['main', 'site-nav', 'webmentions-title'])

const route = useRoute()

const post = ref<PostDetail | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const heroFailed = ref(false)

let requestId = 0

async function load(slug: string) {
  const current = ++requestId
  loading.value = true
  error.value = null
  post.value = null
  heroFailed.value = false

  try {
    const res = await api<{ data: PostDetail }>(`/posts/${encodeURIComponent(slug)}`)
    if (current !== requestId) return

    post.value = res.data
    document.title = `${res.data.title} · ${SITE_TITLE}`
  } catch (e) {
    if (current !== requestId) return

    error.value =
      e instanceof ApiError && e.status === 404
        ? "This post doesn't exist (anymore)."
        : "This post couldn't be loaded. Please try again later."
  } finally {
    if (current === requestId) loading.value = false
  }

  await scrollToHash()
}

watch(
  () => route.params.slug,
  (slug) => {
    if (typeof slug === 'string') load(slug)
  },
  { immediate: true },
)

function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

const contentHtml = computed(() => {
  if (!post.value) return ''

  const doc = new DOMParser().parseFromString(post.value.content_html, 'text/html')
  const used = new Set(RESERVED_IDS)

  doc.body.querySelectorAll('h2, h3, h4, h5, h6').forEach((heading) => {
    const text = heading.textContent?.trim() ?? ''
    const base = heading.id || slugify(text) || 'section'
    let id = base
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`
    used.add(id)
    heading.id = id

    if (heading.querySelector('a')) return

    const link = doc.createElement('a')
    link.href = `#${id}`
    link.className = 'heading-link'
    link.append(...Array.from(heading.childNodes))
    heading.append(link)
  })

  return doc.body.innerHTML
})

async function scrollToHash() {
  if (!route.hash || !post.value) return
  await nextTick()
  const target = document.getElementById(decodeURIComponent(route.hash.slice(1)))
  if (!target) return
  target.scrollIntoView({ block: 'start' })
  target.querySelector<HTMLElement>('.heading-link')?.focus({ preventScroll: true })
}

watch(() => route.hash, scrollToHash)
</script>

<template>
  <p v-if="loading" class="status" role="status">Loading…</p>

  <div v-else-if="error" class="status" role="alert">
    <p>{{ error }}</p>
    <RouterLink :to="{ name: 'home' }">Back to all posts</RouterLink>
  </div>

  <article v-else-if="post">
    <header>
      <RouterLink :to="{ name: 'home' }" class="back">← All posts</RouterLink>

      <figure v-if="post.image && !heroFailed" class="hero">
        <img
          :src="post.image.url"
          :alt="post.image.alt"
          width="1600"
          height="686"
          decoding="async"
          @error="heroFailed = true"
        />
      </figure>

      <h1>{{ post.title }}</h1>

      <p class="meta">
        <time v-if="post.published_at" :datetime="post.published_at">
          {{ formatDate(post.published_at) }}
        </time>
        <span v-if="post.category">
          ·
          <RouterLink :to="{ name: 'home', query: { category: post.category.slug } }">
            <span class="sr-only">Category: </span>{{ post.category.name }}
          </RouterLink>
        </span>
        <span v-if="post.place">
          ·
          <a
            v-if="post.place.wikidata_id"
            :href="`https://www.wikidata.org/wiki/${post.place.wikidata_id}`"
            rel="noopener"
          >
            <span class="sr-only">Place: </span>{{ post.place.name }}
            <span class="sr-only"> (on Wikidata)</span>
          </a>
          <template v-else>{{ post.place.name }}</template>
        </span>
      </p>

      <p v-if="post.summary" class="summary">{{ post.summary }}</p>
    </header>

    <div class="content" v-html="contentHtml" />

    <WebmentionList :webmentions="post.webmentions" :post-url="post.url" />
  </article>
</template>

<style scoped>
.status {
  color: var(--c-muted);
}

.back {
  display: inline-block;
  margin-bottom: var(--space);
  color: var(--c-muted);
  font-size: 0.9rem;
}

.hero {
  margin: 0 0 var(--space);
}

.hero img {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 21 / 9;
  object-fit: cover;
  border-radius: var(--radius);
  background: var(--c-surface);
}

h1 {
  margin: 0;
  line-height: 1.2;
}

.meta {
  margin: 0.5rem 0;
  color: var(--c-muted);
  font-size: 0.9rem;
}

.meta a {
  color: inherit;
}

.summary {
  margin: 0 0 var(--space);
  font-size: 1.1rem;
  color: var(--c-muted);
}

.content {
  line-height: 1.7;
}

.content :deep(.heading-link) {
  color: inherit;
  text-decoration: none;
}

.content :deep(.heading-link::after) {
  content: ' #' / '';
  color: var(--c-muted);
  opacity: 0;
}

.content :deep(.heading-link:hover::after),
.content :deep(.heading-link:focus-visible::after) {
  opacity: 1;
}

.content :deep(.heading-link:hover) {
  text-decoration: underline;
}

.content :deep(img) {
  display: block;
  max-width: 100%;
  height: auto;
  margin: var(--space) auto;
  border-radius: var(--radius);
}

.content :deep(pre) {
  overflow-x: auto;
  padding: var(--space);
  background: var(--c-surface);
  border-radius: var(--radius);
}

.content :deep(blockquote) {
  margin: var(--space) 0;
  padding-left: var(--space);
  border-left: 3px solid var(--c-border);
  color: var(--c-muted);
}
</style>
