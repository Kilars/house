import { alongX, alongY, asIs, OUT, X, Y, type OpeningSpec } from '../asis'
import type { BasementStair, Beam, Exterior, House, Item, Opening, Platform, Pt, Room, Stairs, StoreyId, Wall, Wing } from '../types'
import { compassLong, compassShort, facing } from '../../geometry/orientation'

// Building blocks for the proposals (forslag): sketches built as changes on top of the house as it stands (asis.ts).
// All walls count as load-bearing: new openings in them are marked `beam`.

export interface Variant {
  id: string
  /** «Bad A»: the group and a letter. */
  name: string
  /** What sets it apart, in a few words. */
  title: string
  summary: string
  changes: string[]
  house: House
}

export const COMMON = [
  'Skisse, ikke prosjektert. Mål på nye deler er forslag.',
  'Alle vegger regnes som bærende. Nye åpninger i dem er merket «bjelke» og må bekreftes av ingeniør.',
  'Tilbygg krever søknad. Avstand til nabogrense og utnyttelsesgrad er ikke sjekket.',
]

// ---- Building blocks ----

export type Spec = OpeningSpec & { type: 'door' | 'window' }

/** A proposed opening: neither measured nor estimated. */
export const proposed = (o: Spec): Spec => ({ widthSource: 'proposed', placeSource: 'proposed', heightSource: 'proposed', ...o })
export const opening = (o: Spec): Spec => proposed(o)
export const beamed = (o: Spec): Spec => proposed({ beam: true, ...o })

/** Start of a wall along its own axis, as `from` in asis.ts counts. */
const wallStart = (w: Wall) => (w.a[1] === w.b[1] ? Math.min(w.a[0], w.b[0]) : Math.min(w.a[1], w.b[1]))

function toOpening(w: Wall, { from, ...o }: Spec): Opening {
  return {
    at: from - wallStart(w), sill: o.type === 'door' ? 0 : 900, height: o.type === 'door' ? 2030 : 1200,
    widthSource: 'measured', placeSource: 'measured', ...o,
  }
}

export interface Change {
  /** Extend the house past the bath gable: new inside length (X for none), and the storeys the extension has. */
  length: number
  storeys: StoreyId[]
  /** Roof of a one-storey extension. */
  roof?: 'terrace' | 'sedum'
  removeWalls?: string[]
  removeOpenings?: string[]
  removeSolids?: string[]
  /** Openings to change, by id: new `from`, width, etc. */
  editOpenings?: Record<string, Partial<Spec>>
  addOpenings?: Record<string, Spec[]>
  addWalls?: Wall[]
  rooms: Room[]
  stairs: Stairs
  basement: House['basement']
  basementStair: BasementStair
  beams?: Beam[]
  items?: Item[]
  /** Wings on other sides, with their walls (see `wing`). */
  wings?: Built[]
  /** Move or reshape the garden terrace. */
  terrace?: Partial<House['exterior']['terrace']>
  /** Landings, outdoor steps, canopies. */
  platforms?: Platform[]
  roofWindows?: Exterior['roofWindows']
  /** Leave out today's porch or dormer, when something is built in its place. */
  noPorch?: true
  noDormer?: true
  removePlants?: string[]
  /** New centre for the pond, when a wing needs its place. */
  pond?: Pt
  terraceSteps?: number
  lift?: number
}

export const S0 = X + OUT // outside face of the old gable, where the extension starts

export function build(c: Change): House {
  const nx = c.length
  const edit = (w: Wall): Wall => {
    // The old gable becomes an inner wall on the storeys the extension covers.
    const oldGable = w.outside && w.a[0] === w.b[0] && w.a[0] === X + OUT / 2 && c.storeys.includes(w.storey)
    return {
      ...w,
      outside: oldGable ? undefined : w.outside,
      openings: w.openings
        .filter((o) => !c.removeOpenings?.includes(o.id))
        .map((o): Opening => {
          const e = c.editOpenings?.[o.id]
          if (!e) return o
          const { from, ...rest } = e
          return {
            ...o, ...rest, widthSource: 'proposed', placeSource: 'proposed', heightSource: 'proposed',
            at: from === undefined ? o.at : from - wallStart(w),
          }
        }),
    }
  }
  // The extension's long walls start at the old gable's inside face, so their cladding meets the old walls.
  const shell = c.storeys.flatMap((s) => [
    alongX(s, `n${s}-east`, [-OUT, 0], [X, nx], { outside: -1 }),
    alongX(s, `n${s}-west`, [Y, Y + OUT], [X, nx], { outside: 1 }),
  ])
  const walls = [...asIs.walls.map(edit), ...shell, ...(c.addWalls ?? []), ...(c.wings ?? []).flatMap((w) => w.walls)].filter((w) => !c.removeWalls?.includes(w.id)).map((w) => {
    const add = c.addOpenings?.[w.id]
    return add ? { ...w, openings: [...w.openings, ...add.map((o) => toOpening(w, o))] } : w
  })
  const e = asIs.exterior
  const lift = c.lift ?? 0
  return {
    ...asIs,
    inner: { x: nx, y: Y },
    walls,
    solids: asIs.solids.filter((s) => !c.removeSolids?.includes(s.id)),
    rooms: c.rooms,
    items: c.items ?? [],
    stairs: c.stairs,
    basement: c.basement,
    basementStair: c.basementStair,
    beams: c.beams,
    extension: nx > X ? { from: X, to: nx, storeys: c.storeys, roof: c.roof } : undefined,
    wings: c.wings?.map((w) => w.wing),
    garden: asIs.garden.filter((g) => !c.removePlants?.includes(g.id)),
    site: { ...asIs.site, surfaces: asIs.site.surfaces.map((s) => (s.kind === 'pond' && c.pond ? { ...s, at: c.pond } : s)) },
    exterior: {
      ...e,
      ground: e.ground - lift,
      porch: c.noPorch ? undefined : e.porch,
      dormer: c.noDormer ? undefined : e.dormer,
      platforms: c.platforms,
      roofWindows: c.roofWindows,
      terrace: { ...e.terrace, ...c.terrace, steps: { ...e.terrace.steps, count: c.terraceSteps ?? e.terrace.steps.count } },
    },
  }
}

export const room = (id: string, storey: StoreyId, name: string, seed: Pt, floor: Room['floor'], slopes: Room['slopes'] = []): Room => {
  const was = asIs.rooms.find((r) => r.id === id)
  return { id, storey, name, seed, floor, slopes: was?.slopes ?? slopes, height: was?.height ?? (storey === '1' ? 2380 : 2330) }
}
export const keep = (id: string, name?: string, seed?: Pt): Room => {
  const r = asIs.rooms.find((x) => x.id === id)!
  return { ...r, name: name ?? r.name, seed: seed ?? r.seed }
}
export const east = (low = 1450, run = 1240) => [{ side: 'east' as const, low, run }]
export const west = (low = 1450, run = 1240) => [{ side: 'west' as const, low, run }]

/** 2620 mm floor to floor in 14 rises of about 187: two more and gentler than today's 12 of about 218. */
export const RISERS = [187, 187, 187, 187, 187, 187, 188, 187, 187, 187, 187, 187, 187, 188]
export const GOING = 250

/** New south gable for each storey, with its windows. */
export const gable = (storey: StoreyId, nx: number, windows: Spec[]) =>
  alongY(storey, `n${storey}-south`, [nx, nx + OUT], [-OUT, Y + OUT], { outside: -1, openings: windows.map(proposed) })

/** How far every extension reaches out from the house, outside measure (owner, 2026-12-26: at least 4 m, preferably 5). */
export const REACH = 5000
/** Outside area per storey of an extension on the bath gable, from the old outer face to the new one. */
export const area = (reach: number) => Math.round((reach * (Y + 2 * OUT)) / 1e6)
export const m1 = (mm: number) => (mm / 1000).toFixed(1).replace('.', ',')

// Which way each side faces, from the owner's compass reading of the front door.
export const F = facing(asIs)
export const toward = (deg: number) => `${compassLong(deg)} (${compassShort(deg)})`

export const prop = (w: Wall): Wall => ({ ...w, openings: w.openings.map((o) => ({ ...o, widthSource: 'proposed', placeSource: 'proposed', heightSource: 'proposed' })) })

export const fixture = (name: string, [x0, y0, x1, y1]: [number, number, number, number], height: number, color = '#f6f5f1'): Item => ({
  id: `2-${name}`.toLowerCase().replaceAll(' ', '-'), storey: '2', kind: 'box', name, min: [x0, y0], max: [x1, y1], height, color,
})

// ---- Wings: built on to any side of the house, with their own roof ----

export interface Built { wing: Wing; walls: Wall[] }
/** Openings per storey and wall: `g`arden, `e`ntrance, `k`itchen gable side, `b`ath gable side. The side against the house has no wall. */
type Sides = Partial<Record<'g' | 'e' | 'k' | 'b', Spec[]>>

const PITCH = asIs.exterior.pitch
/** Eaves of a two-storey wing: high enough for a full ceiling right out to the walls. */
const TALL = 5100
/** Eaves of a wing whose ridge meets the house ridge at the same height, with the same pitch: `width` is its outside width. */
export const levelEave = (width: number) => {
  const e = asIs.exterior
  const ridge = e.upperFloor + asIs.ceiling.low + e.roofBuildUp + (Y / 2) * asIs.ceiling.tan
  // A wing's roof is built 160 up from its roof line, the main roof down from it; a little lower still, so the ridges don't clash.
  return Math.round(ridge - (width / 2) * asIs.ceiling.tan) - 180
}

/** A wing with its three outer walls. `min`/`max` are outer faces. */
export function wing(id: string, side: 'garden' | 'entrance' | 'kitchen', min: Pt, max: Pt, roof: Wing['roof'], openings: { '1': Sides; '2'?: Sides }): Built {
  const storeys: StoreyId[] = openings['2'] ? ['1', '2'] : ['1']
  const [[x0, y0], [x1, y1]] = [min, max]
  const against = { garden: 'e', entrance: 'g', kitchen: 'b' }[side]
  const walls = storeys.flatMap((s) => {
    const o = (k: 'g' | 'e' | 'k' | 'b') => ({ openings: (openings[s]?.[k] ?? []).map(proposed) })
    // The gable-side walls run the full depth; the other two fit between them.
    const x: Pt = [x0 + OUT, side === 'kitchen' ? x1 : x1 - OUT]
    return [
      against !== 'g' && { ...alongX(s, `wing-${id}-${s}-g`, [y1 - OUT, y1], x, { outside: 1, ...o('g') }) },
      against !== 'e' && { ...alongX(s, `wing-${id}-${s}-e`, [y0, y0 + OUT], x, { outside: -1, ...o('e') }) },
      { ...alongY(s, `wing-${id}-${s}-k`, [x0, x0 + OUT], [y0, y1], { outside: 1, ...o('k') }) },
      against !== 'b' && { ...alongY(s, `wing-${id}-${s}-b`, [x1 - OUT, x1], [y0, y1], { outside: -1, ...o('b') }) },
    ].filter((w) => !!w).map((w): Wall => ({ ...w, wing: id }))
  })
  return { wing: { id, min, max, storeys, roof }, walls }
}
export const gabled = (ridge: 'x' | 'y', eave = TALL): Wing['roof'] => ({ kind: 'gable', ridge, eave, pitch: PITCH })

/** Inside area of a wing or room, m², for the texts. */
export const inside = (w: Built) => Math.round(((w.wing.max[0] - w.wing.min[0] - (w.wing.max[0] === -OUT ? OUT : 2 * OUT)) * (w.wing.max[1] - w.wing.min[1] - (w.wing.max[0] === -OUT ? 2 * OUT : OUT))) / 1e6)

/** Free-standing steps going down from `from`, one platform each. `dir` is the way down on the plan. */
export function flight(from: Pt, width: number, dir: Pt, top: number, bottom: number, rises: number, going: number, open?: true): Platform[] {
  const rise = (top - bottom) / rises
  return Array.from({ length: rises - 1 }, (_, i) => {
    const a: Pt = [from[0] + dir[0] * i * going, from[1] + dir[1] * i * going]
    const b: Pt = [a[0] + dir[0] * going + (dir[0] ? 0 : width), a[1] + dir[1] * going + (dir[1] ? 0 : width)]
    return {
      min: [Math.min(a[0], b[0]), Math.min(a[1], b[1])], max: [Math.max(a[0], b[0]), Math.max(a[1], b[1])],
      top: Math.round(top - (i + 1) * rise), kind: 'step', ...(open ? { thick: 50 } : {}),
    }
  })
}

export const DUG = { height: 2300, change: 'gravd ned ca. 45 cm' }

/**
 * A proposal on top of another: lists are joined, rooms with the same id replace the old ones, the rest overrides.
 * `drop` takes out rooms, openings (by id, also ones the base added) and walls again.
 */
export function extend(base: Change, extra: Partial<Change> & { drop?: string[] }): Change {
  const { drop = [], ...x } = extra
  const lists = <T>(a?: T[], b?: T[]) => [...(a ?? []), ...(b ?? [])]
  const ids = new Set((x.rooms ?? []).map((r) => r.id))
  const add: Record<string, Spec[]> = {}
  for (const rec of [base.addOpenings, x.addOpenings]) {
    for (const [w, list] of Object.entries(rec ?? {})) add[w] = [...(add[w] ?? []), ...list.filter((o) => rec === x.addOpenings || !drop.includes(o.id))]
  }
  return {
    ...base, ...x,
    removeWalls: lists(base.removeWalls, x.removeWalls),
    removeOpenings: lists(base.removeOpenings, x.removeOpenings),
    removeSolids: lists(base.removeSolids, x.removeSolids),
    editOpenings: { ...base.editOpenings, ...x.editOpenings },
    addOpenings: add,
    addWalls: lists(base.addWalls?.filter((w) => !drop.includes(w.id)), x.addWalls),
    rooms: [...base.rooms.filter((r) => !ids.has(r.id) && !drop.includes(r.id)), ...(x.rooms ?? [])],
    beams: lists(base.beams, x.beams),
    items: lists(base.items, x.items),
    platforms: lists(base.platforms, x.platforms),
  }
}

/** A pair of ordinary roof windows (78 × 118 cm) in the garden slope, low enough to look out of. */
export const roofWindows = (id: string, ...at: number[]): Exterior['roofWindows'] =>
  at.map((x, i) => ({ id: `${id}-${i + 1}`, x: [x, x + 780], y: [6050, 7010] }))
