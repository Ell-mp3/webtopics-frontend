<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import { api, API_BASE } from '@/api'
import type { Category } from '@/types'
import { useControls } from '@/composables/useControls'

const { beamer, gesturesOn, toggleBeamer, toggleGestures } = useControls()

const categories = ref<Category[]>([])
const categoriesFailed = ref(false)

function absolute(path: string): string {
  return new URL(`${API_BASE}${path}`, window.location.origin).href
}

const mainFeed = absolute('/feed.xml')

async function loadCategories() {
  try {
    categories.value = await api<Category[]>('/categories')
  } catch {
    categoriesFailed.value = true
  }
}

loadCategories()
</script>

<template>
  <h1>More</h1>

  <section aria-labelledby="more-pages">
    <h2 id="more-pages">Pages</h2>
    <ul class="cards">
      <li>
        <RouterLink :to="{ name: 'sparql' }">SPARQL queries</RouterLink>
        <p>
          This blog's posts, places and categories as linked data (RDF), queried live with SPARQL,
          some of them combined with Wikidata.
        </p>
      </li>
      <li>
        <RouterLink :to="{ name: 'projection' }">Live projection map</RouterLink>
        <p>
          A full-screen map for a beamer that updates by itself: new posts pop up within a few
          seconds. Press <kbd>F</kbd> for full screen and <kbd>H</kbd> to come back here.
        </p>
      </li>
    </ul>
  </section>

  <section aria-labelledby="more-follow">
    <h2 id="more-follow">Follow this blog</h2>

    <h3>RSS</h3>
    <p>
      Paste one of these links into a feed reader (Feedly, Inoreader, Thunderbird, …) to get new
      posts automatically. Most readers also find the feed if you just paste the address of this
      site.
    </p>
    <ul class="feeds">
      <li>
        <a :href="mainFeed">All posts</a>
        <code>{{ mainFeed }}</code>
      </li>
      <li v-for="category in categories" :key="category.id">
        <a :href="absolute(`/categories/${category.slug}/feed.xml`)">{{ category.name }}</a>
        <code>{{ absolute(`/categories/${category.slug}/feed.xml`) }}</code>
      </li>
    </ul>
    <p v-if="categoriesFailed" class="muted">The feeds per category couldn't be loaded.</p>

    <h3>Fediverse</h3>
    <p>
      Search for <code>@blog@emma.the-hivemind.be</code> on Mastodon (or any other ActivityPub
      server) and follow it: new posts then show up in your timeline.
    </p>
  </section>

  <section aria-labelledby="more-beamer">
    <h2 id="more-beamer">Beamer mode</h2>
    <p>
      Beamer mode is for projecting this site onto a wall or an object. You drag the four corners of
      the page onto the surface, so the image lines up even when the beamer stands at an angle, and
      you can draw a mask so nothing is projected outside the edges. The settings are saved in this
      browser, so you only have to line things up once.
    </p>

    <button type="button" class="toggle" :aria-pressed="beamer" @click="toggleBeamer">
      Beamer mode: {{ beamer ? 'on' : 'off' }}
    </button>

    <table>
      <caption class="sr-only">
        Beamer mode shortcuts
      </caption>
      <tbody>
        <tr>
          <th scope="row"><kbd>B</kbd></th>
          <td>Turn beamer mode on or off</td>
        </tr>
        <tr>
          <th scope="row"><kbd>C</kbd></th>
          <td>Corners: drag points 1–4 onto the corners of the surface</td>
        </tr>
        <tr>
          <th scope="row"><kbd>M</kbd></th>
          <td>Mask: click to add points, drag to move them</td>
        </tr>
        <tr>
          <th scope="row"><kbd>Backspace</kbd></th>
          <td>Remove the last mask point</td>
        </tr>
        <tr>
          <th scope="row"><kbd>R</kbd></th>
          <td>Reset the corners or clear the mask (in that mode)</td>
        </tr>
        <tr>
          <th scope="row"><kbd>Esc</kbd></th>
          <td>Done editing</td>
        </tr>
      </tbody>
    </table>
  </section>

  <section aria-labelledby="more-gestures">
    <h2 id="more-gestures">Gesture control</h2>
    <p>
      Navigate the site with your hand in front of the webcam, handy when the site is projected and
      you're not standing next to the keyboard. Hand tracking runs entirely in your browser: no
      images are sent or stored.
    </p>

    <button type="button" class="toggle" :aria-pressed="gesturesOn" @click="toggleGestures">
      Gesture control: {{ gesturesOn ? 'on' : 'off' }}
    </button>

    <table>
      <caption class="sr-only">
        Gestures
      </caption>
      <tbody>
        <tr>
          <th scope="row">👉</th>
          <td>Point your index finger <strong>right</strong>: next link (Tab)</td>
        </tr>
        <tr>
          <th scope="row">👈</th>
          <td>Point your index finger <strong>left</strong>: previous link (Shift+Tab)</td>
        </tr>
        <tr>
          <th scope="row">🖐️</th>
          <td>Show your <strong>palm</strong>: open the selected link (Enter)</td>
        </tr>
        <tr>
          <th scope="row"><kbd>G</kbd></th>
          <td>Turn gesture control on or off</td>
        </tr>
      </tbody>
    </table>
    <p class="muted">Hold a gesture for a moment to trigger it; keep pointing to keep moving.</p>
  </section>
</template>

<style scoped>
section {
  margin-bottom: calc(var(--space) * 2);
}

h3 {
  margin-bottom: 0.25rem;
}

.cards {
  display: grid;
  gap: var(--space);
  padding: 0;
  list-style: none;
}

.cards li {
  padding: var(--space);
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  border-radius: var(--radius);
}

.cards a {
  font-weight: 600;
}

.cards p {
  margin: 0.25rem 0 0;
}

.feeds {
  display: grid;
  gap: 0.5rem;
  padding: 0;
  list-style: none;
}

.feeds li {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 0.75rem;
}

.feeds code {
  font-size: 0.8rem;
  color: var(--c-muted);
  word-break: break-all;
}

.toggle {
  margin: 0.5rem 0 var(--space);
  padding: 0.375rem 0.75rem;
  font: inherit;
  color: var(--c-text);
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  border-radius: var(--radius);
  cursor: pointer;
}

.toggle[aria-pressed='true'] {
  color: var(--c-bg);
  background: var(--c-text);
  border-color: var(--c-text);
}

table {
  border-collapse: collapse;
}

th,
td {
  padding: 0.25rem 0.75rem 0.25rem 0;
  text-align: left;
  vertical-align: top;
}

th {
  white-space: nowrap;
  font-weight: normal;
}

kbd {
  padding: 0.05rem 0.4rem;
  font:
    0.85em ui-monospace,
    monospace;
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  border-radius: 4px;
}

.muted {
  color: var(--c-muted);
  font-size: 0.9rem;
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
</style>
