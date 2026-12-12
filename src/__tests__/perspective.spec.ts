import { describe, expect, it } from 'vitest'
import {
  applyHomography,
  homography,
  isConvexQuad,
  rectToQuadMatrix3d,
  type Quad,
} from '@/utils/perspective'

const rect: Quad = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 50 },
  { x: 0, y: 50 },
]

const skewed: Quad = [
  { x: 12, y: 8 },
  { x: 95, y: 3 },
  { x: 88, y: 61 },
  { x: 5, y: 47 },
]

const flat: Quad = [
  { x: 0, y: 0 },
  { x: 50, y: 0 },
  { x: 100, y: 0 },
  { x: 0, y: 50 },
]

const bowTie: Quad = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 0, y: 50 },
  { x: 100, y: 50 },
]

describe('isConvexQuad', () => {
  it('accepts a rectangle and a skewed quad', () => {
    expect(isConvexQuad(rect)).toBe(true)
    expect(isConvexQuad(skewed)).toBe(true)
  })

  it('rejects three points on one line and crossed edges', () => {
    expect(isConvexQuad(flat)).toBe(false)
    expect(isConvexQuad(bowTie)).toBe(false)
  })
})

describe('homography', () => {
  it('is the identity when source and target are the same', () => {
    const h = homography(rect, rect)
    const identity = [1, 0, 0, 0, 1, 0, 0, 0]
    h.forEach((v, i) => expect(v).toBeCloseTo(identity[i]!, 6))
  })

  it('maps every corner onto the skewed quad', () => {
    const h = homography(rect, skewed)

    rect.forEach((corner, i) => {
      const mapped = applyHomography(h, corner)
      expect(mapped.x).toBeCloseTo(skewed[i]!.x, 6)
      expect(mapped.y).toBeCloseTo(skewed[i]!.y, 6)
    })
  })

  it('throws for a flat or crossed target', () => {
    expect(() => homography(rect, flat)).toThrow('Degenerate quad')
    expect(() => homography(rect, bowTie)).toThrow('Degenerate quad')
  })
})

describe('rectToQuadMatrix3d', () => {
  it('gives an identity matrix for an untouched box', () => {
    const css = rectToQuadMatrix3d(100, 50, rect)
    const values = css.slice('matrix3d('.length, -1).split(',').map(Number)
    const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
    values.forEach((v, i) => expect(v).toBeCloseTo(identity[i]!, 6))
  })
})
