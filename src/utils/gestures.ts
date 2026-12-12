export type Gesture = 'point' | 'victory' | 'fist' | 'open' | 'none'

export interface Keypoint {
  x: number
  y: number
}

const FINGERS = {
  index: [6, 8],
  middle: [10, 12],
  ring: [14, 16],
  pinky: [18, 20],
} as const

const WRIST = 0
const EXTENDED_RATIO = 1.1

function distance(a: Keypoint, b: Keypoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function isExtended(points: Keypoint[], [pip, tip]: readonly [number, number]): boolean {
  const wrist = points[WRIST]!
  return distance(wrist, points[tip]!) > distance(wrist, points[pip]!) * EXTENDED_RATIO
}

export function classifyGesture(points: Keypoint[]): Gesture {
  if (points.length < 21) return 'none'

  const index = isExtended(points, FINGERS.index)
  const middle = isExtended(points, FINGERS.middle)
  const ring = isExtended(points, FINGERS.ring)
  const pinky = isExtended(points, FINGERS.pinky)

  if (index && !middle && !ring && !pinky) return 'point'
  if (index && middle && !ring && !pinky) return 'victory'
  if (!index && !middle && !ring && !pinky) return 'fist'
  if (index && middle && ring && pinky) return 'open'
  return 'none'
}

export class GestureDebouncer {
  private current: Gesture = 'none'
  private since = 0
  private fired = false

  constructor(private readonly holdMs = 400) {}

  update(gesture: Gesture, now: number): Gesture | null {
    if (gesture !== this.current) {
      this.current = gesture
      this.since = now
      this.fired = false
      return null
    }

    const actionable = gesture !== 'none' && gesture !== 'open'
    if (actionable && !this.fired && now - this.since >= this.holdMs) {
      this.fired = true
      return gesture
    }

    return null
  }
}
