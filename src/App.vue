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

const gesturesOn = ref(false)

function toggleGestures() {
  gesturesOn.value = !gesturesOn.value
}

// ---- hamburger menu (≤ 600px) ----
const menuOpen = ref(false)
const menuButton = ref<HTMLButtonElement | null>(null)

function toggleMenu() {
  menuOpen.value = !menuOpen.value
}

function closeMenu() {
  menuOpen.value = false
}

watch(
  () => route.fullPath,
  () => closeMenu(),
)

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && menuOpen.value) {
    closeMenu()
    menuButton.value?.focus()
    return
  }

  const target = e.target as HTMLElement | null
  if (target?.closest('input, textarea, select')) return
  if (e.ctrlKey || e.metaKey || e.altKey) return

  const key = e.key.toLowerCase()

  if (key === 'b' && !bare.value) beamer.value = !beamer.value

  // Works everywhere, also on bare pages without a header
  if (key === 'g') toggleGestures()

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

      <nav id="site-nav" :class="{ open: menuOpen }" aria-label="Main menu">
        <RouterLink to="/">Posts</RouterLink>
        <RouterLink :to="{ name: 'reader' }">Following</RouterLink>
        <RouterLink :to="{ name: 'webmentions' }">Mentions</RouterLink>
        <RouterLink :to="{ name: 'sparql' }">Queries</RouterLink>
        <RouterLink :to="{ name: 'map' }">Places I've been</RouterLink>
        <!--        <RouterLink :to="{ name: 'projection' }">Projection</RouterLink>-->
        <a :href="`${API_BASE}/feed.xml`" @click="closeMenu">RSS</a>
      </nav>

      <div class="header-actions">
        <button
          type="button"
          class="header-button gesture-toggle"
          :aria-pressed="gesturesOn"
          aria-label="Gesture control (G)"
          title="Gesture control (G)"
          @click="toggleGestures"
        >
          <span aria-hidden="true">✋</span>
          <span class="gesture-label" aria-hidden="true">Gestures</span>
        </button>

        <button
          ref="menuButton"
          type="button"
          class="header-button menu-toggle"
          :class="{ open: menuOpen }"
          :aria-expanded="menuOpen"
          aria-controls="site-nav"
          @click="toggleMenu"
        >
          <span class="menu-icon" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span class="sr-only">{{ menuOpen ? 'Close menu' : 'Open menu' }}</span>
        </button>
      </div>
    </header>

    <main class="site-main">
      <RouterView />
    </main>
  </ProjectionStage>

  <GestureControl v-model="gesturesOn" />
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
  flex-wrap: wrap;
  align-items: center;
  gap: 0 var(--space);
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
  margin-left: auto;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.header-button {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.375rem 0.5rem;
  font: inherit;
  color: inherit;
  background: none;
  border: 1px solid var(--c-border);
  border-radius: var(--radius);
  cursor: pointer;
}

.gesture-toggle[aria-pressed='true'] {
  color: var(--c-bg);
  background: var(--c-text);
  border-color: var(--c-text);
}

.menu-toggle {
  display: none;
  padding: 0.5rem;
}

.menu-icon {
  position: relative;
  display: block;
  width: 1.25rem;
  height: 0.875rem;
}

.menu-icon span {
  position: absolute;
  left: 0;
  width: 100%;
  height: 2px;
  background: currentColor;
  border-radius: 1px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    top 0.2s;
}

.menu-icon span:nth-child(1) {
  top: 0;
}

.menu-icon span:nth-child(2) {
  top: calc(50% - 1px);
}

.menu-icon span:nth-child(3) {
  top: calc(100% - 2px);
}

.menu-toggle.open .menu-icon span:nth-child(1) {
  top: calc(50% - 1px);
  transform: rotate(45deg);
}

.menu-toggle.open .menu-icon span:nth-child(2) {
  opacity: 0;
}

.menu-toggle.open .menu-icon span:nth-child(3) {
  top: calc(50% - 1px);
  transform: rotate(-45deg);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

@media (max-width: 600px) {
  .header-actions {
    margin-left: auto;
  }

  .gesture-label {
    display: none;
  }

  .menu-toggle {
    display: inline-flex;
  }

  nav {
    display: none;
    order: 3;
    flex-basis: 100%;
    flex-direction: column;
    gap: 0;
    margin: var(--space) 0 0;
  }

  nav.open {
    display: flex;
  }

  nav a {
    padding: 0.5rem 0;
    border-top: 1px solid var(--c-border);
  }
}

@media (prefers-reduced-motion: reduce) {
  .menu-icon span {
    transition: none;
  }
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
