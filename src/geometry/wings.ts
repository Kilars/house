import * as THREE from 'three'
import type { House, Pt, Wing } from '../house/types'
import { M, roofLines } from './solids3d'
import { attachedTo, wingRoofAt } from './wingroof'

/** Box over a plan rectangle whose top and bottom heights vary linearly across it (in mm, flat-shaded). */
export function tiltedBox(x0: number, x1: number, y0: number, y1: number, top: (x: number, y: number) => number, bottom: (x: number, y: number) => number): THREE.BufferGeometry {
  const c: Pt[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
  const v = (p: Pt, z: number) => [p[0] * M, z * M, p[1] * M]
  const T = c.map((p) => v(p, top(p[0], p[1])))
  const B = c.map((p) => v(p, bottom(p[0], p[1])))
  const quads = [
    [T[0], T[3], T[2], T[1]], [B[0], B[1], B[2], B[3]],
    [B[0], T[0], T[1], B[1]], [B[1], T[1], T[2], B[2]], [B[2], T[2], T[3], B[3]], [B[3], T[3], T[0], B[0]],
  ]
  const pos = quads.flatMap(([a, b, cc, d]) => [...a, ...b, ...cc, ...a, ...cc, ...d])
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  return g
}

/** One plane of a roof: its plan outline, the height over it, and the direction down the slope (for the tiles). */
function plate(outline: Pt[], top: (x: number, y: number) => number, thick: number, down: Pt) {
  const flat = outline.map(([x, y]) => new THREE.Vector2(x, y))
  const ccw = THREE.ShapeUtils.area(flat) > 0
  const ring = ccw ? outline : outline.slice().reverse()
  const tris = THREE.ShapeUtils.triangulateShape(ring.map(([x, y]) => new THREE.Vector2(x, y)), [])
  const v = ([x, y]: Pt, dz: number) => [x * M, (top(x, y) + dz) * M, y * M]
  const pitch = Math.hypot(1, top(0, 0) - top(down[0], down[1]))
  const uv = ([x, y]: Pt) => [(x * down[1] - y * down[0]) * M, -(x * down[0] + y * down[1]) * pitch * M]
  // Counter-clockwise on the plan (x, y) is clockwise seen from above (y is z), so the top is turned round.
  const surface = new THREE.BufferGeometry()
  surface.setAttribute('position', new THREE.Float32BufferAttribute(tris.flatMap(([a, b, c]) => [a, c, b].flatMap((i) => v(ring[i], thick + 12))), 3))
  surface.setAttribute('uv', new THREE.Float32BufferAttribute(tris.flatMap(([a, b, c]) => [a, c, b].flatMap((i) => uv(ring[i]))), 2))
  surface.computeVertexNormals()
  const sides = ring.flatMap((p, i) => {
    const q = ring[(i + 1) % ring.length]
    return [v(p, 0), v(p, thick), v(q, thick), v(p, 0), v(q, thick), v(q, 0)].flat()
  })
  const body = new THREE.BufferGeometry()
  body.setAttribute('position', new THREE.Float32BufferAttribute([
    ...tris.flatMap(([a, b, c]) => [a, c, b].flatMap((i) => v(ring[i], thick))),
    ...tris.flatMap(([a, b, c]) => [a, b, c].flatMap((i) => v(ring[i], 0))),
    ...sides,
  ], 3))
  body.computeVertexNormals()
  return { surface, body }
}

/**
 * The two planes of a gabled wing. Against a long side of the house they run on until they meet the main roof
 * (the valley), so the wing's ridge dies into the main slope.
 */
export function gableRoof(h: House, w: Wing, thick: number, eaves: number, verge: number) {
  if (w.roof.kind !== 'gable') return []
  const side = attachedTo(h, w)
  const t = h.outerWall
  const main = roofLines(h).main
  const at = (x: number, y: number) => wingRoofAt(w, x, y)
  const [x0, y0] = w.min
  const [x1, y1] = w.max
  if (w.roof.ridge === 'x') {
    const mid = (y0 + y1) / 2
    const [a, b] = [side === 'bath' ? x0 : x0 - verge, side === 'kitchen' ? x1 : x1 + verge]
    return [
      plate([[a, y0 - eaves], [b, y0 - eaves], [b, mid], [a, mid]], at, thick, [0, -1]),
      plate([[a, mid], [b, mid], [b, y1 + eaves], [a, y1 + eaves]], at, thick, [0, 1]),
    ]
  }
  const mid = (x0 + x1) / 2
  const garden = side === 'garden'
  const wall = garden ? h.inner.y + t : -t
  const far = garden ? y1 + verge : y0 - verge
  /** Where the wing's roof surface at height z meets the main roof, or the wall below the eaves. */
  const meet = (z: number) => {
    const into = Math.max(0, (z - main(wall)) / h.ceiling.tan)
    return garden ? wall - into : wall + into
  }
  return [-1, 1].map((s) => {
    const edge = s < 0 ? x0 - eaves : x1 + eaves
    const zEdge = at(edge, 0) + thick
    const zMid = at(mid, 0) + thick
    const wallTop = main(wall)
    // Where this plane passes the main roof's edge at the wall.
    const knee = zEdge < wallTop && zMid > wallTop ? [[edge + ((wallTop - zEdge) / (zMid - zEdge)) * (mid - edge), wall] as Pt] : []
    return plate([[edge, far], [edge, meet(zEdge)], ...knee, [mid, meet(zMid)], [mid, far]], at, thick, [s, 0])
  })
}

/** Plan extent of the house and its wings: inside corner to inside corner, as `inner` would be. */
export function extent(h: House): { x0: number; y0: number; x1: number; y1: number } {
  const t = h.outerWall
  const ws = h.wings ?? []
  return {
    x0: Math.min(0, ...ws.map((w) => w.min[0] + t)),
    y0: Math.min(0, ...ws.map((w) => w.min[1] + t)),
    x1: Math.max(h.inner.x, ...ws.map((w) => w.max[0] - t)),
    y1: Math.max(h.inner.y, ...ws.map((w) => w.max[1] - t)),
  }
}
