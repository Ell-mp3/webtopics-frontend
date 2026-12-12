import { afterEach, describe, expect, it } from 'vitest'
import { activateFocused, moveFocus } from '@/utils/focus'

const visible = () => true

afterEach(() => {
  document.body.innerHTML = ''
})

function setup() {
  document.body.innerHTML = `
    <a href="#a" id="a">A</a>
    <button id="b">B</button>
    <button id="disabled" disabled>X</button>
    <div data-gesture-skip><button id="skip">skip</button></div>
    <a href="#c" id="c">C</a>
  `
}

describe('moveFocus', () => {
  it('moves forward, skips disabled and marked elements, and wraps around', () => {
    setup()
    expect(moveFocus(1, visible)?.id).toBe('a')
    expect(moveFocus(1, visible)?.id).toBe('b')
    expect(moveFocus(1, visible)?.id).toBe('c')
    expect(moveFocus(1, visible)?.id).toBe('a')
  })

  it('moves backward and starts at the end when nothing is focused', () => {
    setup()
    expect(moveFocus(-1, visible)?.id).toBe('c')
    expect(moveFocus(-1, visible)?.id).toBe('b')
  })
})

describe('activateFocused', () => {
  it('clicks the focused element', () => {
    setup()
    let clicked = false
    document.getElementById('b')!.addEventListener('click', () => (clicked = true))
    moveFocus(1, visible)
    moveFocus(1, visible)
    expect(activateFocused()).toBe(true)
    expect(clicked).toBe(true)
  })

  it('does nothing without focus', () => {
    setup()
    ;(document.activeElement as HTMLElement | null)?.blur()
    expect(activateFocused()).toBe(false)
  })
})
