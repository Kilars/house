// A vertical section (snitt) across the house at one plan x, through the first flight of stairs.
// Output is in (y, z): y across the house east -> west, z height in mm with the ground floor at 0.
import type { House, Pt, Room, StoreyId } from '../house/types'
import { contains, findRooms } from './rooms'
import { roofLines } from './solids3d'
import { treads } from './stairs'
import { groundAt } from './terrain'
import { attachedTo, twoStorey, wingCeilingAt, wingOver, wingRoofAt } from './wingroof'

/** Assumed thickness of the upper floor, and the roof build-up above the ceiling (as in the 3D model). */
export const UPPER_FLOOR = 240

export interface Band { y0: number; y1: number; z0: number; z1: number }

export interface SectionRoom {
  id: string
  name: string
  storey: StoreyId
  y0: number
  y1: number
  floor: number
  /** Ceiling as a line of (y, z) points from y0 to y1. */
  ceiling: Pt[]
  /** Highest ceiling, for the label. */
  height: number
}

export interface Section {
  /** Plan x of the cut. */
  x: number
  rooms: SectionRoom[]
  /** Walls cut through, with the openings at the cut left out. */
  walls: (Band & { outer: boolean; holes: Band[] })[]
  /** Upper floor, with the stair opening left out and the sloped ceiling under its edge cut away. */
  slabs: Pt[][]
  /** Roof top line and its underside, from eave edge to eave edge. */
  roof: { top: Pt[]; under: Pt[] }
  /** Proposals: roofs of wings lower than the house, and their floors on the ground. */
  wings: { id: string; y0: number; y1: number; roof: Pt[] }[]
  /** Outer faces of everything built at the cut: the house, and any wing it passes through. */
  out: { y0: number; y1: number }
  /** Unheated space between the upper ceiling and the roof. */
  attic: Pt[]
  /** Treads cut through: y extent and top. */
  steps: Band[]
  /** Lowest clear height above the stairs, and where it is. Measured when the stairs have a soffit. */
  headroom: { y: number; z: number; clear: number; measured: boolean }
  ground: { east: Pt[]; west: Pt[] }
  basement: Band
  porch?: { y0: number; y1: number; floor: number; roof: number; window?: [number, number] }
  terrace?: { y0: number; y1: number; deck: number }
  levels: { ground: number; upper: number; eave: number; ridge: number }
}

/** Intervals of y (step `d`) where the vertical line x lies inside a room outline. */
function spans(outline: Pt[], x: number, y0: number, y1: number, d = 10): [number, number][] {
  const out: [number, number][] = []
  let start: number | null = null
  for (let y = y0; y <= y1 + d; y += d) {
    const inside = y <= y1 && contains(outline, [x, y])
    if (inside && start === null) start = y
    if (!inside && start !== null) { out.push([start - d / 2, y - d / 2]); start = null }
  }
  return out
}

/** Ceiling height of an upper room at plan point (x, y), from its slopes. */
function ceilingIn(room: Room, x: number, y: number, y0: number, y1: number): number {
  let z = room.height
  for (const s of room.slopes) {
    if (s.x && (x < s.x[0] || x > s.x[1])) continue
    const d = s.side === 'east' ? y - y0 : y1 - y
    z = Math.min(z, s.low + (room.height - s.low) * Math.min(1, Math.max(0, d) / s.run))
  }
  return z
}

/** Where the line x crosses a polygon: the y extent of the crossing. */
function crossing(poly: Pt[], x: number): [number, number] | null {
  const ys: number[] = []
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length]
    if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) ys.push(a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]))
  })
  return ys.length ? [Math.min(...ys), Math.max(...ys)] : null
}

/**
 * Lowest clear height over the stairs, tread by tread: under the upper floor where the tread is outside the
 * opening, else under the upstairs ceiling or the roof. Any stair shape; points are taken a little inside each tread.
 */
export function stairHeadroom(h: House): { clear: number; at: Pt; top: number } {
  const e = h.exterior
  const roof = roofLines(h)
  const slab = e.upperFloor - UPPER_FLOOR
  const over = (p: Pt) => {
    if (!contains(h.stairs.hatch, p)) return slab
    const wing = wingOver(h, p)
    return wing
      ? e.upperFloor + wingCeilingAt(h, wing, ...p)
      : Math.min(e.upperFloor + h.storeyHeight['2'], roof.main(p[1]) - e.roofBuildUp)
  }
  let best = { clear: Infinity, at: [0, 0] as Pt, top: 0 }
  for (const t of treads(h.stairs)) {
    const c: Pt = [t.outline.reduce((a, p) => a + p[0], 0) / t.outline.length, t.outline.reduce((a, p) => a + p[1], 0) / t.outline.length]
    for (const p of [c, ...t.outline.map((q): Pt => [c[0] + (q[0] - c[0]) * 0.8, c[1] + (q[1] - c[1]) * 0.8])]) {
      const clear = over(p) - t.top
      if (clear < best.clear) best = { clear, at: p, top: t.top }
    }
  }
  return best
}

/** The middle of the first flight, unless the stairs say otherwise: where the cut goes. */
export const sectionX = (h: House) => h.stairs.cut ?? (h.stairs.outer[0][0] + h.stairs.inner[0][0]) / 2

export function section(h: House, x = sectionX(h)): Section {
  const { exterior: e, inner, outerWall: t } = h
  const up = e.upperFloor
  const level: Record<StoreyId, number> = { '1': 0, '2': up }
  // Wings on the long sides that the cut passes through.
  const cutWings = (h.wings ?? []).filter((w) => x > w.min[0] && x < w.max[0] && ['garden', 'entrance'].includes(attachedTo(h, w)))
  const reach = (list: typeof cutWings) => ({ y0: Math.min(-t, ...list.map((w) => w.min[1])), y1: Math.max(inner.y + t, ...list.map((w) => w.max[1])) })
  const out = reach(cutWings)
  const tall = cutWings.filter(twoStorey)

  const rooms: SectionRoom[] = (['1', '2'] as const).flatMap((storey) =>
    findRooms(h, storey).flatMap((s) =>
      spans(s.outline, x, out.y0, out.y1).map(([y0, y1]) => {
        const at = (y: number) => level[storey] + (storey === '2' ? ceilingIn(s.room, x, y, y0, y1) : s.room.height)
        const breaks = [y0, ...s.room.slopes.flatMap((sl) => [y0 + sl.run, y1 - sl.run]), y1]
          .filter((y) => y >= y0 && y <= y1).sort((a, b) => a - b)
        const ceiling = breaks.map((y): Pt => [y, at(y)])
        return {
          id: s.room.id, name: s.room.name, storey, y0, y1, floor: level[storey], ceiling,
          height: Math.max(...ceiling.map((p) => p[1])) - level[storey],
        }
      })))

  const roof = roofLines(h)
  const dormer = e.dormer && x >= e.dormer.x[0] && x <= e.dormer.x[1]
  const front = inner.y + t
  const own = (y: number) => (dormer && y > roof.mid ? roof.dormer(y) : roof.main(y))
  // A two-storey wing's roof runs level along the cut, from its end until it meets the main roof.
  const over = (y: number) => tall.find((w) => (y > roof.mid) === (attachedTo(h, w) === 'garden'))
  const topAt = (y: number) => { const w = over(y); return w ? Math.max(own(y), wingRoofAt(w, x, y)) : own(y) }
  const half = (dir: 1 | -1): Pt[] => {
    const w = over(roof.mid + dir)
    if (!w) return [dir > 0 ? front + e.eaves : -t - e.eaves].map((y): Pt => [y, own(y)])
    const z = wingRoofAt(w, x, 0)
    let y = roof.mid
    while (own(y) > z && Math.abs(y - roof.mid) < inner.y) y += dir * 10
    return [[y, z], [dir > 0 ? w.max[1] + 300 : w.min[1] - 300, z]]
  }
  const top: Pt[] = [...half(-1).reverse(), [roof.mid, roof.ridge], ...half(1)]
  const under = top.map(([y, z]): Pt => [y, z - e.roofBuildUp])
  const wings = cutWings.map((w) => {
    const [y0, y1] = [w.min[1], w.max[1]]
    const low = !twoStorey(w)
    const z = wingRoofAt(w, x, (y0 + y1) / 2)
    const garden = attachedTo(h, w) === 'garden'
    const [a, b] = [garden ? y0 : y0 - 300, garden ? y1 + 300 : y1]
    return { id: w.id, y0, y1, roof: low ? [[a, z], [b, z], [b, z + 200], [a, z + 200]] as Pt[] : [] }
  })

  const walls = h.walls.filter((w) => (!w.wing || cutWings.some((c) => c.id === w.wing)) && w.a[1] === w.b[1] && Math.min(w.a[0], w.b[0]) <= x && Math.max(w.a[0], w.b[0]) >= x).map((w) => {
    const [y0, y1] = [w.a[1] - w.thickness / 2, w.a[1] + w.thickness / 2]
    const z0 = level[w.storey] - (w.storey === '1' && w.outside ? -e.claddingBottom : 0)
    const mid = (y0 + y1) / 2
    const roomTop = Math.max(...rooms.filter((r) => r.storey === w.storey && (Math.abs(r.y0 - y1) < 30 || Math.abs(r.y1 - y0) < 30))
      .map((r) => Math.max(...r.ceiling.map((p) => p[1]))), level[w.storey] + 1000)
    const low = w.wing && cutWings.find((c) => c.id === w.wing && !twoStorey(c))
    const z1 = low ? wingRoofAt(low, x, mid) : w.storey === '1' ? up - UPPER_FLOOR : w.outside ? topAt(mid) - e.roofBuildUp : roomTop
    const along = x - Math.min(w.a[0], w.b[0])
    const holes = w.openings.filter((o) => along > o.at && along < o.at + o.width)
      .map((o) => ({ y0, y1, z0: level[w.storey] + o.sill, z1: level[w.storey] + o.sill + o.height }))
    return { y0, y1, z0, z1, outer: !!w.outside, holes }
  })

  // The upper floor, broken where the stair opening is.
  const hatch = crossing(h.stairs.hatch, x)
  const floor2 = reach(tall)
  const slab = { y0: floor2.y0, y1: floor2.y1, z0: up - UPPER_FLOOR, z1: up }
  const rect = (b: Band): Pt[] => [[b.y0, b.z0], [b.y1, b.z0], [b.y1, b.z1], [b.y0, b.z1]]

  const steps = treads(h.stairs).flatMap((tr) => {
    const c = crossing(tr.outline, x)
    return c ? [{ y0: c[0], y1: c[1], z0: tr.top - tr.rise, z1: tr.top }] : []
  })
  // Going up, the edge of the opening is the tightest point: under it, the tread below.
  const edgeY = hatch ? hatch[0] : 0
  const under_ = steps.filter((s) => s.y0 <= edgeY).sort((a, b) => b.y0 - a.y0)[0]
  const soffit = h.stairs.soffit
  const z = under_?.z1 ?? 0
  const free = stairHeadroom(h)
  const headroom = soffit
    ? { y: edgeY, z, clear: soffit.top, measured: true }
    : { y: free.at[1], z: free.top, clear: free.clear, measured: false }
  // The sloped ceiling runs from the slab underside, above the step that leaves the measured bottom
  // clearance, up to the measured top clearance at the edge of the opening. Its length is not measured.
  const foot = soffit && steps
    .filter((st) => st.y1 <= edgeY)
    .sort((a, b) => Math.abs(a.z1 + soffit.bottom - slab.z0) - Math.abs(b.z1 + soffit.bottom - slab.z0))[0]
  const lower: Pt[] = hatch && foot && z + headroom.clear > slab.z0
    ? [[slab.y0, slab.z0], [(foot.y0 + foot.y1) / 2, slab.z0], [edgeY, z + headroom.clear], [edgeY, slab.z1], [slab.y0, slab.z1]]
    : rect(hatch ? { ...slab, y1: hatch[0] } : slab)
  const slabs = hatch ? [lower, rect({ ...slab, y0: hatch[1] })].filter((p) => p[1][0] > p[0][0]) : [lower]

  // Attic: above the flat part of the upper ceiling, up to the roof underside.
  const atticTop = (y: number) => own(y) - e.roofBuildUp
  const ceilings = rooms.filter((r) => r.storey === '2').flatMap((r) => r.ceiling)
  const flat = Math.max(...ceilings.map((c) => c[1]))
  const meet = (to: number) => {
    let y = roof.mid
    const step = Math.sign(to - y) * 10
    while ((to - y) * step > 0 && atticTop(y) > flat) y += step
    return y
  }
  const attic: Pt[] = [[meet(-t), flat], [roof.mid, atticTop(roof.mid)], [meet(front), flat]]

  const groundLine = (ys: number[]) => ys.map((y): Pt => [y, groundAt(h, x, y)])
  const east = groundLine(Array.from({ length: 41 }, (_, i) => out.y0 - i * 250))
  const west = groundLine(Array.from({ length: 41 }, (_, i) => out.y1 + i * 250))

  const p = e.porch
  const porch = p && x >= p.x[0] && x <= p.x[1] ? (() => {
    const mid = (p.x[0] + p.x[1]) / 2
    const fall = (p.ridge - p.eave) / (mid - p.x[0])
    const win = [p.x[0] + 210, p.x[1] - 920].find((a) => x >= a && x <= a + 710)
    return { y0: -t - p.depth, y1: -t, floor: p.floor, roof: p.ridge - Math.abs(x - mid) * fall, window: win !== undefined ? [760, 2100] as [number, number] : undefined }
  })() : undefined
  const tr = e.terrace
  const terrace = x >= tr.x[0] && x <= tr.x[1] && !cutWings.some((w) => attachedTo(h, w) === 'garden') ? { y0: front, y1: front + tr.depth, deck: tr.floor } : undefined

  return {
    x, rooms, walls, slabs, roof: { top, under }, wings, out, attic, steps, headroom,
    ground: { east, west },
    basement: { y0: 0, y1: inner.y, z0: -UPPER_FLOOR - h.basement.height, z1: -UPPER_FLOOR },
    porch, terrace,
    levels: { ground: e.ground, upper: up, eave: roof.main(-t - e.eaves), ridge: roof.ridge },
  }
}
