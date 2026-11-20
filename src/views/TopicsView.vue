<script setup lang="ts">
import { onMounted, ref } from 'vue'

interface Topic {
  id: number
  title: string
}

const API = `${import.meta.env.BASE_URL}api`
const status = ref('controleren...')
const topics = ref<Topic[]>([])
const title = ref('')

async function load() {
  try {
    const ping = await (await fetch(`${API}/ping`)).json()
    status.value = `backend ${ping.status}, database ${ping.database} (${ping.environment})`
    topics.value = await (await fetch(`${API}/topics`)).json()
  } catch {
    status.value = 'backend niet bereikbaar'
  }
}

async function add() {
  if (!title.value.trim()) return
  const res = await fetch(`${API}/topics`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ title: title.value }),
  })
  topics.value.unshift(await res.json())
  title.value = ''
}

async function remove(id: number) {
  await fetch(`${API}/topics/${id}`, { method: 'DELETE' })
  topics.value = topics.value.filter((t) => t.id !== id)
}

onMounted(load)
</script>

<template>
  <main>
    <h1>Web Topics</h1>
    <p>Status: {{ status }}</p>

    <form @submit.prevent="add">
      <input v-model="title" placeholder="Nieuw topic" />
      <button type="submit">Toevoegen</button>
    </form>

    <ul>
      <li v-for="topic in topics" :key="topic.id">
        {{ topic.title }}
        <button type="button" @click="remove(topic.id)">x</button>
      </li>
    </ul>
  </main>
</template>
