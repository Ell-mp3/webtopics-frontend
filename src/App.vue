<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { API_BASE } from '@/api'
import ProjectionStage from '@/components/ProjectionStage.vue'
import GestureControl from '@/components/GestureControl.vue'
import { openExternalLinksInNewTab } from '@/utils/externalLinks'

const BEAMER_KEY = 'webtopics-beamer'

const route = useRoute()
const router = useRouter()
const bare = computed(() => Boolean(route.meta.bare))

function loadBeamer(): boolean {
  try {
    return localStorage.getItem(BEAMER_KEY) === '1'
  } catch {
    return false
  }
}

const beamer = ref(loadBeamer())

watch(beamer, (on) => {
  try {
    localStorage.setItem(BEAMER_KEY, on ? '1' : '0')
  } catch {}
})

function onKey(e: KeyboardEvent) {
  const target = e.target as HTMLElement | null
  if (target?.closest('input, textarea, select')) return
  if (e.ctrlKey || e.metaKey || e.altKey) return

  const key = e.key.toLowerCase()

  if (key === 'b' && !bare.value) beamer.value = !beamer.value

  // Bare pages (projection) have no menu: H goes back to the homepage
  if (key === 'h' && bare.value) router.push({ name: 'home' })
}

let stopExternalLinks: (() => void) | null = null

onMounted(() => {
  window.addEventListener('keydown', onKey)
  stopExternalLinks = openExternalLinksInNewTab()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  stopExternalLinks?.()
})
</script>

<template>
  <template v-if="bare">
    <RouterLink
      :to="{ name: 'home' }"
      class="bare-back"
      data-gesture-skip
      title="Terug naar de site (H)"
    >
      ← Terug
    </RouterLink>
    <RouterView />
  </template>

  <ProjectionStage v-else :active="beamer">
    <header class="site-header">
      <RouterLink to="/" class="site-title">Web Topics</RouterLink>
      <nav>
        <RouterLink to="/">Posts</RouterLink>
        <RouterLink :to="{ name: 'reader' }">Reader</RouterLink>
        <RouterLink :to="{ name: 'webmentions' }">Webmentions</RouterLink>
        <RouterLink :to="{ name: 'sparql' }">Queries</RouterLink>
        <RouterLink :to="{ name: 'map' }">Places I've visited</RouterLink>
        <RouterLink :to="{ name: 'projection' }">Projection</RouterLink>
        <a :href="`${API_BASE}/feed.xml`">RSS</a>
      </nav>
    </header>

    <main class="site-main">
      <RouterView />
    </main>
  </ProjectionStage>

  <GestureControl />
</template>

<style scoped>
.site-header,
.site-main {
  max-width: var(--max-width);
  margin: 0 auto;
  padding: var(--space);
}

.site-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  border-bottom: 1px solid var(--c-border);
}

.site-title {
  font-weight: 600;
  text-decoration: none;
}

nav {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space);
}

.bare-back {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 1000;
  padding: 0.75rem 1rem;
  color: #fff;
  background: #000;
  text-decoration: none;
  opacity: 0;
  transition: opacity 0.2s;
}

.bare-back:hover,
.bare-back:focus-visible {
  opacity: 1;
}
</style>
