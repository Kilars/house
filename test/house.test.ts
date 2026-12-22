import clip, { type Polygon } from 'polygon-clipping'
import { describe, expect, it } from 'vitest'
import { areaOf, findRooms, rect, solidArea } from '../src/geometry/rooms'
import { totalRise, treads } from '../src/geometry/stairs'
import { doorSweep, topProfile, wallLength } from '../src/geometry/walls'
import { house } from '../src/house'
import { measuredDoors, measuredOpenings, measuredRooms, measuredStep8ToCeiling, measuredWallD7D11 } from '../src/house/measured'

const TOLERANCE = 20 // mm
const shapes = [...findRooms(house, '1'), ...findRooms(house, '2')]

describe('rooms match the notebook', () => {
  it('finds every measured room', () => {
    expect(shapes.map((s) => s.room.id).sort()).toEqual(Object.keys(measuredRooms).sort())
  })
  it.each(shapes.map((s) => [s.room.name, s] as const))('%s', (_, s) => {
    const m = measuredRooms[s.room.id]
    expect(Math.abs(s.bounds.width - m.x)).toBeLessThanOrEqual(TOLERANCE)
    expect(Math.abs(s.bounds.depth - m.y)).toBeLessThanOrEqual(TOLERANCE)
  })
  it('keeps rooms separate', () => {
    expect(new Set(shapes.map((s) => JSON.stringify(s.outline))).size).toBe(shapes.length)
  })
})

describe('openings', () => {
  const all = house.walls.flatMap((w) => w.openings.map((o) => ({ w, o })))
  it('uses the measured door widths', () => {
    for (const [id, width] of Object.entries(measuredDoors)) {
      expect(all.find(({ o }) => o.id === id)?.o.width, id).toBe(width)
    }
  })
  it('has eight three-pane windows of 177 cm', () => {
    expect(all.filter(({ o }) => o.type === 'window' && o.width === 1770)).toHaveLength(8)
  })
  it.each(all.map(({ w, o }) => [o.id, w, o] as const))('%s fits in its wall', (_, w, o) => {
    expect(o.at).toBeGreaterThanOrEqual(0)
    expect(o.at + o.width).toBeLessThanOrEqual(wallLength(w))
    const profile = topProfile(house, w)
    const heightAt = (s: number) => {
      const i = Math.max(1, profile.findIndex((p) => p[0] >= s))
      const [[s0, z0], [s1, z1]] = [profile[i - 1], profile[i]]
      return z0 + ((z1 - z0) * (s - s0)) / (s1 - s0)
    }
    for (const s of [o.at, o.at + o.width]) expect(heightAt(s)).toBeGreaterThan(o.sill + o.height)
  })
})

describe('opening placement (round 2)', () => {
  const byId = new Map(house.walls.flatMap((w) => w.openings.map((o) => [o.id, { w, o }] as const)))
  const start = (id: string) => {
    const { w, o } = byId.get(id)!
    const axis = w.a[0] === w.b[0] ? 1 : 0
    return Math.min(w.a[axis], w.b[axis]) + o.at
  }
  it.each(Object.entries(measuredOpenings))('%s sits where it was measured', (id, m) => {
    const { o } = byId.get(id)!
    expect(Math.abs(start(id) - m.start)).toBeLessThanOrEqual(TOLERANCE)
    expect(o.placeSource).toBe('measured')
    if (m.height) expect(Math.abs(o.height - m.height)).toBeLessThanOrEqual(TOLERANCE)
    if (m.sill !== undefined) expect(Math.abs(o.sill - m.sill)).toBeLessThanOrEqual(TOLERANCE)
  })
  it('leaves the measured wall between D7 and D11', () => {
    const gap = start('D11') - (start('D7') + byId.get('D7')!.o.width)
    expect(Math.abs(gap - measuredWallD7D11)).toBeLessThanOrEqual(TOLERANCE)
  })
})

describe('stairs', () => {
  it('climbs exactly to the upper floor', () => {
    expect(totalRise(house.stairs)).toBe(house.exterior.upperFloor)
  })
  it('agrees with the measured height from step 8 to the ceiling', () => {
    const ceiling = house.exterior.upperFloor + house.storeyHeight['2']
    expect(Math.abs(ceiling - treads(house.stairs)[7].top - measuredStep8ToCeiling)).toBeLessThanOrEqual(TOLERANCE)
  })
})

describe('furniture', () => {
  it.each(house.items.map((i) => [`${i.name} ${i.id}`, i] as const))('%s stands clear of walls, doors and furniture', (_, i) => {
    const box: Polygon = [rect(i.min, i.max)]
    expect(areaOf(clip.intersection([box], solidArea(house, i.storey)))).toBeLessThan(0.001)
    const others = house.items.filter((o) => o !== i && o.storey === i.storey).map((o): Polygon => [rect(o.min, o.max)])
    expect(areaOf(clip.intersection([box], others))).toBeLessThan(0.001)
    const sweeps = house.walls.filter((w) => w.storey === i.storey)
      .flatMap((w) => w.openings.filter((o) => o.type === 'door' && o.leaf !== false).map((o): Polygon => [doorSweep(w, o)]))
    expect(areaOf(clip.intersection([box], sweeps))).toBeLessThan(0.001)
    expect(shapes.some((s) => s.room.storey === i.storey && areaOf(clip.difference([box], [s.outline])) < 0.001)).toBe(true)
  })
})
