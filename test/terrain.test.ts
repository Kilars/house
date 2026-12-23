import { describe, expect, it } from 'vitest'
import { groundAt } from '../src/geometry/terrain'
import { house } from '../src/house'

describe('ground', () => {
  const g = house.exterior.ground
  it('is level along the walls, the porch and the terrace stairs', () => {
    for (const [x, y] of [[-300, 3000], [9900, 3000], [5000, -300], [5000, 7500], [5350, -2100], [1500, 10000]]) {
      expect(groundAt(house, x, y)).toBeCloseTo(g, 0)
    }
  })
  it('rises clearly away from the entrance and a little to the south', () => {
    expect(groundAt(house, 3000, -9000) - g).toBeGreaterThan(700)
    expect(groundAt(house, 15000, 3600) - g).toBeGreaterThan(150)
    expect(Math.abs(groundAt(house, -8000, 3600) - g)).toBeLessThan(100)
  })
  it('is nearly level across the gravel in front of the entrance, rising beyond it', () => {
    expect(groundAt(house, 5000, -5000) - g).toBeLessThan(200)
    expect(groundAt(house, 5000, -10000) - groundAt(house, 5000, -6000)).toBeGreaterThan(600)
  })
})
