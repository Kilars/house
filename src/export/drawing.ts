import clip, { type Polygon } from 'polygon-clipping'
import { m, m2 } from '../format'
import { headroomRun, solidArea, type RoomShape } from '../geometry/rooms'
import { mustMove, serviceCentre } from '../geometry/services'
import { pipeBox, waterPoints } from '../geometry/water'
import { treads } from '../geometry/stairs'
import { storeyLength, wallPoint, wallQuad } from '../geometry/walls'
import { wingHas } from '../geometry/wingroof'
import type { House, Opening, Pt, StoreyId, Wall } from '../house/types'

// A plan as plain lines, arcs and text in plan mm (x right = south, y down = west), so the DXF
// and the PDF are drawn from one source. Estimated things go on their own layers.

export type Layer =
  | 'VEGG' | 'DOR' | 'DOR_ANSLATT' | 'VINDU' | 'VINDU_ANSLATT' | 'TRAPP'
  | 'SKRATAK' | 'MAL' | 'TEKST' | 'UTVENDIG_ANSLATT' | 'BJELKE' | 'TILBYGG' | 'KJELLERTRAPP' | 'EL_ANSLATT' | 'VANN_ANSLATT'

export type Prim =
  | { kind: 'poly'; layer: Layer; pts: Pt[]; closed: boolean; dashed?: boolean }
  | { kind: 'arc'; layer: Layer; c: Pt; r: number; from: number; to: number }
  | { kind: 'text'; layer: Layer; at: Pt; size: number; text: string; bold?: boolean; rotate?: number; left?: boolean }

export interface StoreyDrawing {
  storey: StoreyId
  title: string
  prims: Prim[]
  /** Extent of everything drawn, plan mm. */
  min: Pt
  max: Pt
}

export const LAYER_NAMES: Record<Layer, string> = {
  VEGG: 'Vegger (veggtykkelse anslått)',
  DOR: 'Dører, målt',
  DOR_ANSLATT: 'Dører, plassering anslått',
  VINDU: 'Vinduer, målt',
  VINDU_ANSLATT: 'Vinduer, plassering anslått',
  TRAPP: 'Trapp',
  SKRATAK: 'Skråtak: der det starter, og der det er 1,9 m høyt',
  MAL: 'Mål i mm',
  TEKST: 'Romnavn og areal',
  UTVENDIG_ANSLATT: 'Bislag og terrasse, anslått',
  BJELKE: 'Ny åpning i eller uttatt bærende vegg, krever bjelke',
  TILBYGG: 'Tilbygg (forslag)',
  KJELLERTRAPP: 'Ny kjellertrapp (stiplet: under hovedtrappa)',
  EL_ANSLATT: 'Sikringsskap og strøminntak: vegg fra notatene, nøyaktig plass anslått',
  VANN_ANSLATT: 'Vann og avløp: utstyr plassert fra video. Rørkasse målt, innhold antatt. Rørføring, vanninntak og stoppekran er ikke registrert',
}

/** Where a room's label sits when the middle of its bounds is taken by stairs, a corner or a tub. */
export const LABEL_AT: Record<string, Pt> = { 'gang-1': [4950, 1650], toalett: [5700, 560], 'gang-2': [4850, 2150], loftstue: [6400, 4600] }

function door(w: Wall, o: Opening, layer: Layer): Prim[] {
  const swing = o.swing ?? 1
  const face = (swing * w.thickness) / 2
  const hingeAt = o.hinge === 'end' ? o.at + o.width : o.at
  const latchAt = o.hinge === 'end' ? o.at : o.at + o.width
  const hinge = wallPoint(w, hingeAt, face)
  const open = wallPoint(w, hingeAt, face + swing * o.width)
  const latch = wallPoint(w, latchAt, face)
  const angle = (p: Pt) => Math.atan2(p[1] - hinge[1], p[0] - hinge[0])
  let [a0, a1] = [angle(open), angle(latch)]
  // The quarter circle goes the short way from the open leaf to the latch.
  if (((a1 - a0 + 4 * Math.PI) % (2 * Math.PI)) > Math.PI) [a0, a1] = [a1, a0]
  return [
    { kind: 'poly', layer, pts: wallQuad(w, o.at, o.at + o.width), closed: true },
    ...(o.leaf === false ? [] : [
      { kind: 'poly', layer, pts: [hinge, open], closed: false } as Prim,
      { kind: 'arc', layer, c: hinge, r: o.width, from: a0, to: a1 } as Prim,
    ]),
  ]
}

function window_(w: Wall, o: Opening, layer: Layer): Prim[] {
  const end = o.at + o.width
  const panes = o.width > 1200 ? 3 : 1
  return [
    { kind: 'poly', layer, pts: wallQuad(w, o.at, end), closed: true },
    { kind: 'poly', layer, pts: [wallPoint(w, o.at), wallPoint(w, end)], closed: false },
    ...Array.from({ length: panes - 1 }, (_, i) => o.at + (o.width * (i + 1)) / panes).map((s): Prim => (
      { kind: 'poly', layer, pts: [wallPoint(w, s, -w.thickness / 2), wallPoint(w, s, w.thickness / 2)], closed: false })),
  ]
}

function dimension(a: Pt, b: Pt, label: string, size: number): Prim[] {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1])
  const [ux, uy] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]
  const t = size * 0.3
  const tick = (p: Pt): Prim => ({ kind: 'poly', layer: 'MAL', closed: false, pts: [[p[0] - (ux + uy) * t, p[1] - (uy - ux) * t], [p[0] + (ux + uy) * t, p[1] + (uy - ux) * t]] })
  const rotate = Math.abs(uy) > Math.abs(ux) ? -90 : 0
  const mid: Pt = [(a[0] + b[0]) / 2 + (rotate ? -size * 0.8 : 0), (a[1] + b[1]) / 2 - (rotate ? 0 : size * 0.8)]
  return [
    { kind: 'poly', layer: 'MAL', pts: [a, b], closed: false },
    tick(a), tick(b),
    { kind: 'text', layer: 'MAL', at: mid, size, text: label, rotate },
  ]
}

export function storeyDrawing(h: House, storey: StoreyId, shapes: RoomShape[]): StoreyDrawing {
  const prims: Prim[] = []
  const walls = h.walls.filter((w) => w.storey === storey)
  const openings = walls.flatMap((w) => w.openings.map((o): Polygon => [wallQuad(w, o.at, o.at + o.width)]))

  // Walls with the openings cut out, so the doors and windows are gaps in them.
  const solid = openings.length ? clip.difference(solidArea(h, storey), ...openings) : solidArea(h, storey)
  for (const poly of solid) for (const ring of poly) prims.push({ kind: 'poly', layer: 'VEGG', pts: (ring as Pt[]).slice(0, -1), closed: true })

  for (const w of walls) {
    for (const o of w.openings) {
      const guess = o.placeSource === 'estimated'
      const layer: Layer = o.type === 'door' ? (guess ? 'DOR_ANSLATT' : 'DOR') : (guess ? 'VINDU_ANSLATT' : 'VINDU')
      prims.push(...(o.type === 'door' ? door(w, o, layer) : window_(w, o, layer)))
      if (o.beam) prims.push({ kind: 'text', layer: 'BJELKE', at: wallPoint(w, o.at + o.width / 2, w.thickness / 2 + 170), size: 120, text: 'bjelke' })
      if (guess) prims.push({ kind: 'text', layer, at: wallPoint(w, o.at + o.width / 2, -w.thickness / 2 - 260), size: 260, text: '*', bold: true })
    }
  }

  for (const b of (h.beams ?? []).filter((b) => b.storey === storey)) {
    prims.push({ kind: 'poly', layer: 'BJELKE', pts: [b.a, b.b], closed: false, dashed: true })
    prims.push({ kind: 'text', layer: 'BJELKE', at: [(b.a[0] + b.b[0]) / 2, (b.a[1] + b.b[1]) / 2], size: 120, text: 'bjelke' })
  }

  const steps = treads(h.stairs)
  if (storey === '2') {
    prims.push({ kind: 'poly', layer: 'TRAPP', pts: h.stairs.hatch, closed: true, dashed: true })
    for (const t of steps.slice(4)) prims.push({ kind: 'poly', layer: 'TRAPP', pts: t.outline, closed: true })
  } else {
    steps.forEach((t, i) => {
      prims.push({ kind: 'poly', layer: 'TRAPP', pts: t.outline, closed: true })
      const [x, y] = t.outline.reduce(([a, b], p) => [a + p[0] / t.outline.length, b + p[1] / t.outline.length], [0, 0])
      prims.push({ kind: 'text', layer: 'TRAPP', at: [x, y], size: 100, text: `${i + 1}` })
    })
  }

  for (const s of shapes) {
    const { min, max } = s.bounds
    for (const slope of s.room.slopes) {
      const [x0, x1] = slope.x ?? [min[0], max[0]]
      const y = (run: number) => (slope.side === 'east' ? min[1] + run : max[1] - run)
      const low = headroomRun(s.room, slope)
      prims.push({ kind: 'poly', layer: 'SKRATAK', pts: [[x0, y(slope.run)], [x1, y(slope.run)]], closed: false, dashed: true })
      prims.push({ kind: 'poly', layer: 'SKRATAK', pts: [[x0, y(low)], [x1, y(low)]], closed: false, dashed: true })
      if (s.area > 6) prims.push({ kind: 'text', layer: 'SKRATAK', at: [(x0 + x1) / 2, y(low / 2)], size: 90, text: 'under 1,9 m' })
    }
    const [x, y] = s.room.label ?? LABEL_AT[s.room.id] ?? [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2]
    const size = s.bounds.width < 2500 ? 140 : 190
    prims.push(
      { kind: 'text', layer: 'TEKST', at: [x, y - size * 0.9], size, text: s.room.name, bold: true },
      { kind: 'text', layer: 'TEKST', at: [x, y + size * 0.2], size: size * 0.7, text: m2(s.area) },
      { kind: 'text', layer: 'TEKST', at: [x, y + size * 1.1], size: size * 0.7, text: `${m(s.bounds.width).replace(' m', '')} × ${m(s.bounds.depth)}` },
    )
  }

  prims.push(
    ...dimension([0, -1000], [storeyLength(h, storey), -1000], `${storeyLength(h, storey)} innvendig`, 170),
    ...dimension([-800, h.inner.y], [-800, 0], `${h.inner.y} innvendig`, 170),
  )

  const ext = h.extension
  if (ext) {
    const t = h.outerWall
    const built = ext.storeys.includes(storey)
    const [x0, x1, y0, y1] = [ext.from + t, ext.to + t, -t, h.inner.y + t]
    prims.push(
      { kind: 'poly', layer: 'TILBYGG', pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], closed: true },
      { kind: 'text', layer: 'TILBYGG', at: [(x0 + x1) / 2, built ? y0 - 300 : (y0 + y1) / 2], size: 200, text: built ? 'TILBYGG' : ext.roof === 'sedum' ? 'SEDUMTAK' : 'TAKTERRASSE', bold: true },
    )
  }
  for (const w of h.wings ?? []) {
    const [x0, y0] = w.min
    const [x1, y1] = w.max
    const built = wingHas(w, storey)
    const roof = w.roof.kind === 'flat' && w.roof.deck ? 'TAKTERRASSE' : 'TAK'
    prims.push({ kind: 'poly', layer: 'TILBYGG', pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], closed: true, dashed: !built })
    if (!built) prims.push({ kind: 'text', layer: 'TILBYGG', at: [(x0 + x1) / 2, (y0 + y1) / 2], size: 200, text: roof, bold: true })
  }
  const cellar = h.basementStair
  if (cellar && storey === '1') {
    const xs = cellar.outline.map((p) => p[0])
    const ys = cellar.outline.map((p) => p[1])
    prims.push({ kind: 'poly', layer: 'KJELLERTRAPP', pts: cellar.outline, closed: true, dashed: !cellar.outside })
    const at: Pt = cellar.outside
      ? [(Math.min(...xs) + Math.max(...xs)) / 2, Math.max(...ys) + 350]
      : [(Math.min(...xs) + Math.max(...xs)) / 2, Math.max(...ys) + 400]
    prims.push({ kind: 'text', layer: 'KJELLERTRAPP', at, size: 140, text: cellar.label })
  }

  if (storey === '1') {
    const { porch, terrace } = h.exterior
    const [t, front] = [h.outerWall, h.inner.y + h.outerWall]
    const out = 'UTVENDIG_ANSLATT' as const
    if (porch) {
      prims.push(
        { kind: 'poly', layer: out, pts: [[porch.x[0], -t], [porch.x[0], -700]], closed: false, dashed: true },
        { kind: 'poly', layer: out, pts: [[porch.x[1], -t], [porch.x[1], -700]], closed: false, dashed: true },
        { kind: 'text', layer: out, at: [(porch.x[0] + porch.x[1]) / 2, -450], size: 150, text: 'Bislag*' },
      )
    }
    prims.push(
      { kind: 'poly', layer: out, pts: [[terrace.x[0], front], [terrace.x[0], front + 850]], closed: false, dashed: true },
      { kind: 'poly', layer: out, pts: [[terrace.x[1], front], [terrace.x[1], front + 850]], closed: false, dashed: true },
      { kind: 'text', layer: out, at: [(terrace.x[0] + terrace.x[1]) / 2, front + 500], size: 150, text: 'Terrasse*' },
      ...(h.exterior.platforms ?? []).filter((p) => p.kind !== 'canopy').map((p): Prim => (
        { kind: 'poly', layer: 'TILBYGG', pts: [p.min, [p.max[0], p.min[1]], p.max, [p.min[0], p.max[1]]], closed: true, dashed: true })),
    )
  }

  if (storey === '2') {
    for (const { x, y } of h.exterior.roofWindows ?? []) {
      prims.push(
        { kind: 'poly', layer: 'TILBYGG', pts: [[x[0], y[0]], [x[1], y[0]], [x[1], y[1]], [x[0], y[1]]], closed: true, dashed: true },
        { kind: 'text', layer: 'TILBYGG', at: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2], size: 110, text: 'Takvindu' },
      )
    }
  }

  for (const s of h.services.filter((x) => x.storey === storey)) {
    const [x, y] = serviceCentre(s)
    const move = mustMove(h, s)
    const text = `${s.name}*${move ? ' (må flyttes)' : ''}`
    // The text goes on the room's side of the cabinet, along it.
    const side = s.max[0] - s.min[0] < s.max[1] - s.min[1]
    prims.push(
      { kind: 'poly', layer: 'EL_ANSLATT', pts: [s.min, [s.max[0], s.min[1]], s.max, [s.min[0], s.max[1]]], closed: true, dashed: !!move },
      { kind: 'poly', layer: 'EL_ANSLATT', pts: [s.min, s.max], closed: false },
      { kind: 'text', layer: 'EL_ANSLATT', at: side ? [s.min[0] - 60 - text.length * 32, y] : [x, s.min[1] - 90], size: 100, text },
    )
  }

  for (const { name, at: [x, y] } of waterPoints(h, storey)) {
    prims.push(
      { kind: 'arc', layer: 'VANN_ANSLATT', c: [x, y], r: 60, from: 0, to: Math.PI },
      { kind: 'arc', layer: 'VANN_ANSLATT', c: [x, y], r: 60, from: Math.PI, to: 2 * Math.PI },
      { kind: 'text', layer: 'VANN_ANSLATT', at: [x, y < 300 ? y - 120 : y + 150], size: 100, text: `${name}*` },
    )
  }
  const box = pipeBox(h, storey)
  if (box) prims.push({ kind: 'text', layer: 'VANN_ANSLATT', at: [(box.min[0] + box.max[0]) / 2 - 60, box.max[1] + 100], size: 100, text: 'Rørkasse*' })

  const t = h.outerWall
  return {
    storey,
    title: `${storey}. etasje`,
    prims,
    min: [Math.min(-1100, ...(h.wings ?? []).map((w) => w.min[0] - 300)), Math.min(-1300, ...(h.wings ?? []).map((w) => w.min[1] - 300))],
    max: [Math.max(h.inner.x + t + 300, ...(h.wings ?? []).map((w) => w.max[0] + 300)), Math.max(h.inner.y + t + 1000, ...(h.wings ?? []).map((w) => w.max[1] + 300))],
  }
}
