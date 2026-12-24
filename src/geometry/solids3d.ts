import * as THREE from 'three'
import type { House, Pt, Wall } from '../house/types'
import { ceilingAt, direction, elevation, storeyLength, wallLength } from './walls'

// Plan (x, y) becomes world (x, z); height becomes world y. World units are metres.
export const M = 0.001

export function shapeOf(outline: Pt[], holes: Pt[][] = []): THREE.Shape {
  const toVec = (r: Pt[]) => r.map(([x, y]) => new THREE.Vector2(x * M, y * M))
  const s = new THREE.Shape(toVec(outline))
  s.holes.push(...holes.map((h) => new THREE.Path(toVec(h))))
  return s
}

const extrude = (s: THREE.Shape, depth: number) =>
  new THREE.ExtrudeGeometry(s, { depth: depth * M, bevelEnabled: false })

/** Plan outline raised from height z0 to z1. */
export function slab(outline: Pt[], z0: number, z1: number, holes: Pt[][] = []): THREE.BufferGeometry {
  const flip = (r: Pt[]): Pt[] => r.map(([x, y]) => [x, -y])
  return extrude(shapeOf(flip(outline), holes.map(flip)), z1 - z0).rotateX(-Math.PI / 2).translate(0, z0 * M, 0)
}

export function floorPlane(outline: Pt[], z: number, holes: Pt[][] = []): THREE.BufferGeometry {
  const flip = (r: Pt[]): Pt[] => r.map(([x, y]) => [x, -y])
  return new THREE.ShapeGeometry(shapeOf(flip(outline), holes.map(flip))).rotateX(-Math.PI / 2).translate(0, z * M, 0)
}

/** Cross-section in (y, height), stretched along the house from x0 to x1. */
export function alongHouse(section: Pt[], x0: number, x1: number): THREE.BufferGeometry {
  const g = extrude(shapeOf(section), x1 - x0)
  // section x -> world z, section y -> world y, depth -> world -x (keeps the faces turned outwards)
  g.applyMatrix4(new THREE.Matrix4().set(0, 0, -1, x1 * M, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1))
  return g
}

/** Cross-section in (x, height), stretched across the house from y0 to y1. */
export const acrossHouse = (section: Pt[], y0: number, y1: number, holes: Pt[][] = []) =>
  extrude(shapeOf(section, holes), y1 - y0).translate(0, 0, y0 * M)

/** Local wall space: x along the wall, y up, z towards side +1. */
export function wallMatrix(w: Wall, floor: number): THREE.Matrix4 {
  const [dx, dy] = direction(w)
  return new THREE.Matrix4().makeRotationY(Math.atan2(-dy, dx)).setPosition(w.a[0] * M, floor * M, w.a[1] * M)
}

export function wallGeometry(h: House, w: Wall): THREE.BufferGeometry {
  const { outline, holes } = elevation(h, w)
  return extrude(shapeOf(outline, holes), w.thickness).translate(0, 0, (-w.thickness / 2) * M)
}

/** Thin outer skin of an outer wall, continuing below the floor to `base`. */
export function claddingGeometry(h: House, w: Wall, base: number): THREE.BufferGeometry {
  const { outline, holes } = elevation(h, w, base)
  // The long walls stop at the inside of the gables, so their skin continues around the corner.
  const len = wallLength(w)
  const past = h.outerWall + 14
  const long = w.a[1] === w.b[1] && !w.wing
  const wrapped = outline.map(([s, z]): Pt => [
    long && s === 0 && w.a[0] === 0 ? -past : long && s === len && w.b[0] === storeyLength(h, w.storey) ? len + past : s, z,
  ])
  return new THREE.ShapeGeometry(shapeOf(wrapped, holes)).translate(0, 0, w.outside! * (w.thickness / 2 + 14) * M)
}

export interface RoofLines {
  mid: number
  ridge: number
  /** Top surface of the main roof and of the dormer roof at plan y. */
  main: (y: number) => number
  dormer: (y: number) => number
}

export function roofLines(h: House): RoofLines {
  const e = h.exterior
  const mid = h.inner.y / 2
  const eave = e.upperFloor + h.ceiling.low + e.roofBuildUp
  const main = (y: number) => eave + Math.min(y, h.inner.y - y) * h.ceiling.tan
  const ridge = main(mid)
  const front = h.inner.y + h.outerWall
  const { dormer } = e
  const fall = dormer ? (ridge - dormer.eave) / (front - mid) : 0
  return { mid, ridge, main, dormer: dormer ? (y) => ridge - (y - mid) * fall : main }
}

/** The part of a gable above the upper walls, up to the underside of the roof. */
export function gableSection(h: House, roof: RoofLines, roofThickness: number): Pt[] {
  const bend = (h.ceiling.flat - h.ceiling.low) / h.ceiling.tan
  const y0 = -h.outerWall
  const y1 = h.inner.y + h.outerWall
  const bottom = [y0, 0, bend, h.inner.y - bend, h.inner.y, y1].map((y): Pt => [y, h.exterior.upperFloor + ceilingAt(h, y)])
  const under = (y: number): Pt => [y, Math.max(roof.main(y) - roofThickness, h.exterior.upperFloor + ceilingAt(h, y) + 1)]
  return [...bottom, under(y1), under(roof.mid), under(y0)]
}

/** Rectangle on a slope with texture coordinates in metres. */
export function slopePlane(x0: number, x1: number, lower: Pt, upper: Pt, lift = 12): THREE.BufferGeometry {
  const len = Math.hypot(upper[0] - lower[0], upper[1] - lower[1])
  const g = new THREE.BufferGeometry()
  const p = (x: number, [y, z]: Pt) => [x * M, (z + lift) * M, y * M]
  g.setAttribute('position', new THREE.Float32BufferAttribute([...p(x0, lower), ...p(x1, lower), ...p(x1, upper), ...p(x0, upper)], 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute([x0 * M, 0, x1 * M, 0, x1 * M, len * M, x0 * M, len * M], 2))
  g.setIndex(lower[0] > upper[0] ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2])
  g.computeVertexNormals()
  return g
}
