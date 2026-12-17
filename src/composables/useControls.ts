import { ref, watch, type Ref } from 'vue'

export type ProjectionMode = 'off' | 'corners' | 'mask'

const BEAMER_KEY = 'webtopics-beamer'
const GESTURES_KEY = 'webtopics-gestures'
const SHORTCUTS_KEY = 'webtopics-shortcuts'

function loadFlag(key: string, fallback: boolean): boolean {
  try {
    const value = localStorage.getItem(key)
    return value === null ? fallback : value === '1'
  } catch {
    return fallback
  }
}

function persist(flag: Ref<boolean>, key: string) {
  watch(flag, (on) => {
    try {
      localStorage.setItem(key, on ? '1' : '0')
    } catch {}
  })
}

// Module-level state: one state for the whole app, shared by the keyboard
// shortcuts (App.vue, ProjectionStage.vue) and the buttons (MoreView.vue).
// Everything except the projection edit mode survives a reload.
const beamer = ref(loadFlag(BEAMER_KEY, false))
const gesturesOn = ref(loadFlag(GESTURES_KEY, false))
// WCAG 2.1.4: single-key shortcuts can be turned off.
const shortcutsOn = ref(loadFlag(SHORTCUTS_KEY, true))
const projectionMode = ref<ProjectionMode>('off')

persist(beamer, BEAMER_KEY)
persist(gesturesOn, GESTURES_KEY)
persist(shortcutsOn, SHORTCUTS_KEY)

watch(beamer, (on) => {
  if (!on) projectionMode.value = 'off'
})

function toggleBeamer() {
  beamer.value = !beamer.value
}

function toggleGestures() {
  gesturesOn.value = !gesturesOn.value
}

function toggleShortcuts() {
  shortcutsOn.value = !shortcutsOn.value
}

function setProjectionMode(mode: ProjectionMode) {
  projectionMode.value = projectionMode.value === mode ? 'off' : mode
}

/**
 * True when a single-character shortcut may run: shortcuts are on, no modifier
 * keys are held and the user isn't typing in a form field.
 */
function shortcutAllowed(e: KeyboardEvent): boolean {
  if (!shortcutsOn.value) return false
  if (e.ctrlKey || e.metaKey || e.altKey) return false
  const target = e.target as HTMLElement | null
  if (target?.closest('input, textarea, select') || target?.isContentEditable) return false
  return true
}

export function useControls() {
  return {
    beamer,
    gesturesOn,
    shortcutsOn,
    projectionMode,
    toggleBeamer,
    toggleGestures,
    toggleShortcuts,
    setProjectionMode,
    shortcutAllowed,
  }
}
