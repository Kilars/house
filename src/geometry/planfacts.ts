// A storey as plain 2D facts: what the plan review reads. No heights, roofs or facades, except where the
// sloped ceiling takes floor (it is drawn on the plan too).
import type { House, Pt, StoreyId } from '../house/types'
import { bearingOf, compassShort } from './orientation'
import { contains, findRooms } from './rooms'
import { treads } from './stairs'
import { wallPoint } from './walls'
import { wingHas } from './wingroof'

export interface RoomFacts {
  id: string
  name: string
  area: number
  /** Floor with at least 1.9 m to the ceiling. */
  tall: number
  size: [number, number]
  /** Glass per compass direction (m²), and as a share of the floor. */
  windows: { side: string; glass: number }[]
  daylight: number
  /** Rooms next door: through a door, or an open doorway. */
  next: { to: string; how: 'door' | 'open'; width: number }[]
  /** Doors and openings on the way in from the front door. */
  steps: number
}

const OUT = 'ute'

export function planFacts(h: House): Record<StoreyId, RoomFacts[]> {
  const shapes = { '1': findRooms(h, '1'), '2': findRooms(h, '2') }
  const build = (storey: StoreyId): RoomFacts[] => {
    const rooms = shapes[storey].map((s): RoomFacts => ({
      id: s.room.id, name: s.room.name, area: s.area, tall: s.tallArea,
      size: [s.bounds.width, s.bounds.depth], windows: [], daylight: 0, next: [], steps: Infinity,
    }))
    const at = (p: Pt) => rooms[shapes[storey].findIndex((s) => contains(s.outline, p))]
    for (const w of h.walls.filter((x) => x.storey === storey)) {
      for (const o of w.openings) {
        const side = (k: 1 | -1) => wallPoint(w, o.at + o.width / 2, k * (w.thickness / 2 + 60))
        const [a, b] = [side(1), side(-1)]
        const [ra, rb] = [at(a), at(b)]
        for (const [r, other, from, to] of [[ra, rb, a, b], [rb, ra, b, a]] as const) {
          if (!r) continue
          const door = o.type === 'door'
          const wing = h.wings?.some((g) => wingHas(g, storey) && to.every((v, i) => v > g.min[i] && v < g.max[i]))
          if (!other && w.outside && !wing) {
            const facing = compassShort(bearingOf(h, to[0] - from[0], to[1] - from[1]))
            // Doors out to the garden are glazed; the front door is not.
            const front = o.id === 'D3' || o.id === 'D-ytter'
            if (!front) r.windows.push({ side: facing, glass: (o.width * Math.min(o.height, door ? 1300 : o.height)) / 1e6 })
            if (door) r.next.push({ to: OUT, how: 'door', width: o.width })
          } else if (door) r.next.push({ to: other?.name ?? 'trapp', how: o.leaf === false ? 'open' : 'door', width: o.width })
        }
      }
    }
    // Walk in from the front door (downstairs) or from the top of the stairs (upstairs).
    const [c0, c1] = treads(h.stairs).slice(-2).map((t) => [0, 1].map((k) => t.outline.reduce((n, p) => n + p[k], 0) / t.outline.length))
    const top: Pt = [c1[0] + (c1[0] - c0[0]) * 2, c1[1] + (c1[1] - c0[1]) * 2]
    const start = storey === '1' ? rooms.find((r) => r.id === 'vindfang') ?? rooms.find((r) => r.id === 'gang-1') : at(top)
    if (start) start.steps = 0
    for (let queue = start ? [start] : []; queue.length; queue = queue.slice(1)) {
      for (const n of queue[0].next) {
        const r = rooms.find((x) => x.name === n.to)
        if (r && r.steps > queue[0].steps + 1) { r.steps = queue[0].steps + 1; queue.push(r) }
      }
    }
    if (storey === '2') {
      for (const { x, y } of h.exterior.roofWindows ?? []) {
        const glass = ((x[1] - x[0]) * (y[1] - y[0])) / Math.cos((h.exterior.pitch * Math.PI) / 180) / 1e6
        at([(x[0] + x[1]) / 2, (y[0] + y[1]) / 2])?.windows.push({ side: 'tak', glass })
      }
    }
    for (const r of rooms) r.daylight = r.windows.reduce((t, w) => t + w.glass, 0) / r.area
    return rooms
  }
  return { '1': build('1'), '2': build('2') }
}
