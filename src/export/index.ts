import { findRooms } from '../geometry/rooms'
import type { House } from '../house/types'
import { storeyDrawing } from './drawing'
import { dxfBytes, toDxf } from './dxf'

const today = () => new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())

export const drawings = (h: House) => (['1', '2'] as const).map((s) => storeyDrawing(h, s, findRooms(h, s)))

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadDxf(h: House) {
  save(new Blob([dxfBytes(toDxf(h, drawings(h), today()))], { type: 'application/dxf' }), 'huset-plan.dxf')
}

/** jsPDF is loaded only when someone asks for the PDF. */
export async function downloadPdf(h: House) {
  const { toPdf } = await import('./pdf')
  save(toPdf(h, drawings(h), today()), 'huset-plan-A3-1-50.pdf')
}
