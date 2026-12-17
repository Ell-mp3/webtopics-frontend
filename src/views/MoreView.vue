<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import { api, API_BASE } from '@/api'
import type { Category } from '@/types'
import { useControls } from '@/composables/useControls'

const {
  beamer,
  gesturesOn,
  shortcutsOn,
  projectionMode,
  toggleBeamer,
  toggleGestures,
  toggleShortcuts,
  setProjectionMode,
} = useControls()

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
          seconds. Press <kbd>F</kbd> for full screen and <kbd>H</kbd> to come back here, or use the
          buttons in the top corners.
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
        <a :href="mainFeed">RSS feed: all posts</a>
        <code>{{ mainFeed }}</code>
      </li>
      <li v-for="category in categories" :key="category.id">
        <a :href="absolute(`/categories/${category.slug}/feed.xml`)">
          RSS feed: {{ category.name }}
        </a>
        <code>{{ absolute(`/categories/${category.slug}/feed.xml`) }}</code>
      </li>
    </ul>
    <p v-if="categoriesFailed" class="muted" role="status">
      The feeds per category couldn't be loaded.
    </p>

    <h3>Fediverse</h3>
    <p>
      Search for <code>@blog@emma.the-hivemind.be</code> on Mastodon (or any other ActivityPub
      server) and follow it: new posts then show up in your timeline.
    </p>
  </section>

  <section aria-labelledby="more-beamer">
    <h2 id="more-beamer">Beamer mode</h2>
    <p>
      Beamer mode is for projecting this site onto a wall or an object. You move the four corners of
      the page onto the surface, so the image lines up even when the beamer stands at an angle, and
      you can draw a mask so nothing is projected outside the edges. The settings are saved in this
      browser, so you only have to line things up once.
    </p>
    <p>
      Every point can be dragged, but also clicked and then placed with a second click, or moved
      with the arrow keys (hold Shift for small steps).
    </p>

    <div class="button-row">
      <button type="button" class="toggle" :aria-pressed="beamer" @click="toggleBeamer">
        Beamer mode: {{ beamer ? 'on' : 'off' }}
      </button>
      <button
        type="button"
        class="toggle"
        :aria-pressed="projectionMode === 'corners'"
        :disabled="!beamer"
        @click="setProjectionMode('corners')"
      >
        Line up the corners
      </button>
      <button
        type="button"
        class="toggle"
        :aria-pressed="projectionMode === 'mask'"
        :disabled="!beamer"
        @click="setProjectionMode('mask')"
      >
        Draw the mask
      </button>
    </div>
    <p v-if="!beamer" class="muted">Turn on beamer mode first to edit the corners or the mask.</p>

    <table>
      <caption>
        Beamer mode shortcuts
      </caption>
      <tbody>
        <tr>
          <th scope="row"><kbd>B</kbd></th>
          <td>Turn beamer mode on or off</td>
        </tr>
        <tr>
          <th scope="row"><kbd>C</kbd></th>
          <td>Line up the corners (points 1–4)</td>
        </tr>
        <tr>
          <th scope="row"><kbd>M</kbd></th>
          <td>Draw the mask: click to add points</td>
        </tr>
        <tr>
          <th scope="row"><kbd>Arrow keys</kbd></th>
          <td>Move the focused point (with <kbd>Shift</kbd>: smaller steps)</td>
        </tr>
        <tr>
          <th scope="row"><kbd>Delete</kbd></th>
          <td>Remove the focused mask point</td>
        </tr>
        <tr>
          <th scope="row"><kbd>R</kbd></th>
          <td>Reset the corners or clear the mask</td>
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
      images are sent or stored. Your choice is remembered; in a new browser session you'll be asked
      once more before the camera turns on.
    </p>

    <button type="button" class="toggle" :aria-pressed="gesturesOn" @click="toggleGestures">
      Gesture control: {{ gesturesOn ? 'on' : 'off' }}
    </button>

    <table>
      <caption>
        Gestures
      </caption>
      <tbody>
        <tr>
          <th scope="row"><span aria-hidden="true">👉</span> Point right</th>
          <td>Next link (Tab)</td>
        </tr>
        <tr>
          <th scope="row"><span aria-hidden="true">👈</span> Point left</th>
          <td>Previous link (Shift+Tab)</td>
        </tr>
        <tr>
          <th scope="row"><span aria-hidden="true">🖐️</span> Open palm</th>
          <td>Open the selected link (Enter)</td>
        </tr>
        <tr>
          <th scope="row"><kbd>G</kbd></th>
          <td>Turn gesture control on or off</td>
        </tr>
      </tbody>
    </table>
    <p class="muted">Hold a gesture for a moment to trigger it; keep pointing to keep moving.</p>
  </section>

  <section aria-labelledby="more-a11y">
    <h2 id="more-a11y">Keyboard shortcuts</h2>
    <p>
      The single-letter shortcuts (B, C, M, R, G, H, F) can get in the way of screen readers or
      speech input. You can turn them off here; everything they do is also available as a button.
      Arrow keys and Esc keep working.
    </p>
    <button type="button" class="toggle" :aria-pressed="shortcutsOn" @click="toggleShortcuts">
      Single-letter shortcuts: {{ shortcutsOn ? 'on' : 'off' }}
    </button>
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

.button-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.toggle {
  min-height: 2.25rem;
  margin: 0.5rem 0 var(--space);
  padding: 0.375rem 0.75rem;
  font: inherit;
  color: var(--c-text);
  background: var(--c-surface);
  border: 1px solid var(--c-text);
  border-radius: var(--radius);
  cursor: pointer;
}

.toggle[aria-pressed='true'] {
  color: var(--c-bg);
  background: var(--c-text);
  border-color: var(--c-text);
}

.toggle:disabled {
  opacity: 0.5;
  cursor: default;
}

table {
  border-collapse: collapse;
}

caption {
  margin-bottom: 0.25rem;
  font-weight: 600;
  text-align: left;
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
</style>
