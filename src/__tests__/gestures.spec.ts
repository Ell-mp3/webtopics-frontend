import { describe, expect, it } from 'vitest'
import { classifyGesture, GestureDebouncer, type Keypoint } from '@/utils/gestures'

function hand(index: boolean, middle: boolean, ring: boolean, pinky: boolean): Keypoint[] {
  const points: Keypoint[] = Array.from({ length: 21 }, () => ({ x: 0, y: 0 }))
  const fingers: [number, number, boolean][] = [
    [6, 8, index],
    [10, 12, middle],
    [14, 16, ring],
    [18, 20, pinky],
  ]
  fingers.forEach(([pip, tip, extended], i) => {
    const x = i * 10
    points[pip] = { x, y: -60 }
    points[tip] = { x, y: extended ? -100 : -30 }
  })
  return points
}

describe('classifyGesture', () => {
  it('recognises the four hand shapes', () => {
    expect(classifyGesture(hand(true, false, false, false))).toBe('point')
    expect(classifyGesture(hand(true, true, false, false))).toBe('victory')
    expect(classifyGesture(hand(false, false, false, false))).toBe('fist')
    expect(classifyGesture(hand(true, true, true, true))).toBe('open')
  })

  it('returns none for other shapes and incomplete hands', () => {
    expect(classifyGesture(hand(false, true, true, false))).toBe('none')
    expect(classifyGesture([])).toBe('none')
  })
})

describe('GestureDebouncer', () => {
  it('fires once after the hold time', () => {
    const d = new GestureDebouncer(400)
    expect(d.update('point', 0)).toBeNull()
    expect(d.update('point', 300)).toBeNull()
    expect(d.update('point', 400)).toBe('point')
    expect(d.update('point', 900)).toBeNull()
  })

  it('fires again after another gesture in between', () => {
    const d = new GestureDebouncer(400)
    d.update('point', 0)
    d.update('point', 400)
    d.update('open', 500)
    d.update('point', 600)
    expect(d.update('point', 1000)).toBe('point')
  })

  it('never fires for open hand or none', () => {
    const d = new GestureDebouncer(400)
    d.update('open', 0)
    expect(d.update('open', 1000)).toBeNull()
    d.update('none', 1100)
    expect(d.update('none', 2000)).toBeNull()
  })
})
