<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { rectToQuadMatrix3d, type Pt, type Quad } from '@/utils/perspective'

const props = withDefaults(defineProps<{ active?: boolean }>(), { active: true })

type Frac = Pt
type Mode = 'off' | 'corners' | 'mask'

const STORAGE_KEY = 'webtopics-projection'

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
const mode = ref<Mode>('off')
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

// Only applied while active; inactive wrappers use display: contents (see styles).
const stageStyle = computed(() => (props.active ? { clipPath: clipPath.value } : undefined))
const warpStyle = computed(() => (props.active ? { transform: transform.value } : undefined))

let dragging: { list: 'corners' | 'mask'; index: number } | null = null

const clamp = (v: number) => Math.min(1, Math.max(0, v))

function toFrac(e: PointerEvent): Frac {
  return { x: clamp(e.clientX / window.innerWidth), y: clamp(e.clientY / window.innerHeight) }
}

function startDrag(list: 'corners' | 'mask', index: number, e: PointerEvent) {
  e.stopPropagation()
  ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
  dragging = { list, index }
}

function onPointerMove(e: PointerEvent) {
  if (!dragging) return
  const list = dragging.list === 'corners' ? corners.value : mask.value
  list[dragging.index] = toFrac(e)
}

function onPointerDown(e: PointerEvent) {
  if (mode.value === 'mask') mask.value.push(toFrac(e))
}

function endDrag() {
  dragging = null
}

function pointsAttr(list: Frac[]): string {
  return list.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')
}

const handles = computed(() => (mode.value === 'corners' ? corners.value : mask.value))

function onKey(e: KeyboardEvent) {
  if (!props.active) return
  // Leave browser shortcuts alone (Ctrl+R used to reset the corners, Ctrl+C toggled corner mode).
  if (e.ctrlKey || e.metaKey || e.altKey) return
  const target = e.target as HTMLElement | null
  if (target?.closest('input, textarea, select') || target?.isContentEditable) return

  const key = e.key.toLowerCase()
  if (key === 'c') mode.value = mode.value === 'corners' ? 'off' : 'corners'
  else if (key === 'm') mode.value = mode.value === 'mask' ? 'off' : 'mask'
  else if (e.key === 'Escape') mode.value = 'off'
  else if (key === 'r' && mode.value === 'corners') corners.value = defaultCorners()
  else if (key === 'r' && mode.value === 'mask') mask.value = []
  else if (e.key === 'Backspace' && mode.value === 'mask') mask.value.pop()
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
  <!--
    The wrappers are always rendered, so toggling beamer mode does not remount the page
    (map, scroll position and component state survive). Inactive = display: contents.
  -->
  <div class="stage" :class="{ active }" :style="stageStyle">
    <div class="warp" :style="warpStyle">
      <slot />
    </div>
  </div>

  <div
    v-if="active && mode !== 'off'"
    class="editor"
    :class="mode"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="endDrag"
    @pointercancel="endDrag"
  >
    <svg class="guides" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polygon v-if="handles.length >= 2" :points="pointsAttr(handles)" />
    </svg>

    <div
      v-for="(p, i) in handles"
      :key="i"
      class="handle"
      :style="{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }"
      @pointerdown="startDrag(mode === 'corners' ? 'corners' : 'mask', i, $event)"
    >
      {{ i + 1 }}
    </div>

    <p class="hint">
      <template v-if="mode === 'corners'">
        Corners: drag 1–4 to the corners of the surface · R = reset · Esc = done
      </template>
      <template v-else>
        Mask: click to add points, drag to move them · Backspace = remove last point · R = clear ·
        Esc = done
      </template>
    </p>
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
  width: 28px;
  height: 28px;
  margin: -14px 0 0 -14px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid #000;
  border-radius: 50%;
  background: #ff0;
  color: #000;
  font:
    600 12px system-ui,
    sans-serif;
  cursor: grab;
  user-select: none;
}

.hint {
  position: absolute;
  left: 50%;
  bottom: 1.5rem;
  transform: translateX(-50%);
  margin: 0;
  padding: 0.5rem 1rem;
  background: rgb(0 0 0 / 0.8);
  color: #ff0;
  border-radius: 4px;
  font:
    14px system-ui,
    sans-serif;
  white-space: nowrap;
  /* Clicking on the hint should not add a mask point. */
  pointer-events: none;
}
</style>
