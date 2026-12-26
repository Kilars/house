import { describe, expect, it } from 'vitest'
import { drawings, exportInfo } from '../src/export'
import { toDxf } from '../src/export/dxf'
import { planFacts } from '../src/geometry/planfacts'
import { contains, findRooms, solidArea } from '../src/geometry/rooms'
import { section } from '../src/geometry/section'
import { mustMove } from '../src/geometry/services'
import { treads } from '../src/geometry/stairs'
import { wallQuad } from '../src/geometry/walls'
import { asIs } from '../src/house/asis'
import type { House, Pt, StoreyId } from '../src/house/types'
import { GROUPS, groupOf, VARIANTS, variantById } from '../src/house/variants'

/** Is this point in a wall (and not in a doorway)? */
const inWall = (h: House, storey: StoreyId, p: Pt) =>
  solidArea(h, storey).some(([ring, ...holes]) => contains(ring as Pt[], p) && !holes.some((x) => contains(x as Pt[], p)))
  && !h.walls.some((w) => w.storey === storey && w.openings.some((o) => o.type === 'door' && contains(wallQuad(w, o.at, o.at + o.width), p)))

describe('the sections in the menu', () => {
  it('has one section per place to build, with unique ids and names that start with the section', () => {
    expect(GROUPS.map((g) => g.name)).toEqual(['Tilbygg bad', 'Tilbygg hage', 'Tilbygg vinkel', 'Tilbygg kjøkken', 'Tilbygg inngang'])
    expect(new Set(VARIANTS.map((v) => v.id)).size).toBe(VARIANTS.length)
    for (const g of GROUPS) {
      expect(g.variants.length).toBeGreaterThan(0)
      for (const v of g.variants) {
        // Letters are kept when a neighbour is dropped, so they need not start at A.
        expect(v.name.toLowerCase()).toMatch(new RegExp(`^${g.name.replace('Tilbygg ', '')} [a-d]$`))
        expect(groupOf(v)).toBe(g)
      }
    }
  })

  it('keeps the old links to the first four', () => {
    for (const id of ['a', 'b', 'c', 'd']) expect(groupOf(variantById(id)!).id).toBe('bad')
  })
})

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

  it('keeps the stairs to TEK17: 2R + G about 620 on the straight treads, 0.9 m wide', () => {
    for (const [g] of h.stairs.treads.filter(([a, b]) => a === b)) expect(2 * 187 + g).toBeGreaterThanOrEqual(600)
    for (const k of [0, -1]) {
      const [o, i] = [h.stairs.outer.at(k)!, h.stairs.inner.at(k)!]
      expect(Math.hypot(o[0] - i[0], o[1] - i[1])).toBeGreaterThanOrEqual(900)
    }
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
    const was = new Set(asIs.walls.flatMap((w) => w.openings.map((o) => `${o.id} ${o.at} ${o.width}`)))
    for (const w of h.walls.filter((x) => old.has(x.id) && !x.outside)) {
      for (const o of w.openings.filter((x) => !was.has(`${x.id} ${x.at} ${x.width}`))) expect(o.beam, `${w.id} ${o.id}`).toBe(true)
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
    if (v.id === 'inngang-a') return // the front door moves out with the bay there
    const front = h.walls.find((w) => w.id === 'w1-east')!.openings.find((o) => o.id === 'D3')!
    expect(front.placeSource).toBe('measured')
  })

  it('has clear floor for a step and a turn at both ends of the stairs', () => {
    const steps = treads(h.stairs).map((t) => t.outline)
    const centre = (o: Pt[]): Pt => [0, 1].map((k) => o.reduce((n, p) => n + p[k], 0) / o.length) as Pt
    const ends: [StoreyId, Pt[], Pt[]][] = [['1', steps[0], steps[1]], ['2', steps[steps.length - 1], steps[steps.length - 2]]]
    for (const [storey, end, next] of ends) {
      const [a, b] = [centre(end), centre(next)]
      const len = Math.hypot(a[0] - b[0], a[1] - b[1])
      const [dx, dy] = [(a[0] - b[0]) / len, (a[1] - b[1]) / len]
      // From the middle of the last tread (125 mm from its edge), out to 0.85 m past it, over most of the width.
      for (const k of [250, 500, 750, 975]) {
        for (const s of [-300, 0, 300]) {
          const p: Pt = [a[0] + dx * k - dy * s, a[1] + dy * k + dx * s]
          expect(inWall(h, storey, p), `floor ${storey}, ${k - 125} mm past the stairs at ${p.map(Math.round)}`).toBe(false)
        }
      }
    }
  })

  it('gives every room people stay in daylight: its own windows, or a wide opening to a room that has them', () => {
    const facts = planFacts(h)
    for (const rooms of [facts['1'], facts['2']]) {
      for (const f of rooms.filter((x) => !/^(Gang|Bad|Bak|Vask|Vind|Trapp|Garderobe)/.test(x.name))) {
        const borrowed = f.next.some((n) => n.how === 'open' && n.width >= 2000 && (rooms.find((x) => x.name === n.to)?.daylight ?? 0) > 0.2)
        expect(f.daylight > 0.085 || borrowed, `${f.name}: ${Math.round(f.daylight * 100)} %`).toBe(true)
      }
    }
  })

  it('lets every room be reached from the front door or the stairs', () => {
    const facts = planFacts(h)
    for (const f of [...facts['1'], ...facts['2']]) expect(f.steps, f.name).toBeLessThan(5)
  })

  it('keeps the kitchen on its pipes, a proper bath, and stacks the upstairs bath over it', () => {
    const was = (id: string) => findRooms(asIs, '1').find((s) => s.room.id === id)!
    const now = (id: string) => findRooms(h, '1').find((s) => s.room.id === id)!
    expect(now('kjokken').bounds).toEqual(was('kjokken').bounds)
    const bath = now('bad')
    expect(bath.area).toBeGreaterThanOrEqual(7)
    const upper = findRooms(h, '2').find((s) => s.room.name === 'Bad 2. etg')!
    // Inngang B builds the bath out from the toilet instead, on the pipes that has.
    if (v.id === 'inngang-b') expect(contains(upper.outline, findRooms(asIs, '2').find((s) => s.room.id === 'toalett')!.room.seed)).toBe(true)
    else expect(contains(bath.outline, upper.room.seed)).toBe(true)
    // Today's upstairs toilet becomes part of a bigger room, and the bath upstairs is bigger than it.
    expect(h.rooms.find((r) => r.id === 'toalett')).toBeUndefined()
    expect(upper.area).toBeGreaterThan(5)
  })

  it('has a new way into the basement and marks the extension', () => {
    expect(h.basementStair).toBeDefined()
    if (h.extension) expect(h.extension.to).toBe(h.inner.x)
    else expect(h.wings?.length).toBeGreaterThan(0)
  })

  it('has gable roofs only, no flat or lean-to roofs', () => {
    if (h.extension) expect(h.extension.storeys).toContain('2')
    for (const w of h.wings ?? []) expect(w.roof.kind, w.id).toBe('gable')
  })

  // Owner's rules, 2026-12-26. The entrance bay is excepted: it is meant to go with a bigger extension.
  it.skipIf(v.id.startsWith('inngang'))('reaches at least 4 m out, is at least 4 m wide, and has two storeys', () => {
    if (h.extension) {
      expect(h.inner.x - asIs.inner.x).toBeGreaterThanOrEqual(4000)
      expect(h.extension.storeys).toEqual(['1', '2'])
    }
    for (const w of h.wings ?? []) {
      for (const k of [0, 1]) expect(w.max[k] - w.min[k], w.id).toBeGreaterThanOrEqual(4000)
      expect(w.storeys, w.id).toEqual(['1', '2'])
    }
  })

  it('moves the power intake when its gable is built in or its room becomes a bath, and says so', () => {
    const intake = h.services.find((s) => s.id === 'inntak')!
    const office = h.rooms.some((r) => r.id === 'kontor' && r.floor !== 'bath')
    expect(!!mustMove(h, intake)).toBe(!!h.extension || !office)
    expect(v.changes.at(-1)).toMatch(/^Strøm: /)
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

})
