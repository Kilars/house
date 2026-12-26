import { jsPDF } from 'jspdf'
import { planDir } from '../geometry/orientation'
import type { House, Pt } from '../house/types'
import { LAYER_NAMES, type Layer, type Prim, type StoreyDrawing } from './drawing'
import type { ExportInfo } from './index'

// One A3 landscape page per storey at exactly 1:50: 1 m in the house is 20 mm on paper.

const SCALE = 50
const [W, H] = [420, 297]
const MARGIN = 12
const BLOCK = 88 // width of the title block on the right
const PT = 72 / 25.4 // points per mm

const INK: [number, number, number] = [37, 48, 45]
const GUESS: [number, number, number] = [176, 65, 46]
const STYLE: Record<Layer, { rgb: [number, number, number]; width: number }> = {
  VEGG: { rgb: INK, width: 0.35 },
  DOR: { rgb: INK, width: 0.2 },
  DOR_ANSLATT: { rgb: GUESS, width: 0.2 },
  VINDU: { rgb: [60, 110, 140], width: 0.2 },
  VINDU_ANSLATT: { rgb: GUESS, width: 0.2 },
  TRAPP: { rgb: [110, 115, 110], width: 0.15 },
  SKRATAK: { rgb: [90, 115, 109], width: 0.2 },
  MAL: { rgb: [124, 58, 48], width: 0.15 },
  TEKST: { rgb: INK, width: 0.2 },
  UTVENDIG_ANSLATT: { rgb: GUESS, width: 0.2 },
  BJELKE: { rgb: [124, 58, 48], width: 0.2 },
  VANN_ANSLATT: { rgb: [34, 96, 143], width: 0.2 },
  EL_ANSLATT: { rgb: [176, 65, 46], width: 0.2 },
  TILBYGG: { rgb: [61, 138, 55], width: 0.5 },
  KJELLERTRAPP: { rgb: [76, 90, 94], width: 0.25 },
}

function page(doc: jsPDF, h: House, dr: StoreyDrawing, info: ExportInfo) {
  const areaW = W - 2 * MARGIN - BLOCK
  const [dw, dh] = [(dr.max[0] - dr.min[0]) / SCALE, (dr.max[1] - dr.min[1]) / SCALE]
  const ox = MARGIN + (areaW - dw) / 2
  const oy = MARGIN + (H - 2 * MARGIN - dh) / 2
  const P = (q: Pt): Pt => [ox + (q[0] - dr.min[0]) / SCALE, oy + (q[1] - dr.min[1]) / SCALE]

  // The extension as a light green field under everything else.
  for (const p of dr.prims) {
    if (p.kind !== 'poly' || p.layer !== 'TILBYGG') continue
    doc.setFillColor(222, 239, 218)
    p.pts.forEach((q, i) => (i ? doc.lineTo(...P(q)) : doc.moveTo(...P(q))))
    doc.close()
    doc.fill()
  }

  // Walls first, filled, all rings in one path so the even-odd rule leaves rooms empty.
  const walls = dr.prims.filter((p): p is Extract<Prim, { kind: 'poly' }> => p.kind === 'poly' && p.layer === 'VEGG')
  doc.setFillColor(...INK)
  for (const p of walls) {
    p.pts.forEach((q, i) => (i ? doc.lineTo(...P(q)) : doc.moveTo(...P(q))))
    doc.close()
  }
  doc.fillEvenOdd()

  for (const p of dr.prims) {
    const s = STYLE[p.layer]
    doc.setDrawColor(...s.rgb)
    doc.setTextColor(...s.rgb)
    doc.setLineWidth(s.width)
    if (p.kind === 'poly' && p.layer !== 'VEGG') {
      doc.setLineDashPattern(p.dashed ? [1.6, 1] : [], 0)
      p.pts.forEach((q, i) => (i ? doc.lineTo(...P(q)) : doc.moveTo(...P(q))))
      if (p.closed) doc.close()
      doc.stroke()
    } else if (p.kind === 'arc') {
      doc.setLineDashPattern([], 0)
      const n = 24
      for (let i = 0; i <= n; i++) {
        const a = p.from + ((((p.to - p.from) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) * (i / n)
        const q = P([p.c[0] + p.r * Math.cos(a), p.c[1] + p.r * Math.sin(a)])
        if (i) doc.lineTo(...q)
        else doc.moveTo(...q)
      }
      doc.stroke()
    } else if (p.kind === 'text') {
      doc.setFont('helvetica', p.bold ? 'bold' : 'normal')
      doc.setFontSize((p.size / SCALE) * PT)
      doc.text(p.text, ...P(p.at), { align: p.left ? 'left' : 'center', baseline: 'middle', angle: -(p.rotate ?? 0) })
    }
  }
  doc.setLineDashPattern([], 0)

  titleBlock(doc, h, dr, info)
}

function titleBlock(doc: jsPDF, h: House, dr: StoreyDrawing, info: ExportInfo) {
  const x = W - MARGIN - BLOCK
  const y0 = MARGIN
  doc.setDrawColor(...INK)
  doc.setTextColor(...INK)
  doc.setLineWidth(0.3)
  doc.rect(MARGIN, MARGIN, W - 2 * MARGIN, H - 2 * MARGIN)
  doc.line(x, MARGIN, x, H - MARGIN)

  const left = x + 6
  const width = BLOCK - 12
  let y = y0 + 12
  doc.setFont('helvetica', 'bold')
  const title = doc.setFontSize(20).splitTextToSize(info.title, width) as string[]
  if (title.length > 1) doc.setFontSize(16)
  doc.text(doc.splitTextToSize(info.title, width) as string[], left, y)
  y += 9 * (title.length > 1 ? 1.6 : 1)
  doc.setFontSize(15)
  doc.text(`Plan, ${dr.title}`, left, y)
  y += 7
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(`Målestokk 1:50 på A3 · ${info.date}`, left, y)

  // Scale bar: 0–3 m.
  y += 9
  for (let i = 0; i < 3; i++) {
    const fill: [number, number, number] = i % 2 ? [255, 255, 255] : INK
    doc.setFillColor(...fill)
    doc.rect(left + (i * 1000) / SCALE, y, 1000 / SCALE, 2.2, 'FD')
  }
  doc.setFontSize(8)
  for (let i = 0; i <= 3; i++) doc.text(`${i}${i === 3 ? ' m' : ''}`, left + (i * 1000) / SCALE, y + 6, { align: 'center' })

  // North arrow, turned to the real compass (plan x runs left to right, y down, as on screen).
  const [cx, cy] = [left + width - 6, y + 1]
  const [ux, uy] = planDir(h, 0)
  const pt = (along: number, across: number): [number, number] => [cx + ux * along - uy * across, cy + uy * along + ux * across]
  const [tip, b1, b2] = [pt(6, 0), pt(-4, 3.5), pt(-4, -3.5)]
  doc.setFillColor(...INK)
  doc.triangle(tip[0], tip[1], b1[0], b1[1], b2[0], b2[1], 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  const [tx, ty] = pt(10, 0)
  doc.text('N', tx, ty + 1.3, { align: 'center' })

  y += 16
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  for (const note of [`Mål i mm. Innvendig ${h.inner.x} × ${h.inner.y}.`, ...info.notes]) {
    const lines = doc.splitTextToSize(note, width) as string[]
    doc.text(lines, left, y)
    y += lines.length * 3.8 + 1.6
  }

  y += 4
  doc.setFont('helvetica', 'bold')
  doc.text('Tegnforklaring', left, y)
  y += 5
  doc.setFont('helvetica', 'normal')
  const legend: [Layer, string][] = [
    ['DOR_ANSLATT', '* og rødt: anslått, ikke målt'],
    ['SKRATAK', `- - ${LAYER_NAMES.SKRATAK}`],
    ['MAL', LAYER_NAMES.MAL],
    ...(dr.prims.some((p) => p.layer === 'BJELKE') ? [['BJELKE', `bjelke: ${LAYER_NAMES.BJELKE}`] as [Layer, string]] : []),
    ...(dr.prims.some((p) => p.layer === 'TILBYGG') ? [['TILBYGG', `Grønt: ${LAYER_NAMES.TILBYGG}`] as [Layer, string]] : []),
    ...(dr.prims.some((p) => p.layer === 'KJELLERTRAPP') ? [['KJELLERTRAPP', LAYER_NAMES.KJELLERTRAPP] as [Layer, string]] : []),
    ...(['EL_ANSLATT', 'VANN_ANSLATT'] as const).filter((l) => dr.prims.some((p) => p.layer === l)).map((l): [Layer, string] => [l, LAYER_NAMES[l]]),
  ]
  for (const [layer, text] of legend) {
    doc.setTextColor(...STYLE[layer].rgb)
    const lines = doc.splitTextToSize(text, width) as string[]
    doc.text(lines, left, y)
    y += lines.length * 3.8 + 1.2
  }
}

/** Both storeys, 1st floor first. */
export function toPdf(h: House, drawings: StoreyDrawing[], info: ExportInfo): Blob {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3' })
  doc.setProperties({ title: `${info.title} – plantegninger 1:50`, creator: 'kilars.github.io/house' })
  drawings.forEach((dr, i) => {
    if (i) doc.addPage('a3', 'landscape')
    page(doc, h, dr, info)
  })
  return doc.output('blob')
}
