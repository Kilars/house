import type { House, Opening, Pt, StoreyId, Wall } from '../house/types'
import { wingBends, wingCeilingAt } from './wingroof'

export const wallLength = (w: Wall) => Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1])

/** Unit vector along the wall. */
export function direction(w: Wall): Pt {
  const l = wallLength(w)
  return [(w.b[0] - w.a[0]) / l, (w.b[1] - w.a[1]) / l]
}

/** Point `along` mm from the start, `across` mm to side +1. */
export function wallPoint(w: Wall, along: number, across = 0): Pt {
  const [dx, dy] = direction(w)
  return [w.a[0] + dx * along - dy * across, w.a[1] + dy * along + dx * across]
}

/** Footprint of a stretch of the wall. */
export function wallQuad(w: Wall, from = 0, to = wallLength(w)): Pt[] {
  const t = w.thickness / 2
  return [wallPoint(w, from, -t), wallPoint(w, to, -t), wallPoint(w, to, t), wallPoint(w, from, t)]
}

/** Area a door sweeps when it opens. */
export function doorSweep(w: Wall, o: Opening): Pt[] {
  const swing = o.swing ?? 1
  const hinge = o.hinge === 'end' ? o.at + o.width : o.at
  const towards = o.hinge === 'end' ? -1 : 1
  const arc = Array.from({ length: 10 }, (_, i) => (i * Math.PI) / 18).map((a) =>
    wallPoint(w, hinge + towards * o.width * Math.cos(a), swing * (w.thickness / 2 + o.width * Math.sin(a))))
  return [wallPoint(w, hinge, (swing * w.thickness) / 2), ...arc]
}

/** Inside length of a storey along x: a one-storey extension stops the upper floor at the old gable. */
export function storeyLength(h: House, storey: StoreyId): number {
  const e = h.extension
  return e && !e.storeys.includes(storey) ? e.from : h.inner.x
}

/** Height of the upper floor's ceiling at a given y, from the shared roof slopes. */
export function ceilingAt(h: House, y: number): number {
  const { low, flat, tan } = h.ceiling
  const fromWall = Math.max(0, Math.min(y, h.inner.y - y))
  return Math.min(flat, low + fromWall * tan)
}

/** Top edge of a wall as [distance along, height], from start to end. */
export function topProfile(h: House, w: Wall): Pt[] {
  const len = wallLength(w)
  const wing = w.storey === '2' && w.wing ? h.wings?.find((x) => x.id === w.wing) : undefined
  if (wing) {
    const { axis, at } = wingBends(h, wing)
    const [dx, dy] = direction(w)
    const [d, a] = axis === 'x' ? [dx, w.a[0]] : [dy, w.a[1]]
    const bends = Math.abs(d) < 1e-6 ? [] : at.map((v) => (v - a) / d).filter((s) => s > 1 && s < len - 1)
    return [0, ...bends.sort((p, q) => p - q), len].map((s) => [s, wingCeilingAt(h, wing, ...wallPoint(w, s))])
  }
  if (w.storey === '1' || w.top === 'flat') {
    const z = h.storeyHeight[w.storey]
    return [[0, z], [len, z]]
  }
  const [, dy] = direction(w)
  const bend = (h.ceiling.flat - h.ceiling.low) / h.ceiling.tan
  const breaks = dy === 0
    ? []
    : [0, bend, h.inner.y - bend, h.inner.y].map((y) => (y - w.a[1]) / dy).filter((s) => s > 1 && s < len - 1)
  return [0, ...breaks.sort((a, b) => a - b), len].map((s) => [s, ceilingAt(h, wallPoint(w, s)[1])])
}

/**
 * The wall seen from the side: outline with door notches, and window holes.
 * x is distance along the wall, y is height.
 */
export function elevation(h: House, w: Wall, base = 0): { outline: Pt[]; holes: Pt[][] } {
  const len = wallLength(w)
  const doors = w.openings.filter((o) => o.type === 'door').sort((a, b) => a.at - b.at)
  const outline: Pt[] = [[0, base]]
  for (const d of doors) {
    if (base < 0) continue
    outline.push([d.at, 0], [d.at, d.height], [d.at + d.width, d.height], [d.at + d.width, 0])
  }
  outline.push([len, base], ...topProfile(h, w).reverse())
  const rect = (o: Opening): Pt[] => [
    [o.at, o.sill], [o.at, o.sill + o.height], [o.at + o.width, o.sill + o.height], [o.at + o.width, o.sill],
  ]
  const cut = base < 0 ? w.openings : w.openings.filter((o) => o.type === 'window')
  return { outline, holes: cut.map(rect) }
}
