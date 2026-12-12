<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { classifyGesture, GestureDebouncer, type Gesture } from '@/utils/gestures'
import { activateFocused, moveFocus } from '@/utils/focus'

type Status = 'off' | 'loading' | 'running' | 'error'

interface HandModel {
  estimateHands(input: HTMLVideoElement): Promise<{ landmarks: number[][] }[]>
}

const LABELS: Record<Gesture, string> = {
  point: '☝️ volgende',
  victory: '✌️ vorige',
  fist: '✊ openen',
  open: '🖐️ rust',
  none: '—',
}

const status = ref<Status>('off')
const error = ref<string | null>(null)
const current = ref<Gesture>('none')
const lastAction = ref<string | null>(null)
const videoEl = ref<HTMLVideoElement | null>(null)

let model: HandModel | null = null
let stream: MediaStream | null = null
let raf = 0
let running = false
let marked: HTMLElement | null = null
const debouncer = new GestureDebouncer()

async function loadModel(): Promise<HandModel> {
  if (model) return model
  const tf = await import('@tensorflow/tfjs')
  await tf.setBackend('webgl')
  await tf.ready()
  const handpose = await import('@tensorflow-models/handpose')
  model = await handpose.load()
  return model
}

async function start() {
  status.value = 'loading'
  error.value = null
  try {
    const [m, s] = await Promise.all([
      loadModel(),
      navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240, facingMode: 'user' },
        audio: false,
      }),
    ])
    stream = s
    const video = videoEl.value!
    video.srcObject = s
    await video.play()

    running = true
    status.value = 'running'
    loop(m, video)
  } catch (e) {
    stop()
    status.value = 'error'
    error.value =
      e instanceof DOMException && e.name === 'NotAllowedError'
        ? 'Geen toegang tot de webcam.'
        : 'Handherkenning kon niet starten.'
  }
}

function loop(m: HandModel, video: HTMLVideoElement) {
  const frame = async () => {
    if (!running) return
    try {
      const hands = await m.estimateHands(video)
      const first = hands[0]
      const gesture = first
        ? classifyGesture(first.landmarks.map((p) => ({ x: p[0] ?? 0, y: p[1] ?? 0 })))
        : 'none'
      current.value = gesture
      const fire = debouncer.update(gesture, performance.now())
      if (fire) act(fire)
    } catch {}
    if (running) raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
}

function act(gesture: Gesture) {
  if (gesture === 'point') mark(moveFocus(1))
  else if (gesture === 'victory') mark(moveFocus(-1))
  else if (gesture === 'fist') activateFocused()
  lastAction.value = LABELS[gesture]
}

function mark(el: HTMLElement | null) {
  marked?.classList.remove('gesture-focus')
  marked = el
  marked?.classList.add('gesture-focus')
}

function stop() {
  running = false
  cancelAnimationFrame(raf)
  stream?.getTracks().forEach((t) => t.stop())
  stream = null
  if (videoEl.value) videoEl.value.srcObject = null
  status.value = 'off'
  current.value = 'none'
  mark(null)
}

function onKey(e: KeyboardEvent) {
  const target = e.target as HTMLElement | null
  if (target?.closest('input, textarea, select')) return
  if (e.key.toLowerCase() !== 'g') return
  if (status.value === 'off' || status.value === 'error') start()
  else stop()
}

onMounted(() => window.addEventListener('keydown', onKey))

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  stop()
})
</script>

<template>
  <aside v-show="status !== 'off'" class="gestures" data-gesture-skip aria-live="polite">
    <video ref="videoEl" playsinline muted />
    <div class="info">
      <template v-if="status === 'loading'">Model laden…</template>
      <template v-else-if="status === 'error'">{{ error }} (G = opnieuw)</template>
      <template v-else>
        <strong>{{ LABELS[current] }}</strong>
        <span v-if="lastAction">laatste actie: {{ lastAction }}</span>
        <span class="legend">☝️ volgende · ✌️ vorige · ✊ openen · G = uit</span>
      </template>
    </div>
  </aside>
</template>

<style scoped>
.gestures {
  position: fixed;
  right: 1rem;
  bottom: 1rem;
  z-index: 20;
  display: flex;
  gap: 0.75rem;
  align-items: center;
  padding: 0.5rem;
  background: rgb(0 0 0 / 0.85);
  color: #fff;
  border-radius: 8px;
  font:
    14px system-ui,
    sans-serif;
}

video {
  width: 160px;
  height: 120px;
  border-radius: 4px;
  object-fit: cover;
  transform: scaleX(-1);
}

.info {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.info strong {
  font-size: 1.25rem;
}

.legend {
  opacity: 0.7;
  font-size: 12px;
}
</style>

<style>
.gesture-focus {
  outline: 3px solid currentColor;
  outline-offset: 3px;
}
</style>
