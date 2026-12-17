<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { rectToQuadMatrix3d, type Pt, type Quad } from '@/utils/perspective'
import { useControls } from '@/composables/useControls'

const props = withDefaults(defineProps<{ active?: boolean }>(), { active: true })

type Frac = Pt
type List = 'corners' | 'mask'

const STORAGE_KEY = 'webtopics-projection'
const STEP = 0.01
const FINE_STEP = 0.001

const { projectionMode: mode, setProjectionMode, shortcutAllowed } = useControls()

const defaultCorners = (): Frac[] => [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
]

function isFracList(value: unknown): value is Frac[] {
  return (
    Array.isArray(value) &&
    value.every(
      (p) =>
        typeof p === 'object' && p !== null && typeof p.x === 'number' && typeof p.y === 'number',
    )
  )
}

function loadSettings(): { corners: Frac[]; mask: Frac[] } {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    return {
      corners:
        isFracList(raw?.corners) && raw.corners.length === 4 ? raw.corners : defaultCorners(),
      mask: isFracList(raw?.mask) ? raw.mask : [],
    }
  } catch {
    return { corners: defaultCorners(), mask: [] }
  }
}

const saved = loadSettings()
const corners = ref<Frac[]>(saved.corners)
const mask = ref<Frac[]>(saved.mask)
const size = ref({ w: window.innerWidth, h: window.innerHeight })

watch(
  [corners, mask],
  () => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ corners: corners.value, mask: mask.value }),
      )
    } catch {}
  },
  { deep: true },
)

watch(
  () => props.active,
  (active) => {
    if (!active) mode.value = 'off'
  },
)

const editing = computed(() => props.active && mode.value !== 'off')

const transform = computed(() => {
  const { w, h } = size.value
  const quad = corners.value.map((c) => ({ x: c.x * w, y: c.y * h })) as Quad
  try {
    return rectToQuadMatrix3d(w, h, quad)
  } catch {
    return 'none'
  }
})

const clipPath = computed(() =>
  mask.value.length >= 3
    ? `polygon(${mask.value.map((p) => `${p.x * 100}% ${p.y * 100}%`).join(', ')})`
    : 'none',
)

const stageStyle = computed(() => (props.active ? { clipPath: clipPath.value } : undefined))
const warpStyle = computed(() => (props.active ? { transform: transform.value } : undefined))

const currentList = computed<List>(() => (mode.value === 'corners' ? 'corners' : 'mask'))
const handles = computed(() => (mode.value === 'corners' ? corners.value : mask.value))

function listOf(list: List): Frac[] {
  return list === 'corners' ? corners.value : mask.value
}

const clamp = (v: number) => Math.min(1, Math.max(0, v))

function toFrac(e: PointerEvent): Frac {
  return { x: clamp(e.clientX / window.innerWidth), y: clamp(e.clientY / window.innerHeight) }
}

const selected = ref<number | null>(null)
let dragging: { list: List; index: number } | null = null

watch(mode, () => (selected.value = null))

function startDrag(index: number, e: PointerEvent) {
  e.stopPropagation()
  ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
  dragging = { list: currentList.value, index }
  selected.value = index
}

function onPointerMove(e: PointerEvent) {
  if (!dragging) return
  listOf(dragging.list)[dragging.index] = toFrac(e)
}

function endDrag() {
  dragging = null
}

function onEditorPointerDown(e: PointerEvent) {
  const list = listOf(currentList.value)
  if (selected.value !== null && list[selected.value]) {
    list[selected.value] = toFrac(e)
    selected.value = null
  } else if (mode.value === 'mask') {
    list.push(toFrac(e))
  }
}

const handleEls = ref<HTMLButtonElement[]>([])

function onHandleKey(index: number, e: KeyboardEvent) {
  const list = listOf(currentList.value)
  const p = list[index]
  if (!p) return

  const step = e.shiftKey ? FINE_STEP : STEP
  const moves: Record<string, [number, number]> = {
    ArrowLeft: [-step, 0],
    ArrowRight: [step, 0],
    ArrowUp: [0, -step],
    ArrowDown: [0, step],
  }
  const move = moves[e.key]

  if (move) {
    e.preventDefault()
    e.stopPropagation()
    list[index] = { x: clamp(p.x + move[0]), y: clamp(p.y + move[1]) }
    return
  }

  if ((e.key === 'Delete' || e.key === 'Backspace') && mode.value === 'mask') {
    e.preventDefault()
    e.stopPropagation()
    list.splice(index, 1)
    nextTick(() => handleEls.value[Math.min(index, list.length - 1)]?.focus())
  }
}

function handleLabel(index: number, p: Frac): string {
  const what = mode.value === 'corners' ? `Corner ${index + 1}` : `Mask point ${index + 1}`
  return `${what}: ${Math.round(p.x * 100)}% from the left, ${Math.round(p.y * 100)}% from the top`
}

function reset() {
  if (mode.value === 'corners') corners.value = defaultCorners()
  else mask.value = []
  selected.value = null
}

function removeLastPoint() {
  mask.value.pop()
  selected.value = null
}

function done() {
  mode.value = 'off'
}

function pointsAttr(list: Frac[]): string {
  return list.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')
}

watch(editing, async (on) => {
  if (!on) return
  await nextTick()
  handleEls.value[0]?.focus()
})

function onKey(e: KeyboardEvent) {
  if (!props.active) return

  if (e.key === 'Escape' && mode.value !== 'off') {
    if (selected.value !== null) selected.value = null
    else done()
    return
  }

  if (!shortcutAllowed(e)) return

  const key = e.key.toLowerCase()
  if (key === 'c') setProjectionMode('corners')
  else if (key === 'm') setProjectionMode('mask')
  else if (key === 'r' && mode.value !== 'off') reset()
  else if (e.key === 'Backspace' && mode.value === 'mask') removeLastPoint()
}

function onResize() {
  size.value = { w: window.innerWidth, h: window.innerHeight }
}

onMounted(() => {
  window.addEventListener('keydown', onKey)
  window.addEventListener('resize', onResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('resize', onResize)
})
</script>

<template>
  <div class="stage" :class="{ active }" :style="stageStyle" :inert="editing || undefined">
    <div class="warp" :style="warpStyle">
      <slot />
    </div>
  </div>

  <div
    v-if="editing"
    class="editor"
    :class="mode"
    role="region"
    :aria-label="mode === 'corners' ? 'Line up the corners' : 'Draw the mask'"
    @pointerdown="onEditorPointerDown"
    @pointermove="onPointerMove"
    @pointerup="endDrag"
    @pointercancel="endDrag"
  >
    <svg class="guides" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polygon v-if="handles.length >= 2" :points="pointsAttr(handles)" />
    </svg>

    <button
      v-for="(p, i) in handles"
      :key="i"
      ref="handleEls"
      type="button"
      class="handle"
      :class="{ selected: selected === i }"
      :style="{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }"
      :aria-label="handleLabel(i, p)"
      :aria-pressed="selected === i"
      @pointerdown="startDrag(i, $event)"
      @keydown="onHandleKey(i, $event)"
    >
      {{ i + 1 }}
    </button>

    <div class="toolbar" @pointerdown.stop>
      <p class="hint" aria-live="polite">
        <template v-if="mode === 'corners'">
          Drag 1–4 onto the corners of the surface, or click a point and then its new place. With
          the keyboard: Tab to a point, arrow keys to move it (Shift = finer).
        </template>
        <template v-else>
          Click to add points, drag them (or click a point, then its new place) to move them. With
          the keyboard: arrow keys move a point, Delete removes it.
        </template>
      </p>
      <div class="buttons">
        <button
          v-if="mode === 'mask'"
          type="button"
          :disabled="!mask.length"
          @click="removeLastPoint"
        >
          Remove last point
        </button>
        <button type="button" @click="reset">
          {{ mode === 'corners' ? 'Reset corners' : 'Clear mask' }}
        </button>
        <button type="button" class="primary" @click="done">Done</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.stage:not(.active),
.stage:not(.active) > .warp {
  display: contents;
}

.stage.active {
  position: fixed;
  inset: 0;
  overflow: hidden;
  background: #000;
}

.stage.active > .warp {
  position: absolute;
  inset: 0;
  overflow-y: auto;
  transform-origin: 0 0;
  background: var(--c-bg);
  scroll-padding-block: 4rem;
}

:global(html.gestures-on) .stage.active > .warp {
  scroll-padding-bottom: 18rem;
}

.editor {
  position: fixed;
  inset: 0;
  z-index: 10;
  touch-action: none;
}

.editor.mask {
  cursor: crosshair;
}

.guides {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.guides polygon {
  fill: rgb(255 255 255 / 0.08);
  stroke: #ff0;
  stroke-width: 2;
  stroke-dasharray: 6 4;
  vector-effect: non-scaling-stroke;
}

.handle {
  position: absolute;
  width: 32px;
  height: 32px;
  margin: -16px 0 0 -16px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid #000;
  border-radius: 50%;
  background: #ff0;
  color: #000;
  font:
    600 13px system-ui,
    sans-serif;
  cursor: grab;
  user-select: none;
  touch-action: none;
}

.handle.selected {
  background: #fff;
  box-shadow: 0 0 0 4px #ff0;
}

.handle:focus-visible {
  outline: 3px solid #fff;
  outline-offset: 3px;
  box-shadow: 0 0 0 6px #000;
}

.toolbar {
  position: absolute;
  left: 50%;
  bottom: 1.5rem;
  transform: translateX(-50%);
  width: min(44rem, calc(100vw - 2rem));
  padding: 0.75rem 1rem;
  background: rgb(0 0 0 / 0.9);
  color: #ff0;
  border-radius: 6px;
  font:
    14px/1.4 system-ui,
    sans-serif;
  cursor: default;
}

.hint {
  margin: 0 0 0.5rem;
}

.buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.toolbar button {
  min-height: 2rem;
  padding: 0.25rem 0.75rem;
  font: inherit;
  color: #ff0;
  background: none;
  border: 1px solid #ff0;
  border-radius: 4px;
  cursor: pointer;
}

.toolbar button.primary {
  color: #000;
  background: #ff0;
}

.toolbar button:disabled {
  opacity: 0.5;
  cursor: default;
}

.toolbar button:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}
</style>
