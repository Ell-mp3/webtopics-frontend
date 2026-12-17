<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  classifyGesture,
  GestureRepeater,
  HAND_CONNECTIONS,
  type Gesture,
  type GestureAction,
  type Keypoint,
} from '@/utils/gestures'
import { activateFocused, moveFocus } from '@/utils/focus'

type Phase = 'off' | 'intro' | 'loading' | 'running' | 'error'

interface HandModel {
  estimateHands(
    input: HTMLVideoElement,
    flipHorizontal?: boolean,
  ): Promise<{ landmarks: number[][] }[]>
}

const INTRO_KEY = 'webtopics-gestures-intro'

const LABELS: Record<Gesture, string> = {
  right: '👉 next',
  left: '👈 previous',
  palm: '🖐️ open',
  none: '—',
}

const KEYS: Record<GestureAction, string> = {
  right: 'Tab',
  left: 'Shift+Tab',
  palm: 'Enter',
}

const enabled = defineModel<boolean>({ default: false })

const phase = ref<Phase>('off')
const error = ref<string | null>(null)
const current = ref<Gesture>('none')
const lastAction = ref<string | null>(null)

const videoEl = ref<HTMLVideoElement | null>(null)
const canvasEl = ref<HTMLCanvasElement | null>(null)
const startButton = ref<HTMLButtonElement | null>(null)

let model: HandModel | null = null
let stream: MediaStream | null = null
let raf = 0
let session = 0
let marked: HTMLElement | null = null
let returnFocus: HTMLElement | null = null
let repeater = new GestureRepeater()

watch(phase, (p) => {
  document.documentElement.classList.toggle(
    'gestures-on',
    p === 'loading' || p === 'running' || p === 'error',
  )
})

function introAccepted(): boolean {
  try {
    return sessionStorage.getItem(INTRO_KEY) === '1'
  } catch {
    return false
  }
}

function rememberIntro() {
  try {
    sessionStorage.setItem(INTRO_KEY, '1')
  } catch {}
}

function restoreFocus() {
  if (returnFocus?.isConnected) returnFocus.focus()
  returnFocus = null
}

async function open() {
  if (introAccepted()) {
    start()
    return
  }
  returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
  phase.value = 'intro'
  await nextTick()
  startButton.value?.focus()
}

function confirmIntro() {
  rememberIntro()
  restoreFocus()
  start()
}

function turnOff() {
  enabled.value = false
}

watch(enabled, (on) => {
  if (on) open()
  else stop()
})

async function loadModel(): Promise<HandModel> {
  if (model) return model
  const tf = await import('@tensorflow/tfjs')
  await tf.setBackend('webgl')
  await tf.ready()
  const handpose = await import('@tensorflow-models/handpose')
  model = await handpose.load()
  return model
}

function errorMessage(e: unknown): string {
  if (e instanceof DOMException) {
    if (e.name === 'NotAllowedError')
      return "Camera access was blocked. Allow it in your browser's site settings and try again."
    if (e.name === 'NotFoundError') return 'No camera found.'
    if (e.name === 'NotReadableError') return 'Your camera is being used by another app.'
  }
  if (!window.isSecureContext) return 'The camera only works over HTTPS (or on localhost).'
  return "Gesture control couldn't start."
}

async function start() {
  const id = ++session
  phase.value = 'loading'
  error.value = null

  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('getUserMedia unavailable')

    const [m, s] = await Promise.all([
      loadModel(),
      navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240, facingMode: 'user' },
        audio: false,
      }),
    ])

    if (id !== session) {
      s.getTracks().forEach((t) => t.stop())
      return
    }

    stream = s
    const video = videoEl.value!
    video.srcObject = s
    await video.play()
    if (id !== session) return

    repeater = new GestureRepeater()
    lastAction.value = null
    phase.value = 'running'
    loop(m, video, id)
  } catch (e) {
    if (id !== session) return
    release()
    phase.value = 'error'
    error.value = errorMessage(e)
  }
}

function loop(m: HandModel, video: HTMLVideoElement, id: number) {
  const frame = async () => {
    if (id !== session) return
    try {
      const hands = await m.estimateHands(video, true)
      if (id !== session) return

      const points: Keypoint[] =
        hands[0]?.landmarks.map((p) => ({ x: p[0] ?? 0, y: p[1] ?? 0 })) ?? []
      const gesture = classifyGesture(points)

      current.value = gesture
      draw(points, video, gesture)

      const action = repeater.update(gesture, performance.now())
      if (action) act(action)
    } catch {}
    if (id === session) raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
}

function draw(points: Keypoint[], video: HTMLVideoElement, gesture: Gesture) {
  const canvas = canvasEl.value
  const ctx = canvas?.getContext('2d')
  if (!canvas || !ctx) return

  if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (points.length < 21) return

  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.strokeStyle = gesture === 'none' ? '#22d3ee' : '#4ade80'
  ctx.beginPath()
  for (const [a, b] of HAND_CONNECTIONS) {
    const p = points[a]!
    const q = points[b]!
    ctx.moveTo(p.x, p.y)
    ctx.lineTo(q.x, q.y)
  }
  ctx.stroke()

  ctx.fillStyle = '#fff'
  for (const p of points) {
    ctx.beginPath()
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2)
    ctx.fill()
  }
}

function clearCanvas() {
  const canvas = canvasEl.value
  canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
}

function act(action: GestureAction) {
  if (action === 'right') mark(moveFocus(1))
  else if (action === 'left') mark(moveFocus(-1))
  else activateFocused()
  lastAction.value = `${LABELS[action]} (${KEYS[action]})`
}

function mark(el: HTMLElement | null) {
  marked?.classList.remove('gesture-focus')
  marked = el
  marked?.classList.add('gesture-focus')
}

function release() {
  cancelAnimationFrame(raf)
  stream?.getTracks().forEach((t) => t.stop())
  stream = null
  if (videoEl.value) videoEl.value.srcObject = null
  clearCanvas()
  current.value = 'none'
  mark(null)
}

function stop() {
  session++
  release()
  const wasIntro = phase.value === 'intro'
  phase.value = 'off'
  error.value = null
  if (wasIntro) restoreFocus()
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && phase.value === 'intro') turnOff()
}

onMounted(() => {
  window.addEventListener('keydown', onKey)
  if (enabled.value) open()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  stop()
  document.documentElement.classList.remove('gestures-on')
})
</script>

<template>
  <div
    v-if="phase === 'intro'"
    class="gestures intro"
    role="dialog"
    aria-modal="false"
    aria-labelledby="gesture-intro-title"
    aria-describedby="gesture-intro-text"
  >
    <h2 id="gesture-intro-title">Gesture control</h2>
    <p id="gesture-intro-text">
      Navigate this site with hand gestures in front of your webcam. To use it, you need to turn on
      your camera.
    </p>
    <ul>
      <li>👉 Point your index finger <strong>right</strong>: next (Tab)</li>
      <li>👈 Point your index finger <strong>left</strong>: previous (Shift+Tab)</li>
      <li>🖐️ Show your <strong>palm</strong>: open (Enter)</li>
    </ul>
    <p class="small">
      Hold a gesture for a moment to trigger it; keep pointing to keep moving. Everything runs in
      your browser: no images are sent or stored. Press G (or use the More page) to turn it on or
      off.
    </p>
    <div class="buttons">
      <button ref="startButton" type="button" class="primary" @click="confirmIntro">
        Turn on camera
      </button>
      <button type="button" @click="turnOff">Cancel</button>
    </div>
  </div>

  <aside
    v-show="phase === 'loading' || phase === 'running' || phase === 'error'"
    class="gestures panel"
    aria-label="Gesture control"
    data-gesture-skip
  >
    <div class="preview" aria-hidden="true">
      <video ref="videoEl" playsinline muted />
      <canvas ref="canvasEl" />
    </div>

    <div class="info">
      <p v-if="phase === 'loading'" role="status">Starting camera and hand model…</p>

      <template v-else-if="phase === 'error'">
        <p role="alert">{{ error }}</p>
        <div class="buttons">
          <button type="button" class="primary" @click="start">Try again</button>
          <button type="button" @click="turnOff">Close</button>
        </div>
      </template>

      <template v-else>
        <strong aria-hidden="true">{{ LABELS[current] }}</strong>
        <span role="status">
          <template v-if="lastAction">Last: {{ lastAction }}</template>
        </span>
        <span class="legend">👉 next · 👈 previous · 🖐️ open</span>
        <button type="button" class="off" @click="turnOff">Turn off (G)</button>
      </template>
    </div>
  </aside>
</template>

<style scoped>
.gestures {
  position: fixed;
  right: 1rem;
  bottom: 1rem;
  z-index: 1100;
  max-width: calc(100vw - 2rem);
  padding: 0.75rem;
  background: rgb(0 0 0 / 0.9);
  color: #fff;
  border-radius: 8px;
  font:
    14px/1.4 system-ui,
    sans-serif;
}

.intro {
  width: min(22rem, calc(100vw - 2rem));
}

.intro h2 {
  margin: 0 0 0.5rem;
  font-size: 1rem;
}

.intro p {
  margin: 0 0 0.5rem;
}

.intro ul {
  display: grid;
  gap: 0.25rem;
  margin: 0 0 0.5rem;
  padding: 0;
  list-style: none;
}

.small {
  font-size: 13px;
}

.panel {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: center;
}

.preview {
  position: relative;
  width: 240px;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  background: #000;
  border-radius: 4px;
}

.preview video,
.preview canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.preview video {
  transform: scaleX(-1);
}

.info {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.25rem;
  min-width: 10rem;
}

.info p {
  margin: 0;
}

.info strong {
  font-size: 1.25rem;
}

.legend {
  font-size: 13px;
}

.buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.5rem;
}

button {
  min-height: 2rem;
  padding: 0.375rem 0.75rem;
  font: inherit;
  color: inherit;
  background: none;
  border: 1px solid rgb(255 255 255 / 0.8);
  border-radius: 4px;
  cursor: pointer;
}

button.primary {
  color: #111;
  background: #fff;
  border-color: #fff;
}

button.off {
  margin-top: 0.25rem;
}

button:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}

@media (max-width: 600px) {
  .gestures {
    right: 0.5rem;
    bottom: 0.5rem;
    max-width: calc(100vw - 1rem);
  }

  .preview {
    width: 160px;
  }
}
</style>

<style>
.gesture-focus {
  outline: 3px solid currentColor;
  outline-offset: 3px;
}
</style>
