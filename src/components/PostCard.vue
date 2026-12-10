<script setup lang="ts">
import type { Post } from '@/types'
import { formatDate } from '@/utils/date'

defineProps<{ post: Post }>()
</script>

<template>
  <article class="post-card">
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
  </article>
</template>

<style scoped>
.post-card {
  padding: var(--space) 0;
  border-bottom: 1px solid var(--c-border);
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
</style>
