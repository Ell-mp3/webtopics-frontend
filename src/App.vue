<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import { API_BASE } from '@/api'
import ProjectionStage from '@/components/ProjectionStage.vue'
import GestureControl from '@/components/GestureControl.vue'

const BEAMER_KEY = 'webtopics-beamer'

const route = useRoute()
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
  } catch {
  }
})

function onKey(e: KeyboardEvent) {
  const target = e.target as HTMLElement | null
  if (target?.closest('input, textarea, select')) return
  if (e.key.toLowerCase() === 'b' && !bare.value) beamer.value = !beamer.value
}

onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <RouterView v-if="bare" />

  <ProjectionStage v-else :active="beamer">
    <header class="site-header">
      <RouterLink to="/" class="site-title">Web Topics</RouterLink>
      <nav>
        <RouterLink to="/">Posts</RouterLink>
        <RouterLink :to="{ name: 'reader' }">Lezer</RouterLink>
        <RouterLink :to="{ name: 'webmentions' }">Webmentions</RouterLink>
        <RouterLink :to="{ name: 'sparql' }">SPARQL</RouterLink>
        <RouterLink :to="{ name: 'map' }">Kaart</RouterLink>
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
  gap: var(--space);
}
</style>
