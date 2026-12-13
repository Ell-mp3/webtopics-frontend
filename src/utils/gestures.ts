export type Gesture = 'right' | 'left' | 'palm' | 'none'
export type GestureAction = Exclude<Gesture, 'none'>

export interface Keypoint {
  x: number
  y: number
}

const WRIST = 0
const INDEX_MCP = 5
const INDEX_TIP = 8

const FINGERS = {
  index: [6, 8],
  middle: [10, 12],
  ring: [14, 16],
  pinky: [18, 20],
} as const

const EXTENDED_RATIO = 1.1

const HORIZONTAL_RATIO = 1.2

export const HAND_CONNECTIONS: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [5, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  [9, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  [13, 17],
  [0, 17],
  [17, 18],
  [18, 19],
  [19, 20],
]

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

  if (index && middle && ring && pinky) return 'palm'

  if (index && !middle && !ring && !pinky) {
    const base = points[INDEX_MCP]!
    const tip = points[INDEX_TIP]!
    const dx = tip.x - base.x
    const dy = tip.y - base.y
    if (Math.abs(dx) < Math.abs(dy) * HORIZONTAL_RATIO) return 'none'
    return dx > 0 ? 'right' : 'left'
  }

  return 'none'
}

export interface RepeaterOptions {
  holdMs?: number
  repeatMs?: number
  graceMs?: number
}

export class GestureRepeater {
  private current: Gesture = 'none'
  private since = 0
  private lastFire: number | null = null
  private pending: { gesture: Gesture; since: number } | null = null

  private readonly holdMs: number
  private readonly repeatMs: number
  private readonly graceMs: number

  constructor({ holdMs = 300, repeatMs = 500, graceMs = 150 }: RepeaterOptions = {}) {
    this.holdMs = holdMs
    this.repeatMs = repeatMs
    this.graceMs = graceMs
  }

  update(gesture: Gesture, now: number): GestureAction | null {
    if (gesture === this.current) {
      this.pending = null
    } else {
      let pending = this.pending
      if (!pending || pending.gesture !== gesture) {
        pending = { gesture, since: now }
        this.pending = pending
      }
      if (now - pending.since < this.graceMs) return null

      this.current = gesture
      this.since = pending.since
      this.lastFire = null
      this.pending = null
    }

    const g = this.current
    if (g === 'none') return null

    if (this.lastFire === null) {
      if (now - this.since < this.holdMs) return null
    } else {
      if (g === 'palm') return null
      if (now - this.lastFire < this.repeatMs) return null
    }

    this.lastFire = now
    return g
  }
}
