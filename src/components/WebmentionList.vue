<script setup lang="ts">
import { computed } from 'vue'
import type { Webmention, WebmentionGroups } from '@/types'
import { formatDate } from '@/utils/date'

const props = defineProps<{
  webmentions: WebmentionGroups
  postUrl: string
}>()

type GroupKey = keyof WebmentionGroups['counts']

const labels: Record<GroupKey, [one: string, many: string]> = {
  likes: ['like', 'likes'],
  reposts: ['repost', 'reposts'],
  replies: ['reactie', 'reacties'],
  mentions: ['vermelding', 'vermeldingen'],
}

const countList = computed(() =>
  (Object.keys(labels) as GroupKey[]).map((key) => {
    const count = props.webmentions.counts[key]
    return { key, count, label: count === 1 ? labels[key][0] : labels[key][1] }
  }),
)

const total = computed(() => countList.value.reduce((sum, c) => sum + c.count, 0))

// likes + reposts: only a row of faces
const faceGroups = computed(() =>
  (['likes', 'reposts'] as const)
    .map((key) => ({ key, title: labels[key][1], items: props.webmentions[key] }))
    .filter((g) => g.items.length > 0),
)

// replies + mentions: with text
const textGroups = computed(() =>
  (['replies', 'mentions'] as const)
    .map((key) => ({ key, title: labels[key][1], items: props.webmentions[key] }))
    .filter((g) => g.items.length > 0),
)

function authorName(w: Webmention): string {
  if (w.author.name) return w.author.name
  try {
    return new URL(w.author.url ?? w.source).hostname
  } catch {
    return 'Onbekend'
  }
}

function initial(w: Webmention): string {
  return authorName(w).charAt(0).toUpperCase()
}

function dateOf(w: Webmention): string {
  return w.published_at ?? w.received_at
}
</script>

<template>
  <section class="webmentions" aria-labelledby="webmentions-title">
    <h2 id="webmentions-title">Webmentions</h2>

    <ul class="counts">
      <li v-for="c in countList" :key="c.key">
        <strong>{{ c.count }}</strong> {{ c.label }}
      </li>
    </ul>

    <p v-if="total === 0" class="empty">
      Nog geen webmentions. Schreef je ergens over deze post? Link naar
      <code>{{ postUrl }}</code> en stuur een webmention.
    </p>

    <div v-for="g in faceGroups" :key="g.key" class="group">
      <h3>{{ g.title }}</h3>
      <ul class="faces">
        <li v-for="w in g.items" :key="w.id">
          <a
            :href="w.author.url ?? w.source"
            :title="authorName(w)"
            :aria-label="authorName(w)"
            rel="nofollow ugc noopener"
          >
            <img
              v-if="w.author.photo"
              :src="w.author.photo"
              alt=""
              class="avatar"
              loading="lazy"
              referrerpolicy="no-referrer"
            />
            <span v-else class="avatar fallback" aria-hidden="true">{{ initial(w) }}</span>
          </a>
        </li>
      </ul>
    </div>

    <div v-for="g in textGroups" :key="g.key" class="group">
      <h3>{{ g.title }}</h3>
      <ol class="mentions">
        <li v-for="w in g.items" :key="w.id" class="mention">
          <p class="author">
            <img
              v-if="w.author.photo"
              :src="w.author.photo"
              alt=""
              class="avatar small"
              loading="lazy"
              referrerpolicy="no-referrer"
            />
            <span v-else class="avatar small fallback" aria-hidden="true">{{ initial(w) }}</span>
            <a v-if="w.author.url" :href="w.author.url" rel="nofollow ugc noopener">
              {{ authorName(w) }}
            </a>
            <span v-else>{{ authorName(w) }}</span>
          </p>

          <!-- external content: always as text, never v-html -->
          <p v-if="w.content" class="text">{{ w.content }}</p>

          <p class="meta">
            <time :datetime="dateOf(w)">{{ formatDate(dateOf(w)) }}</time>
            ·
            <a :href="w.source" rel="nofollow ugc noopener">bekijk origineel</a>
          </p>
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
.webmentions {
  margin-top: calc(var(--space) * 3);
  padding-top: var(--space);
  border-top: 1px solid var(--c-border);
}

h2 {
  margin: 0 0 0.5rem;
  font-size: 1.25rem;
}

h3 {
  margin: var(--space) 0 0.5rem;
  font-size: 1rem;
  text-transform: capitalize;
}

ul,
ol {
  margin: 0;
  padding: 0;
  list-style: none;
}

.counts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1rem;
  color: var(--c-muted);
  font-size: 0.9rem;
}

.counts strong {
  color: var(--c-text);
}

.empty {
  color: var(--c-muted);
  font-size: 0.9rem;
}

.empty code {
  word-break: break-all;
}

.faces {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 50%;
  object-fit: cover;
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  vertical-align: middle;
}

.avatar.small {
  width: 1.75rem;
  height: 1.75rem;
  font-size: 0.8rem;
}

.fallback {
  color: var(--c-muted);
  font-weight: 600;
}

.faces a {
  display: block;
  text-decoration: none;
}

.mention {
  padding: 0.75rem 0;
  border-bottom: 1px solid var(--c-border);
}

.mention:last-child {
  border-bottom: none;
}

.author {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
  font-weight: 600;
}

.text {
  margin: 0.5rem 0;
  white-space: pre-line;
}

.meta {
  margin: 0.25rem 0 0;
  color: var(--c-muted);
  font-size: 0.85rem;
}

.meta a {
  color: inherit;
}
</style>
