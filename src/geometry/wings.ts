import * as THREE from 'three'
import type { House, Pt, Wing } from '../house/types'
import { M } from './solids3d'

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

/** Where a gable roof's two halves meet, so boxes can be split there. */
export function wingSplits(w: Wing): { xs: number[]; ys: number[] } {
  const [x0, y0] = w.min
  const [x1, y1] = w.max
  if (w.roof.kind !== 'gable') return { xs: [x0, x1], ys: [y0, y1] }
  return w.roof.ridge === 'x' ? { xs: [x0, x1], ys: [y0, (y0 + y1) / 2, y1] } : { xs: [x0, (x0 + x1) / 2, x1], ys: [y0, y1] }
}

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
