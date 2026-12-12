<script setup lang="ts">
import { RouterLink, RouterView, useRoute } from 'vue-router'
import { API_BASE } from '@/api'

const route = useRoute()
</script>

<template>
  <header v-if="!route.meta.bare" class="site-header">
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

  <main :class="{ 'site-main': !route.meta.bare }">
    <RouterView />
  </main>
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
