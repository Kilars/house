import { writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { drawings, exportInfo } from '../src/export'
import { dxfBytes, toDxf } from '../src/export/dxf'
import { toPdf } from '../src/export/pdf'
import { house } from '../src/house'

const dr = drawings(house)
const dxf = toDxf(house, dr, exportInfo(undefined, '22. desember 2026'))
const out = process.env.EXPORT_DIR

describe('DXF export', () => {
  const lines = dxf.split('\n').slice(0, -1)
  const pairs = Array.from({ length: lines.length / 2 }, (_, i) => [lines[2 * i].trim(), lines[2 * i + 1]])

  it('is a well-formed R12 file', () => {
    expect(lines.length % 2).toBe(0)
    expect(pairs.every(([code]) => /^\d+$/.test(code))).toBe(true)
    expect(dxf).toContain('AC1009')
    expect(pairs.at(-1)).toEqual(['0', 'EOF'])
    expect(pairs.filter(([c, v]) => c === '0' && v === 'SECTION').length).toBe(3)
    const numbers = pairs.filter(([c]) => +c >= 10 && +c <= 59).map(([, v]) => +v)
    expect(numbers.every(Number.isFinite)).toBe(true)
  })

  it('puts every opening whose place is guessed on an _ANSLATT layer, with a *', () => {
    const guessed = house.walls.flatMap((w) => w.openings).filter((o) => o.placeSource === 'estimated')
    expect(guessed.length).toBeGreaterThan(0)
    const stars = pairs.filter(([c, v], i) => c === '1' && v === '*' && pairs.slice(0, i).reverse().find(([k]) => k === '8')?.[1].endsWith('_ANSLATT'))
    expect(stars.length).toBe(guessed.length)
  })

  it('draws walls at true size in mm (inside 9570 wide)', () => {
    const walls = dr[0].prims.filter((p) => p.kind === 'poly' && p.layer === 'VEGG').flatMap((p) => (p.kind === 'poly' ? p.pts : []))
    const xs = walls.map((p) => p[0])
    expect(Math.min(...xs)).toBeCloseTo(-house.outerWall, 0)
    expect(Math.max(...xs)).toBeCloseTo(house.inner.x + house.outerWall, 0)
  })

  it('marks the water points of the house today', () => {
    const names = dr.map((s) => s.prims.flatMap((p) => (p.kind === 'text' && p.layer === 'VANN_ANSLATT' ? [p.text] : [])).sort())
    expect(names).toEqual([['Badekar*', 'Oppvask*', 'Rørkasse*', 'Servant*', 'Vaskemaskin*', 'WC*'], ['Dusj*', 'Servant*', 'WC*']])
  })

  it('encodes æøå as single Windows-1252 bytes', () => {
    const bytes = dxfBytes('Kjøkken æå')
    expect([...bytes]).toEqual([75, 106, 248, 107, 107, 101, 110, 32, 230, 229])
  })

  if (out) it('writes the file', () => writeFileSync(`${out}/huset-plan.dxf`, dxfBytes(dxf)))
})

describe('PDF export', () => {
  it('has one A3 page per storey', async () => {
    const blob = toPdf(house, dr, exportInfo(undefined, '22. desember 2026'))
    const bytes = new Uint8Array(await blob.arrayBuffer())
    const text = new TextDecoder('latin1').decode(bytes)
    expect(text.startsWith('%PDF')).toBe(true)
    expect(text.match(/\/Type \/Page\b/g)?.length).toBe(2)
    if (out) writeFileSync(`${out}/huset-plan.pdf`, bytes)
  })
})
