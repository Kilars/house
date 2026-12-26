import { compassLong, facing } from '../geometry/orientation'
import type { House, Pt } from '../house/types'
import { LAYER_NAMES, type Layer, type Prim, type StoreyDrawing } from './drawing'
import type { ExportInfo } from './index'

// AutoCAD R12 ASCII DXF: the oldest version, which every drawing program opens.
// Units are mm, 1:1. Plan y points down, DXF y points up, so y is flipped.

const COLOR: Record<Layer, number> = {
  VEGG: 7, DOR: 4, DOR_ANSLATT: 1, VINDU: 5, VINDU_ANSLATT: 1, TRAPP: 8,
  SKRATAK: 3, MAL: 30, TEKST: 7, UTVENDIG_ANSLATT: 1, BJELKE: 30, TILBYGG: 3, KJELLERTRAPP: 8, EL_ANSLATT: 1, VANN_ANSLATT: 5,
}

const n = (v: number) => (Math.round(v * 1000) / 1000).toString()

function pairs(...kv: (string | number)[]): string {
  let out = ''
  for (let i = 0; i < kv.length; i += 2) out += `${kv[i]}\n${typeof kv[i + 1] === 'number' ? n(kv[i + 1] as number) : kv[i + 1]}\n`
  return out
}

function entity(p: Prim, [dx, dy]: Pt): string {
  const X = (q: Pt) => q[0] + dx
  const Y = (q: Pt) => -(q[1] + dy)
  const lt = p.kind === 'poly' && p.dashed ? pairs(6, 'DASHED') : ''
  if (p.kind === 'poly' && p.pts.length === 2 && !p.closed) {
    const [a, b] = p.pts
    return pairs(0, 'LINE', 8, p.layer) + lt + pairs(10, X(a), 20, Y(a), 30, 0, 11, X(b), 21, Y(b), 31, 0)
  }
  if (p.kind === 'poly') {
    return pairs(0, 'POLYLINE', 8, p.layer) + lt + pairs(66, 1, 10, 0, 20, 0, 30, 0, 70, p.closed ? 1 : 0)
      + p.pts.map((q) => pairs(0, 'VERTEX', 8, p.layer, 10, X(q), 20, Y(q), 30, 0)).join('')
      + pairs(0, 'SEQEND', 8, p.layer)
  }
  if (p.kind === 'arc') {
    // Angles turn the other way once y is flipped.
    const deg = (a: number) => ((-a * 180) / Math.PI + 360) % 360
    return pairs(0, 'ARC', 8, p.layer, 10, X(p.c), 20, Y(p.c), 30, 0, 40, p.r, 50, deg(p.to), 51, deg(p.from))
  }
  const text = pairs(0, 'TEXT', 8, p.layer, 10, X(p.at), 20, Y(p.at), 30, 0, 40, p.size, 1, p.text, 50, -(p.rotate ?? 0))
  return p.left ? text : text + pairs(72, 1, 73, 2, 11, X(p.at), 21, Y(p.at), 31, 0)
}

function table(name: string, entries: string[]): string {
  return pairs(0, 'TABLE', 2, name, 70, entries.length) + entries.join('') + pairs(0, 'ENDTAB')
}

/** Both storeys side by side: 1st floor at its own coordinates (origin: inside north-east corner), 2nd floor to its right. */
export function toDxf(h: House, drawings: StoreyDrawing[], info: ExportInfo): string {
  const gap = Math.max(h.inner.x + 5000, ...drawings.map((d) => d.max[0] - d.min[0] + 3000))
  const header = pairs(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$DWGCODEPAGE', 3, 'ANSI_1252',
    9, '$INSUNITS', 70, 4, 9, '$LTSCALE', 40, 1, 0, 'ENDSEC')
  const layers = [pairs(0, 'LAYER', 2, '0', 70, 0, 62, 7, 6, 'CONTINUOUS')].concat((Object.keys(COLOR) as Layer[]).map((l) => pairs(0, 'LAYER', 2, l, 70, 0, 62, COLOR[l], 6, 'CONTINUOUS')))
  const tables = pairs(0, 'SECTION', 2, 'TABLES')
    + table('LTYPE', [
      pairs(0, 'LTYPE', 2, 'CONTINUOUS', 70, 0, 3, 'Solid line', 72, 65, 73, 0, 40, 0),
      pairs(0, 'LTYPE', 2, 'DASHED', 70, 0, 3, '__ __ __', 72, 65, 73, 2, 40, 160, 49, 100, 49, -60),
    ])
    + table('LAYER', layers)
    + table('STYLE', [pairs(0, 'STYLE', 2, 'STANDARD', 70, 0, 40, 0, 41, 1, 50, 0, 71, 0, 42, 2.5, 3, 'txt', 4, '')])
    + pairs(0, 'ENDSEC')

  const body: string[] = []
  drawings.forEach((dr, i) => {
    const off: Pt = [i * gap, 0]
    body.push(entity({ kind: 'text', layer: 'TEKST', at: [h.inner.x / 2, -2000], size: 400, text: dr.title }, off))
    for (const p of dr.prims) body.push(entity(p, off))
  })
  const notes = [
    `${info.title}, plantegning ${info.date}. Mål i mm, målestokk 1:1.`,
    ...info.notes,
    `Origo er innvendig hjørne ved kjøkkengavlen på inngangssida i 1. etasje. Inngangen vender mot ${compassLong(facing(h).entrance)}. 2. etasje er flyttet ${gap} mm mot høyre.`,
    'Lag:',
    ...(Object.keys(LAYER_NAMES) as Layer[]).map((l) => `    ${l}: ${LAYER_NAMES[l]}`),
  ]
  notes.forEach((text, i) => body.push(entity({ kind: 'text', layer: 'TEKST', at: [0, h.inner.y + 2000 + i * 280], size: 150, text, left: true }, [0, 0])))

  return header + tables + pairs(0, 'SECTION', 2, 'ENTITIES') + body.join('') + pairs(0, 'ENDSEC', 0, 'EOF')
}

/** Windows-1252 bytes, as $DWGCODEPAGE says. æ, ø, å, ², × are the same in Latin-1. */
export function dxfBytes(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(text, (c) => (c.charCodeAt(0) < 256 ? c.charCodeAt(0) : 63))
}
