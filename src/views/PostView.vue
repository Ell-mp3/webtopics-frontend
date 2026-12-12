<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { api, ApiError } from '@/api'
import type { PostDetail } from '@/types'
import { formatDate } from '@/utils/date'
import WebmentionList from '@/components/WebmentionList.vue'

const route = useRoute()

const post = ref<PostDetail | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const heroFailed = ref(false)

const originalTitle = document.title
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
    document.title = `${res.data.title} · ${originalTitle}`
  } catch (e) {
    if (current !== requestId) return

    error.value =
      e instanceof ApiError && e.status === 404
        ? 'Deze post bestaat niet (meer).'
        : 'De post kon niet geladen worden. Probeer het later opnieuw.'
  } finally {
    if (current === requestId) loading.value = false
  }
}

watch(
  () => route.params.slug,
  (slug) => {
    if (typeof slug === 'string') load(slug)
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  document.title = originalTitle
})
</script>

<template>
  <p v-if="loading" class="status">Laden…</p>

  <div v-else-if="error" class="status" role="alert">
    <p>{{ error }}</p>
    <RouterLink :to="{ name: 'home' }">← Terug naar alle posts</RouterLink>
  </div>

  <article v-else-if="post">
    <header>
      <RouterLink :to="{ name: 'home' }" class="back">← Alle posts</RouterLink>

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
          <RouterLink :to="{ name: 'home', query: { categorie: post.category.slug } }">
            {{ post.category.name }}
          </RouterLink>
        </span>
        <span v-if="post.place">
          ·
          <a
            v-if="post.place.wikidata_id"
            :href="`https://www.wikidata.org/wiki/${post.place.wikidata_id}`"
            rel="noopener"
          >
            {{ post.place.name }}
          </a>
          <template v-else>{{ post.place.name }}</template>
        </span>
      </p>

      <p v-if="post.summary" class="summary">{{ post.summary }}</p>
    </header>

    <div class="content" v-html="post.content_html" />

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
  text-decoration: none;
}

.back:hover {
  text-decoration: underline;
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
