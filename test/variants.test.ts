import { describe, expect, it } from 'vitest'
import { drawings, exportInfo } from '../src/export'
import { toDxf } from '../src/export/dxf'
import { contains, findRooms } from '../src/geometry/rooms'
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

  it('adds space (an extension or a wing) and marks new openings in old walls with a beam', () => {
    expect(h.inner.x > asIs.inner.x || (h.wings?.length ?? 0) > 0).toBe(true)
    const old = new Set(asIs.walls.map((w) => w.id))
    const beams = h.walls.filter((w) => old.has(w.id)).flatMap((w) => w.openings.filter((o) => o.beam))
    expect(beams.length).toBeGreaterThan(0)
    // Every opening that is new in an old wall needs a beam, apart from doors and windows in outer walls.
    const was = new Set(asIs.walls.flatMap((w) => w.openings.map((o) => o.id)))
    for (const w of h.walls.filter((x) => old.has(x.id) && !x.outside)) {
      for (const o of w.openings.filter((x) => !was.has(x.id) || x.placeSource === 'proposed')) expect(o.beam, `${w.id} ${o.id}`).toBe(true)
    }
  })

  it('starts the stairs in the entrance hall, a step or two from the front door', () => {
    const hall = findRooms(h, '1').find((s) => s.room.id === 'gang-1')!
    const foot: [number, number] = [(h.stairs.inner[0][0] + h.stairs.outer[0][0]) / 2, h.stairs.inner[0][1] + 100]
    expect(contains(hall.outline, foot)).toBe(true)
    const front = h.walls.find((w) => w.id === 'w1-east')!.openings.find((o) => o.id === 'D3')!
    expect(front.placeSource).toBe('measured')
  })

  it('keeps the kitchen and the bathroom where their pipes are, and stacks the upstairs bath over it', () => {
    for (const id of ['kjokken', 'bad']) {
      const was = findRooms(asIs, '1').find((s) => s.room.id === id)!
      const now = findRooms(h, '1').find((s) => s.room.id === id)!
      expect(now.bounds, id).toEqual(was.bounds)
    }
    const bath = findRooms(h, '1').find((s) => s.room.id === 'bad')!
    const upper = findRooms(h, '2').find((s) => s.room.name === 'Bad 2. etg')!
    expect(contains(bath.outline, upper.room.seed)).toBe(true)
    // The old toilet and the office are one room: the wall between them is gone, with a beam.
    expect(h.rooms.find((r) => r.id === 'toalett')).toBeUndefined()
    expect(contains(upper.outline, [6000, 800])).toBe(true)
    expect(upper.area).toBeGreaterThan(11.5)
    expect(h.beams?.some((b) => b.storey === '2')).toBe(true)
  })

  it('has a new way into the basement and marks the extension', () => {
    expect(h.basementStair).toBeDefined()
    if (h.extension) expect(h.extension.to).toBe(h.inner.x)
    else expect(h.wings?.length).toBeGreaterThan(0)
  })

  it('puts no roof terrace where it gets only morning sun', () => {
    if (h.extension && !h.extension.storeys.includes('2')) expect(h.extension.roof).toBe('sedum')
  })

  it('exports', () => {
    expect(toDxf(h, drawings(h), exportInfo(v, 'i dag'))).toContain(v.title)
  })
})
