import type { House, Pt, Service } from '../house/types'
import { contains, findRooms } from './rooms'
import { wallQuad } from './walls'

export const serviceCentre = (s: Service): Pt => [(s.min[0] + s.max[0]) / 2, (s.min[1] + s.max[1]) / 2]

/**
 * Why a cabinet can't stay where it hangs today, or nothing if it can: its wall is gone or opened there, an intake
 * no longer has an outer wall, or the room around it becomes a bathroom.
 */
export function mustMove(h: House, s: Service): string | undefined {
  const wall = h.walls.find((w) => w.id === s.wall)
  if (s.outer && !wall?.outside) return 'veggen blir innvendig'
  if (!wall) return 'veggen tas ut'
  const rows = [s.min, s.max]
  const along = wall.a[1] === wall.b[1] ? 0 : 1
  const [lo, hi] = rows.map((p) => p[along])
  if (wall.openings.some((o) => {
    const q = wallQuad(wall, o.at, o.at + o.width).map((p) => p[along])
    return Math.max(...q) > lo && Math.min(...q) < hi
  })) return 'veggen åpnes der'
  const room = findRooms(h, s.storey).find((r) => contains(r.outline, serviceCentre(s)))
  return room && /^Bad\b/.test(room.room.name) ? 'rommet blir bad' : undefined
}
