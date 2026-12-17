<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import ProjectionStage from '@/components/ProjectionStage.vue'
import GestureControl from '@/components/GestureControl.vue'
import { useControls } from '@/composables/useControls'
import { openExternalLinksInNewTab } from '@/utils/externalLinks'

const BEAMER_HINT_MS = 4_000

const route = useRoute()
const router = useRouter()
const bare = computed(() => Boolean(route.meta.bare))

const { beamer, gesturesOn, toggleBeamer, toggleGestures, shortcutAllowed } = useControls()

const beamerHint = ref(false)
let beamerHintTimer: ReturnType<typeof setTimeout> | undefined

function showBeamerHint() {
  beamerHint.value = true
  clearTimeout(beamerHintTimer)
  beamerHintTimer = setTimeout(() => (beamerHint.value = false), BEAMER_HINT_MS)
}

watch(beamer, () => showBeamerHint())

const mainEl = ref<HTMLElement | null>(null)

function focusMain() {
  mainEl.value?.focus({ preventScroll: true })
}

watch(
  () => route.path,
  async (path, oldPath) => {
    if (!oldPath || path === oldPath || route.hash) return
    await nextTick()
    focusMain()
  },
)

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

  if (!shortcutAllowed(e)) return

  const key = e.key.toLowerCase()

  if (key === 'b' && !bare.value) toggleBeamer()

  if (key === 'g') toggleGestures()

  if (key === 'h' && bare.value) router.push({ name: 'home' })
}

let stopExternalLinks: (() => void) | null = null

onMounted(() => {
  window.addEventListener('keydown', onKey)
  stopExternalLinks = openExternalLinksInNewTab()
  if (beamer.value && !bare.value) showBeamerHint()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  clearTimeout(beamerHintTimer)
  stopExternalLinks?.()
})
</script>

<template>
  <template v-if="bare">
    <RouterLink
      :to="{ name: 'home' }"
      class="bare-back"
      data-gesture-skip
      title="Back to the site (H)"
    >
      ← Back to the site
    </RouterLink>
    <RouterView />
  </template>

  <template v-else>
    <a href="#main" class="skip-link" data-gesture-skip @click.prevent="focusMain">
      Skip to content
    </a>

    <ProjectionStage :active="beamer">
      <header class="site-header">
        <RouterLink to="/" class="site-title">Web Topics</RouterLink>

        <nav id="site-nav" :class="{ open: menuOpen }" aria-label="Main menu">
          <RouterLink to="/">Posts</RouterLink>
          <RouterLink :to="{ name: 'reader' }">Following</RouterLink>
          <RouterLink :to="{ name: 'webmentions' }">Mentions</RouterLink>
          <RouterLink :to="{ name: 'map' }">Places I've been</RouterLink>
          <RouterLink :to="{ name: 'more' }">More</RouterLink>
        </nav>

        <button
          ref="menuButton"
          type="button"
          class="menu-toggle"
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
      </header>

      <main id="main" ref="mainEl" class="site-main" tabindex="-1">
        <RouterView />
      </main>
    </ProjectionStage>

    <Transition name="hint-fade">
      <div v-if="beamerHint" class="beamer-hint" role="status">
        <template v-if="beamer">
          📽️ <strong>Beamer mode on</strong> · C = corners · M = mask · Esc = done · B = off
        </template>
        <template v-else>📽️ <strong>Beamer mode off</strong> · B = on</template>
      </div>
    </Transition>
  </template>

  <GestureControl v-model="gesturesOn" />
</template>

<style scoped>
.site-header,
.site-main {
  max-width: var(--max-width);
  margin: 0 auto;
  padding: var(--space);
}

.site-main:focus {
  outline: none;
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

nav a.router-link-exact-active {
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 0.25em;
}

.menu-toggle {
  display: none;
  align-items: center;
  min-width: 2.75rem;
  min-height: 2.75rem;
  justify-content: center;
  padding: 0.5rem;
  font: inherit;
  color: inherit;
  background: none;
  border: 1px solid currentColor;
  border-radius: var(--radius);
  cursor: pointer;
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

.skip-link {
  position: fixed;
  top: 0.5rem;
  left: 0.5rem;
  z-index: 1200;
  padding: 0.5rem 1rem;
  color: #fff;
  background: #000;
  border-radius: var(--radius);
  transform: translateY(-200%);
}

.skip-link:focus {
  transform: none;
}

.beamer-hint {
  position: fixed;
  top: 1rem;
  left: 50%;
  z-index: 1050;
  transform: translateX(-50%);
  max-width: calc(100vw - 2rem);
  padding: 0.5rem 1rem;
  background: rgb(0 0 0 / 0.85);
  color: #fff;
  border-radius: 8px;
  font:
    14px/1.4 system-ui,
    sans-serif;
  text-align: center;
  pointer-events: none;
}

.hint-fade-enter-active,
.hint-fade-leave-active {
  transition: opacity 0.3s;
}

.hint-fade-enter-from,
.hint-fade-leave-to {
  opacity: 0;
}

@media (max-width: 600px) {
  .menu-toggle {
    display: inline-flex;
    margin-left: auto;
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
  .menu-icon span,
  .hint-fade-enter-active,
  .hint-fade-leave-active,
  .bare-back {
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

<style>
:focus-visible {
  outline: 3px solid currentColor;
  outline-offset: 3px;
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

html {
  scroll-padding-block: 4rem;
}

html.gestures-on {
  scroll-padding-bottom: 18rem;
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    scroll-behavior: auto !important;
  }
}
</style>
