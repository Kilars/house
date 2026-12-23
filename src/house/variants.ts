import { alongX, alongY, asIs, door, OUT, window_, X, Y, type OpeningSpec } from './asis'
import type { BasementStair, Beam, House, Item, Opening, Pt, Room, Stairs, StoreyId, Wall } from './types'

// Proposals (forslag): sketches built as changes on top of the house as it stands (asis.ts).
// Every proposal has all the must-haves in 02-processed/wishes.md, worked into one plan:
// - The entrance stays the heart of the house. A new straight stair rises from the hall, right inside
//   the front door, and runs on through the TV-stue wall; the hall gets the old stair's floor back.
// - The kitchen and both bathrooms stay where their pipes are. The kitchen grows into the spisestue;
//   the upstairs bath takes the toilet and the office above the downstairs bath (one stack).
// - The extension to the south only adds dry rooms: stue, kontor, bedroom.
// All walls count as load-bearing: new openings in them are marked `beam`, and no wall is taken down
// (the short wall under today's stairs excepted). The chimney stays for the TV-stue stove; only the
// spisestue stove goes.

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
  /** Extend the house south: new inside length, and the storeys the extension has. */
  length: number
  storeys: StoreyId[]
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
  terraceSteps?: number
  lift?: number
}

const S0 = X + OUT // outside face of the old gable, where the extension starts

function build(c: Change): House {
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
  const walls = [...asIs.walls.filter((w) => !c.removeWalls?.includes(w.id)).map(edit), ...shell, ...(c.addWalls ?? [])].map((w) => {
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
    extension: { from: X, to: nx, storeys: c.storeys },
    exterior: {
      ...e,
      ground: e.ground - lift,
      terrace: { ...e.terrace, steps: { ...e.terrace.steps, count: c.terraceSteps ?? e.terrace.steps.count } },
    },
  }
}

const room = (id: string, storey: StoreyId, name: string, seed: Pt, floor: Room['floor'], slopes: Room['slopes'] = []): Room => {
  const was = asIs.rooms.find((r) => r.id === id)
  return { id, storey, name, seed, floor, slopes: was?.slopes ?? slopes, height: was?.height ?? (storey === '1' ? 2380 : 2330) }
}
const keep = (id: string, name?: string, seed?: Pt): Room => {
  const r = asIs.rooms.find((x) => x.id === id)!
  return { ...r, name: name ?? r.name, seed: seed ?? r.seed }
}
const east = (low = 1450, run = 1240) => [{ side: 'east' as const, low, run }]
const west = (low = 1450, run = 1240) => [{ side: 'west' as const, low, run }]

/** 2620 mm floor to floor in 14 rises of about 187: two more and gentler than today's 12 of about 218. */
const RISERS = [187, 187, 187, 187, 187, 187, 188, 187, 187, 187, 187, 187, 187, 188]
const GOING = 250

/** New south gable for each storey, with its windows. */
const gable = (storey: StoreyId, nx: number, windows: Spec[]) =>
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

// ---- The core both proposals share ----

// One straight flight, 90 wide, against the bathroom wall. It starts 1.6 m inside the front door and
// rises west through the TV-stue wall, arriving in the loftstue under the dormer, where the ceiling is
// full height. Under its upper end, walled off from the stue, is room for the stair down to the basement.
const ST = { x0: 5760, x1: 6660, y0: 1590 }
const STY1 = ST.y0 + 13 * GOING // 4840
const STAIRS: Stairs = {
  risers: RISERS,
  treads: Array.from({ length: 13 }, (): [number, number] => [GOING, GOING]),
  inner: [[ST.x0, ST.y0], [ST.x0, (ST.y0 + STY1) / 2], [ST.x0, STY1]],
  outer: [[ST.x1, ST.y0], [ST.x1, (ST.y0 + STY1) / 2], [ST.x1, STY1]],
  // Starts behind the toilet's wall upstairs; one step in, which leaves over 2 m above the stair.
  hatch: [[ST.x0, ST.y0 + 200], [ST.x1, ST.y0 + 200], [ST.x1, STY1], [ST.x0, STY1]],
  // Along the hall side, and on both sides where it stands free in the loftstue.
  rail: [[[ST.x0, ST.y0 + 200], [ST.x0, STY1]], [[ST.x1, 3190], [ST.x1, STY1]]],
}

/** Walls around the upper end of the stair where it stands in the stue, with a door at the end. */
const stairCase = (door_: Spec): Wall[] => [
  alongY('1', 'n1-stair-n', [ST.x0 - 100, ST.x0], [3210, STY1 + 100]),
  alongY('1', 'n1-stair-s', [ST.x1, ST.x1 + 100], [3210, STY1 + 100]),
  prop(alongX('1', 'n1-stair-end', [STY1, STY1 + 100], [ST.x0 - 100, ST.x1 + 100], { openings: [door_] })),
]

// The upstairs bath: the wall between the toilet and the office comes out (a beam takes its load), so
// the two become one room. A short new wall closes it off from the stair. Layout from owners' attic
// baths on byggebolig.no: WC and bathtub under the low slope, basin on a high wall, shower in the full-height corner.
const BATH_WALL = 6722.5
const bathWall = alongY('2', 'n2-bath-stair', [6665, 6780], [1700, 3190])
const bathBeam: Beam = { storey: '2', a: [BATH_WALL, 0], b: [BATH_WALL, 1700] }
const fixture = (name: string, [x0, y0, x1, y1]: [number, number, number, number], height: number, color = '#f6f5f1'): Item => ({
  id: `2-${name}`.toLowerCase().replaceAll(' ', '-'), storey: '2', kind: 'box', name, min: [x0, y0], max: [x1, y1], height, color,
})
const BATH_ITEMS: Item[] = [
  fixture('WC', [6000, 0, 6400, 650], 800),
  fixture('Badekar', [6900, 0, 8600, 750], 560),
  fixture('Dusj', [8670, 2080, 9570, 3080], 40, '#cfd8da'),
  fixture('Servant', [7200, 2580, 8400, 3080], 850),
  fixture('Vaskemaskin og tørketrommel', [5300, 1050, 5950, 1700], 1700, '#e9e6df'),
]

const CORE = {
  removeWalls: ['w1-basement', 'w2-hall-office'],
  removeOpenings: ['D-kjeller', 'D11', 'V-toalett'],
  editOpenings: { D6: { from: 400, width: 2900, leaf: false, beam: true } } as Record<string, Partial<Spec>>,
  openings: {
    'w1-hall-tv': [beamed(door({ id: 'A-trapp', from: ST.x0, width: ST.x1 - ST.x0, leaf: false }))],
    'w2-hall-loft': [beamed(door({ id: 'A-trapp-2', from: ST.x0, width: ST.x1 - ST.x0, leaf: false }))],
  } as Record<string, Spec[]>,
}

const CORE_CHANGES = [
  'Inngangen blir husets midtpunkt: ny rett trapp starter 1,6 m innenfor ytterdøra og går opp gjennom veggen til stua. 14 opptrinn på ca. 18,7 cm og inntrinn 25 cm (i dag 12 på ca. 22 cm, med vindeltrinn).',
  'Gangen får tilbake gulvet under dagens trapp: ca. 1,9 × 3,1 m fritt foran kjøkkendøra og døra til stua. Plass til en 60 cm dyp garderobe med skyvedører langs veggen.',
  'Oppe kommer trappa ut i loftstua under arken, med full takhøyde. Loftstua blir et lyst trappegalleri med dører til alle rom.',
  'Kjøkkenet blir der det er (rør og avløp blir), men åpnes mot spisestua med 2,9 m åpning. Ovnen i spisestua fjernes (pipa blir, for ovnen i TV-stua), så kjøkkenet kan vokse inn der.',
  'Badet i 1. etasje blir der det er og pusses opp.',
  'Bad oppe: veggen mellom toalettet og kontoret tas ut (bjelke i taket), så det blir ett stort bad på ca. 12 m², med inngang fra gangen der toalettdøra er i dag. Kontoret ligger rett over badet i 1. etasje, så rørene går rett ned.',
  'Innredning som i loftsbad andre har bygget: WC og badekar under det lave skråtaket, der man sitter eller ligger; servant på den høye veggen mot loftstua; dusj i hjørnet med full takhøyde; vaskemaskin og tørketrommel i den gamle toalettdelen.',
]

const kitchen = [keep('gang-1'), keep('bad'), keep('kjokken'), keep('spisestue'), { ...keep('tv-stue', 'Stue'), label: [8150, 5500] as Pt }]
const bath2 = [{ ...keep('kontor', 'Bad 2. etg', [8200, 1800]), floor: 'bath' as const, label: [7750, 1650] as Pt }]

// ---- Forslag A: two-storey extension, basement dug out, stair down from inside ----

const EXT_A = 3000
const NA = S0 + EXT_A

const a: Variant = {
  id: 'a',
  name: 'Forslag A',
  title: 'Tilbygg i to etasjer',
  summary: 'Ny rett trapp fra gangen. Kjøkken og bad blir der de er. Tilbygg i to etasjer: større stue, kontor, nytt soverom. Kjellertrapp innenfra.',
  changes: [
    `Tilbygg ${m1(EXT_A)} m mot sør i to etasjer, ca. ${area(EXT_A)} m² per etasje. Bare tørre rom i tilbygget.`,
    ...CORE_CHANGES,
    '1. etasje i tilbygget: stua utvides (3,3 m åpning i gamle gavl) med dør til hagen, og et kontor/gjesterom ved siden av badet.',
    '2. etasje i tilbygget: loftstua utvides, og et nytt soverom. Det gamle kontorvinduet blir innvendig, så badet oppe får takvindu.',
    'Kjeller: gulvet graves ned ca. 45 cm til ca. 2,30 m, med ny drenering og membran. Ny kjellertrapp innenfra, under hovedtrappa, med dør fra stua (i dag en 69 cm dør under trappa).',
    'Bjelke: kjøkken–spisestue, gang–stue og gang–loftstue (trappa), toalett–kontor (veggen tas ut, bad oppe), gamle gavl (stue, loftstue).',
    `Stammen på treet sørøst står ca. ${m1(treeGap(NA))} m fra hjørnet av tilbygget.`,
  ],
  house: build({
    length: NA,
    storeys: ['1', '2'],
    removeWalls: CORE.removeWalls,
    removeOpenings: [...CORE.removeOpenings, 'V-kontor', 'V-loftstue'],
    editOpenings: CORE.editOpenings,
    addOpenings: {
      ...CORE.openings,
      'w1-south': [beamed(door({ id: 'A-stue', from: 3500, width: 3300, leaf: false }))],
      'n1-east': [opening(window_({ id: 'V-kontor-ost', from: S0 + 900, width: 1200, sill: 900, height: 1155 }))],
      'n1-west': [opening(door({ id: 'D-hage', from: S0 + 900, width: 1000, hinge: 'start', swing: 1 }))],
      'w2-south': [beamed(door({ id: 'A-loftstue', from: 4300, width: 2600, leaf: false }))],
    },
    addWalls: [
      bathWall,
      ...stairCase(door({ id: 'D-kjeller-ny', from: ST.x0 + 50, width: 800, hinge: 'start', swing: 1 })),
      gable('1', NA, [window_({ id: 'V-kontor-sor', from: 900, width: 1200, sill: 900, height: 1155 }), window_({ id: 'V-stue-sor', from: 4000, width: 2400, sill: 400, height: 1600 })]),
      gable('2', NA, [window_({ id: 'V-soverom-sor', from: 900, width: 1770, sill: 780, height: 1150 }), window_({ id: 'V-loft-sor', from: 4500, width: 1770, sill: 700, height: 1150 })]),
      prop(alongX('1', 'n1-ext-mid', [3060, 3210], [S0, NA], { openings: [door({ id: 'D-kontor', from: S0 + 1700, width: 830, hinge: 'end', swing: -1 })] })),
      prop(alongX('2', 'n2-ext-mid', [3060, 3160], [S0, NA], { openings: [door({ id: 'D-soverom-ny', from: S0 + 1700, width: 830, hinge: 'end', swing: -1 })] })),
    ],
    rooms: [
      ...kitchen,
      room('stue-ny', '1', 'Stue (tilbygg)', [S0 + 1500, 5200], 'laminate'),
      room('kontor-1', '1', 'Kontor / gjesterom', [S0 + 1500, 1500], 'laminate'),
      keep('gang-2'), keep('gjesterom'), keep('hovedsoverom'), { ...keep('loftstue', 'Loftstue og trappegalleri'), label: [4750, 5400] as Pt }, ...bath2,
      room('soverom-ny', '2', 'Soverom (tilbygg)', [S0 + 1500, 1800], 'pine', east()),
      room('loft-ny', '2', 'Loftstue (tilbygg)', [S0 + 1500, 5200], 'tile', west()),
    ],
    stairs: STAIRS,
    beams: [bathBeam],
    items: BATH_ITEMS,
    basement: { height: 2300, change: 'gravd ned ca. 45 cm' },
    basementStair: {
      outline: [[ST.x0, ST.y0], [ST.x1, ST.y0], [ST.x1, STY1], [ST.x0, STY1]],
      down: [0, -1], steps: 14, outside: false, label: 'Kjellertrapp under, ned fra stua',
    },
  }),
}

// ---- Forslag B: one-storey extension with a roof terrace, house lifted, basement door outside ----

const EXT_B = 3600
const NB = S0 + EXT_B
// Pit on the garden side, south of the terrace, where the ground is lowest: 7 steps down along the wall.
const PIT = { x0: 7000, x1: X, y0: Y + OUT, y1: Y + OUT + 1100 }

const b: Variant = {
  id: 'b',
  name: 'Forslag B',
  title: 'Tilbygg i én etasje med takterrasse',
  summary: 'Samme kjerne som A: ny rett trapp, kjøkken og bad på samme sted. Tilbygg bare i 1. etasje, takterrasse fra loftstua. Huset løftes, ny kjellerinngang fra hagen.',
  changes: [
    `Tilbygg ${m1(EXT_B)} m mot sør i én etasje, ca. ${area(EXT_B)} m². Rimeligere enn to etasjer: taket over 2. etasje røres ikke.`,
    ...CORE_CHANGES,
    'Tilbygget: stua utvides (3,3 m åpning i gamle gavl) med dør til hagen, og et kontor/soverom ved siden av badet. Det erstatter kontoret oppe, som blir bad.',
    'Takterrasse på tilbygget, med dør fra loftstua. Badet oppe beholder vinduet i gavlen.',
    'Kjeller: huset løftes ca. 40 cm til ca. 2,25 m, med ny drenering. Ny utvendig kjellernedgang på hagesida, der terrenget er lavest. Flere trinn opp til inngang og terrasse.',
    'Under trappa i stua: bod.',
    'Bjelke: kjøkken–spisestue, gang–stue og gang–loftstue (trappa), toalett–kontor (veggen tas ut, bad oppe), gamle gavl (stue).',
    `Stammen på treet sørøst står ca. ${m1(treeGap(NB))} m fra hjørnet av tilbygget: røtter og fundament må vurderes.`,
  ],
  house: build({
    length: NB,
    storeys: ['1'],
    lift: 400,
    terraceSteps: 8,
    removeWalls: CORE.removeWalls,
    removeOpenings: [...CORE.removeOpenings, 'V-loftstue'],
    editOpenings: CORE.editOpenings,
    addOpenings: {
      ...CORE.openings,
      'w1-south': [beamed(door({ id: 'A-stue', from: 3500, width: 3300, leaf: false }))],
      'n1-east': [opening(window_({ id: 'V-kontor-ost', from: S0 + 1200, width: 1200, sill: 900, height: 1155 }))],
      'n1-west': [opening(door({ id: 'D-hage', from: S0 + 1200, width: 1000, hinge: 'start', swing: 1 }))],
      'w2-south': [
        opening(door({ id: 'D-takterrasse', from: 4500, width: 900, hinge: 'start', swing: -1 })),
        opening(window_({ id: 'V-loft-terrasse', from: 5600, width: 900, sill: 700, height: 1150 })),
      ],
    },
    addWalls: [
      bathWall,
      ...stairCase(door({ id: 'D-bod', from: ST.x0 + 50, width: 700, hinge: 'start', swing: 1 })),
      gable('1', NB, [window_({ id: 'V-kontor-sor', from: 900, width: 1200, sill: 900, height: 1155 }), window_({ id: 'V-stue-sor', from: 4000, width: 2400, sill: 400, height: 1600 })]),
      prop(alongX('1', 'n1-ext-mid', [3060, 3210], [S0, NB], { openings: [door({ id: 'D-kontor', from: S0 + 2000, width: 830, hinge: 'end', swing: -1 })] })),
    ],
    rooms: [
      ...kitchen,
      room('stue-ny', '1', 'Stue (tilbygg)', [S0 + 1800, 5200], 'laminate'),
      room('kontor-1', '1', 'Kontor / soverom', [S0 + 1800, 1500], 'laminate'),
      keep('gang-2'), keep('gjesterom'), keep('hovedsoverom'), { ...keep('loftstue', 'Loftstue og trappegalleri'), label: [4750, 5400] as Pt }, ...bath2,
    ],
    stairs: STAIRS,
    beams: [bathBeam],
    items: BATH_ITEMS,
    basement: { height: 2250, change: 'huset løftes ca. 40 cm' },
    basementStair: {
      outline: [[PIT.x0, PIT.y0], [PIT.x1, PIT.y0], [PIT.x1, PIT.y1], [PIT.x0, PIT.y1]],
      down: [1, 0], steps: 7, outside: true, label: 'Kjellernedgang',
    },
  }),
}

export const VARIANTS: Variant[] = [a, b]
export const variantById = (id?: string) => VARIANTS.find((v) => v.id === id)
export const VARIANT_NOTES = COMMON
