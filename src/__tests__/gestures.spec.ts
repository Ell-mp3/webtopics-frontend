import { describe, expect, it } from 'vitest'
import { classifyGesture, GestureRepeater, type Keypoint } from '@/utils/gestures'

type Direction = 'up' | 'right' | 'left'

const DIRECTIONS: Record<Direction, Keypoint> = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  left: { x: -1, y: 0 },
}

function hand(
  index: boolean,
  middle: boolean,
  ring: boolean,
  pinky: boolean,
  direction: Direction = 'up',
): Keypoint[] {
  const d = DIRECTIONS[direction]
  const perp = { x: -d.y, y: d.x }
  const at = (along: number, side: number): Keypoint => ({
    x: d.x * along + perp.x * side,
    y: d.y * along + perp.y * side,
  })

  const points: Keypoint[] = Array.from({ length: 21 }, () => ({ x: 0, y: 0 }))
  const fingers: [number, number, number, boolean][] = [
    [5, 6, 8, index],
    [9, 10, 12, middle],
    [13, 14, 16, ring],
    [17, 18, 20, pinky],
  ]
  fingers.forEach(([mcp, pip, tip, extended], i) => {
    const side = i * 10
    points[mcp] = at(30, side)
    points[pip] = at(60, side)
    points[tip] = at(extended ? 100 : 30, side)
  })
  return points
}

describe('classifyGesture', () => {
  it('recognises pointing right and left', () => {
    expect(classifyGesture(hand(true, false, false, false, 'right'))).toBe('right')
    expect(classifyGesture(hand(true, false, false, false, 'left'))).toBe('left')
  })

  it('recognises an open palm in any direction', () => {
    expect(classifyGesture(hand(true, true, true, true))).toBe('palm')
    expect(classifyGesture(hand(true, true, true, true, 'right'))).toBe('palm')
  })

  it('ignores pointing up, other shapes and incomplete hands', () => {
    expect(classifyGesture(hand(true, false, false, false, 'up'))).toBe('none')
    expect(classifyGesture(hand(false, false, false, false))).toBe('none')
    expect(classifyGesture(hand(true, true, false, false, 'right'))).toBe('none')
    expect(classifyGesture([])).toBe('none')
  })
})

describe('GestureRepeater', () => {
  it('fires after 300 ms and repeats every 500 ms while pointing', () => {
    const r = new GestureRepeater()
    expect(r.update('right', 0)).toBeNull()
    expect(r.update('right', 200)).toBeNull()
    expect(r.update('right', 300)).toBe('right')
    expect(r.update('right', 500)).toBeNull()
    expect(r.update('right', 800)).toBe('right')
    expect(r.update('right', 1300)).toBe('right')
  })

  it('ignores a short flicker while pointing', () => {
    const r = new GestureRepeater()
    r.update('right', 0)
    r.update('right', 200)
    expect(r.update('right', 300)).toBe('right')
    expect(r.update('none', 400)).toBeNull()
    expect(r.update('right', 450)).toBeNull()
    expect(r.update('right', 800)).toBe('right')
  })

  it('switches direction after the grace time and waits the hold time again', () => {
    const r = new GestureRepeater()
    r.update('right', 0)
    r.update('right', 200)
    expect(r.update('right', 300)).toBe('right')
    expect(r.update('left', 400)).toBeNull()
    expect(r.update('left', 550)).toBeNull()
    expect(r.update('left', 700)).toBe('left')
  })

  it('fires palm only once until the hand changes', () => {
    const r = new GestureRepeater()
    r.update('palm', 0)
    r.update('palm', 200)
    expect(r.update('palm', 300)).toBe('palm')
    expect(r.update('palm', 1000)).toBeNull()
    expect(r.update('palm', 2000)).toBeNull()

    r.update('none', 2100)
    r.update('none', 2300)
    r.update('palm', 2400)
    expect(r.update('palm', 2600)).toBeNull()
    expect(r.update('palm', 2700)).toBe('palm')
  })

  it('never fires for no hand', () => {
    const r = new GestureRepeater()
    expect(r.update('none', 0)).toBeNull()
    expect(r.update('none', 5000)).toBeNull()
  })
})
