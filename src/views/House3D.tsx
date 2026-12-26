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
import { storeyLength } from '../geometry/walls'
import clip from 'polygon-clipping'
import type { House, Item, Opening, Plant, Pt, StoreyId, Wall, Wing } from '../house/types'
import { plantShape, random } from './plants'
import { groundAt } from '../geometry/terrain'
import { planDir } from '../geometry/orientation'
import { mustMove } from '../geometry/services'
import { extent, gableRoof, tiltedBox } from '../geometry/wings'
import { attachedTo, twoStorey, wingBends, wingCeilingAt, wingRoofAt } from '../geometry/wingroof'
import { boards, decking, tiles } from './textures'

const FLOOR: Record<string, string> = {
  laminate: '#cfa877', tile: '#4d5254', pine: '#d9ab6c', bath: '#d8d4cc', dark: '#6b4535',
}
const TRIM = '#a59b8d'
/** Tint for the extension: the same green as on the plans. */
const NEW = '#a9d39b'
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
      {w.outside && o.id !== 'D3' && (
        <Box min={[towards === 1 ? 150 : 150 - o.width, 950, -24]} max={[towards === 1 ? o.width - 150 : -150, o.height - 180, 24]} color="#6f8792" />
      )}
    </group>
  )
}

/** Outer walls of the extension get green-tinted cladding, so the new part stands out. */
const isNew = (h: House, w: Wall) => {
  if (w.wing) return true
  const x = h.extension
  const oldGable = w.a[0] === w.b[0] && w.a[0] === (x?.from ?? 0) + h.outerWall / 2
  return !!x && !oldGable && Math.min(w.a[0], w.b[0]) >= x.from - 1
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
          <meshStandardMaterial map={boards} color={isNew(h, w) ? NEW : '#ffffff'} roughness={0.9} side={THREE.DoubleSide} />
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
  return <>{(h.stairs.rail ?? []).map((line, n) => <Rail key={n} line={line} f={f} />)}</>
}

/** Handrail, mid rail and posts along a polyline at floor height f. */
function Rail({ line: inner, f }: { line: Pt[]; f: number }) {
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

/** A wing: plinth, the wall tops filled up to its roof, and the roof, or the terrace on top of it. */
function WingModel({ h, w, roof }: { h: House; w: Wing; roof: boolean }) {
  const parts = useMemo(() => {
    const t = h.outerWall
    const e = h.exterior
    const [x0, y0] = w.min
    const [x1, y1] = w.max
    const side = attachedTo(h, w)
    const at = (x: number, y: number) => wingRoofAt(w, x, y)
    const { axis, at: bends } = wingBends(h, w)
    // Boxes with straight tops: split where the roof or the ceiling bends.
    const cells = (xa: number, xb: number, ya: number, yb: number, top: typeof at, bottom: typeof at) => {
      const [a, b] = axis === 'x' ? [xa, xb] : [ya, yb]
      const cut = [a, ...bends.filter((q) => q > a && q < b), b]
      return cut.slice(1).map((q, i) => (axis === 'x' ? tiltedBox(cut[i], q, ya, yb, top, bottom) : tiltedBox(xa, xb, cut[i], q, top, bottom)))
    }
    const wallTop = twoStorey(w) ? (x: number, y: number) => e.upperFloor + wingCeilingAt(h, w, x, y) : () => h.storeyHeight['1']
    const strips: { side: string; box: [number, number, number, number] }[] = [
      { side: 'entrance', box: [x0, x1, y0, y0 + t] }, { side: 'garden', box: [x0, x1, y1 - t, y1] },
      { side: 'kitchen', box: [x0, x0 + t, y0, y1] }, { side: 'bath', box: [x1 - t, x1, y0, y1] },
    ]
    const against = { garden: 'entrance', entrance: 'garden', kitchen: 'bath', bath: 'kitchen' }[side]
    const infill = strips.filter((s) => s.side !== against).flatMap(({ box: [a, b, c, d] }) => cells(a, b, c, d, at, wallTop))
    const planes = gableRoof(h, w, ROOF_THICKNESS, 350, 300)
    const free = (s: string, o: number) => (s === against ? 0 : o)
    const flat = w.roof.kind === 'gable' ? null : tiltedBox(
      x0 - free('kitchen', 60), x1 + free('bath', 60), y0 - free('entrance', 60), y1 + free('garden', 60), (x, y) => at(x, y) + 260, at,
    )
    const g = e.ground
    return {
      planes, flat, infill,
      plinth: [[x0 + 30, g - 200, y0 + 30], [x1 - 30, e.claddingBottom, y1 - 30]] as [Vec, Vec],
      edge: [[x0 + 2, e.claddingBottom, y0 + 2], [x1 - 2, -4, y1 - 2]] as [Vec, Vec],
      // The railing goes round the three free sides.
      rail: (() => {
        const c: Record<string, Pt> = { ke: [x0, y0], be: [x1, y0], bg: [x1, y1], kg: [x0, y1] }
        const order = { garden: ['ke', 'kg', 'bg', 'be'], entrance: ['kg', 'ke', 'be', 'bg'], kitchen: ['be', 'ke', 'kg', 'bg'], bath: ['ke', 'be', 'bg', 'kg'] }[side]
        return order.map((k): Pt => [c[k][0] + (k[0] === 'k' ? 50 : -50), c[k][1] + (k[1] === 'e' ? 50 : -50)])
      })(),
    }
  }, [h, w])
  const deck = w.roof.kind === 'flat' && w.roof.deck ? w.roof.top + 260 : undefined
  const gap = h.exterior.platforms?.filter((p) => p.thick && p.kind === 'step')
  return (
    <>
      <Box min={parts.plinth[0]} max={parts.plinth[1]} color={CONCRETE} />
      <Box min={parts.edge[0]} max={parts.edge[1]} color="#f1efe8" />
      {roof && (
        <>
          {parts.infill.map((g, i) => <Solid key={`i${i}`} geometry={g} color={NEW} />)}
          {parts.planes.map((p, i) => (
            <group key={`r${i}`}>
              <mesh geometry={p.body} castShadow receiveShadow>
                <meshStandardMaterial color="#ddd9ce" roughness={0.9} side={THREE.DoubleSide} />
              </mesh>
              <mesh geometry={p.surface} receiveShadow>
                <meshStandardMaterial map={tiles} roughness={0.75} side={THREE.DoubleSide} />
              </mesh>
            </group>
          ))}
          {parts.flat && <Solid geometry={parts.flat} color={deck ? '#8f7466' : '#6d7a5a'} />}
          {deck && parts.rail.slice(1).map((b, i) => {
            const a = parts.rail[i]
            // Leave the railing open where an outdoor stair comes up.
            const stair = gap?.length && Math.abs(a[1] - b[1]) < 1 && gap.some((p) => Math.abs(p.min[1] - (a[1] + 50)) < 60)
              ? [Math.min(...gap.map((p) => p.min[0])), Math.max(...gap.map((p) => p.max[0]))] : undefined
            if (!stair) return <Rail key={i} line={[a, b]} f={deck} />
            const [l, r] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])]
            return (
              <group key={i}>
                {stair[0] - l > 200 && <Rail line={[[l, a[1]], [stair[0], a[1]]]} f={deck} />}
                {r - stair[1] > 200 && <Rail line={[[stair[1], a[1]], [r, a[1]]]} f={deck} />}
              </group>
            )
          })}
        </>
      )}
    </>
  )
}

/** Landings, outdoor steps and canopies of a proposal. */
function Platforms({ h }: { h: House }) {
  const g = h.exterior.ground
  return (
    <>
      {(h.exterior.platforms ?? []).map((p) => (
        <Box
          key={`${p.min}${p.top}`} min={[p.min[0], p.thick ? p.top - p.thick : g - 100, p.min[1]]} max={[p.max[0], p.top, p.max[1]]}
          color={p.kind === 'canopy' ? '#6a4038' : p.kind === 'deck' ? '#8f7466' : p.thick ? '#6f5d54' : '#aeb1b3'}
        />
      ))}
    </>
  )
}

/** Railing round the flat roof of a one-storey extension, with a deck on it. */
function RoofTerrace({ h }: { h: House }) {
  const x = h.extension
  if (!x || x.storeys.includes('2')) return null
  const f = h.exterior.upperFloor
  const t = h.outerWall
  const [x0, x1, y0, y1] = [x.from + t, x.to + t - 40, -t + 40, h.inner.y + t - 40]
  if (x.roof === 'sedum') return <Box min={[x0, f - 4, y0]} max={[x1, f + 120, y1]} color="#76875f" />
  return (
    <>
      <Box min={[x0, f - 4, y0]} max={[x1, f + 40, y1]} color="#8f7466" />
      <Rail line={[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]} f={f + 40} />
    </>
  )
}

/** Outdoor stair down to the basement: an open pit with steps, edged by a railing. */
function CellarPit({ h }: { h: House }) {
  const b = h.basementStair
  if (!b?.outside) return null
  const g = h.exterior.ground
  const xs = b.outline.map((p) => p[0])
  const ys = b.outline.map((p) => p[1])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  // The ground covers anything below it, so the pit is drawn as a dark opening with the treads as light bands.
  const run = (x1 - x0 - 1000) / b.steps
  return (
    <>
      <Box min={[x0, g + 2, y0]} max={[x1, g + 6, y1]} color="#30383a" />
      {Array.from({ length: b.steps }, (_, i) => (
        <Box key={i} min={[x0 + i * run + 20, g + 6, y0 + 80]} max={[x0 + (i + 1) * run - 20, g + 9, y1 - 80]} color={i % 2 ? '#7e8486' : '#9a9fa1'} />
      ))}
      <Rail line={[[x1, y1], [x0, y1], [x0, y0]]} f={g} />
    </>
  )
}

function Roof({ h }: { h: House }) {
  const e = h.exterior
  const [X, Y, t] = [storeyLength(h, '2'), h.inner.y, h.outerWall]
  const parts = useMemo(() => {
    const r = roofLines(h)
    const eastEave = -t - e.eaves
    const westEave = Y + t + e.eaves
    const front = Y + t
    const [dx0, dx1] = e.dormer?.x ?? [0, 0]
    const ends: Pt = [-t - e.gables, X + t + e.gables]
    const band = (y: number, z: (y: number) => number, thick = ROOF_THICKNESS): Pt[] => [
      [y, z(y)], [r.mid, r.ridge], [r.mid, r.ridge - thick], [y, z(y) - thick],
    ]
    const dormerEave = front + 330
    const slopes: { y: number; z: (y: number) => number; x: Pt }[] = [
      { y: eastEave, z: r.main, x: ends },
      ...(e.dormer
        ? [
          { y: westEave, z: r.main, x: [ends[0], dx0] as Pt },
          { y: westEave, z: r.main, x: [dx1, ends[1]] as Pt },
          { y: dormerEave, z: r.dormer, x: [dx0 - 220, dx1 + 220] as Pt },
        ]
        : [{ y: westEave, z: r.main, x: ends }]),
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
      windows: (e.roofWindows ?? []).map(({ x, y: [y0, y1] }) => ({
        frame: alongHouse([[y0, r.main(y0)], [y1, r.main(y1)], [y1, r.main(y1) + 90], [y0, r.main(y0) + 90]], ...x),
        glass: slopePlane(x[0] + 70, x[1] - 70, [y1 - 60, r.main(y1 - 60) + 100], [y0 + 60, r.main(y0 + 60) + 100]),
      })),
      cheeks: e.dormer ? [alongHouse(cheek, dx0, dx0 + 100), alongHouse(cheek, dx1 - 100, dx1)] : [],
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
      {parts.windows.map((w, i) => (
        <group key={i}>
          <Solid geometry={w.frame} color="#3a3d3f" />
          <mesh geometry={w.glass}><meshStandardMaterial color="#8fb3c4" roughness={0.15} metalness={0.2} side={THREE.DoubleSide} /></mesh>
        </group>
      ))}
      {[...parts.cheeks, ...parts.gables].map((g, i) => <Solid key={i} geometry={g} color="#ffffff" map={boards} />)}
      {e.dormer && <Box min={[e.dormer.x[0], f, Y]} max={[e.dormer.x[1], e.dormer.eave - 140, Y + t]} color="#f1efe8" />}
      {c && <Box min={[c.min[0], f, c.min[1]]} max={[c.max[0], c.top - 120, c.max[1]]} color="#3b3b3b" />}
      {c && <Box min={[c.min[0] - 70, c.top - 120, c.min[1] - 70]} max={[c.max[0] + 70, c.top, c.max[1] + 70]} color="#2f2f2f" />}
    </group>
  )
}

/** Today's porch (bislag). */
function PorchModel({ h, p }: { h: House; p: NonNullable<House['exterior']['porch']> }) {
  const { exterior: e, outerWall: t } = h
  const g = e.ground
  const porch = useMemo(() => {
    const [x0, x1] = p.x
    const [y0, y1] = [-t - p.depth, -t]
    const mid = (x0 + x1) / 2
    const { eave, ridge, floor } = p
    const over = 280
    const fall = (ridge - eave) / (mid - x0)
    const [o0, o1] = p.opening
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
      base: slab([[x0, y0], [o0, y0], [o0, y0 + p.steps.depth], [o1, y0 + p.steps.depth], [o1, y0], [x1, y0], [x1, y1], [x0, y1]], e.ground - 100, floor),
      facade: acrossHouse(facade, y0, y0 + 120, windows.map(hole)),
      roof: [side(-1), side(1)].map((s) => acrossHouse(s, y0 - 350, y1)),
      lid: acrossHouse([[x0, eave], [x1, eave], [mid, ridge]], y1 - 60, y1),
    }
  }, [e, p, t])
  const WHITE = '#f1efe8'
  return (
    <group>
      <Solid geometry={porch.base} color="#b5b2aa" />
      {[1, 2].map((n) => {
        const { depth, run, rise } = p.steps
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
    </group>
  )
}

/** Plinth, porch and terrace. All dimensions are estimates. */
function Outside({ h }: { h: House }) {
  const { exterior: e, inner, outerWall: t } = h
  const g = e.ground
  const front = inner.y + t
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
    // The south gable's basement windows end up inside an extension.
    ...(h.extension ? [] : [
      { min: [inner.x + t - 40, g + 170, 1500] as Vec, max: [inner.x + t + 12, g + 430, 2200] as Vec },
      { min: [inner.x + t - 40, g + 170, 5100] as Vec, max: [inner.x + t + 12, g + 430, 5800] as Vec },
    ]),
    { min: [1900, g + 170, front - 40], max: [2450, g + 430, front + 12] },
    { min: [6900, g + 170, front - 40], max: [7600, g + 430, front + 12] },
  ]
  return (
    <group>
      <Box min={[-t + 30, g - 200, -t + 30]} max={[inner.x + t - 30, e.claddingBottom, front - 30]} color={CONCRETE} />
      <Box min={[-t + 2, e.claddingBottom, -t + 2]} max={[inner.x + t - 2, -4, front - 2]} color={WHITE} />
      {cellar.map((c, i) => <Box key={i} min={c.min} max={c.max} color="#3a4244" />)}
      <CellarPit h={h} />

      {e.porch && <PorchModel h={h} p={e.porch} />}
      <Platforms h={h} />

      <Solid geometry={terrace.body} color={DARK} />
      <mesh geometry={terrace.top} receiveShadow>
        <meshStandardMaterial color="#ffffff" map={decking} roughness={0.8} />
      </mesh>
      <Solid geometry={terrace.frame} color={DARK} />
      {[tx0 + 250, (tx0 + tx1) / 2, tx1 - 250].flatMap((x) => [front + 1900, far - 350].filter((y) => x > cx || y < cy).map((y) => (
        <Box key={`${x}${y}`} min={[x - 70, g - 100, y - 70]} max={[x + 70, deck - 230, y + 70]} color={CONCRETE} />
      )))}
      {/* Privacy screen to the south, railing to the west and at the corner by the stairs. */}
      {e.terrace.screen !== false && <Box min={[tx1 - 60, deck + 60, front]} max={[tx1, deck + 1750, front + 3500]} color={WHITE} />}
      {e.terrace.screen !== false && <Box min={[tx1 - 60, deck + 60, front + 3500]} max={[tx1, deck + 1000, far]} color={WHITE} />}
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
const SHRUB = '#6a4a40'

/** Trees and shrubs, bare as in the winter video. Built once; the tree crown can be hidden so it does not cover the rooms. */
function PlantModel({ p, h, crown }: { p: Plant; h: House; crown: boolean }) {
  const s = useMemo(() => plantShape(p, (x, y) => groundAt(h, x, y)), [p, h])
  const color = p.kind === 'tree' ? BARK : p.kind === 'bush' ? SHRUB : TWIGS
  return (
    <group>
      {s.solid && (
        <mesh geometry={s.solid} castShadow receiveShadow>
          <meshStandardMaterial color={color} roughness={1} />
        </mesh>
      )}
      {s.crown && crown && (
        <mesh geometry={s.crown} castShadow>
          <meshStandardMaterial color={BARK} roughness={1} />
        </mesh>
      )}
      {s.lines && (crown || !s.linesInCrown) && (
        <lineSegments geometry={s.lines}>
          <lineBasicMaterial color={p.kind === 'tree' ? BARK : color} transparent opacity={p.kind === 'tree' ? 0.55 : 0.8} />
        </lineSegments>
      )}
    </group>
  )
}

const GRASS = '#a7af8c'
/** Size of the ground, centred on the house (m). */
const FIELD = 120

/** Grass, gravel and the pond, painted once onto the middle of the ground. */
function groundTexture(h: House) {
  const px = 4096
  const c = document.createElement('canvas')
  c.width = c.height = px
  const ctx = c.getContext('2d')!
  const [cx, cy] = [h.inner.x / 2, h.inner.y / 2]
  const k = px / (FIELD * 1000)
  // Plan mm to canvas pixels: plan x runs down the canvas' u axis (world x), plan y along v (world z).
  const at = (x: number, y: number): [number, number] => [(x - cx) * k + px / 2, (y - cy) * k + px / 2]
  const r = random(11)
  ctx.fillStyle = GRASS
  ctx.fillRect(0, 0, px, px)
  for (let i = 0; i < 60000; i++) {
    ctx.fillStyle = r() < 0.5 ? 'rgba(130,142,105,0.16)' : 'rgba(180,186,150,0.12)'
    ctx.fillRect(r() * px, r() * px, 2 + r() * 3, 2 + r() * 3)
  }
  for (const s of h.site.surfaces) {
    if (s.kind === 'gravel') {
      ctx.save()
      ctx.beginPath()
      s.outline.forEach(([x, y], i) => (i ? ctx.lineTo(...at(x, y)) : ctx.moveTo(...at(x, y))))
      ctx.closePath()
      ctx.clip()
      ctx.fillStyle = '#a49c8b'
      ctx.fillRect(0, 0, px, px)
      for (let i = 0; i < 30000; i++) {
        const v = 120 + r() * 70
        ctx.fillStyle = `rgba(${v},${v - 8},${v - 22},0.5)`
        ctx.fillRect(r() * px, r() * px, 1, 1)
      }
      // Grass left between and beside the wheel tracks.
      ctx.fillStyle = 'rgba(150,160,115,0.55)'
      for (let i = 0; i < 900; i++) ctx.fillRect(r() * px, r() * px, 2 + r() * 4, 2 + r() * 4)
      ctx.restore()
    } else {
      const [x, y] = at(s.at[0], s.at[1])
      ctx.fillStyle = '#7d847c'
      ctx.beginPath()
      ctx.arc(x, y, (s.radius + s.ring) * k, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#8d958e'
      ctx.beginPath()
      ctx.arc(x, y, s.radius * k, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Early-afternoon sun from the south-south-west (bearing 215°, 35° up), so the garden side is lit as it is. */
function sunAt(h: House): Vec {
  const [dx, dy] = planDir(h, 215)
  const [r, up] = [27, 35 * (Math.PI / 180)]
  return [dx * Math.cos(up) * r, Math.sin(up) * r, dy * Math.cos(up) * r]
}

/** Sloping ground: a grid of about 0.8 m shaped by `groundAt`, with the surfaces painted on. */
function Ground({ h }: { h: House }) {
  const { geometry, stones } = useMemo(() => {
    const [cx, cy] = [h.inner.x / 2, h.inner.y / 2]
    const shape = (size: number, seg: number, lift: number) => {
      const g = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2)
      const pos = g.getAttribute('position')
      for (let i = 0; i < pos.count; i++) {
        const [x, y] = [pos.getX(i) + cx * M, pos.getZ(i) + cy * M]
        pos.setXYZ(i, x, (groundAt(h, x / M, y / M) + lift) * M, y)
      }
      g.computeVertexNormals()
      return g
    }
    // A stone ring around each pond.
    const r = random(5)
    const stones: { p: Vec; s: Vec; c: string }[] = []
    for (const s of h.site.surfaces) {
      if (s.kind !== 'pond') continue
      const n = Math.round((2 * Math.PI * (s.radius + s.ring / 2)) / 330)
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + r() * 0.1
        const d = s.radius + s.ring * (0.3 + r() * 0.4)
        const [x, y] = [s.at[0] + Math.cos(a) * d, s.at[1] + Math.sin(a) * d]
        const size = 260 + r() * 160
        const v = Math.round(130 + r() * 50)
        stones.push({ p: [x, groundAt(h, x, y) + size * 0.25, y], s: [size, size * 0.6, size * (0.8 + r() * 0.4)], c: `rgb(${v},${v - 6},${v - 14})` })
      }
    }
    return { geometry: shape(FIELD, 150, 0), stones }
  }, [h])
  const tex = useMemo(() => groundTexture(h), [h])
  return (
    <group>
      <mesh geometry={geometry} receiveShadow>
        <meshStandardMaterial map={tex} roughness={1} />
      </mesh>
      {stones.map((s, i) => (
        <mesh key={i} position={s.p.map((n) => n * M) as Vec} scale={s.s.map((n) => (n * M) / 2) as Vec} castShadow receiveShadow>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color={s.c} roughness={0.9} flatShading />
        </mesh>
      ))}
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

/** Where the user last left the camera. Kept while the page is open, so changing proposal, floor or view never moves it. */
let kept: { position: THREE.Vector3; target: THREE.Vector3 } | undefined

/** The start view: from above the corner between the entrance and the bath gable, looking down into the rooms. */
function startView(h: House, portrait: boolean) {
  const { x0, x1, y0, y1 } = extent(h)
  const target = new THREE.Vector3(((x0 + x1) / 2) * M, 0.5, ((y0 + y1) / 2) * M)
  // Bigger houses need a little more distance to fit, narrow screens too.
  const span = Math.max(0, x1 - x0 - 9570, y1 - y0 - 7190) * M
  const radius = (portrait ? 27 : 23) + span * (portrait ? 0.9 : 0.75)
  const position = new THREE.Vector3().setFromSpherical(new THREE.Spherical(radius, 0.74, Math.PI - 0.72)).add(target)
  return { position, target }
}

function Rig({ h, flying }: { h: House; flying: boolean }) {
  const { camera, size, invalidate } = useThree()
  const [view] = useState(() => kept ?? startView(h, size.width < size.height))
  const touched = useRef(false)
  useEffect(() => {
    camera.position.copy(view.position)
    invalidate()
  }, [camera, view, invalidate])
  return (
    <OrbitControls
      makeDefault enableDamping target={view.target}
      minDistance={4} maxDistance={50} maxPolarAngle={Math.PI * 0.495}
      onStart={() => { touched.current = true }}
      onChange={(e) => {
        const c = e?.target as Controls | undefined
        if (c && touched.current && !flying) kept = { position: camera.position.clone(), target: c.target.clone() }
      }}
    />
  )
}

/** The room behind the point that was hit: works on floors, inner walls and the facade. */
function roomAt(e: ThreeEvent<MouseEvent>, h: House, shapes: RoomShape[], storey: StoreyId | 'all'): RoomShape | undefined {
  const up = h.exterior.upperFloor
  if (e.point.y / M < h.exterior.claddingBottom) return undefined
  const room = (p: THREE.Vector3): RoomShape | undefined => {
    const height = p.y / M
    if (height > up + h.storeyHeight['2']) return undefined
    const level: StoreyId = storey === '1' ? '1' : storey === '2' && height > up - 700 ? '2' : height > up - 150 ? '2' : '1'
    return shapes.find((s) => s.room.storey === level && contains(s.outline, [p.x / M, p.z / M]))
  }
  for (const step of [0.02, 0.45]) {
    const hit = room(e.point.clone().addScaledVector(e.ray.direction, step))
    if (hit) return hit
  }
  // An outer wall seen from the side: go straight in through it.
  const normal = e.face?.normal.clone().transformDirection(e.object.matrixWorld)
  if (!normal || Math.abs(normal.y) > 0.3) return undefined
  // Wall models can be mirrored, so the normal may point either way: in is away from the camera.
  return room(e.point.clone().addScaledVector(normal, 0.35 * Math.sign(normal.dot(e.ray.direction))))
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
  const upperSlab = useMemo(() => {
    const built = clip.union([outer], ...(h.wings ?? []).filter(twoStorey).map((w): [Pt[]] => [rect(w.min, w.max)]))
    return clip.difference(built, [hatch]).map((p) => slab(p[0].slice(0, -1) as Pt[], up - 240, up - 4, p.slice(1).map((r) => r.slice(0, -1) as Pt[])))
  }, [h])
  // Upstairs floors stop at the stair opening, whichever rooms it crosses.
  const floors = useMemo(
    () => shapes.flatMap((s) => {
      const z = level(s.room.storey) + 4
      if (s.room.storey === '1') return [{ s, key: s.room.id, geometry: floorPlane(s.outline, z, s.holes) }]
      return clip.difference([s.outline, ...s.holes], [inset(hatch)]).map((poly, i) => ({
        s, key: `${s.room.id}-${i}`, geometry: floorPlane(poly[0] as Pt[], z, poly.slice(1) as Pt[][]),
      }))
    }),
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
        position={sunAt(h)} intensity={2.1} color="#fff3df" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03}
        shadow-camera-left={-15} shadow-camera-right={15} shadow-camera-top={15} shadow-camera-bottom={-15} shadow-camera-far={60}
      />
      <Rig h={h} flying={!!flying} />
      <StillShadows shown={`${storey} ${interior}`} />
      <FlyTo target={flying} onDone={() => { if (flying) { setFlying(undefined); props.onPick(flying) } }} />

      <Ground h={h} />

      {h.garden.map((p) => <PlantModel key={p.id} p={p} h={h} crown={storey === 'all'} />)}

      <group
        onClick={pick}
        onPointerMove={(ev) => { ev.stopPropagation(); if (!flying) props.onHover(roomAt(ev, h, shapes, storey)?.room.id) }}
        onPointerLeave={() => props.onHover()}
      >
        {h.walls.filter((w) => visible(w.storey)).map((w) => (
          <WallModel key={w.id} h={h} w={w} floor={level(w.storey)} base={w.storey === '1' ? e.claddingBottom : -240} />
        ))}
        {floors.filter(({ s }) => visible(s.room.storey)).map(({ s, key, geometry }) => (
          <mesh key={key} geometry={geometry} receiveShadow>
            <meshStandardMaterial color={hovered === s.room.id ? '#c8705f' : FLOOR[s.room.floor]} roughness={0.8} />
          </mesh>
        ))}
        {h.solids.filter((s) => visible(s.storey)).map((s) => (
          <Box key={s.id} min={[s.min[0], level(s.storey), s.min[1]]} max={[s.max[0], level(s.storey) + (s.height ?? h.storeyHeight[s.storey] - 2), s.max[1]]} color="#dedad0" />
        ))}
        {h.services.filter((s) => visible(s.storey) && !mustMove(h, s)).map((s) => (
          <Box key={s.id} min={[s.min[0], level(s.storey) + s.base, s.min[1]]} max={[s.max[0], level(s.storey) + s.top, s.max[1]]} color="#e0b22e" />
        ))}
        <StairsModel h={h} />
        {visible('2') && <>{upperSlab.map((g, i) => <Solid key={i} geometry={g} color="#f1efe8" />)}<HatchRail h={h} /><RoofTerrace h={h} /></>}
        {interior && h.items.filter((i) => visible(i.storey)).map((i) => <ItemModel key={i.id} i={i} floor={level(i.storey)} />)}
        <Outside h={h} />
        {(h.wings ?? []).map((w) => <WingModel key={w.id} h={h} w={w} roof={twoStorey(w) ? storey === 'all' : visible('2')} />)}
        {storey === 'all' && <Roof h={h} />}
      </group>

      {storey !== 'all' && !flying && shapes.filter((s) => s.room.storey === storey).map((s) => (
        <Html key={s.room.id} center position={[s.room.seed[0] * M, level(storey) * M + 0.1, s.room.seed[1] * M]} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <span className={hovered === s.room.id ? 'tag on' : 'tag'}>{s.room.name}</span>
        </Html>
      ))}
      {storey === 'all' && hoveredRoom && !flying && (
        <Html center position={[h.inner.x / 2 * M, (roofLines(h).ridge + 1400) * M, h.inner.y / 2 * M]} style={{ pointerEvents: 'none' }}>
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
