import clip, { type MultiPolygon, type Polygon } from 'polygon-clipping'
import type { House, Pt, Room, StoreyId } from '../house/types'
import { wallQuad } from './walls'
import { wingHas, wingReach } from './wingroof'

export interface RoomShape {
  room: Room
  outline: Pt[]
  holes: Pt[][]
  bounds: { min: Pt; max: Pt; width: number; depth: number }
  /** m² */
  area: number
  /** m² with at least 1.90 m to the ceiling. */
  tallArea: number
}

export const rect = (min: Pt, max: Pt): Pt[] => [min, [max[0], min[1]], max, [min[0], max[1]]]

const ringArea = (r: Pt[]) =>
  Math.abs(r.reduce((s, [x, y], i) => {
    const [nx, ny] = r[(i + 1) % r.length]
    return s + x * ny - nx * y
  }, 0)) / 2

const polyArea = (p: Polygon) => p.reduce((s, r, i) => s + (i === 0 ? 1 : -1) * ringArea(r as Pt[]), 0)
export const areaOf = (m: MultiPolygon) => m.reduce((s, p) => s + polyArea(p), 0) / 1e6

export function contains(ring: Pt[], [x, y]: Pt): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Drops the closing point and points on a straight line. */
function tidy(ring: Pt[]): Pt[] {
  const r = ring.slice(0, -1)
  return r.filter((p, i) => {
    const a = r[(i + r.length - 1) % r.length]
    const b = r[(i + 1) % r.length]
    return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 1
  })
}

/** Everything that takes up floor space: walls, chimney, boxes. */
export function solidArea(h: House, storey: StoreyId): MultiPolygon {
  const polys: Polygon[] = [
    ...h.walls.filter((w) => w.storey === storey).map((w): Polygon => [wallQuad(w)]),
    ...h.solids.filter((s) => s.storey === storey).map((s): Polygon => [rect(s.min, s.max)]),
  ]
  return clip.union(polys[0], ...polys.slice(1))
}

export const HEADROOM = 1900

/** Horizontal distance from the low wall until the ceiling reaches 1.90 m. */
export const headroomRun = (r: Room, s: Room['slopes'][number]) =>
  Math.max(0, ((HEADROOM - s.low) / (r.height - s.low)) * s.run)

/** Finds each room as the open area around its seed. Remove a wall and two rooms become one. */
export function findRooms(h: House, storey: StoreyId): RoomShape[] {
  const wings = (h.wings ?? []).filter((w) => wingHas(w, storey)).map((w): Polygon => [rect(...wingReach(h, w))])
  const open = clip.difference(clip.union([rect([0, 0], [h.inner.x, h.inner.y])], ...wings), solidArea(h, storey))
  return h.rooms.filter((r) => r.storey === storey).map((room) => {
    const found = open.find((p) => contains(p[0] as Pt[], room.seed))
    if (!found) throw new Error(`No open area around ${room.name}`)
    const outline = tidy(found[0] as Pt[])
    const xs = outline.map((p) => p[0])
    const ys = outline.map((p) => p[1])
    const min: Pt = [Math.min(...xs), Math.min(...ys)]
    const max: Pt = [Math.max(...xs), Math.max(...ys)]
    // The stair opening upstairs is not floor.
    const floor = storey === '2' ? clip.difference(found, [h.stairs.hatch]) : [found]
    const low = room.slopes.map((s): Polygon => {
      const run = headroomRun(room, s)
      const [x0, x1] = s.x ?? [min[0], max[0]]
      return [s.side === 'east' ? rect([x0, min[1]], [x1, min[1] + run]) : rect([x0, max[1] - run], [x1, max[1]])]
    })
    return {
      room,
      outline,
      holes: found.slice(1).map((r) => tidy(r as Pt[])),
      bounds: { min, max, width: max[0] - min[0], depth: max[1] - min[1] },
      area: areaOf(floor),
      tallArea: areaOf(low.length ? clip.difference(floor, ...low) : floor),
    }
  })
}
