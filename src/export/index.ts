import { findRooms } from '../geometry/rooms'
import type { House } from '../house/types'
import { VARIANT_NOTES, type Variant } from '../house/variants'
import { storeyDrawing } from './drawing'
import { dxfBytes, toDxf } from './dxf'
import { NOTES } from './notes'

const today = () => new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())

export const drawings = (h: House) => (['1', '2'] as const).map((s) => storeyDrawing(h, s, findRooms(h, s)))

/** Title and notes printed on an export: the house as it stands, or a proposal. */
export interface ExportInfo { title: string; notes: string[]; date: string }

export function exportInfo(v?: Variant, date = today()): ExportInfo {
  return v
    ? { title: `${v.name}: ${v.title}`, date, notes: [`SKISSE. ${v.summary}`, ...VARIANT_NOTES, ...NOTES.slice(1).filter((n) => !n.startsWith('Alle vegger'))] }
    : { title: 'Huset i dag', date, notes: NOTES }
}

const fileName = (v?: Variant) => (v ? `huset-forslag-${v.id}` : 'huset-plan')

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadDxf(h: House, v?: Variant) {
  save(new Blob([dxfBytes(toDxf(h, drawings(h), exportInfo(v)))], { type: 'application/dxf' }), `${fileName(v)}.dxf`)
}

/** jsPDF is loaded only when someone asks for the PDF. */
export async function downloadPdf(h: House, v?: Variant) {
  const { toPdf } = await import('./pdf')
  save(toPdf(h, drawings(h), exportInfo(v)), `${fileName(v)}-A3-1-50.pdf`)
}
