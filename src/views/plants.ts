// Garden plants as merged geometry (metres), built once per plant from a seeded random source.
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { M } from '../geometry/solids3d'
import type { Plant, Pt } from '../house/types'

type V = THREE.Vector3
const UP = new THREE.Vector3(0, 1, 0)

/** Small seeded random source, so the plants look the same on every load. */
export function random(seed: number) {
  let t = seed
  return () => {
    t = (t + 0x6d2b79f5) | 0
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

const seedOf = (id: string) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) | 0, 7)

/** Smooth, deterministic bumps: a few sine waves with random phases. */
function bumps(r: () => number, waves = 4) {
  const w = Array.from({ length: waves }, (_, i) => ({
    d: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(1.5 + i * 1.7),
    phase: r() * Math.PI * 2,
    amp: 1 / (i + 1.5),
  }))
  const total = w.reduce((s, x) => s + x.amp, 0)
  return (p: V) => w.reduce((s, x) => s + Math.sin(p.dot(x.d) + x.phase) * x.amp, 0) / total
}

/** An ellipsoid (centre and radii in metres) that keeps branches inside a rounded outline. */
interface Bounds { c: V; r: V }
/** Distance along `d` (unit) from `p` to the ellipsoid surface; 0 if outside. */
function toSurface(b: Bounds, p: V, d: V) {
  const o = p.clone().sub(b.c).divide(b.r)
  const v = d.clone().divide(b.r)
  const [A, B, C] = [v.dot(v), 2 * o.dot(v), o.dot(o) - 1]
  const disc = B * B - 4 * A * C
  return disc < 0 ? 0 : Math.max(0, (-B + Math.sqrt(disc)) / (2 * A))
}

/** A direction tilted `angle` away from `d`, turned `turn` around it. */
function tilt(d: V, angle: number, turn: number) {
  const side = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP
  const a = new THREE.Vector3().crossVectors(d, side).normalize().applyAxisAngle(d, turn)
  return d.clone().applyAxisAngle(a, angle).normalize()
}

interface Wood {
  /** Tapered cylinders, split by level: stems that always show, and the crown. */
  stems: THREE.BufferGeometry[]
  crown: THREE.BufferGeometry[]
  /** Fine twigs as line segments. */
  lines: number[]
}

interface Growth {
  r: () => number
  bounds: Bounds
  /** Branches at or below this level stay when the crown is hidden. */
  stemLevel: number
  maxLevel: number
  /** Thinner than this (m) is drawn as a line. */
  thin: number
  /** How strongly branches bend up and away from the centre. */
  up: number
  out: number
  spread: [number, number]
}

/** Grows one branch in a few slightly bent pieces, then forks and throws side branches. */
function grow(w: Wood, g: Growth, a: V, dir: V, len: number, rad: number, level: number) {
  const { r, bounds } = g
  if (level > 1) len = Math.min(len, toSurface(bounds, a, dir) * (0.9 + r() * 0.25))
  if (len < 0.08) return
  const pieces = level < 3 ? 4 : 2
  const tipRad = rad * (level === 0 ? 0.7 : 0.6)
  let p = a.clone()
  let d = dir.clone()
  for (let k = 0; k < pieces; k++) {
    const r0 = rad + (tipRad - rad) * (k / pieces)
    const r1 = rad + (tipRad - rad) * ((k + 1) / pieces)
    const q = p.clone().addScaledVector(d, len / pieces)
    if (r0 < g.thin) w.lines.push(p.x, p.y, p.z, q.x, q.y, q.z)
    else (level <= g.stemLevel ? w.stems : w.crown).push(cylinder(p, q, r0, r1, level < 2 ? 9 : 5))
    // Side branches along the outer part.
    if (level > 0 && k > 0 && level < g.maxLevel && r() < 0.8) {
      const sd = tilt(d, 0.7 + r() * 0.5, r() * Math.PI * 2)
      grow(w, g, q, sd, len * (0.45 + r() * 0.2), r1 * 0.6, level + 1)
    }
    const out = q.clone().sub(bounds.c).setY(0)
    d.addScaledVector(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5), 0.3)
      .addScaledVector(UP, g.up).addScaledVector(out.lengthSq() > 0 ? out.normalize() : out, g.out).normalize()
    p = q
  }
  if (level >= g.maxLevel) return
  // Fork at the tip into two or three.
  const n = level === 0 ? 4 : 2 + (r() < 0.45 ? 1 : 0)
  const turn0 = r() * Math.PI * 2
  for (let i = 0; i < n; i++) {
    const [lo, hi] = g.spread
    const cd = tilt(d, lo + r() * (hi - lo), turn0 + (i / n) * Math.PI * 2 + (r() - 0.5) * 0.6)
    const k = level === 0 ? 1.6 : 0.62 + r() * 0.18
    grow(w, g, p, cd, len * k, tipRad * (n === 2 ? 0.8 : 0.7), level + 1)
  }
}

/** A tapered, open-ended cylinder from `a` to `b`, slightly overlapping at the joints. */
function cylinder(a: V, b: V, r0: number, r1: number, sides: number) {
  const d = b.clone().sub(a)
  const len = d.length()
  const geo = new THREE.CylinderGeometry(r1, r0, len + r0 * 0.6, sides, 1, true)
  geo.deleteAttribute('uv')
  const m = new THREE.Matrix4().compose(
    a.clone().add(b).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()),
    new THREE.Vector3(1, 1, 1),
  )
  return geo.applyMatrix4(m)
}

function lineGeometry(pts: number[]) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  return g
}

const merged = (parts: THREE.BufferGeometry[]) => (parts.length ? mergeGeometries(parts) : null)

/** A lumpy, smooth blob: an icosphere pushed in and out by `bump`. */
function blob(c: V, rad: V, bump: (p: V) => number, depth: number) {
  let geo: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 3)
  geo.deleteAttribute('uv')
  geo.deleteAttribute('normal')
  geo = mergeVertices(geo)
  const pos = geo.getAttribute('position')
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const world = v.clone().multiply(rad).add(c)
    v.multiplyScalar(1 + bump(world) * depth).multiply(rad).add(c)
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return geo
}

export interface PlantShape {
  /** Always shown (trunk, main limbs, shrubs and hedges). */
  solid: THREE.BufferGeometry | null
  /** Hidden when a single storey is open, so it does not cover the rooms. */
  crown: THREE.BufferGeometry | null
  lines: THREE.BufferGeometry | null
  /** Lines belong to the crown (tree) or always show (shrubs). */
  linesInCrown: boolean
}

/** Builds a plant standing on the ground; `ground` gives its height (mm) at a plan point. */
export function plantShape(p: Plant, ground: (x: number, y: number) => number): PlantShape {
  const r = random(seedOf(p.id))
  const g = p.kind === 'hedge' ? 0 : ground(p.at[0], p.at[1]) * M
  const w: Wood = { stems: [], crown: [], lines: [] }

  if (p.kind === 'tree') {
    const [x, z] = [p.at[0] * M, p.at[1] * M]
    const [h, fork, crown] = [p.height * M, p.fork * M, p.crown * M]
    const span = h - fork
    const bounds = { c: new THREE.Vector3(x, g + fork + span * 0.52, z), r: new THREE.Vector3(crown, span * 0.5, crown) }
    const lean = tilt(UP, 0.05, r() * Math.PI * 2)
    grow(w, { r, bounds, stemLevel: 1, maxLevel: 6, thin: 0.03, up: 0.12, out: 0.12, spread: [0.35, 0.65] },
      new THREE.Vector3(x, g - 0.1, z), lean, fork + 0.1, p.trunk * M * 0.5, 0)
    return { solid: merged(w.stems), crown: merged(w.crown), lines: lineGeometry(w.lines), linesInCrown: true }
  }

  if (p.kind === 'bush') {
    const [x, z] = [p.at[0] * M, p.at[1] * M]
    const [rad, h] = [p.radius * M, p.height * M]
    const bump = bumps(r)
    // A few overlapping lobes make one rounded, uneven mass.
    const lobes = [blob(new THREE.Vector3(x, g + h * 0.42, z), new THREE.Vector3(rad * 0.82, h * 0.44, rad * 0.82), bump, 0.12)]
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + r() * 0.8
      const d = rad * (0.25 + r() * 0.3)
      const s = 0.45 + r() * 0.2
      lobes.push(blob(
        new THREE.Vector3(x + Math.cos(a) * d, g + h * (0.35 + r() * 0.3), z + Math.sin(a) * d),
        new THREE.Vector3(rad * s, h * (s * 0.75), rad * s), bump, 0.15,
      ))
    }
    // Twigs from the base fan up and poke out of the mass.
    const bounds = { c: new THREE.Vector3(x, g + h * 0.5, z), r: new THREE.Vector3(rad * 1.12, h * 0.56, rad * 1.12) }
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2
      const base = new THREE.Vector3(x + Math.cos(a) * rad * 0.3 * r(), g, z + Math.sin(a) * rad * 0.3 * r())
      const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a))
      const dir = UP.clone().addScaledVector(out, 0.3 + r() * 0.5).normalize()
      grow(w, { r, bounds, stemLevel: -1, maxLevel: 3, thin: 1, up: 0.05, out: 0.15, spread: [0.3, 0.6] }, base, dir, h * 0.55, 0.02, 2)
    }
    return { solid: mergeGeometries(lobes), crown: null, lines: lineGeometry(w.lines), linesInCrown: false }
  }

  // Hedge: a clipped, slightly uneven box along each leg of the path.
  const parts: THREE.BufferGeometry[] = []
  const [wid, h] = [p.width * M, p.height * M]
  const bump = bumps(r, 5)
  p.path.slice(1).forEach((b, i) => parts.push(hedgeLeg(p.path[i], b, wid, h, g, bump)))
  for (let i = 0; i < 1400 * pathLength(p.path) / 30000; i++) {
    // Twig tips sticking out of the clipped top and sides.
    const [px, pz, side] = alongPath(p.path, r())
    const across = (r() - 0.5) * wid
    const top = r() < 0.7
    const base = new THREE.Vector3(px * M + side[0] * across, g + (top ? h * 0.97 : h * (0.2 + r() * 0.7)), pz * M + side[1] * across)
    const dir = top ? tilt(UP, r() * 0.5, r() * Math.PI * 2)
      : new THREE.Vector3(side[0] * Math.sign(across), 0.6, side[1] * Math.sign(across)).normalize()
    const tip = base.clone().addScaledVector(dir, 0.12 + r() * 0.25)
    w.lines.push(base.x, base.y, base.z, tip.x, tip.y, tip.z)
  }
  // Built on level ground, then each point is set on the slope below it.
  const onGround = (geo: THREE.BufferGeometry) => {
    const pos = geo.getAttribute('position')
    for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + ground(pos.getX(i) / M, pos.getZ(i) / M) * M)
    geo.computeVertexNormals()
    return geo
  }
  const lines = lineGeometry(w.lines)
  if (lines) {
    const pos = lines.getAttribute('position')
    for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + ground(pos.getX(i) / M, pos.getZ(i) / M) * M)
  }
  return { solid: onGround(mergeGeometries(parts)), crown: null, lines, linesInCrown: false }
}

function pathLength(path: Pt[]) {
  return path.slice(1).reduce((s, b, i) => s + Math.hypot(b[0] - path[i][0], b[1] - path[i][1]), 0)
}

/** A point at fraction `t` of the path (mm) and the unit vector across it. */
function alongPath(path: Pt[], t: number): [number, number, [number, number]] {
  let left = t * pathLength(path)
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (left <= len || i === path.length - 1) {
      const k = Math.min(1, left / len)
      const [ux, uz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, [-uz, ux]]
    }
    left -= len
  }
  return [path[0][0], path[0][1], [0, 1]]
}

/** One straight leg of hedge (mm in, metres out): rounded top edges, a little narrower at the top, uneven top line. */
function hedgeLeg(a: Pt, b: Pt, wid: number, h: number, g: number, bump: (p: V) => number) {
  const [ax, az, bx, bz] = [a[0] * M, a[1] * M, b[0] * M, b[1] * M]
  // Overrun by half the width so the legs meet in a full corner.
  const len = Math.hypot(bx - ax, bz - az) + wid
  let geo: THREE.BufferGeometry = new THREE.BoxGeometry(len, h, wid, Math.ceil(len / 0.25), 10, 8)
  geo.deleteAttribute('uv')
  geo.deleteAttribute('normal')
  geo = mergeVertices(geo)
  const pos = geo.getAttribute('position')
  const v = new THREE.Vector3()
  const angle = Math.atan2(bz - az, bx - ax)
  const centre = new THREE.Vector3((ax + bx) / 2, 0, (az + bz) / 2)
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const world = v.clone().applyAxisAngle(UP, -angle).add(centre)
    const up = v.y / h + 0.5 // 0 at the ground, 1 at the top
    const top = 1 + bump(world.clone().multiplyScalar(0.6)) * 0.05
    const across = (v.z / wid) * 2 // -1..1
    // Round the top edges: the sides pull in over the top 30 %, the top drops towards the sides.
    const edge = Math.max(0, (up - 0.7) / 0.3)
    const taper = 0.92 + 0.08 * (1 - up)
    v.z *= taper * (1 - 0.25 * edge * edge) * (1 + bump(world) * 0.06)
    v.y = up * h * top * (1 - 0.06 * across * across * up ** 6)
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  geo.applyMatrix4(new THREE.Matrix4().makeRotationY(-angle))
  return geo.translate(centre.x, g, centre.z)
}
