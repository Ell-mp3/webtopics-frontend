<script setup lang="ts">
import { useRoute } from 'vue-router'

const route = useRoute()
</script>

<template>
  <h1>{{ route.params.slug }}</h1>
  <p>Komt eraan....</p>
</template>
