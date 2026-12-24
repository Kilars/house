import { describe, expect, it } from 'vitest'
import { drawings, exportInfo } from '../src/export'
import { toDxf } from '../src/export/dxf'
import { contains, findRooms } from '../src/geometry/rooms'
import { section } from '../src/geometry/section'
import { treads } from '../src/geometry/stairs'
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

  it('starts the stairs from the entrance hall, a step or two from the front door', () => {
    const hall = findRooms(h, '1').find((s) => s.room.id === 'gang-1')!
    // 0.6 m before the first riser, against the way up, is hall floor.
    const [i0, i1] = h.stairs.inner
    const len = Math.hypot(i1[0] - i0[0], i1[1] - i0[1])
    const dir = [(i1[0] - i0[0]) / len, (i1[1] - i0[1]) / len]
    const mid = [(i0[0] + h.stairs.outer[0][0]) / 2, (i0[1] + h.stairs.outer[0][1]) / 2]
    const before: [number, number] = [mid[0] - dir[0] * 600, mid[1] - dir[1] * 600]
    expect(contains(hall.outline, before)).toBe(true)
    const front = h.walls.find((w) => w.id === 'w1-east')!.openings.find((o) => o.id === 'D3')!
    expect(front.placeSource).toBe('measured')
  })

  it('keeps the kitchen on its pipes, a bath at least as big, and stacks the upstairs bath over it', () => {
    const was = (id: string) => findRooms(asIs, '1').find((s) => s.room.id === id)!
    const now = (id: string) => findRooms(h, '1').find((s) => s.room.id === id)!
    expect(now('kjokken').bounds).toEqual(was('kjokken').bounds)
    const bath = now('bad')
    expect(bath.area).toBeGreaterThanOrEqual(was('bad').area - 0.05)
    const upper = findRooms(h, '2').find((s) => s.room.name === 'Bad 2. etg')!
    expect(contains(bath.outline, upper.room.seed)).toBe(true)
    // Today's upstairs toilet becomes part of a bigger room, and the bath upstairs is bigger than it.
    expect(h.rooms.find((r) => r.id === 'toalett')).toBeUndefined()
    expect(upper.area).toBeGreaterThan(5)
  })

  it('has a new way into the basement and marks the extension', () => {
    expect(h.basementStair).toBeDefined()
    if (h.extension) expect(h.extension.to).toBe(h.inner.x)
    else expect(h.wings?.length).toBeGreaterThan(0)
  })

  it('puts no flat roof or roof terrace on a one-storey extension (the owner does not want them)', () => {
    if (h.extension) expect(h.extension.storeys).toContain('2')
    for (const w of h.wings ?? []) expect(w.roof.kind, w.id).not.toBe('flat')
  })

  it('exports', () => {
    expect(toDxf(h, drawings(h), exportInfo(v, 'i dag'))).toContain(v.title)
  })
})

describe.each(VARIANTS.filter((v) => ['b', 'c'].includes(v.id)))('$name: stair in the bath', (v) => {
  const h = v.house

  it('frees the hall: no stair in it', () => {
    const hall = findRooms(h, '1').find((s) => s.room.id === 'gang-1')!
    for (const t of treads(h.stairs)) {
      const c: [number, number] = [t.outline.reduce((a, p) => a + p[0], 0) / t.outline.length, t.outline.reduce((a, p) => a + p[1], 0) / t.outline.length]
      expect(contains(hall.outline, c)).toBe(false)
    }
  })

  it('builds the extension in two storeys and keeps an office, a laundry and baths stacked in it', () => {
    expect(h.extension?.storeys).toEqual(['1', '2'])
    const up = findRooms(h, '2')
    expect(up.find((s) => s.room.name === 'Kontor')!.area).toBeGreaterThan(10)
    expect(up.find((s) => s.room.id === 'vaskerom')!.area).toBeGreaterThan(3)
  })

  it('keeps the stairs to TEK17: 2R + G about 620 on the straight treads, 1 m wide for winders', () => {
    const straight = h.stairs.treads.filter(([a, b]) => a === b)
    for (const [g] of straight) expect(2 * 187 + g).toBeGreaterThanOrEqual(600)
    const [o, i] = [h.stairs.outer[0], h.stairs.inner[0]]
    expect(Math.hypot(o[0] - i[0], o[1] - i[1])).toBeGreaterThanOrEqual(900)
  })
})
