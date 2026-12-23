import { describe, expect, it } from 'vitest'
import { drawings, exportInfo } from '../src/export'
import { toDxf } from '../src/export/dxf'
import { findRooms } from '../src/geometry/rooms'
import { section } from '../src/geometry/section'
import { asIs } from '../src/house/asis'
import { VARIANTS } from '../src/house/variants'

describe.each(VARIANTS)('$name: $title', (v) => {
  const h = v.house

  it('finds every room it names, each with floor area', () => {
    for (const storey of ['1', '2'] as const) {
      const named = h.rooms.filter((r) => r.storey === storey).map((r) => r.id).sort()
      const found = findRooms(h, storey)
      expect(found.map((s) => s.room.id).sort()).toEqual(named)
      for (const s of found) expect(s.area, s.room.name).toBeGreaterThan(0.3)
    }
  })

  it('has gentler stairs than today, rising the same height', () => {
    const sum = (r: number[]) => r.reduce((a, b) => a + b, 0)
    expect(sum(h.stairs.risers)).toBe(sum(asIs.stairs.risers))
    expect(Math.max(...h.stairs.risers)).toBeLessThan(Math.min(...asIs.stairs.risers.slice(1, 10)))
    expect(h.stairs.treads.length).toBe(h.stairs.risers.length - 1)
  })

  it('leaves at least 2 m over the stairs', () => {
    expect(section(h).headroom.clear).toBeGreaterThanOrEqual(2000)
  })

  it('makes the basement higher and keeps the chimney for the TV-stue stove', () => {
    expect(h.basement.height).toBeGreaterThanOrEqual(2200)
    expect(h.exterior.chimney).toBeDefined()
    expect(h.solids.some((s) => s.id === 'pipe-1')).toBe(true)
  })

  it('extends the house south and marks new openings in old walls with a beam', () => {
    expect(h.inner.x).toBeGreaterThan(asIs.inner.x)
    const old = new Set(asIs.walls.map((w) => w.id))
    const beams = h.walls.filter((w) => old.has(w.id)).flatMap((w) => w.openings.filter((o) => o.beam))
    expect(beams.length).toBeGreaterThan(0)
    // Every opening that is new in an old wall needs a beam, apart from doors and windows in outer walls.
    const was = new Set(asIs.walls.flatMap((w) => w.openings.map((o) => o.id)))
    for (const w of h.walls.filter((x) => old.has(x.id) && !x.outside)) {
      for (const o of w.openings.filter((x) => !was.has(x.id) || x.placeSource === 'proposed')) expect(o.beam, `${w.id} ${o.id}`).toBe(true)
    }
  })

  it('exports', () => {
    expect(toDxf(h, drawings(h), exportInfo(v, 'i dag'))).toContain(v.title)
  })
})
