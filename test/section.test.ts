import { describe, expect, it } from 'vitest'
import { section, sectionX } from '../src/geometry/section'
import { house } from '../src/house'

describe('section through the stairs', () => {
  const s = section(house)
  it('cuts through the first flight', () => {
    const [outer, inner] = [house.stairs.outer[0][0], house.stairs.inner[0][0]]
    expect(sectionX(house)).toBeGreaterThan(Math.min(outer, inner))
    expect(sectionX(house)).toBeLessThan(Math.max(outer, inner))
    expect(s.steps.length).toBeGreaterThan(3)
  })
  it('finds a room on each storey and breaks the upper floor at the stair opening', () => {
    expect(s.rooms.some((r) => r.storey === '1')).toBe(true)
    expect(s.rooms.some((r) => r.storey === '2')).toBe(true)
    expect(s.slabs.length).toBe(2)
  })
  it('has sensible heights', () => {
    expect(s.levels.ridge).toBeGreaterThan(s.levels.eave)
    expect(s.headroom.measured).toBe(true)
    expect(s.headroom.clear).toBe(1670)
    expect(s.headroom.clear).toBeGreaterThan(1200)
    expect(s.headroom.clear).toBeLessThan(2600)
    for (const r of s.rooms) expect(r.height).toBeGreaterThan(1300)
  })
})
