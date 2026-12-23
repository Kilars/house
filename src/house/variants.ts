import { alongX, alongY, asIs, door, OUT, window_, X, Y, type OpeningSpec } from './asis'
import type { House, Opening, Pt, Room, Stairs, Wall } from './types'

// Proposals (forslag): sketches built as changes on top of the house as it stands (asis.ts).
// Every proposal has all the must-haves in 02-processed/wishes.md; they differ in how.
// All walls count as load-bearing: new openings in them are marked `beam`, no wall is taken down
// (built-out linings and the short wall under today's stairs excepted). The chimney stays: it serves
// the stove in the TV-stue; only the stove in the spisestue goes.

export interface Variant {
  id: string
  /** «Forslag A» */
  name: string
  /** What sets it apart, in a few words. */
  title: string
  summary: string
  changes: string[]
  house: House
}

const COMMON = [
  'Skisse, ikke prosjektert. Mål på nye deler er forslag.',
  'Alle vegger regnes som bærende. Nye åpninger i dem er merket «bjelke» og må bekreftes av ingeniør.',
  'Tilbygg krever søknad. Avstand til nabogrense og utnyttelsesgrad er ikke sjekket.',
]

// ---- Building blocks ----

type Spec = OpeningSpec & { type: 'door' | 'window' }

/** A proposed opening: neither measured nor estimated. */
const proposed = (o: Spec): Spec => ({ widthSource: 'proposed', placeSource: 'proposed', heightSource: 'proposed', ...o })
const opening = (o: Spec): Spec => proposed(o)
const beamed = (o: Spec): Spec => proposed({ beam: true, ...o })

/** Start of a wall along its own axis, as `from` in asis.ts counts. */
const wallStart = (w: Wall) => (w.a[1] === w.b[1] ? Math.min(w.a[0], w.b[0]) : Math.min(w.a[1], w.b[1]))

function toOpening(w: Wall, { from, ...o }: Spec): Opening {
  return {
    at: from - wallStart(w), sill: o.type === 'door' ? 0 : 900, height: o.type === 'door' ? 2030 : 1200,
    widthSource: 'measured', placeSource: 'measured', ...o,
  }
}

interface Change {
  /** Extend the house south: new inside length. */
  length?: number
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
  terraceSteps?: number
  lift?: number
}

function build(c: Change): House {
  const nx = c.length ?? X
  let walls: Wall[] = asIs.walls
    .filter((w) => !c.removeWalls?.includes(w.id))
    .map((w): Wall => {
      // Outer east and west walls run on to the new gable; the old gable becomes an inner wall.
      const reaches = w.outside && w.a[1] === w.b[1] && Math.max(w.a[0], w.b[0]) === X
      const oldGable = w.outside && w.a[0] === w.b[0] && w.a[0] === X + OUT / 2
      return {
        ...w,
        b: reaches && nx !== X ? [nx, w.b[1]] as Pt : w.b,
        outside: oldGable && nx !== X ? undefined : w.outside,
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
    })
  walls = [...walls, ...(c.addWalls ?? [])].map((w) => {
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
    items: [],
    stairs: c.stairs,
    basement: c.basement,
    exterior: {
      ...e,
      ground: e.ground - lift,
      terrace: { ...e.terrace, steps: { ...e.terrace.steps, count: c.terraceSteps ?? e.terrace.steps.count } },
    },
  }
}

const room = (id: string, storey: '1' | '2', name: string, seed: Pt, floor: Room['floor'], slopes: Room['slopes'] = []): Room => {
  const was = asIs.rooms.find((r) => r.id === id)
  return { id, storey, name, seed, floor, slopes: was?.slopes ?? slopes, height: was?.height ?? (storey === '1' ? 2380 : 2330) }
}
const keep = (id: string, name?: string, seed?: Pt): Room => {
  const r = asIs.rooms.find((x) => x.id === id)!
  return { ...r, name: name ?? r.name, seed: seed ?? r.seed }
}
const east = (low = 1450, run = 1240) => [{ side: 'east' as const, low, run }]
const west = (low = 1450, run = 1240) => [{ side: 'west' as const, low, run }]

/** 2620 mm floor to floor in 14 rises of about 187: one more and gentler than today's 12 of about 218. */
const RISERS = [187, 187, 187, 187, 187, 187, 188, 187, 187, 187, 187, 187, 187, 188]
const GOING = 250

/** Straight run along a polyline: n treads of GOING, with a landing (as one tread) where it turns. */
function stairs(inner: Pt[], outer: Pt[], before: number, after: number, landing: number, hatch: Pt[]): Stairs {
  const run = (n: number) => Array.from({ length: n }, (): [number, number] => [GOING, GOING])
  return {
    risers: RISERS,
    treads: after ? [...run(before), [1, landing], ...run(after)] : run(before),
    inner, outer, hatch,
  }
}

const S0 = X + OUT // inside face of the old gable, where the extension starts

/** New south gable for each storey, with its windows. */
const gable = (storey: '1' | '2', nx: number, windows: Spec[]) =>
  alongY(storey, `n${storey}-south`, [nx, nx + OUT], [-OUT, Y + OUT], { outside: -1, openings: windows.map(proposed) })

const area = (ext: number) => Math.round((ext * (Y + 2 * OUT)) / 1e6)
/** From the outer corner of the extension to the trunk of the tree off the south-east corner. */
const treeGap = (nx: number) => {
  const t = asIs.garden.find((g) => g.kind === 'tree')!
  if (t.kind !== 'tree') return 0
  return Math.hypot(t.at[0] - (nx + OUT), t.at[1] + OUT) - t.trunk / 2
}
const m1 = (mm: number) => (mm / 1000).toFixed(1).replace('.', ',')

const prop = (w: Wall): Wall => ({ ...w, openings: w.openings.map((o) => ({ ...o, widthSource: 'proposed', placeSource: 'proposed', heightSource: 'proposed' })) })

// ---- Forslag A: the stairs move into today's bathroom ----

const EXT_A = 3000
const NA = S0 + EXT_A

const a: Variant = {
  id: 'a',
  name: 'Forslag A',
  title: 'Trapp i dagens bad',
  summary: 'Ny trapp med repos der badet er i dag. Nytt bad i tilbygget, stort bad oppe, kjøkken åpent mot spisestua.',
  changes: [
    `Tilbygg ${m1(EXT_A)} m mot sør i to etasjer, ca. ${area(EXT_A)} m² per etasje.`,
    'Ny trapp med repos i dagens bad: 14 opptrinn på ca. 18,7 cm og inntrinn 25 cm (i dag 12 på ca. 22 cm). Kjellertrapp under.',
    'Nytt bad i tilbygget i 1. etasje, ca. 9 m².',
    'Bad oppe: toalettet utvides inn i dagens kontor. Kontoret flyttes til tilbygget.',
    'Ovnen i spisestua fjernes (pipa blir, for ovnen i TV-stua). Kjøkken og spisestue åpnes mot hverandre (2,9 m), så kjøkkenet kan vokse inn i spisestua.',
    'Stua og loftstua utvides inn i tilbygget.',
    'Dagens trapp fjernes, og gangen blir større.',
    'Kjeller: gulvet graves ned ca. 45 cm til ca. 2,30 m, med ny drenering og membran.',
    'Bjelke: kjøkken–spisestue, gamle gavl (stue, bad, loftstue), toalett–bad oppe, trapp–gang oppe.',
    `Stammen på treet sørøst står ca. ${m1(treeGap(NA))} m fra hjørnet av tilbygget.`,
  ],
  house: build({
    length: NA,
    removeWalls: ['w1-basement', 'w1-bath-lining-south', 'w1-bath-lining-west'],
    removeSolids: ['tub-end'],
    removeOpenings: ['V-kontor', 'V-loftstue', 'D11', 'D-kjeller'],
    editOpenings: { D6: { from: 400, width: 2900, leaf: false, beam: true } },
    addOpenings: {
      'w1-south': [beamed(door({ id: 'D-nytt-bad', from: 80, width: 800, hinge: 'start', swing: -1 })), beamed(door({ id: 'A-stue', from: 3500, width: 3300, leaf: false }))],
      'w1-east': [opening(window_({ id: 'V-nytt-bad', from: S0 + 1100, width: 900, sill: 1200, height: 800 }))],
      'w1-west': [opening(window_({ id: 'V-stue-vest', from: S0 + 600, width: 1770, sill: 780, height: 1155 }))],
      'w2-south': [beamed(door({ id: 'A-loftstue', from: 4300, width: 2600, leaf: false }))],
      'w2-hall-office': [beamed(door({ id: 'A-bad-2', from: 800, width: 800, height: 1900, leaf: false })), beamed(door({ id: 'A-trapp-2', from: 2200, width: 800, leaf: false }))],
    },
    addWalls: [
      gable('1', NA, [window_({ id: 'V-stue-sor', from: 4400, width: 1770, sill: 780, height: 1155 })]),
      gable('2', NA, [window_({ id: 'V-soverom-sor', from: 900, width: 1770, sill: 780, height: 1150 }), window_({ id: 'V-loft-sor', from: 4500, width: 1770, sill: 700, height: 1150 })]),
      alongX('1', 'n1-ext-mid', [3060, 3210], [S0, NA]),
      // Upstairs bathroom in what is left of the office beside the stair opening.
      alongX('2', 'n2-bath-n', [2060, 2160], [6780, 8670]),
      alongY('2', 'n2-bath-e', [8570, 8670], [800, 2160]),
      alongX('2', 'n2-bath-s', [800, 900], [8570, X]),
      prop(alongX('2', 'n2-ext-mid', [3060, 3160], [S0, NA], { openings: [door({ id: 'D-soverom-ny', from: S0 + 1200, width: 830, hinge: 'start', swing: -1 })] })),
    ],
    rooms: [
      keep('gang-1'), keep('kjokken'), keep('spisestue'), keep('tv-stue', 'Stue'),
      room('trapperom', '1', 'Trapperom', [7400, 600], 'laminate'),
      room('bad-ny', '1', 'Bad', [S0 + 1500, 1500], 'bath'),
      room('stue-ny', '1', 'Stue (tilbygg)', [S0 + 1500, 5200], 'laminate'),
      keep('gang-2'), keep('toalett', 'Bad 2. etg'), keep('gjesterom'), keep('hovedsoverom'), keep('loftstue'),
      room('bad-2', '2', 'Bad 2. etg (utvidet)', [7600, 700], 'bath', east(1470, 1220)),
      room('trapp-2', '2', 'Trappeavsats', [6950, 2600], 'tile'),
      room('soverom-ny', '2', 'Soverom (tilbygg)', [S0 + 1500, 1800], 'pine', east()),
      room('loft-ny', '2', 'Loftstue (tilbygg)', [S0 + 1500, 5200], 'tile', west()),
    ],
    // Up from beside D4: west along the old gable, a landing in the corner, then north towards the upper hall.
    stairs: stairs(
      [[8670, 660], [8670, 2160], [7170, 2160]],
      [[X, 660], [X, 3060], [7170, 3060]],
      6, 6, 1800,
      [[8670, 900], [X, 900], [X, 3060], [7170, 3060], [7170, 2160], [8670, 2160]],
    ),
    basement: { height: 2300, change: 'gravd ned ca. 45 cm' },
  }),
}

// ---- Forslag B: stairs and kitchen in the extension ----

const EXT_B = 3600
const NB = S0 + EXT_B

const b: Variant = {
  id: 'b',
  name: 'Forslag B',
  title: 'Trapp og kjøkken i tilbygget',
  summary: 'Rett trapp og nytt kjøkken i tilbygget, ny bi-inngang. Huset løftes. Dagens bad blir, nytt bad oppe i tilbygget.',
  changes: [
    `Tilbygg ${m1(EXT_B)} m mot sør i to etasjer, ca. ${area(EXT_B)} m² per etasje.`,
    'Rett trapp langs den gamle gavlen: 14 opptrinn på ca. 18,7 cm og inntrinn 25 cm. Kjellertrapp under.',
    'Ny bi-inngang med vaskerom og garderobe ved foten av trappa.',
    'Nytt kjøkken i tilbygget, åpent mot stua (2,4 m) og med utgang mot hagen. Dagens kjøkken blir soverom eller kontor.',
    'Nytt bad oppe i tilbygget, ca. 8 m². Toalettet blir.',
    'Dagens trapp fjernes: større gang i begge etasjer. Dagens bad blir og pusses opp.',
    'Ovnen i spisestua fjernes. Pipa blir, for ovnen i stua.',
    'Kontoret mister gavlvinduet og trenger takvindu.',
    'Kjeller: huset løftes ca. 40 cm til ca. 2,25 m, med ny drenering. Flere trinn opp til inngang og terrasse.',
    'Bjelke: gamle gavl (stue–kjøkken, loftstue–allrom).',
    `Stammen på treet sørøst står ca. ${m1(treeGap(NB))} m fra hjørnet av tilbygget: røtter og fundament må vurderes.`,
  ],
  house: build({
    length: NB,
    lift: 400,
    terraceSteps: 8,
    removeWalls: ['w1-basement'],
    removeOpenings: ['V-kontor', 'V-loftstue', 'D-kjeller'],
    addOpenings: {
      'w1-south': [beamed(door({ id: 'A-kjokken', from: 4500, width: 2400, leaf: false }))],
      'w1-east': [
        opening(door({ id: 'D-bi-inngang', from: S0 + 1700, width: 1000, hinge: 'end', swing: 1 })),
      ],
      'w1-west': [opening(door({ id: 'D-hage', from: S0 + 1600, width: 1000, hinge: 'start', swing: -1 }))],
      'w2-south': [beamed(door({ id: 'A-allrom', from: 4500, width: 2400, leaf: false }))],
    },
    addWalls: [
      gable('1', NB, [window_({ id: 'V-kjokken-sor', from: 4400, width: 1770, sill: 1000, height: 1000 }), window_({ id: 'V-vask', from: 1500, width: 800, sill: 1200, height: 800 })]),
      gable('2', NB, [window_({ id: 'V-bad-2', from: 1500, width: 800, sill: 1000, height: 1000 }), window_({ id: 'V-allrom', from: 4500, width: 1770, sill: 700, height: 1150 })]),
      prop(alongX('1', 'n1-ext-mid', [3060, 3210], [10670, NB], { openings: [door({ id: 'D-hall-kjokken', from: 11300, width: 900, hinge: 'start', swing: 1 })] })),
      // Wall beside the top of the stairs, closing the space under it towards the kitchen.
      alongX('1', 'n1-stair-end', [4150, 4250], [S0, 10770]),
      alongY('1', 'n1-stair-side', [10670, 10770], [3210, 4150]),
      alongX('2', 'n2-ext-mid', [3060, 3160], [10670, NB]),
      alongY('2', 'n2-stair-side', [10670, 10770], [0, 3060]),
    ],
    rooms: [
      keep('gang-1'), keep('bad'), keep('kjokken', 'Soverom/kontor'), keep('spisestue', 'TV-stue'), keep('tv-stue', 'Stue og spisestue'),
      room('kjokken-ny', '1', 'Kjøkken', [S0 + 1800, 5600], 'laminate'),
      room('hall-ny', '1', 'Bi-inngang og vaskerom', [S0 + 2200, 1500], 'tile'),
      keep('gang-2'), keep('toalett'), keep('gjesterom'), keep('hovedsoverom'), keep('kontor'), keep('loftstue'),
      room('bad-2', '2', 'Bad 2. etg', [S0 + 2000, 1500], 'bath', east()),
      room('allrom', '2', 'Allrom (tilbygg)', [S0 + 1500, 5600], 'tile', west()),
    ],
    // One straight flight, up from the east (beside the new side door) to the west, along the old gable.
    stairs: stairs(
      [[S0, 900], [S0, 2525], [S0, 4150]],
      [[S0 + 900, 900], [S0 + 900, 2525], [S0 + 900, 4150]],
      13, 0, 0,
      [[S0, 1100], [S0 + 900, 1100], [S0 + 900, 4150], [S0, 4150]],
    ),
    basement: { height: 2250, change: 'huset løftes ca. 40 cm' },
  }),
}

export const VARIANTS: Variant[] = [a, b]
export const variantById = (id?: string) => VARIANTS.find((v) => v.id === id)
export const VARIANT_NOTES = COMMON
