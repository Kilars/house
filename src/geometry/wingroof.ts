// Wings: which storeys they have, where they meet the house, and the height of their roof. Plain numbers, no three.js.
import type { House, Pt, StoreyId, Wing } from '../house/types'

export const wingHas = (w: Wing, storey: StoreyId) => (w.storeys ?? ['1']).includes(storey)
export const twoStorey = (w: Wing) => wingHas(w, '2')

/** The side of the house a wing is built on to. */
export type Side = 'garden' | 'entrance' | 'kitchen' | 'bath'
export function attachedTo(h: House, w: Wing): Side {
  const t = h.outerWall
  const near = (a: number, b: number) => Math.abs(a - b) < 2
  if (near(w.min[1], h.inner.y + t)) return 'garden'
  if (near(w.max[1], -t)) return 'entrance'
  if (near(w.max[0], -t)) return 'kitchen'
  return 'bath'
}

/** The wing's footprint, carried on through the outer wall it stands against, so a removed wall joins the rooms. */
export function wingReach(h: House, w: Wing): [Pt, Pt] {
  const t = h.outerWall
  const side = attachedTo(h, w)
  return [
    [w.min[0] - (side === 'bath' ? t : 0), w.min[1] - (side === 'garden' ? t : 0)],
    [w.max[0] + (side === 'kitchen' ? t : 0), w.max[1] + (side === 'entrance' ? t : 0)],
  ]
}

/** Height of the top of a wing's roof structure at plan point x, y (mm above the ground floor). */
export function wingRoofAt(w: Wing, x: number, y: number): number {
  const r = w.roof
  const [x0, y0] = w.min
  const [x1, y1] = w.max
  if (r.kind === 'flat') return r.top
  if (r.kind === 'pent') {
    const t = r.falls === 'x-' ? (x1 - x) / (x1 - x0) : r.falls === 'x+' ? (x - x0) / (x1 - x0) : r.falls === 'y-' ? (y1 - y) / (y1 - y0) : (y - y0) / (y1 - y0)
    return r.high + (r.low - r.high) * t
  }
  const tan = Math.tan((r.pitch * Math.PI) / 180)
  const off = r.ridge === 'x' ? Math.abs(y - (y0 + y1) / 2) : Math.abs(x - (x0 + x1) / 2)
  const half = r.ridge === 'x' ? (y1 - y0) / 2 : (x1 - x0) / 2
  return r.eave + (half - off) * tan
}

/** Ceiling upstairs in a two-storey wing, above its floor: flat, or lower where the roof comes down. */
export const wingCeilingAt = (h: House, w: Wing, x: number, y: number) =>
  Math.min(h.ceiling.flat, wingRoofAt(w, x, y) - h.exterior.roofBuildUp - h.exterior.upperFloor)

/** Where the roof or the upstairs ceiling bends, across the ridge: the edges, where the ceiling goes flat, and the ridge. */
export function wingBends(h: House, w: Wing): { axis: 'x' | 'y'; at: number[] } {
  const r = w.roof
  if (r.kind !== 'gable') return { axis: 'x', at: [w.min[0], w.max[0]] }
  const k = r.ridge === 'y' ? 0 : 1
  const [a, b] = [w.min[k], w.max[k]]
  const flat = (h.exterior.upperFloor + h.ceiling.flat + h.exterior.roofBuildUp - r.eave) / Math.tan((r.pitch * Math.PI) / 180)
  const inner = twoStorey(w) && flat > 1 && flat < (b - a) / 2 - 1 ? [a + flat, b - flat] : []
  return { axis: k === 0 ? 'x' : 'y', at: [a, ...inner, (a + b) / 2, b].sort((p, q) => p - q) }
}

/** The wing of the house that stands over a plan point, on a storey. */
export const wingOver = (h: House, [x, y]: Pt, storey: StoreyId = '2') =>
  (h.wings ?? []).find((w) => {
    const [a, b] = wingReach(h, w)
    return wingHas(w, storey) && x >= a[0] && x <= b[0] && y >= a[1] && y <= b[1]
  })
