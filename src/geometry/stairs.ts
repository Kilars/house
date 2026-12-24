import type { Pt, Stairs } from '../house/types'

const dist = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1])

/** Point at fraction f of a polyline. */
function along(line: Pt[], f: number): Pt {
  const total = line.slice(1).reduce((s, p, i) => s + dist(line[i], p), 0)
  let left = f * total
  for (let i = 1; i < line.length; i++) {
    const d = dist(line[i - 1], line[i])
    if (left <= d || i === line.length - 1) {
      const t = Math.min(1, left / d)
      return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t]
    }
    left -= d
  }
  return line[line.length - 1]
}

export interface Tread {
  outline: Pt[]
  top: number
  rise: number
}

/** Places each tread along the inner and outer edge, in proportion to the measured depths. */
export function treads(s: Stairs): Tread[] {
  const sum = (k: 0 | 1, n: number) => s.treads.slice(0, n).reduce((t, d) => t + d[k], 0)
  const n = s.treads.length
  // Where each bend of the outer edge falls, as a fraction of its length: a tread that spans one gets the corner.
  const legs = s.outer.slice(1).map((p, i) => dist(s.outer[i], p))
  const length = legs.reduce((a, b) => a + b, 0)
  const bends = s.outer.slice(1, -1).map((p, i) => ({ p, at: legs.slice(0, i + 1).reduce((a, b) => a + b, 0) / length }))
  let top = 0
  return s.treads.map((_, i) => {
    top += s.risers[i]
    const i0 = sum(0, i) / sum(0, n)
    const i1 = sum(0, i + 1) / sum(0, n)
    const o0 = sum(1, i) / sum(1, n)
    const o1 = sum(1, i + 1) / sum(1, n)
    const corners = bends.filter((b) => o0 < b.at && o1 > b.at).map((b) => b.p)
    return {
      outline: [along(s.inner, i0), along(s.outer, o0), ...corners, along(s.outer, o1), along(s.inner, i1)],
      top,
      rise: s.risers[i],
    }
  })
}

export const totalRise = (s: Stairs) => s.risers.reduce((a, b) => a + b, 0)
