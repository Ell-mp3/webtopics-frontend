<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, ApiError, API_BASE } from '@/api'
import type { Category, Paginated, Post } from '@/types'
import PostCard from '@/components/PostCard.vue'

const route = useRoute()
const router = useRouter()

const posts = ref<Post[]>([])
const meta = ref<Paginated<Post>['meta'] | null>(null)
const categories = ref<Category[]>([])
const loading = ref(true)
const error = ref('')

const selected = computed(() =>
  typeof route.query.categorie === 'string' ? route.query.categorie : '',
)
const page = computed(() => Number(route.query.pagina) || 1)

async function loadPosts() {
  loading.value = true
  error.value = ''

  const params = new URLSearchParams({ page: String(page.value) })
  if (selected.value) params.set('category', selected.value)

  try {
    const res = await api<Paginated<Post>>(`/posts?${params}`)
    posts.value = res.data
    meta.value = res.meta
  } catch (e) {
    error.value =
      e instanceof ApiError
        ? `Something went wrong loading the posts: (HTTP ${e.status}).`
        : 'Backend not available.'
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

function selectCategory(slug: string) {
  router.push({ query: slug ? { categorie: slug } : {} })
}

function goToPage(p: number) {
  router.push({ query: { ...route.query, pagina: String(p) } })
}

loadCategories()
watch([selected, page], loadPosts, { immediate: true })
</script>

<template>
  <h1>Posts</h1>

  <div v-if="categories.length" class="filter" role="group" aria-label="Filter op categorie">
    <button type="button" :aria-pressed="!selected" @click="selectCategory('')">Alles</button>
    <button
      v-for="category in categories"
      :key="category.id"
      type="button"
      :aria-pressed="selected === category.slug"
      @click="selectCategory(category.slug)"
    >
      {{ category.name }}
      <span class="count">{{ category.posts_count }}</span>
    </button>
  </div>

  <p v-if="selected" class="feed-link">
    <a :href="`${API_BASE}/categories/${selected}/feed.xml`">RSS-feed of this category</a>
  </p>

  <p v-if="loading">Laden…</p>
  <p v-else-if="error" class="error">{{ error }}</p>
  <p v-else-if="!posts.length">No posts available.</p>

  <template v-else>
    <PostCard v-for="post in posts" :key="post.id" :post="post" />

    <nav v-if="meta && meta.last_page > 1" class="pagination" aria-label="Pagination">
      <button
        type="button"
        :disabled="meta.current_page <= 1"
        @click="goToPage(meta.current_page - 1)"
      >
        Previous
      </button>
      <span>Page {{ meta.current_page }} of {{ meta.last_page }}</span>
      <button
        type="button"
        :disabled="meta.current_page >= meta.last_page"
        @click="goToPage(meta.current_page + 1)"
      >
        Next
      </button>
    </nav>
  </template>
</template>

<style scoped>
.filter {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: var(--space);
}

button {
  font: inherit;
  color: var(--c-text);
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  border-radius: var(--radius);
  padding: 0.25rem 0.75rem;
  cursor: pointer;
}

button[aria-pressed='true'] {
  background: var(--c-text);
  color: var(--c-bg);
  border-color: var(--c-text);
}

button:disabled {
  opacity: 0.4;
  cursor: default;
}

.count {
  color: var(--c-muted);
  font-size: 0.85em;
}

button[aria-pressed='true'] .count {
  color: inherit;
}

.feed-link {
  font-size: 0.9rem;
}

.error {
  color: var(--c-text);
  background: var(--c-surface);
  border-left: 3px solid var(--c-text);
  padding: 0.5rem var(--space);
}

.pagination {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: var(--space);
}
</style>
