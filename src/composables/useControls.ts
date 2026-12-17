import { ref, watch } from 'vue'

const BEAMER_KEY = 'webtopics-beamer'

function loadBeamer(): boolean {
  try {
    return localStorage.getItem(BEAMER_KEY) === '1'
  } catch {
    return false
  }
}


const beamer = ref(loadBeamer())
const gesturesOn = ref(false)

watch(beamer, (on) => {
  try {
    localStorage.setItem(BEAMER_KEY, on ? '1' : '0')
  } catch {}
})

function toggleBeamer() {
  beamer.value = !beamer.value
}

function toggleGestures() {
  gesturesOn.value = !gesturesOn.value
}

export function useControls() {
  return { beamer, gesturesOn, toggleBeamer, toggleGestures }
}
