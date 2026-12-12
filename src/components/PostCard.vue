<script setup lang="ts">
import { ref } from 'vue'
import type { Post } from '@/types'
import { formatDate } from '@/utils/date'

defineProps<{ post: Post }>()

const imageFailed = ref(false)
</script>

<template>
  <article class="post-card" :class="{ 'has-image': post.image && !imageFailed }">
    <RouterLink
      v-if="post.image && !imageFailed"
      :to="{ name: 'post', params: { slug: post.slug } }"
      class="cover"
      tabindex="-1"
      aria-hidden="true"
      data-gesture-skip
    >
      <img
        :src="post.image.url"
        alt=""
        width="640"
        height="360"
        loading="lazy"
        decoding="async"
        @error="imageFailed = true"
      />
    </RouterLink>

    <div class="body">
      <h2>
        <RouterLink :to="{ name: 'post', params: { slug: post.slug } }">
          {{ post.title }}
        </RouterLink>
      </h2>

      <p class="meta">
        <time v-if="post.published_at" :datetime="post.published_at">
          {{ formatDate(post.published_at) }}
        </time>
        <span v-if="post.category"> · {{ post.category.name }}</span>
        <span v-if="post.place"> · {{ post.place.name }}</span>
      </p>

      <p v-if="post.summary">{{ post.summary }}</p>
    </div>
  </article>
</template>

<style scoped>
.post-card {
  padding: var(--space) 0;
  border-bottom: 1px solid var(--c-border);
}

.post-card.has-image {
  display: grid;
  grid-template-columns: 200px 1fr;
  gap: var(--space);
  align-items: start;
}

.cover {
  display: block;
}

.cover img {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: var(--radius);
  background: var(--c-surface);
}

.body {
  min-width: 0;
}

h2 {
  margin: 0;
  font-size: 1.25rem;
}

h2 a {
  text-decoration: none;
}

h2 a:hover {
  text-decoration: underline;
}

.meta {
  margin: 0.25rem 0 0.5rem;
  color: var(--c-muted);
  font-size: 0.9rem;
}

p {
  margin: 0;
}

@media (max-width: 560px) {
  .post-card.has-image {
    grid-template-columns: 1fr;
  }
}
</style>
