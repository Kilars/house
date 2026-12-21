import { Edges, Html, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import type { OrbitControls as Controls } from 'three-stdlib'
import { contains, rect, type RoomShape } from '../geometry/rooms'
import {
  acrossHouse, alongHouse, claddingGeometry, floorPlane, gableSection, M, roofLines, slab, slopePlane, wallGeometry, wallMatrix,
} from '../geometry/solids3d'
import { treads } from '../geometry/stairs'
import type { House, Item, Opening, Plant, Pt, StoreyId, Wall } from '../house/types'
import { boards, decking, tiles } from './textures'

const FLOOR: Record<string, string> = {
  laminate: '#cfa877', tile: '#4d5254', pine: '#d9ab6c', bath: '#d8d4cc', dark: '#6b4535',
}
const TRIM = '#a59b8d'
const CONCRETE = '#a8a59b'
const ROOF_THICKNESS = 160

type Vec = [number, number, number]

function Box({ min, max, color, children }: { min: Vec; max: Vec; color?: string; children?: ReactNode }) {
  const size = max.map((v, i) => (v - min[i]) * M) as Vec
  const pos = max.map((v, i) => ((v + min[i]) / 2) * M) as Vec
  return (
    <mesh position={pos} castShadow receiveShadow>
      <boxGeometry args={size} />
      {children ?? <meshStandardMaterial color={color} roughness={0.85} />}
    </mesh>
  )
}

function Solid({ geometry, color, edges, map }: { geometry: THREE.BufferGeometry; color: string; edges?: boolean; map?: THREE.Texture }) {
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial color={color} map={map} roughness={0.9} />
      {edges && <Edges threshold={20} color="#7d7a72" />}
    </mesh>
  )
}

function WindowModel({ o, w }: { o: Opening; w: Wall }) {
  const out = w.outside ?? 1
  const z = out * (w.thickness / 2 - 50)
  const color = o.frame === 'white' ? '#f4f3ee' : TRIM
  const [x0, x1, y0, y1] = [o.at, o.at + o.width, o.sill, o.sill + o.height]
  const bar = 55
  const panes = o.width > 1200 ? 3 : 1
  const posts = Array.from({ length: panes + 1 }, (_, i) => x0 + ((o.width - bar) * i) / panes)
  const face = out * (w.thickness / 2 + 12)
  const trim = (a: number, b: number, c: number, d: number) => (
    <Box key={`${a}${c}`} min={[a, c, Math.min(face - 14, face + 14)]} max={[b, d, Math.max(face - 14, face + 14)]} color={color} />
  )
  return (
    <group>
      {posts.map((x) => <Box key={x} min={[x, y0, z - 40]} max={[x + bar, y1, z + 40]} color={color} />)}
      {[y0, y1 - bar].map((y) => <Box key={y} min={[x0, y, z - 40]} max={[x1, y + bar, z + 40]} color={color} />)}
      <mesh position={[((x0 + x1) / 2) * M, ((y0 + y1) / 2) * M, z * M]}>
        <planeGeometry args={[o.width * M, o.height * M]} />
        <meshStandardMaterial color="#6f8792" transparent opacity={0.45} roughness={0.08} metalness={0.3} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      {trim(x0 - 90, x0, y0 - 90, y1 + 90)}
      {trim(x1, x1 + 90, y0 - 90, y1 + 90)}
      {trim(x0, x1, y0 - 90, y0)}
      {trim(x0, x1, y1, y1 + 90)}
    </group>
  )
}

function DoorModel({ o, w }: { o: Opening; w: Wall }) {
  if (o.leaf === false) return null
  const swing = o.swing ?? 1
  const towards = o.hinge === 'end' ? -1 : 1
  const angle = w.outside ? 0 : (78 * Math.PI) / 180
  const color = o.id === 'D3' ? '#7a4a2f' : '#efede6'
  return (
    <group
      position={[(o.hinge === 'end' ? o.at + o.width : o.at) * M, 0, ((swing * w.thickness) / 2) * M]}
      rotation-y={-swing * towards * angle}
    >
      <Box min={[Math.min(0, towards * o.width), 5, -20]} max={[Math.max(0, towards * o.width), o.height - 10, 20]} color={color} />
      {o.id === 'D-terrasse' && (
        <Box min={[towards === 1 ? 150 : 150 - o.width, 950, -24]} max={[towards === 1 ? o.width - 150 : -150, o.height - 180, 24]} color="#6f8792" />
      )}
    </group>
  )
}

function WallModel({ h, w, floor, base }: { h: House; w: Wall; floor: number; base: number }) {
  const geometry = useMemo(() => wallGeometry(h, w), [h, w])
  const skin = useMemo(() => (w.outside ? claddingGeometry(h, w, base) : null), [h, w, base])
  const matrix = useMemo(() => wallMatrix(w, floor), [w, floor])
  return (
    <group matrix={matrix} matrixAutoUpdate={false}>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial attach="material-0" color="#f1efe8" roughness={0.95} />
        <meshStandardMaterial attach="material-1" color="#e4e0d5" roughness={0.95} />
        <Edges threshold={20} color="#8d8a81" />
      </mesh>
      {skin && (
        <mesh geometry={skin} receiveShadow>
          <meshStandardMaterial map={boards} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      )}
      {w.openings.map((o) => (o.type === 'window' ? <WindowModel key={o.id} o={o} w={w} /> : <DoorModel key={o.id} o={o} w={w} />))}
    </group>
  )
}

function ItemModel({ i, floor }: { i: Item; floor: number }) {
  const [x0, y0] = i.min
  const [x1, y1] = i.max
  const z = (v: number) => floor + v
  const box = (key: string, a: Vec, b: Vec, color = i.color) => <Box key={key} min={[a[0], z(a[1]), a[2]]} max={[b[0], z(b[1]), b[2]]} color={color} />
  const back = (depth: number, from: number, to: number) => {
    const s = {
      n: [x0, y0, x0 + depth, y1], s: [x1 - depth, y0, x1, y1], e: [x0, y0, x1, y0 + depth], w: [x0, y1 - depth, x1, y1],
    }[i.back ?? 'n']
    return box('back', [s[0], from, s[1]], [s[2], to, s[3]])
  }
  if (i.kind === 'round') {
    return (
      <mesh
        position={[((x0 + x1) / 2) * M, z(i.height / 2) * M, ((y0 + y1) / 2) * M]}
        scale={[((x1 - x0) / 2) * M, 1, ((y1 - y0) / 2) * M]} castShadow receiveShadow
      >
        <cylinderGeometry args={[1, 1, i.height * M, 32]} />
        <meshStandardMaterial color={i.color} roughness={0.7} />
      </mesh>
    )
  }
  if (i.kind === 'table') {
    const legs: Pt[] = [[x0 + 40, y0 + 40], [x1 - 100, y0 + 40], [x0 + 40, y1 - 100], [x1 - 100, y1 - 100]]
    return (
      <group>
        {box('top', [x0, i.height - 40, y0], [x1, i.height, y1])}
        {legs.map(([x, y], n) => box(`leg${n}`, [x, 0, y], [x + 60, i.height - 40, y + 60]))}
      </group>
    )
  }
  if (i.kind === 'chair') {
    return (
      <group>
        {box('seat', [x0, 380, y0], [x1, 460, y1])}
        {back(60, 460, i.height)}
        {box('foot', [x0 + 60, 0, y0 + 60], [x1 - 60, 380, y1 - 60], '#4a4541')}
      </group>
    )
  }
  if (i.kind === 'sofa') return <group>{box('seat', [x0, 60, y0], [x1, 420, y1])}{back(220, 420, i.height)}</group>
  if (i.kind === 'bed') {
    return (
      <group>
        {box('frame', [x0, 0, y0], [x1, 280, y1], '#a57f55')}
        {box('mattress', [x0 + 20, 280, y0 + 20], [x1 - 20, i.height, y1 - 20])}
        {i.back === 's'
          ? box('pillow', [x1 - 480, i.height, y0 + 120], [x1 - 80, i.height + 110, y1 - 120], '#efece6')
          : box('pillow', [x0 + 120, i.height, y1 - 480], [x1 - 120, i.height + 110, y1 - 80], '#efece6')}
      </group>
    )
  }
  return box('box', [x0, i.base ?? 0, y0], [x1, i.height, y1])
}

function StairsModel({ h }: { h: House }) {
  const parts = useMemo(() => treads(h.stairs).map((t) => slab(t.outline, t.top - t.rise, t.top)), [h])
  return <>{parts.map((g, i) => <Solid key={i} geometry={g} color="#c29039" edges />)}</>
}

/** White railing around the stair opening upstairs. */
function HatchRail({ h }: { h: House }) {
  const f = h.exterior.upperFloor
  const inner: Pt[] = [[5280, 1830], [5280, 2260]]
  return (
    <>
      {inner.slice(1).map((b, i) => {
        const a = inner[i]
        const [x0, x1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])]
        const [y0, y1] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])]
        return (
          <group key={i}>
            <Box min={[x0 - 25, f + 860, y0 - 25]} max={[x1 + 25, f + 910, y1 + 25]} color="#f1efe8" />
            <Box min={[x0 - 12, f + 420, y0 - 12]} max={[x1 + 12, f + 470, y1 + 12]} color="#f1efe8" />
          </group>
        )
      })}
      {inner.map(([x, y]) => <Box key={`${x}${y}`} min={[x - 40, f, y - 40]} max={[x + 40, f + 960, y + 40]} color="#f1efe8" />)}
    </>
  )
}

function Roof({ h }: { h: House }) {
  const e = h.exterior
  const [X, Y, t] = [h.inner.x, h.inner.y, h.outerWall]
  const parts = useMemo(() => {
    const r = roofLines(h)
    const eastEave = -t - e.eaves
    const westEave = Y + t + e.eaves
    const front = Y + t
    const [dx0, dx1] = e.dormer.x
    const ends: Pt = [-t - e.gables, X + t + e.gables]
    const band = (y: number, z: (y: number) => number, thick = ROOF_THICKNESS): Pt[] => [
      [y, z(y)], [r.mid, r.ridge], [r.mid, r.ridge - thick], [y, z(y) - thick],
    ]
    const dormerEave = front + 330
    const slopes: { y: number; z: (y: number) => number; x: Pt }[] = [
      { y: eastEave, z: r.main, x: ends },
      { y: westEave, z: r.main, x: [ends[0], dx0] },
      { y: westEave, z: r.main, x: [dx1, ends[1]] },
      { y: dormerEave, z: r.dormer, x: [dx0 - 220, dx1 + 220] },
    ]
    const cheek: Pt[] = [[r.mid, r.ridge - 20], [front, r.dormer(front) - 120], [front, r.main(front) - 200]]
    const gable = gableSection(h, r, ROOF_THICKNESS)
    return {
      r,
      slopes: slopes.map((s) => ({
        solid: alongHouse(band(s.y, s.z), ...s.x),
        surface: slopePlane(...s.x, [s.y, s.z(s.y)], [r.mid, r.ridge]),
        gutter: { min: [s.x[0], s.z(s.y) - 170, s.y - 50] as Vec, max: [s.x[1], s.z(s.y) - 20, s.y + 50] as Vec },
        verge: [s.x[0] - 25, s.x[1]].map((x) => alongHouse(band(s.y, (y) => s.z(y) + 25, 260), x, x + 25)),
      })),
      cheeks: [alongHouse(cheek, dx0, dx0 + 100), alongHouse(cheek, dx1 - 100, dx1)],
      gables: [alongHouse(gable, -t, 0), alongHouse(gable, X, X + t)],
    }
  }, [h, e, X, Y, t])
  const f = e.upperFloor + h.storeyHeight['2']
  const c = e.chimney
  return (
    <group>
      {parts.slopes.map((s, i) => (
        <group key={i}>
          <Solid geometry={s.solid} color="#ddd9ce" />
          <mesh geometry={s.surface} castShadow receiveShadow>
            <meshStandardMaterial map={tiles} roughness={0.75} side={THREE.DoubleSide} />
          </mesh>
          <Box min={s.gutter.min} max={s.gutter.max} color="#2e2b2a" />
          {s.verge.map((g, n) => <Solid key={n} geometry={g} color="#d5d0c4" />)}
        </group>
      ))}
      <Box min={[-t - e.gables, parts.r.ridge - 40, parts.r.mid - 110]} max={[X + t + e.gables, parts.r.ridge + 60, parts.r.mid + 110]} color="#6a4038" />
      {[...parts.cheeks, ...parts.gables].map((g, i) => <Solid key={i} geometry={g} color="#ffffff" map={boards} />)}
      <Box min={[e.dormer.x[0], f, Y]} max={[e.dormer.x[1], e.dormer.eave - 140, Y + t]} color="#f1efe8" />
      <Box min={[c.min[0], f, c.min[1]]} max={[c.max[0], c.top - 120, c.max[1]]} color="#3b3b3b" />
      <Box min={[c.min[0] - 70, c.top - 120, c.min[1] - 70]} max={[c.max[0] + 70, c.top, c.max[1] + 70]} color="#2f2f2f" />
    </group>
  )
}

/** Plinth, porch and terrace. All dimensions are estimates. */
function Outside({ h }: { h: House }) {
  const { exterior: e, inner, outerWall: t } = h
  const g = e.ground
  const front = inner.y + t
  const porch = useMemo(() => {
    const [x0, x1] = e.porch.x
    const [y0, y1] = [-t - e.porch.depth, -t]
    const mid = (x0 + x1) / 2
    const { eave, ridge, floor } = e.porch
    const over = 280
    const fall = (ridge - eave) / (mid - x0)
    const [o0, o1] = e.porch.opening
    const windows = [x0 + 210, x1 - 920]
    const hole = (a: number): Pt[] => [[a, 760], [a, 2100], [a + 710, 2100], [a + 710, 760]]
    const facade: Pt[] = [
      [x0, floor], [o0, floor], [o0, 2150], [o1, 2150], [o1, floor], [x1, floor],
      [x1, eave], [mid, ridge], [x0, eave],
    ]
    const side = (s: 1 | -1): Pt[] => {
      const edge = s === 1 ? x1 + over : x0 - over
      const z = eave - over * fall
      return [[edge, z + 120], [mid, ridge + 120], [mid, ridge], [edge, z]]
    }
    return {
      y0, y1, x0, x1, o0, o1, floor, eave, windows,
      base: slab([[x0, y0], [o0, y0], [o0, y0 + e.porch.steps.depth], [o1, y0 + e.porch.steps.depth], [o1, y0], [x1, y0], [x1, y1], [x0, y1]], e.ground - 100, floor),
      facade: acrossHouse(facade, y0, y0 + 120, windows.map(hole)),
      roof: [side(-1), side(1)].map((s) => acrossHouse(s, y0 - 350, y1)),
      lid: acrossHouse([[x0, eave], [x1, eave], [mid, ridge]], y1 - 60, y1),
    }
  }, [e, t])
  const [tx0, tx1] = e.terrace.x
  const deck = e.terrace.floor
  const far = front + e.terrace.depth
  const { cut, steps } = e.terrace
  // North-west corner, where the stairs leave at an angle.
  const [cx, cy] = [tx0 + cut.x, far - cut.y]
  const terrace = useMemo(() => {
    const outline: Pt[] = [[tx0, front], [tx1, front], [tx1, far], [cx, far], [tx0, cy]]
    const len = Math.hypot(cut.x, cut.y)
    const out = (p: Pt, d: number): Pt => [p[0] - (cut.y / len) * d, p[1] + (cut.x / len) * d]
    return {
      top: floorPlane(outline, deck),
      body: slab(outline, deck - 50, deck - 4),
      frame: slab(outline, deck - 200, deck - 50),
      treads: Array.from({ length: steps.count }, (_, i) => {
        const [near, end, top] = [i * steps.run, (i + 1) * steps.run, deck - (i + 1) * steps.rise]
        return slab([out([tx0, cy], near), out([cx, far], near), out([cx, far], end), out([tx0, cy], end)], top - steps.rise, top)
      }),
    }
  }, [h])
  const WHITE = '#f1efe8'
  const DARK = '#6a574e'
  const balusters = Array.from({ length: Math.floor((tx1 - 1600 - cx) / 130) }, (_, i) => cx + 100 + i * 130)
  const cellar: { min: Vec; max: Vec }[] = [
    { min: [-t - 12, g + 170, 2100], max: [-t + 40, g + 430, 2800] },
    { min: [inner.x + t - 40, g + 170, 1500], max: [inner.x + t + 12, g + 430, 2200] },
    { min: [inner.x + t - 40, g + 170, 5100], max: [inner.x + t + 12, g + 430, 5800] },
    { min: [1900, g + 170, front - 40], max: [2450, g + 430, front + 12] },
    { min: [6900, g + 170, front - 40], max: [7600, g + 430, front + 12] },
  ]
  return (
    <group>
      <Box min={[-t + 30, g - 200, -t + 30]} max={[inner.x + t - 30, e.claddingBottom, front - 30]} color={CONCRETE} />
      <Box min={[-t + 2, e.claddingBottom, -t + 2]} max={[inner.x + t - 2, -4, front - 2]} color={WHITE} />
      {cellar.map((c, i) => <Box key={i} min={c.min} max={c.max} color="#3a4244" />)}

      <Solid geometry={porch.base} color="#b5b2aa" />
      {[1, 2].map((n) => {
        const { depth, run, rise } = e.porch.steps
        const back = porch.y0 + depth - (n - 1) * run
        return <Box key={n} min={[porch.o0, g - 100, n === 2 ? porch.y0 : back - run]} max={[porch.o1, porch.floor - n * rise, back]} color={n === 1 ? '#aeb1b3' : '#a3a6a8'} />
      })}
      {/* The ground rises to the lowest step. */}
      <mesh position={[((porch.o0 + porch.o1) / 2) * M, (g + 125) * M, (porch.y0 - 700) * M]} receiveShadow>
        <cylinderGeometry args={[1.5, 4.2, 0.25, 64]} />
        <meshStandardMaterial color="#a7af8c" roughness={1} />
      </mesh>
      {porch.windows.map((x) => (
        <group key={x}>
          {[[x, x + 90, 760, 2100], [x + 620, x + 710, 760, 2100], [x, x + 710, 760, 850], [x, x + 710, 2010, 2100]].map(([a, b, c, d]) => (
            <Box key={`${a}${b}${c}`} min={[a, c, porch.y0 - 20]} max={[b, d, porch.y0 + 100]} color="#66785f" />
          ))}
          <mesh position={[(x + 355) * M, 1430 * M, (porch.y0 + 50) * M]}>
            <planeGeometry args={[0.55, 1.2]} />
            <meshStandardMaterial color="#6f8792" transparent opacity={0.45} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
        </group>
      ))}
      {[porch.x0, porch.x1 - 120].map((x) => (
        <Box key={x} min={[x, porch.floor, porch.y0 + 120]} max={[x + 120, porch.eave, porch.y1]} color={WHITE} />
      ))}
      <Solid geometry={porch.facade} color="#ffffff" map={boards} />
      <Solid geometry={porch.lid} color={WHITE} />
      {porch.roof.map((r, i) => <Solid key={i} geometry={r} color="#78473e" />)}

      <Solid geometry={terrace.body} color={DARK} />
      <mesh geometry={terrace.top} receiveShadow>
        <meshStandardMaterial color="#ffffff" map={decking} roughness={0.8} />
      </mesh>
      <Solid geometry={terrace.frame} color={DARK} />
      {[tx0 + 250, (tx0 + tx1) / 2, tx1 - 250].flatMap((x) => [front + 1900, far - 350].filter((y) => x > cx || y < cy).map((y) => (
        <Box key={`${x}${y}`} min={[x - 70, g - 100, y - 70]} max={[x + 70, deck - 230, y + 70]} color={CONCRETE} />
      )))}
      {/* Privacy screen to the south, railing to the west and at the corner by the stairs. */}
      <Box min={[tx1 - 60, deck + 60, front]} max={[tx1, deck + 1750, front + 3500]} color={WHITE} />
      <Box min={[tx1 - 60, deck + 60, front + 3500]} max={[tx1, deck + 1000, far]} color={WHITE} />
      <Box min={[tx1 - 1600, deck + 60, far - 60]} max={[tx1, deck + 1000, far]} color={WHITE} />
      {[deck + 80, deck + 950].map((z) => <Box key={z} min={[cx, z, far - 60]} max={[tx1 - 1600, z + 60, far]} color={WHITE} />)}
      {balusters.map((x) => <Box key={x} min={[x, deck + 80, far - 45]} max={[x + 40, deck + 960, far - 15]} color={WHITE} />)}
      {[0, 1].map((n) => <Box key={n} min={[tx0, n * 870 + deck + 80, front]} max={[tx0 + 60, n * 870 + deck + 140, cy]} color={WHITE} />)}
      {Array.from({ length: Math.floor((cy - front) / 130) }, (_, i) => front + 60 + i * 130).map((y) => (
        <Box key={y} min={[tx0 + 15, deck + 80, y]} max={[tx0 + 45, deck + 960, y + 40]} color={WHITE} />
      ))}
      {([[tx0, cy - 60], [cx - 60, far - 120]] as Pt[]).map(([x, y]) => (
        <Box key={x} min={[x, deck, y]} max={[x + 120, deck + 1020, y + 120]} color={WHITE} />
      ))}
      {terrace.treads.map((t, i) => <Solid key={i} geometry={t} color="#6f5d54" edges />)}
    </group>
  )
}

const BARK = '#5b4a3f'
const TWIGS = '#6e5548'

/** A cylinder between two points (mm), for trunks and limbs. */
function Limb({ a, b, r0, r1 }: { a: Vec; b: Vec; r0: number; r1: number }) {
  const [p, q] = [new THREE.Vector3(...a).multiplyScalar(M), new THREE.Vector3(...b).multiplyScalar(M)]
  const dir = q.clone().sub(p)
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())
  return (
    <mesh position={p.clone().add(q).multiplyScalar(0.5)} quaternion={quat} castShadow>
      <cylinderGeometry args={[r1 * M, r0 * M, dir.length(), 10]} />
      <meshStandardMaterial color={BARK} roughness={1} />
    </mesh>
  )
}

/** Small seeded random source, so the twigs look the same on every load. */
function random(seed: number) {
  let t = seed
  return () => {
    t = (t + 0x6d2b79f5) | 0
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

/** Bare branches as line segments (mm): each stem bends from a root towards a point in the crown and throws side twigs. */
function twigs(seed: number, stems: number, root: (r: () => number) => Vec, tip: (r: () => number) => Vec) {
  const r = random(seed)
  const pts: number[] = []
  const seg = (a: Vec, b: Vec) => pts.push(a[0] * M, a[1] * M, a[2] * M, b[0] * M, b[1] * M, b[2] * M)
  const lerp = (a: Vec, b: Vec, k: number, j: number): Vec =>
    [a[0] + (b[0] - a[0]) * k + (r() - 0.5) * j, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k + (r() - 0.5) * j]
  for (let i = 0; i < stems; i++) {
    const a = root(r)
    const b = tip(r)
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    let prev = a
    for (let k = 1; k <= 4; k++) {
      const next = k === 4 ? b : lerp(a, b, k / 4, len * 0.12)
      seg(prev, next)
      if (k > 1) {
        for (let n = 0; n < 2; n++) {
          const o = tip(r)
          seg(next, lerp(next, o, 0.25 + r() * 0.2, len * 0.08))
        }
      }
      prev = next
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  return g
}

/** Trees and shrubs, bare as in the winter video: twig lines in a faint volume, so the house stays readable. */
function PlantModel({ p, g, crown }: { p: Plant; g: number; crown: boolean }) {
  const shape = useMemo(() => {
    const seed = [...p.id].reduce((n, c) => n * 31 + c.charCodeAt(0), 7)
    const inEllipsoid = (c: Vec, rx: number, ry: number, rz: number, cos: number, sin: number) => (r: () => number): Vec => {
      const [u, v, w] = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1].map((n) => Math.cbrt(Math.abs(n)) * Math.sign(n))
      const [lx, lz] = [u * rx, w * rz]
      return [c[0] + lx * cos - lz * sin, c[1] + Math.abs(v) ** 0.7 * ry * Math.sign(v), c[2] + lx * sin + lz * cos]
    }
    if (p.kind === 'hedge') {
      const [dx, dy] = [p.to[0] - p.from[0], p.to[1] - p.from[1]]
      const len = Math.hypot(dx, dy)
      const [cos, sin] = [dx / len, dy / len]
      const c: Vec = [(p.from[0] + p.to[0]) / 2, g, (p.from[1] + p.to[1]) / 2]
      const along = (r: () => number, h: number, wide: number): Vec => {
        const [l, w] = [(r() - 0.5) * len, (r() - 0.5) * p.width * wide]
        return [c[0] + l * cos - w * sin, g + h, c[2] + l * sin + w * cos]
      }
      return {
        lines: twigs(seed, Math.round(len / 25), (r) => along(r, 0, 0.4), (r) => along(r, p.height * (0.55 + r() * 0.45), 1)),
        volume: { pos: [c[0], g + p.height / 2, c[2]] as Vec, scale: [len, p.height, p.width * 0.9] as Vec, rot: -Math.atan2(dy, dx), box: true },
      }
    }
    if (p.kind === 'bush') {
      const c: Vec = [p.at[0], g + p.height / 2, p.at[1]]
      const tip = inEllipsoid(c, p.radius, p.height / 2, p.radius, 1, 0)
      return {
        lines: twigs(seed, 90, (r) => [p.at[0] + (r() - 0.5) * p.radius * 0.5, g, p.at[1] + (r() - 0.5) * p.radius * 0.5], (r) => {
          const t = tip(r)
          return [t[0], Math.max(t[1], g + p.height * 0.25), t[2]]
        }),
        volume: { pos: c, scale: [p.radius * 0.85, p.height / 2 * 0.85, p.radius * 0.85] as Vec, rot: 0, box: false },
      }
    }
    const [x, y] = p.at
    const span = p.height - p.fork
    const c: Vec = [x, g + p.fork + span * 0.55, y]
    const tip = inEllipsoid(c, p.crown, span * 0.45, p.crown, 1, 0)
    const limbs = [0, 1.3, 2.5, 3.7, 5].map((a, i): Vec => {
      const r = p.crown * (i % 2 ? 0.35 : 0.5)
      return [x + Math.cos(a) * r, g + p.fork + span * (i % 2 ? 0.7 : 0.45), y + Math.sin(a) * r]
    })
    return {
      limbs,
      lines: twigs(seed, 260, (r) => limbs[Math.floor(r() * limbs.length)], tip),
      volume: { pos: c, scale: [p.crown * 0.9, span * 0.42, p.crown * 0.9] as Vec, rot: 0, box: false },
    }
  }, [p, g])
  const { volume: v } = shape
  return (
    <group>
      {p.kind === 'tree' && (
        <>
          <Limb a={[p.at[0], g, p.at[1]]} b={[p.at[0], g + p.fork, p.at[1]]} r0={p.trunk / 2} r1={p.trunk * 0.4} />
          {shape.limbs!.map((b, i) => <Limb key={i} a={[p.at[0], g + p.fork, p.at[1]]} b={b} r0={p.trunk * 0.22} r1={50} />)}
        </>
      )}
      {(crown || p.kind !== 'tree') && (
        <>
          <lineSegments geometry={shape.lines}>
            <lineBasicMaterial color={BARK} transparent opacity={0.75} />
          </lineSegments>
          {p.kind !== 'tree' && (
            <mesh position={v.pos.map((n) => n * M) as Vec} rotation-y={v.rot} scale={v.scale.map((n) => n * M) as Vec}>
              {v.box ? <boxGeometry args={[1, 1, 1]} /> : <sphereGeometry args={[1, 24, 16]} />}
              <meshStandardMaterial color={TWIGS} roughness={1} transparent opacity={0.35} depthWrite={false} />
            </mesh>
          )}
        </>
      )}
    </group>
  )
}

/** Turns the camera to look straight down at a room, then reports that it has arrived. */
function FlyTo({ target, onDone }: { target?: RoomShape; onDone: () => void }) {
  const { camera, controls, invalidate } = useThree()
  const start = useRef<{ at: number; from: THREE.Vector3; look: THREE.Vector3 } | null>(null)
  useEffect(() => { if (target) invalidate() }, [target, invalidate])
  useFrame(({ clock }) => {
    const c = controls as unknown as Controls | null
    if (!target || !c) { start.current = null; return }
    invalidate()
    const now = clock.elapsedTime
    start.current ??= { at: now, from: camera.position.clone(), look: c.target.clone() }
    const p = Math.min(1, (now - start.current.at) / 0.8)
    const k = 1 - (1 - p) ** 3
    const { min, max } = target.bounds
    const look = new THREE.Vector3(((min[0] + max[0]) / 2) * M, target.room.storey === '2' ? 2.6 : 0, ((min[1] + max[1]) / 2) * M)
    camera.position.lerpVectors(start.current.from, look.clone().add(new THREE.Vector3(0, 9, 0.05)), k)
    c.target.lerpVectors(start.current.look, look, k)
    c.update()
    if (p === 1) onDone()
  })
  return null
}

/** The scene is static, so the shadow map is drawn again only when what is shown changes. */
function StillShadows({ shown }: { shown: string }) {
  const { gl, invalidate } = useThree()
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    invalidate()
  }, [gl, shown, invalidate])
  return null
}

function Rig({ open }: { open: boolean }) {
  const { camera, controls, size, invalidate } = useThree()
  const portrait = size.width < size.height
  useEffect(() => {
    // From the garden side and south, as in the video. Further out on narrow screens.
    const k = portrait ? 1.95 : 1.22
    camera.position.set(4.4 + 11.5 * k, 7 * k, 5 + 15 * k)
    invalidate()
  }, [camera, portrait, invalidate])
  useEffect(() => {
    // Look down into the rooms when the roof is off. Keeps the direction and distance.
    const c = controls as unknown as Controls | null
    if (!c) return
    const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(c.target))
    if (open) s.radius = Math.max(s.radius, 24)
    s.phi = open ? Math.min(s.phi, 0.62) : Math.max(s.phi, 1.2)
    camera.position.setFromSpherical(s).add(c.target)
    c.update()
    invalidate()
  }, [camera, controls, open, portrait, invalidate])
  return (
    <OrbitControls
      makeDefault enableDamping target={[4.4, 1.9, 5]}
      minDistance={4} maxDistance={45} maxPolarAngle={Math.PI * 0.495}
    />
  )
}

/** The room behind the point that was hit: works on floors, inner walls and the facade. */
function roomAt(e: ThreeEvent<MouseEvent>, h: House, shapes: RoomShape[], storey: StoreyId | 'all'): RoomShape | undefined {
  const up = h.exterior.upperFloor
  for (const step of [0.02, 0.45]) {
    const p = e.point.clone().addScaledVector(e.ray.direction, step)
    const height = p.y / M
    if (height > up + h.storeyHeight['2'] || e.point.y / M < h.exterior.claddingBottom) continue
    const level: StoreyId = storey === '1' ? '1' : storey === '2' && height > up - 700 ? '2' : height > up - 150 ? '2' : '1'
    const hit = shapes.find((s) => s.room.storey === level && contains(s.outline, [p.x / M, p.z / M]))
    if (hit) return hit
  }
  return undefined
}

export default function House3D(props: {
  house: House
  shapes: RoomShape[]
  storey: StoreyId | 'all'
  interior: boolean
  hovered?: string
  onHover: (id?: string) => void
  onPick: (s: RoomShape) => void
  onLiftRoof: () => void
}) {
  const { house: h, shapes, storey, interior, hovered } = props
  const [flying, setFlying] = useState<RoomShape>()
  const e = h.exterior
  const up = e.upperFloor
  const level = (s: StoreyId) => (s === '2' ? up : 0)
  const visible = (s: StoreyId) => s === '1' || storey !== '1'
  const outer = rect([-h.outerWall, -h.outerWall], [h.inner.x + h.outerWall, h.inner.y + h.outerWall])
  const hatch = h.stairs.hatch
  const upperSlab = useMemo(() => slab(outer, up - 240, up - 4, [hatch]), [h])
  const floors = useMemo(
    () => shapes.map((s) => ({
      s, geometry: floorPlane(s.outline, level(s.room.storey) + 4, s.room.id === 'gang-2' ? [...s.holes, inset(hatch)] : s.holes),
    })),
    [h, shapes],
  )
  const hoveredRoom = shapes.find((s) => s.room.id === hovered)

  const pick = (ev: ThreeEvent<MouseEvent>) => {
    if (ev.delta > 6 || flying) return
    ev.stopPropagation()
    const s = roomAt(ev, h, shapes, storey)
    if (!s) { if (storey === 'all' && ev.point.y / M > up) props.onLiftRoof(); return }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) props.onPick(s)
    else setFlying(s)
  }

  return (
    <Canvas flat shadows frameloop="demand" dpr={[1, 1.5]} camera={{ fov: 34, near: 0.1, far: 200 }} style={{ cursor: hovered ? 'pointer' : 'grab' }}>
      <color attach="background" args={['#e9ebe6']} />
      <fog attach="fog" args={['#e9ebe6', 45, 95]} />
      <hemisphereLight args={['#f4f7fb', '#aaa694', 2.1]} />
      <directionalLight
        position={[17, 16, 13]} intensity={2.1} color="#fff3df" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03}
        shadow-camera-left={-15} shadow-camera-right={15} shadow-camera-top={15} shadow-camera-bottom={-15} shadow-camera-far={60}
      />
      <Rig open={storey !== 'all'} />
      <StillShadows shown={`${storey} ${interior}`} />
      <FlyTo target={flying} onDone={() => { if (flying) { setFlying(undefined); props.onPick(flying) } }} />

      <mesh rotation-x={-Math.PI / 2} position={[4.8, e.ground * M, 3.6]} receiveShadow>
        <circleGeometry args={[70, 96]} />
        <meshStandardMaterial color="#a7af8c" roughness={1} />
      </mesh>

      {h.garden.map((p) => <PlantModel key={p.id} p={p} g={e.ground} crown={storey === 'all'} />)}

      <group
        onClick={pick}
        onPointerMove={(ev) => { ev.stopPropagation(); if (!flying) props.onHover(roomAt(ev, h, shapes, storey)?.room.id) }}
        onPointerLeave={() => props.onHover()}
      >
        {h.walls.filter((w) => visible(w.storey)).map((w) => (
          <WallModel key={w.id} h={h} w={w} floor={level(w.storey)} base={w.storey === '1' ? e.claddingBottom : -240} />
        ))}
        {floors.filter(({ s }) => visible(s.room.storey)).map(({ s, geometry }) => (
          <mesh key={s.room.id} geometry={geometry} receiveShadow>
            <meshStandardMaterial color={hovered === s.room.id ? '#c8705f' : FLOOR[s.room.floor]} roughness={0.8} />
          </mesh>
        ))}
        {h.solids.filter((s) => visible(s.storey)).map((s) => (
          <Box key={s.id} min={[s.min[0], level(s.storey), s.min[1]]} max={[s.max[0], level(s.storey) + (s.height ?? h.storeyHeight[s.storey] - 2), s.max[1]]} color="#dedad0" />
        ))}
        <StairsModel h={h} />
        {visible('2') && <><Solid geometry={upperSlab} color="#f1efe8" /><HatchRail h={h} /></>}
        {interior && h.items.filter((i) => visible(i.storey)).map((i) => <ItemModel key={i.id} i={i} floor={level(i.storey)} />)}
        <Outside h={h} />
        {storey === 'all' && <Roof h={h} />}
      </group>

      {storey !== 'all' && !flying && shapes.filter((s) => s.room.storey === storey).map((s) => (
        <Html key={s.room.id} center position={[s.room.seed[0] * M, level(storey) * M + 0.1, s.room.seed[1] * M]} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <span className={hovered === s.room.id ? 'tag on' : 'tag'}>{s.room.name}</span>
        </Html>
      ))}
      {storey === 'all' && hoveredRoom && !flying && (
        <Html center position={[h.inner.x / 2 * M, (e.chimney.top + 700) * M, h.inner.y / 2 * M]} style={{ pointerEvents: 'none' }}>
          <span className="tag on">{hoveredRoom.room.name}</span>
        </Html>
      )}
    </Canvas>
  )
}

/** Pulls the stair opening slightly inside the room so the floor keeps a clean edge. */
function inset(ring: Pt[]): Pt[] {
  const [cx, cy] = ring.reduce(([a, b], p) => [a + p[0] / ring.length, b + p[1] / ring.length], [0, 0])
  return ring.map(([x, y]) => [x + Math.sign(cx - x) * 3, y + Math.sign(cy - y) * 3])
}
