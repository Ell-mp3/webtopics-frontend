export interface Pt {
  x: number
  y: number
}

export type Quad = [Pt, Pt, Pt, Pt]

export type Homography = [number, number, number, number, number, number, number, number]

function cross(o: Pt, a: Pt, b: Pt): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
}

export function isConvexQuad(quad: Quad): boolean {
  let sign = 0
  for (let i = 0; i < 4; i++) {
    const c = cross(quad[i]!, quad[(i + 1) % 4]!, quad[(i + 2) % 4]!)
    if (Math.abs(c) < 1e-9) return false
    const s = Math.sign(c)
    if (sign === 0) sign = s
    else if (s !== sign) return false
  }
  return true
}

export function homography(src: Quad, dst: Quad): Homography {
  if (!isConvexQuad(src) || !isConvexQuad(dst)) throw new Error('Degenerate quad')

  const rows: number[][] = []
  src.forEach((s, i) => {
    const d = dst[i]!
    rows.push([s.x, s.y, 1, 0, 0, 0, -s.x * d.x, -s.y * d.x, d.x])
    rows.push([0, 0, 0, s.x, s.y, 1, -s.x * d.y, -s.y * d.y, d.y])
  })
  return solve(rows) as Homography
}

function solve(m: number[][]): number[] {
  const n = m.length

  for (let col = 0; col < n; col++) {
    let pivot = col
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(m[r]![col]!) > Math.abs(m[pivot]![col]!)) pivot = r
    }
    if (Math.abs(m[pivot]![col]!) < 1e-12) throw new Error('Degenerate quad')

    const tmp = m[col]!
    m[col] = m[pivot]!
    m[pivot] = tmp

    const p = m[col]!
    const pv = p[col]!
    for (let c = col; c <= n; c++) p[c] = p[c]! / pv

    for (let r = 0; r < n; r++) {
      if (r === col) continue
      const row = m[r]!
      const f = row[col]!
      if (f === 0) continue
      for (let c = col; c <= n; c++) row[c] = row[c]! - f * p[c]!
    }
  }

  return m.map((row) => row[n]!)
}

export function applyHomography(h: Homography, p: Pt): Pt {
  const [a, b, c, d, e, f, g, hh] = h
  const w = g * p.x + hh * p.y + 1
  return { x: (a * p.x + b * p.y + c) / w, y: (d * p.x + e * p.y + f) / w }
}

export function rectToQuadMatrix3d(width: number, height: number, quad: Quad): string {
  const rect: Quad = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ]
  const [a, b, c, d, e, f, g, h] = homography(rect, quad)
  return `matrix3d(${[a, d, 0, g, b, e, 0, h, 0, 0, 1, 0, c, f, 0, 1].join(', ')})`
}
